import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { FamilyRole, Gender, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { childKey, householdMatchKey, makeGiftCode, normaliseGiftCode } from './family-match';

export interface ChildInput {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender?: Gender;
}

export interface FamilyRegistrationResult {
  giftCode: string;
  giftAlreadyCollected: boolean;
  childrenAdded: string[];
  childrenAlreadyRegistered: string[];
}

const CHILD_MAX_AGE = 18;

@Injectable()
export class FamilyRegistrationService {
  constructor(private readonly prisma: PrismaService) {}

  // Places a registering adult into a household, quietly.
  // - Same surname + postcode + first line of address as an existing
  //   household (or an existing person) → joins that household.
  // - Otherwise → a new household is started for them.
  // Nothing about other people is ever returned to the form.
  async placeInHousehold(
    person: { id: string; parishId: string; lastName: string; familyId: string | null },
    address: { addressLine1?: string; postcode?: string },
  ): Promise<string> {
    if (person.familyId) return person.familyId;

    const key =
      address.addressLine1 && address.postcode ? householdMatchKey(person.lastName, address.postcode, address.addressLine1) : null;

    if (key) {
      const family = await this.prisma.family.findFirst({ where: { parishId: person.parishId, matchKey: key } });
      if (family) {
        await this.prisma.person.update({ where: { id: person.id }, data: { familyId: family.id } });
        await this.audit(person.parishId, 'family.auto-linked', family.id, { personId: person.id, reason: 'surname+postcode+address' });
        return family.id;
      }
    }

    const family = await this.prisma.family.create({
      data: {
        parishId: person.parishId,
        householdName: `${person.lastName} household`,
        primaryContactId: person.id,
        matchKey: key,
      },
    });
    await this.prisma.person.update({ where: { id: person.id }, data: { familyId: family.id, familyRole: FamilyRole.HEAD } });
    return family.id;
  }

  // Adds children to the household, skipping any already registered
  // (same first name and date of birth) and telling the parent which.
  async addChildren(familyId: string, children: ChildInput[]): Promise<{ added: string[]; existing: string[] }> {
    const added: string[] = [];
    const existing: string[] = [];
    if (!children.length) return { added, existing };

    const now = new Date();
    const current = await this.prisma.familyChild.findMany({ where: { familyId } });
    const known = new Set(current.map((c) => childKey(c.firstName, c.dateOfBirth)));

    for (const child of children) {
      const dob = new Date(child.dateOfBirth);
      if (Number.isNaN(dob.getTime()) || dob > now) throw new BadRequestException(`Please check ${child.firstName}'s date of birth.`);
      const ageYears = (now.getTime() - dob.getTime()) / (365.25 * 24 * 3600 * 1000);
      if (ageYears >= CHILD_MAX_AGE) {
        throw new BadRequestException(`${child.firstName} is 18 or over, so they can register with their own details.`);
      }

      const k = childKey(child.firstName, dob);
      const name = child.firstName.trim();
      if (known.has(k)) {
        existing.push(name);
        continue;
      }
      await this.prisma.familyChild.create({
        data: {
          familyId,
          firstName: name,
          lastName: child.lastName.trim(),
          dateOfBirth: dob,
          gender: child.gender ?? Gender.NOT_SPECIFIED,
        },
      });
      known.add(k);
      added.push(name);
    }
    return { added, existing };
  }

  // How full the household is: the size they told us against the people
  // actually in it (adults and children). Adults invited but not yet joined
  // do not count, and a household that has not told us its size is never
  // complete, so the gift code waits until everyone is really there.
  async progress(familyId: string): Promise<{ expected: number | null; added: number; invited: number; complete: boolean }> {
    const family = await this.prisma.family.findUniqueOrThrow({
      where: { id: familyId },
      select: { expectedSize: true, _count: { select: { members: true, children: true } } },
    });
    const invited = await this.prisma.householdInvite.count({ where: { familyId, acceptedAt: null, expiresAt: { gt: new Date() } } });
    const added = family._count.members + family._count.children;
    return { expected: family.expectedSize, added, invited, complete: family.expectedSize !== null && added >= family.expectedSize };
  }

  // The welcome gift code is issued once everyone in the household has been
  // added. A code already issued is never taken back.
  async issueGiftIfComplete(familyId: string): Promise<{ giftCode: string | null; collected: boolean; remaining: number; newlyIssued: boolean }> {
    const family = await this.prisma.family.findUniqueOrThrow({ where: { id: familyId }, select: { giftCode: true, giftCollectedAt: true } });
    const p = await this.progress(familyId);
    const remaining = p.expected === null ? 0 : Math.max(0, p.expected - p.added);
    if (family.giftCode) return { giftCode: family.giftCode, collected: !!family.giftCollectedAt, remaining, newlyIssued: false };
    if (!p.complete) return { giftCode: null, collected: false, remaining, newlyIssued: false };
    return { ...(await this.ensureGiftCode(familyId)), remaining: 0, newlyIssued: true };
  }

  // One gift code per household, created the first time it is needed.
  async ensureGiftCode(familyId: string): Promise<{ giftCode: string; collected: boolean }> {
    const family = await this.prisma.family.findUniqueOrThrow({ where: { id: familyId } });
    if (family.giftCode) return { giftCode: family.giftCode, collected: !!family.giftCollectedAt };

    for (let attempt = 0; attempt < 8; attempt++) {
      const giftCode = makeGiftCode();
      try {
        await this.prisma.family.update({ where: { id: familyId }, data: { giftCode } });
        return { giftCode, collected: false };
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') continue;
        throw err;
      }
    }
    throw new Error('Could not generate a unique gift code');
  }

  // Protocol team: look a code up on Sunday.
  async findByGiftCode(code: string) {
    const family = await this.prisma.family.findUnique({
      where: { giftCode: normaliseGiftCode(code) },
      include: {
        members: { select: { id: true, firstName: true, lastName: true } },
        children: { select: { id: true, firstName: true } },
      },
    });
    if (!family) throw new NotFoundException('No family found with that gift code');
    return {
      id: family.id,
      householdName: family.householdName,
      giftCode: family.giftCode,
      giftCollectedAt: family.giftCollectedAt,
      adults: family.members.map((m) => `${m.firstName} ${m.lastName}`),
      children: family.children.map((c) => c.firstName),
    };
  }

  async markGiftCollected(familyId: string, actorPersonId: string) {
    const family = await this.prisma.family.findUnique({ where: { id: familyId } });
    if (!family?.giftCode) throw new NotFoundException('Family not found');
    if (family.giftCollectedAt) return { giftCollectedAt: family.giftCollectedAt, alreadyCollected: true };
    const updated = await this.prisma.family.update({
      where: { id: familyId },
      data: { giftCollectedAt: new Date(), giftCollectedById: actorPersonId },
    });
    await this.audit(family.parishId, 'family.gift-collected', familyId, { by: actorPersonId }, actorPersonId);
    return { giftCollectedAt: updated.giftCollectedAt, alreadyCollected: false };
  }

  // Make someone else head of household (e.g. the wife registered first and
  // the husband should be head). The old head takes the new head's place:
  // a partner swaps with them, an adult family member likewise. The new
  // head becomes the household's main contact. Recorded in the audit log.
  async transferHead(familyId: string, newHeadId: string, actorPersonId?: string) {
    const family = await this.prisma.family.findUniqueOrThrow({ where: { id: familyId }, select: { parishId: true } });
    const people = await this.prisma.person.findMany({ where: { familyId }, select: { id: true, familyRole: true, firstName: true } });
    const target = people.find((p) => p.id === newHeadId);
    if (!target) throw new BadRequestException('That person is not in this household.');
    if (target.familyRole === FamilyRole.HEAD) return;
    const oldHeads = people.filter((p) => p.familyRole === FamilyRole.HEAD).map((p) => p.id);
    const oldHeadBecomes = target.familyRole === FamilyRole.DEPENDENT ? FamilyRole.DEPENDENT : FamilyRole.SPOUSE;
    await this.prisma.$transaction([
      this.prisma.person.updateMany({ where: { id: { in: oldHeads } }, data: { familyRole: oldHeadBecomes } }),
      this.prisma.person.update({ where: { id: newHeadId }, data: { familyRole: FamilyRole.HEAD } }),
      this.prisma.family.update({ where: { id: familyId }, data: { primaryContactId: newHeadId } }),
    ]);
    await this.audit(family.parishId, 'family.head-changed', familyId, { newHead: newHeadId, previousHeads: oldHeads }, actorPersonId);
  }

  private async audit(parishId: string, action: string, familyId: string, after: Prisma.InputJsonValue, actorPersonId?: string) {
    await this.prisma.auditLog.create({
      data: { parishId, action, entityType: 'Family', entityId: familyId, afterJson: after, actorPersonId },
    });
  }
}
