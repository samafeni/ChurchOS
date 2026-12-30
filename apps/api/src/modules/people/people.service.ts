import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { isSuperAdmin } from '../../common/super-admin';
import { assignMemberNumber } from '../../common/member-number';
import { randomBytes } from 'crypto';
import { Gender, PersonStatus, LifecycleStage, Prisma, RoleName } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { PhotoStorageService } from './photo-storage.service';
import { ParishesService } from '../parishes/parishes.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ImNewDto } from './dto/im-new.dto';
import { FamilyRegistrationService } from '../families/family-registration.service';
import { householdMatchKey } from '../families/family-match';
import { STAFF_ROLES, isChurchEmail, staffDomain } from '../../common/auth/staff-roles';
import { MemberFormDto } from './dto/member-form.dto';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { AddPartnerDto, SaveMyHouseholdDto } from './dto/my-household.dto';
import { joinedChurchData, parseJoinedMonth } from './joined';
import { tidyAddress } from './address';
import { CreatePersonAdminDto, UpdatePersonAdminDto } from './dto/admin-people.dto';
import { church } from '@churchos/church-config';

export interface PublicRegistrationResult {
  firstName: string;
  status: 'REGISTERED' | 'UPDATED' | 'ALREADY_REGISTERED';
  giftCode?: string | null;
  giftAlreadyCollected?: boolean;
  // People still to add before the welcome gift code is issued.
  householdRemaining?: number;
  childrenAdded?: string[];
  childrenAlreadyRegistered?: string[];
  adultsAdded?: string[];
  adultsInvited?: string[];
}

/** Under 18 today (no date of birth: not treated as a child). */
function isUnder18(dob: Date | null | undefined): boolean {
  if (!dob) return false;
  const now = new Date();
  const t = new Date(dob);
  let age = now.getUTCFullYear() - t.getUTCFullYear();
  if (now.getUTCMonth() < t.getUTCMonth() || (now.getUTCMonth() === t.getUTCMonth() && now.getUTCDate() < t.getUTCDate())) age--;
  return age < 18;
}

@Injectable()
export class PeopleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
    private readonly notifications: NotificationsService,
    private readonly familyRegistration: FamilyRegistrationService,
    private readonly photos: PhotoStorageService,
  ) {}

  private async generateReferralCode(): Promise<string> {
    // Collision odds are astronomically low, but a retry loop costs nothing
    // and turns "astronomically low" into "impossible" for a unique column.
    for (let attempt = 0; attempt < 5; attempt++) {
      const suffix = randomBytes(4).toString('hex').toUpperCase();
      const code = `${church.codes.referralPrefix}-${suffix}`;
      const existing = await this.prisma.person.findUnique({ where: { referralCode: code } });
      if (!existing) return code;
    }
    throw new Error('Could not generate a unique referral code — this should never happen');
  }

  // The two-entry-form journey (spec §4.2), now the smart family form.
  //
  // Returns only what the person filling in the form needs to see — never
  // the stored record (an earlier version returned the whole Person row,
  // which exposed private details to anyone who typed a member's email).
  async createVisitor(dto: ImNewDto): Promise<PublicRegistrationResult> {
    const children = dto.children ?? [];
    if (children.length && !dto.guardianConfirmed) {
      throw new BadRequestException('Please confirm you are the parent or guardian of the children you are adding.');
    }

    const existing = await this.prisma.person.findUnique({
      where: { email: dto.email },
      include: { family: true },
    });

    if (existing) {
      // Returning person. Only act on their household when the address they
      // gave matches it — an email address alone is not proof of identity.
      const key =
        dto.addressLine1 ? householdMatchKey(existing.lastName, tidyAddress(dto, false).matchPostcode, dto.addressLine1) : null;
      const verified = !!key && existing.family?.matchKey === key;
      if (!verified) {
        return { firstName: dto.firstName, status: 'ALREADY_REGISTERED' };
      }
      const familyId = existing.family!.id;
      if (dto.householdSize) await this.applyHouseholdSize(familyId, dto.householdSize, false);
      const { added, existing: already } = await this.familyRegistration.addChildren(familyId, children);
      const adults = await this.addAdults(existing, familyId, dto.adults ?? []);
      const gift = await this.familyRegistration.issueGiftIfComplete(familyId);
      if (gift.newlyIssued && gift.giftCode) void this.notifications.sendFamilyWelcome(existing, gift.giftCode, false);
      return {
        firstName: existing.firstName,
        status: 'UPDATED',
        giftCode: gift.giftCode,
        giftAlreadyCollected: gift.collected,
        householdRemaining: gift.remaining,
        childrenAdded: added,
        childrenAlreadyRegistered: already,
        adultsAdded: adults.added,
        adultsInvited: adults.invited,
      };
    }

    const parishId = await this.parishes.getActiveParishId();
    const referralCode = await this.generateReferralCode();

    let referredByPersonId: string | undefined;
    let invitedBy: { firstName: string; lastName: string } | null = null;
    if (dto.referralCode) {
      const referrer = await this.prisma.person.findUnique({ where: { referralCode: dto.referralCode } });
      referredByPersonId = referrer?.id;
      if (referrer) invitedBy = { firstName: referrer.firstName, lastName: referrer.lastName };
    }

    const addr = tidyAddress(dto, false);

    const visitor = await this.prisma.person.create({
      data: {
        parishId,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        email: dto.email,
        phone: dto.phone,
        gender: dto.gender,
        maritalStatus: dto.maritalStatus,
        addressLine1: addr.addressLine1 ?? undefined,
        postcode: addr.postcode ?? undefined,
        townCity: addr.townCity,
        country: addr.country,
        address: addr.address ?? undefined,
        status: PersonStatus.VISITOR,
        lifecycleStage: LifecycleStage.VISITOR,
        referralCode,
        referredByPersonId,
        intakeNotes: {
          howHeard: dto.howHeard ?? null,
          isLocalToCarlisle: dto.isLocalToCarlisle ?? null,
          visitContext: dto.visitContext ?? null,
        },
      },
    });
    await assignMemberNumber(this.prisma, visitor.id);

    const familyId = await this.familyRegistration.placeInHousehold(visitor, { addressLine1: addr.addressLine1 ?? undefined, postcode: addr.matchPostcode || undefined });
    if (dto.householdSize) await this.applyHouseholdSize(familyId, dto.householdSize, false);
    await this.prisma.person.update({ where: { id: visitor.id }, data: { familyRole: 'HEAD' } }).catch(() => undefined);
    const { added, existing: already } = await this.familyRegistration.addChildren(familyId, children);
    const adults = await this.addAdults(visitor, familyId, dto.adults ?? []);
    const gift = await this.familyRegistration.issueGiftIfComplete(familyId);

    // Fire-and-forget: a slow or failed email never blocks the form.
    if (gift.giftCode) void this.notifications.sendFamilyWelcome(visitor, gift.giftCode, gift.collected);
    else void this.notifications.sendHouseholdPending(visitor, dto.householdSize ?? 1);
    // Leaders from Admin upwards hear about every new visitor (and who invited them).
    void this.notifications
      .alertNewVisitor({ id: visitor.id, firstName: visitor.firstName, lastName: visitor.lastName, email: visitor.email, phone: visitor.phone, howHeard: dto.howHeard ?? null, invitedBy, householdSize: dto.householdSize ?? null })
      .catch(() => undefined);

    return {
      firstName: visitor.firstName,
      status: 'REGISTERED',
      giftCode: gift.giftCode,
      giftAlreadyCollected: gift.collected,
      householdRemaining: gift.remaining,
      childrenAdded: added,
      childrenAlreadyRegistered: already,
      adultsAdded: adults.added,
      adultsInvited: adults.invited,
    };
  }

  async getRoles(personId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: { email: true } });
    const rows = await this.prisma.personRole.findMany({ where: { personId } });
    return { roles: rows.map((r) => r.role), churchAccount: isChurchEmail(person.email), staffDomain: staffDomain() };
  }

  async setRoles(personId: string, roles: RoleName[], actorPersonId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    if (roles.includes(RoleName.SUPER_ADMIN) && !isChurchEmail(person.email)) {
      throw new BadRequestException(`Super Admin can only be given to @${staffDomain()} accounts.`);
    }
    if (personId === actorPersonId && !roles.includes(RoleName.SUPER_ADMIN)) {
      throw new BadRequestException('You cannot remove your own Super Admin role.');
    }
    const before = (await this.prisma.personRole.findMany({ where: { personId } })).map((r) => r.role);
    await this.prisma.$transaction([
      this.prisma.personRole.deleteMany({ where: { personId, role: { notIn: roles } } }),
      ...roles
        .filter((r) => !before.includes(r))
        .map((role) => this.prisma.personRole.create({ data: { personId, role } })),
    ]);
    await this.prisma.auditLog.create({
      data: { parishId: person.parishId, actorPersonId, action: 'person.roles-changed', entityType: 'Person', entityId: personId, beforeJson: before, afterJson: roles },
    });
    return this.getRoles(personId);
  }

  // What the automatic follow-up has sent this person, newest first.
  async followUps(personId: string) {
    return this.prisma.followUpLog.findMany({ where: { personId }, orderBy: { sentAt: 'desc' }, take: 50, select: { key: true, summary: true, sentAt: true } });
  }

  // Pastors-only safeguarding flag (Super Admins). Not the same as
  // PastoralStatus.AT_RISK, which means at risk of drifting away.
  async getVulnerable(personId: string) {
    const flag = await this.prisma.vulnerableFlag.findUnique({
      where: { personId },
      include: { setBy: { select: { firstName: true, lastName: true } } },
    });
    return flag
      ? { isVulnerable: true, note: flag.note, since: flag.createdAt, updatedAt: flag.updatedAt, setBy: flag.setBy ? `${flag.setBy.firstName} ${flag.setBy.lastName}` : null }
      : { isVulnerable: false, note: null, since: null, updatedAt: null, setBy: null };
  }

  async setVulnerable(personId: string, dto: { isVulnerable: boolean; note?: string }, actorPersonId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: { parishId: true } });
    const note = dto.note?.trim() || null;
    if (dto.isVulnerable) {
      await this.prisma.vulnerableFlag.upsert({
        where: { personId },
        create: { personId, note, setById: actorPersonId },
        update: { note, setById: actorPersonId },
      });
    } else {
      await this.prisma.vulnerableFlag.deleteMany({ where: { personId } });
    }
    // The note itself stays out of the audit log; only that the flag changed.
    await this.prisma.auditLog.create({
      data: { parishId: person.parishId, actorPersonId, action: dto.isVulnerable ? 'person.vulnerable-set' : 'person.vulnerable-cleared', entityType: 'Person', entityId: personId },
    });
    return this.getVulnerable(personId);
  }

  async listVulnerable() {
    const flags = await this.prisma.vulnerableFlag.findMany({
      orderBy: { createdAt: 'desc' },
      include: { person: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } } },
    });
    return flags.map((f) => ({ ...f.person, note: f.note, since: f.createdAt }));
  }

  // Super Admin: a staff member lost their phone. Turns two-step sign-in
  // off for them and signs them out everywhere; they set it up again at
  // their next sign-in.
  async resetTwoFactor(personId: string, actorPersonId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    await this.prisma.person.update({ where: { id: personId }, data: { twoFactorEnabled: false, twoFactorSecret: null } });
    await this.prisma.refreshToken.updateMany({ where: { personId, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.prisma.auditLog.create({
      data: { parishId: person.parishId, actorPersonId, action: 'person.2fa-reset', entityType: 'Person', entityId: personId },
    });
    return { reset: true };
  }

  // Member-form completion (spec §4.3) — the step that actually promotes a
  // visitor to Member and assigns their member number. Certificate issuance
  // and admin approval queue come with the Certificates module (Phase 11);
  // this just does the profile + status transition half.
  async completeMemberForm(dto: MemberFormDto) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: dto.personId } });
    const parishId = person.parishId;

    await assignMemberNumber(this.prisma, dto.personId);

    return this.prisma.person.update({
      where: { id: dto.personId },
      data: {
        status: PersonStatus.MEMBER,
        lifecycleStage: LifecycleStage.MEMBER,
        dateOfBirth: new Date(dto.dateOfBirth),
        gender: dto.gender,
        nationality: dto.nationality,
        occupation: dto.occupation,
        address: dto.address,
        weddingAnniversary: dto.weddingAnniversary ? new Date(dto.weddingAnniversary) : undefined,
        maritalStatus: dto.maritalStatus,
        previousChurchName: dto.previousChurchName,
        previousPastorName: dto.previousPastorName,
        previousPastorEmail: dto.previousPastorEmail,
        previousWorkerStatus: dto.previousWorkerStatus ?? false,
        isBaptised: dto.isBaptised ?? false,
      },
    });
  }

  private omitSensitive<T extends { passwordHash?: unknown; twoFactorSecret?: unknown }>(person: T) {
    const { passwordHash: _p, twoFactorSecret: _t, ...safe } = person;
    return safe;
  }

  // "Download my data" (UK GDPR right of access, self-service). Everything
  // held about the member except pastoral notes and staff working notes,
  // which go through the church office (the download says so).
  async exportMyData(personId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({
      where: { id: personId },
      include: {
        roles: { select: { role: true, grantedAt: true } },
        family: {
          select: {
            householdName: true,
            giftCode: true,
            giftCollectedAt: true,
            members: { select: { firstName: true, lastName: true, familyRole: true } },
            children: { select: { firstName: true, lastName: true, dateOfBirth: true } },
          },
        },
        teamMemberships: { select: { isHod: true, joinedAt: true, team: { select: { name: true } } } },
        enrollments: { include: { course: { select: { name: true } } } },
        certificates: true,
        prayerRequests: true,
        testimonies: true,
        donations: true,
        giftAidDeclarations: true,
        eventRsvps: { include: { event: { select: { title: true, startsAt: true } } } },
        appointments: true,
        notifications: true,
        emailLogs: { select: { templateKey: true, subject: true, status: true, createdAt: true } },
        smsLogs: true,
        feedback: true,
        sermonReactions: { include: { sermon: { select: { title: true } } } },
        sermonComments: { include: { sermon: { select: { title: true } } } },
        sermonFavorites: { include: { sermon: { select: { title: true } } } },
        sermonProgress: { include: { sermon: { select: { title: true } } } },
        loginHistory: { select: { successful: true, ipAddress: true, userAgent: true, createdAt: true }, orderBy: { createdAt: 'desc' } },
        referralMilestones: true,
      },
    });
    const { passwordHash: _p, twoFactorSecret: _t, ...data } = person;
    await this.prisma.auditLog.create({
      data: { parishId: person.parishId, actorPersonId: personId, action: 'person.data-exported', entityType: 'Person', entityId: personId },
    });
    return {
      about:
        `Your personal data held by ${church.name} (registered charity ${church.charityNumber}). Pastoral care notes are not included here; to request them, contact the church office at ${church.email}.`,
      exportedAt: new Date().toISOString(),
      ...data,
    };
  }

  async findMe(personId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    return { ...this.omitSensitive(person), photoUploads: this.photos.enabled, photoAdultsOnly: person.isMinor || isUnder18(person.dateOfBirth) };
  }

  /** Member uploads (or replaces) their own profile photo. Not for under-18s. */
  async setMyPhoto(personId: string, dataUrl: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: { id: true, dateOfBirth: true, isMinor: true, photoUrl: true } });
    if (person.isMinor || isUnder18(person.dateOfBirth)) throw new ForbiddenException('Profile photos are for members aged 18 and over.');
    const value = await this.photos.save(person.id, dataUrl);
    await this.prisma.person.update({ where: { id: person.id }, data: { photoUrl: value } });
    await this.photos.remove(person.photoUrl);
    return { id: person.id, photoUrl: value };
  }

  /** Removes a profile photo: the member's own, or any (admins, e.g. an unsuitable one). */
  async removePhoto(personId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: { id: true, photoUrl: true } });
    await this.prisma.person.update({ where: { id: person.id }, data: { photoUrl: null } });
    await this.photos.remove(person.photoUrl);
    return { id: person.id, photoUrl: null };
  }

  // "My household" on the member profile. Shows the household the member
  // belongs to (first names and roles only) and what they still need to
  // complete for the family tree and birthday/anniversary greetings.
  async getMyHousehold(personId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({
      where: { id: personId },
      include: {
        family: {
          include: {
            members: {
              select: { id: true, firstName: true, lastName: true, familyRole: true, email: true, phone: true, dateOfBirth: true, photoUrl: true, passwordHash: true },
              orderBy: { createdAt: 'asc' },
            },
            children: { select: { id: true, firstName: true, lastName: true, dateOfBirth: true, gender: true, maritalStatus: true }, orderBy: { dateOfBirth: 'asc' } },
          },
        },
      },
    });
    const family = person.family;
    const invites = family
      ? await this.prisma.householdInvite.findMany({
          where: { familyId: family.id, acceptedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { createdAt: 'desc' },
          include: { to: { select: { firstName: true, lastName: true } } },
        })
      : [];
    const progress = family ? await this.familyRegistration.progress(family.id) : null;
    return {
      addressLine1: person.addressLine1,
      postcode: person.postcode,
      townCity: person.townCity,
      country: person.country,
      pendingPartnerInvite: invites[0] ? `${invites[0].to.firstName} ${invites[0].to.lastName}` : null,
      hasDateOfBirth: !!person.dateOfBirth,
      dateOfBirth: person.dateOfBirth,
      maritalStatus: person.maritalStatus,
      weddingAnniversary: person.weddingAnniversary,
      household: family
        ? {
            householdName: family.householdName,
            // Hidden until the household is complete (or already redeemed).
            giftCode: family.giftCode && (progress!.complete || family.giftCollectedAt) ? family.giftCode : null,
            giftCollected: !!family.giftCollectedAt,
            gaps: progress!.gaps,
            giftCollectedAt: family.giftCollectedAt,
            expectedSize: progress!.expected,
            addedCount: progress!.added,
            invitedCount: progress!.invited,
            complete: progress!.complete,
            members: family.members.map((m) => ({
              id: m.id,
              firstName: m.firstName,
              lastName: m.lastName,
              role: m.familyRole,
              isYou: m.id === person.id,
              email: m.email,
              phone: m.phone,
              dateOfBirth: m.id === person.id ? m.dateOfBirth : null,
              hasDateOfBirth: !!m.dateOfBirth,
              photoUrl: m.photoUrl,
              hasAccount: !!m.passwordHash,
            })),
            invited: invites.map((i) => ({ firstName: i.to.firstName, lastName: i.to.lastName })),
            children: family.children,
          }
        : null,
    };
  }

  // "How many people live in your household, including you?"
  async setHouseholdSize(personId: string, size: number) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: { familyId: true } });
    if (!person.familyId) throw new BadRequestException('Please save your address first.');
    await this.applyHouseholdSize(person.familyId, size);
    await this.afterHouseholdChange(personId, person.familyId);
    return this.getMyHousehold(personId);
  }

  async updateChild(personId: string, childId: string, dto: { firstName?: string; lastName?: string; dateOfBirth?: string; gender?: Gender; maritalStatus?: string }) {
    await this.ownChild(personId, childId);
    const before = await this.prisma.familyChild.findUniqueOrThrow({ where: { id: childId }, select: { gender: true, maritalStatus: true } });
    // Parents fill a missing value; changing one already set goes through a Super Admin.
    if (dto.gender && before.gender !== 'NOT_SPECIFIED' && dto.gender !== before.gender) throw new ForbiddenException('Please ask the church office to change this.');
    if (dto.maritalStatus && before.maritalStatus && dto.maritalStatus !== before.maritalStatus) throw new ForbiddenException('Please ask the church office to change this.');
    let dateOfBirth: Date | undefined;
    if (dto.dateOfBirth) {
      dateOfBirth = new Date(dto.dateOfBirth);
      const age = (Date.now() - dateOfBirth.getTime()) / (365.25 * 86_400_000);
      if (Number.isNaN(age) || age < 0) throw new BadRequestException('Please check the date of birth.');
      if (age >= 18) throw new BadRequestException('Over 18s are added as adults, with their own email.');
    }
    await this.prisma.familyChild.update({
      where: { id: childId },
      data: { firstName: dto.firstName?.trim() || undefined, lastName: dto.lastName?.trim() || undefined, dateOfBirth, gender: dto.gender, maritalStatus: dto.maritalStatus },
    });
    return this.getMyHousehold(personId);
  }

  async removeChild(personId: string, childId: string) {
    await this.ownChild(personId, childId);
    await this.prisma.familyChild.delete({ where: { id: childId } });
    return this.getMyHousehold(personId);
  }

  // Fix an adult added by mistake or with a typo. Only for adults who have
  // not set up their own account: once they have, they keep their own details.
  async updateHouseholdMember(personId: string, memberId: string, dto: { firstName?: string; lastName?: string; email?: string; phone?: string; dateOfBirth?: string }) {
    const m = await this.ownMember(personId, memberId);
    if (m.passwordHash) throw new BadRequestException(`${m.firstName} has their own account, so only they can change their details.`);
    const dob = dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined;
    if (dob && (Number.isNaN(dob.getTime()) || dob > new Date())) throw new BadRequestException('Please check their date of birth.');
    try {
      await this.prisma.person.update({
        where: { id: memberId },
        data: {
          firstName: dto.firstName?.trim() || undefined,
          lastName: dto.lastName?.trim() || undefined,
          email: dto.email?.trim() ? dto.email.trim().toLowerCase() : undefined,
          phone: dto.phone?.trim() || undefined,
          dateOfBirth: dob,
        },
      });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') throw new BadRequestException('Someone else already uses that email.');
      throw err;
    }
    const meFam = await this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: { familyId: true } });
    if (meFam.familyId) await this.afterHouseholdChange(personId, meFam.familyId);
    return this.getMyHousehold(personId);
  }

  // Take someone out of the household (they stay on the church's records).
  async removeHouseholdMember(personId: string, memberId: string) {
    await this.ownMember(personId, memberId);
    await this.prisma.person.update({ where: { id: memberId }, data: { familyId: null, familyRole: null } });
    return this.getMyHousehold(personId);
  }

  // The head of household (or anyone, if the household has no head) can make
  // another adult in it the head. Otherwise the church office can.
  async makeHouseholdHead(personId: string, memberId: string) {
    await this.ownMember(personId, memberId);
    const me = await this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: { familyId: true, familyRole: true } });
    const hasHead = await this.prisma.person.count({ where: { familyId: me.familyId!, familyRole: 'HEAD' } });
    if (me.familyRole !== 'HEAD' && hasHead > 0) {
      throw new BadRequestException('Only the head of household can change this. Please ask them, or the church office.');
    }
    await this.familyRegistration.transferHead(me.familyId!, memberId, personId);
    return this.getMyHousehold(personId);
  }

  private async ownMember(personId: string, memberId: string) {
    if (personId === memberId) throw new BadRequestException('You cannot remove yourself here.');
    const [me, m] = await Promise.all([
      this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: { familyId: true } }),
      this.prisma.person.findUnique({ where: { id: memberId }, select: { familyId: true, firstName: true, passwordHash: true } }),
    ]);
    if (!m || !me.familyId || m.familyId !== me.familyId) throw new BadRequestException('That person is not in your household.');
    return m;
  }

  private async ownChild(personId: string, childId: string) {
    const [person, child] = await Promise.all([
      this.prisma.person.findUniqueOrThrow({ where: { id: personId }, select: { familyId: true } }),
      this.prisma.familyChild.findUnique({ where: { id: childId }, select: { familyId: true } }),
    ]);
    if (!child || !person.familyId || child.familyId !== person.familyId) throw new BadRequestException('That child is not in your household.');
  }

  // Members can make their household bigger but not smaller: dropping from
  // 4 to 1 would otherwise release the welcome gift code early. The church
  // office can correct the size from the admin household page.
  // On sign-up forms a smaller number from another family member is simply
  // ignored rather than stopping their registration.
  private async applyHouseholdSize(familyId: string, size: number, strict = true) {
    const family = await this.prisma.family.findUniqueOrThrow({ where: { id: familyId }, select: { expectedSize: true, giftCode: true } });
    if (family.expectedSize !== null && size < family.expectedSize && !family.giftCode) {
      if (!strict) return;
      throw new BadRequestException('To make your household smaller, please ask the church office to change it for you.');
    }
    await this.prisma.family.update({ where: { id: familyId }, data: { expectedSize: size } });
  }

  // After the household changes: issue the gift code if everyone is now
  // added, and email it to the person who completed it.
  private async afterHouseholdChange(personId: string, familyId: string) {
    const gift = await this.familyRegistration.issueGiftIfComplete(familyId);
    if (gift.newlyIssued && gift.giftCode) {
      const me = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
      void this.notifications.sendFamilyWelcome(me, gift.giftCode, false);
    }
  }

  // Adults added on the I'm New form: someone new is added straight away
  // and told by email; someone who already has an account is invited and
  // only joins if they agree.
  private async addAdults(
    me: { id: string; parishId: string; firstName: string; lastName: string; email: string | null; addressLine1: string | null; postcode: string | null; townCity: string | null; country: string | null; address: string | null },
    familyId: string,
    adults: { firstName: string; lastName: string; email: string; phone: string; relationship: 'PARTNER' | 'OTHER' }[],
  ) {
    const added: string[] = [];
    const invited: string[] = [];
    for (const a of adults) {
      const r = await this.addAdultToFamily(me, familyId, a);
      if (r === 'ADDED') added.push(a.firstName.trim());
      if (r === 'INVITED') invited.push(a.firstName.trim());
    }
    return { added, invited };
  }

  private async addAdultToFamily(
    me: { id: string; parishId: string; firstName: string; lastName: string; email: string | null; addressLine1: string | null; postcode: string | null; townCity: string | null; country: string | null; address: string | null },
    familyId: string,
    a: { firstName: string; lastName: string; email: string; phone: string; dateOfBirth?: string; relationship?: 'PARTNER' | 'OTHER'; gender?: Gender; maritalStatus?: string },
  ): Promise<'ADDED' | 'INVITED' | 'ALREADY'> {
    const email = a.email.trim().toLowerCase();
    if (email === me.email?.toLowerCase()) throw new BadRequestException("That's your own email address. Please use theirs.");
    const role = a.relationship === 'OTHER' ? 'DEPENDENT' : 'SPOUSE';
    const inviterName = `${me.firstName} ${me.lastName}`;

    const existing = await this.prisma.person.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    if (existing?.familyId === familyId) {
      if (existing.familyRole !== role) await this.prisma.person.update({ where: { id: existing.id }, data: { familyRole: role } });
      return 'ALREADY';
    }
    if (existing) {
      const token = randomBytes(24).toString('base64url');
      await this.prisma.householdInvite.create({
        data: { token, familyId, fromId: me.id, toId: existing.id, expiresAt: new Date(Date.now() + 14 * 86_400_000) },
      });
      await this.notifications.sendPartnerInvite(existing, inviterName, token);
      return 'INVITED';
    }
    const adult = await this.prisma.person.create({
      data: {
        parishId: me.parishId,
        firstName: a.firstName.trim(),
        lastName: a.lastName.trim(),
        email,
        phone: a.phone,
        dateOfBirth: a.dateOfBirth ? new Date(a.dateOfBirth) : undefined,
        ...(a.gender ? { gender: a.gender } : {}),
        ...(a.maritalStatus ? { maritalStatus: a.maritalStatus } : {}),
        addressLine1: me.addressLine1,
        postcode: me.postcode,
        townCity: me.townCity,
        country: me.country,
        address: me.address,
        familyId,
        familyRole: role,
        referralCode: `${church.codes.referralPrefix}-${randomBytes(4).toString('hex').toUpperCase()}`,
        intakeNotes: { source: 'added-by-household', addedBy: me.id, relationship: a.relationship ?? 'PARTNER' },
      },
    });
    await assignMemberNumber(this.prisma, adult.id);
    await this.prisma.auditLog.create({
      data: { parishId: me.parishId, actorPersonId: me.id, action: 'family.adult-added', entityType: 'Family', entityId: familyId, afterJson: { personId: adult.id, role } },
    });
    await this.notifications.sendPartnerAdded(adult, inviterName);
    return 'ADDED';
  }

  async saveMyHousehold(personId: string, dto: SaveMyHouseholdDto) {
    const children = dto.children ?? [];
    if (children.length && !dto.guardianConfirmed) {
      throw new BadRequestException('Please confirm you are the parent or guardian of the children you are adding.');
    }
    const person = await this.prisma.person.findUniqueOrThrow({
      where: { id: personId },
      include: { family: { include: { _count: { select: { members: true, children: true } } } } },
    });

    const addr = tidyAddress(dto, true);
    const addressLine1 = addr.addressLine1!;
    const postcode = addr.postcode ?? '';
    const key = householdMatchKey(person.lastName, addr.matchPostcode, addressLine1);

    await this.prisma.person.update({
      where: { id: personId },
      data: {
        addressLine1,
        postcode: addr.postcode,
        townCity: addr.townCity,
        country: addr.country,
        // One address: the household address is the person's address.
        address: addr.address,
        ...(dto.dateOfBirth ? { dateOfBirth: new Date(dto.dateOfBirth) } : {}),
        ...(dto.maritalStatus ? { maritalStatus: dto.maritalStatus } : {}),
        ...(dto.weddingAnniversary !== undefined ? { weddingAnniversary: dto.weddingAnniversary ? new Date(dto.weddingAnniversary) : null } : {}),
      },
    });

    // A household of one with no children and no address yet (e.g. made
    // from "create account") is re-placed so it can join the matching
    // family. Established households keep their members; they only gain
    // the address key if they had none.
    let familyId = person.familyId;
    const fam = person.family;
    if (fam && !fam.matchKey) {
      const lonely = fam._count.members <= 1 && fam._count.children === 0;
      const match = await this.prisma.family.findFirst({ where: { parishId: person.parishId, matchKey: key, NOT: { id: fam.id } } });
      if (lonely && match) {
        await this.prisma.person.update({ where: { id: personId }, data: { familyId: match.id, familyRole: null } });
        await this.prisma.family.delete({ where: { id: fam.id } }); // now empty
        familyId = match.id;
      } else {
        await this.prisma.family.update({ where: { id: fam.id }, data: { matchKey: key } });
      }
    }
    if (!familyId) {
      familyId = await this.familyRegistration.placeInHousehold(
        { id: person.id, parishId: person.parishId, lastName: person.lastName, familyId: null },
        { addressLine1, postcode: addr.matchPostcode },
      );
    }

    if (dto.householdSize) await this.applyHouseholdSize(familyId, dto.householdSize);
    const { added, existing } = await this.familyRegistration.addChildren(familyId, children);
    await this.afterHouseholdChange(personId, familyId);
    return { childrenAdded: added, childrenAlreadyRegistered: existing, ...(await this.getMyHousehold(personId)) };
  }

  // "Add your partner". A partner with no account yet is added straight to
  // the household and told by email. A partner who already has an account
  // gets an invitation and only joins once they agree.
  async addPartner(personId: string, dto: AddPartnerDto) {
    const me = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    if (!me.familyId) throw new BadRequestException('Please save your address first, then add your household.');
    if (!me.familyRole) await this.prisma.person.update({ where: { id: me.id }, data: { familyRole: 'HEAD' } });
    const result = await this.addAdultToFamily(me, me.familyId, dto);
    await this.afterHouseholdChange(personId, me.familyId);
    return { result, ...(await this.getMyHousehold(personId)) };
  }

  // The partner clicked the link in their invitation email.
  async joinHousehold(token: string) {
    const invite = await this.prisma.householdInvite.findUnique({
      where: { token },
      include: { to: { include: { family: { include: { _count: { select: { members: true, children: true } } } } } }, from: { select: { firstName: true } } },
    });
    if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
      throw new BadRequestException('This link has expired or has already been used. Ask your partner to send a new one.');
    }
    const partner = invite.to;
    const oldFamily = partner.family;
    await this.prisma.person.update({ where: { id: partner.id }, data: { familyId: invite.familyId, familyRole: 'SPOUSE' } });
    // Their old household goes only if nobody else is left in it.
    if (oldFamily && oldFamily.id !== invite.familyId && oldFamily._count.members <= 1 && oldFamily._count.children === 0) {
      await this.prisma.family.delete({ where: { id: oldFamily.id } });
    }
    await this.prisma.householdInvite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } });
    await this.prisma.auditLog.create({
      data: { parishId: partner.parishId, actorPersonId: partner.id, action: 'family.partner-joined', entityType: 'Family', entityId: invite.familyId },
    });
    return { joined: true, partnerFirstName: invite.from.firstName };
  }

  // Free-edit fields only (§10.3) — firstName/lastName/email/dateOfBirth
  // require admin approval and simply aren't part of this DTO, so there's
  // nothing to silently ignore. A real approval-QUEUE for those (the member
  // requests a change, an admin reviews it) reuses the ApprovalQueue
  // pattern from ADR-010 and belongs with the rest of that admin tooling in
  // Phase 11 — until then, those changes go through Contact instead.
  async updateMe(personId: string, dto: UpdateMyProfileDto) {
    const before = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    const dob = dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined;
    if (dob && (Number.isNaN(dob.getTime()) || dob > new Date())) throw new BadRequestException('Please check your date of birth.');
    // Name, date of birth and phone are required for every adult.
    if (!dob && !before.dateOfBirth) throw new BadRequestException('Please add your date of birth.');
    if (!(dto.phone ?? before.phone)?.trim()) throw new BadRequestException('Please add your phone number.');
    // Male/Female and marital status are required for everyone.
    if (!dto.gender && before.gender === 'NOT_SPECIFIED') throw new BadRequestException('Please choose male or female.');
    if (!dto.maritalStatus && !before.maritalStatus) throw new BadRequestException('Please choose your marital status.');
    const joined = dto.joinedChurchOn ? parseJoinedMonth(dto.joinedChurchOn) : null;
    if (dto.joinedChurchOn && !joined) throw new BadRequestException('Please check the month you joined.');
    const person = await this.prisma.person.update({
      where: { id: personId },
      data: {
        ...(joined ? joinedChurchData(joined, before) : {}),
        firstName: dto.firstName?.trim() || undefined,
        lastName: dto.lastName?.trim() || undefined,
        dateOfBirth: dob,
        gender: dto.gender,
        maritalStatus: dto.maritalStatus,
        phone: dto.phone,
        alternativePhone: dto.alternativePhone,
        address: dto.address,
        occupation: dto.occupation,
        inChurchDirectory: dto.inChurchDirectory,
        emergencyContact: dto.emergencyContact,
      },
    });

    // Keep a record of changes to identity details.
    const changed: Record<string, [unknown, unknown]> = {};
    if (person.firstName !== before.firstName) changed.firstName = [before.firstName, person.firstName];
    if (person.lastName !== before.lastName) changed.lastName = [before.lastName, person.lastName];
    if (person.dateOfBirth?.getTime() !== before.dateOfBirth?.getTime()) changed.dateOfBirth = [before.dateOfBirth, person.dateOfBirth];
    if (Object.keys(changed).length) {
      await this.prisma.auditLog.create({
        data: {
          parishId: person.parishId,
          actorPersonId: personId,
          action: 'person.self-updated',
          entityType: 'Person',
          entityId: personId,
          beforeJson: Object.fromEntries(Object.entries(changed).map(([k, v]) => [k, v[0] as never])),
          afterJson: Object.fromEntries(Object.entries(changed).map(([k, v]) => [k, v[1] as never])),
        },
      });
    }
    if (person.familyId) await this.afterHouseholdChange(personId, person.familyId);
    return this.omitSensitive(person);
  }

  // §11.3 — table + card view, filters, global search by name/email/phone/
  // member/volunteer number. Legacy CSV bulk import and full duplicate
  // detection (§4.6/§11.3) aren't built in this bundle — flagged as a known
  // gap, not silently skipped.
  async findAllAdmin(params: {
    page?: number;
    limit?: number;
    q?: string;
    status?: string;
    pastoralStatus?: string;
    teamId?: string;
    missing?: boolean;
  }) {
    const page = params.page ?? 1;
    const limit = Math.min(params.limit ?? 25, 100);

    const where: Prisma.PersonWhereInput = {
      // Deleted people stay as anonymised records (so giving totals still add
      // up) but don't belong in the people list.
      NOT: { email: { endsWith: '@deleted.invalid' } },
      ...(params.status ? { status: params.status as PersonStatus } : {}),
      ...(params.pastoralStatus ? { pastoralStatus: params.pastoralStatus as never } : {}),
      ...(params.teamId ? { teamMemberships: { some: { teamId: params.teamId } } } : {}),
      ...(params.missing ? { AND: [{ OR: [{ gender: 'NOT_SPECIFIED' }, { maritalStatus: null }] }] } : {}),
      ...(params.q
        ? {
            OR: [
              { firstName: { contains: params.q, mode: 'insensitive' } },
              { lastName: { contains: params.q, mode: 'insensitive' } },
              { email: { contains: params.q, mode: 'insensitive' } },
              { phone: { contains: params.q, mode: 'insensitive' } },
              { memberNumber: { contains: params.q, mode: 'insensitive' } },
              { volunteerNumber: { contains: params.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.person.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.person.count({ where }),
    ]);

    return { data: data.map((p) => this.omitSensitive(p)), page, limit, total };
  }

  /** Inboxes (up to 3) that get a copy of every email sent to this person. */
  async setEmailCopies(id: string, input: unknown, actorId: string) {
    const emails = [...new Set((Array.isArray(input) ? input : []).map((e) => String(e).trim().toLowerCase()).filter(Boolean))].slice(0, 3);
    const bad = emails.find((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
    if (bad) throw new BadRequestException(`"${bad}" is not an email address.`);
    const before = await this.prisma.person.findUniqueOrThrow({ where: { id }, select: { copyEmailsTo: true, parishId: true } });
    const p = await this.prisma.person.update({ where: { id }, data: { copyEmailsTo: emails }, select: { copyEmailsTo: true } });
    await this.prisma.auditLog
      .create({ data: { parishId: before.parishId, actorPersonId: actorId, action: 'person.emailCopies', entityType: 'Person', entityId: id, beforeJson: { copyEmailsTo: before.copyEmailsTo }, afterJson: { copyEmailsTo: emails } } })
      .catch(() => undefined);
    return p;
  }

  async findByIdAdmin(id: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id } });
    // hasPhoto lets an admin take down a photo even where they may not see it.
    return { ...this.omitSensitive(person), hasPhoto: !!person.photoUrl };
  }

  async createByAdmin(dto: CreatePersonAdminDto) {
    const parishId = await this.parishes.getActiveParishId();
    const referralCode = await this.generateReferralCode();

    const person = await this.prisma.person.create({
      data: {
        parishId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        phone: dto.phone,
        gender: dto.gender,
        maritalStatus: dto.maritalStatus,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
        status: PersonStatus.MEMBER,
        lifecycleStage: LifecycleStage.MEMBER,
        referralCode,
      },
    });
    await assignMemberNumber(this.prisma, person.id);
    // "Auto-sends welcome email on creation" (§11.3) is Phase 13 (n8n/SMTP),
    // not built here.
    return this.omitSensitive(person);
  }

  // Gender and marital status decide fellowship placement, so only a Super
  // Admin may change them once set (church decision 22/12/2026).
  async updateByIdAdmin(id: string, dto: UpdatePersonAdminDto, actorId?: string) {
    const before = await this.prisma.person.findUniqueOrThrow({ where: { id }, select: { gender: true, maritalStatus: true } });
    const changesSex = dto.gender !== undefined && dto.gender !== before.gender;
    const changesMarital = dto.maritalStatus !== undefined && dto.maritalStatus !== before.maritalStatus;
    if ((changesSex || changesMarital) && !(await isSuperAdmin(this.prisma, actorId))) {
      throw new ForbiddenException('Only a Super Admin can change gender or marital status.');
    }
    const person = await this.prisma.person.update({
      where: { id },
      data: {
        ...dto,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
      },
    });
    return this.omitSensitive(person);
  }

  // GDPR right-to-erasure (§14.2) — anonymises rather than deletes, so
  // history/relations stay consistent.
  // Delete (anonymise) a person: personal details wiped, all access removed
  // and every signed-in session ended. Giving records stay for the accounts.
  async anonymizeAdmin(id: string) {
    const anonymizedEmail = `anonymized-${id}@deleted.invalid`;
    const [, , person] = await this.prisma.$transaction([
      this.prisma.personRole.deleteMany({ where: { personId: id } }),
      this.prisma.refreshToken.deleteMany({ where: { personId: id } }),
      this.prisma.person.update({
        where: { id },
        data: {
          firstName: 'Anonymized',
          lastName: 'Member',
          email: anonymizedEmail,
          phone: null,
          alternativePhone: null,
          address: null,
          addressLine1: null,
          postcode: null,
          townCity: null,
          country: null,
          dateOfBirth: null,
          occupation: null,
          photoUrl: null,
          emergencyContact: Prisma.JsonNull,
          passwordHash: null,
          twoFactorSecret: null,
          twoFactorEnabled: false,
          familyId: null,
          familyRole: null,
        },
      }),
    ]);
    return person;
  }

  async listPastoralNotes(personId: string) {
    return this.prisma.pastoralNote.findMany({
      where: { personId },
      orderBy: { createdAt: 'desc' },
      include: { author: { select: { firstName: true, lastName: true } } },
    });
  }

  async addPastoralNote(personId: string, authorPersonId: string, content: string) {
    return this.prisma.pastoralNote.create({ data: { personId, authorPersonId, content } });
  }

  // Populated once other admin actions actually write AuditLog entries — no
  // module does that yet (would need a cross-cutting interceptor, a
  // reasonable follow-up rather than part of standing up the People
  // section itself). Returns an honestly empty list until then.
  async listActivityLog(personId: string) {
    return this.prisma.auditLog.findMany({
      where: { entityType: 'Person', entityId: personId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Lean contact-info lookup for Communications broadcasts (ADR-009 — the
  // Communications module resolves recipients through this rather than
  // querying the Person table directly). `segment` is a deliberately small
  // filter (status/pastoralStatus), not a full query builder.
  async findLeanForBroadcast(params: {
    personIds?: string[];
    status?: PersonStatus;
    pastoralStatus?: string;
  }) {
    const where: Prisma.PersonWhereInput = params.personIds
      ? { id: { in: params.personIds } }
      : {
          ...(params.status ? { status: params.status } : {}),
          ...(params.pastoralStatus ? { pastoralStatus: params.pastoralStatus as never } : {}),
        };

    return this.prisma.person.findMany({
      where,
      select: { id: true, firstName: true, lastName: true, email: true, phone: true, notificationPreferences: true },
    });
  }
}
