import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

// Details copied from the duplicate when the kept record has none.
const FILL = [
  'phone', 'alternativePhone', 'dateOfBirth', 'maritalStatus', 'weddingAnniversary', 'occupation', 'address', 'addressLine1',
  'postcode', 'townCity', 'country', 'nationality', 'previousChurchName', 'previousPastorName', 'previousPastorEmail',
  'emergencyContact', 'referredByPersonId', 'familyId', 'familyRole',
];

const q = (name: string) => `"${name.replace(/"/g, '""')}"`;

/**
 * Merges a duplicate person record into the one to keep: everything linked
 * to the duplicate (giving, Gift Aid, roles, groups, training, prayer,
 * messages, check-ins...) moves to the kept record, missing details are
 * filled in, the duplicate's email becomes an alternative email (sign-in
 * still works with it), and the duplicate record is deleted (or, if it has a
 * member number, which is permanent, emptied and marked as merged). Where both
 * records hold the same thing (e.g. both in the same fellowship) one is kept.
 */
@Injectable()
export class PeopleMergeService {
  constructor(private readonly prisma: PrismaService) {}

  async merge(keepId: string, duplicateId: string, actorId: string) {
    if (!keepId || !duplicateId || keepId === duplicateId) throw new BadRequestException('Choose two different records.');
    const [keep, dup] = await Promise.all([
      this.prisma.person.findUnique({ where: { id: keepId } }),
      this.prisma.person.findUnique({ where: { id: duplicateId } }),
    ]);
    if (!keep || !dup) throw new NotFoundException('Record not found.');
    if (dup.email.endsWith('@deleted.invalid') || keep.email.endsWith('@deleted.invalid')) throw new BadRequestException('That record has been removed already.');

    const moved: Record<string, number> = {};
    await this.prisma.$transaction(
      async (tx) => {
        // Every column pointing at a person: real foreign keys, plus our person-id columns without one.
        const cols = await tx.$queryRawUnsafe<{ tbl: string; col: string }[]>(`
          SELECT DISTINCT c.conrelid::regclass::text AS tbl, a.attname AS col
          FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
          WHERE c.contype = 'f' AND c.confrelid = '"Person"'::regclass
          UNION
          SELECT DISTINCT quote_ident(table_name), column_name FROM information_schema.columns
          WHERE table_schema = current_schema() AND table_name <> 'Person' AND data_type = 'text'
            AND (column_name = 'personId' OR column_name LIKE '%PersonId' OR column_name LIKE '%ById')`);

        for (const { tbl, col } of cols) {
          const table = tbl.startsWith('"') ? tbl : q(tbl);
          const column = q(col);
          await tx.$executeRawUnsafe('SAVEPOINT merge_all');
          try {
            const n = await tx.$executeRawUnsafe(`UPDATE ${table} SET ${column} = $1 WHERE ${column} = $2`, keepId, duplicateId);
            await tx.$executeRawUnsafe('RELEASE SAVEPOINT merge_all');
            if (n) moved[`${tbl}.${col}`] = n;
          } catch {
            // Both records hold the same thing somewhere: move what we can, drop the repeats.
            await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT merge_all');
            const rows = await tx.$queryRawUnsafe<{ ctid: string }[]>(`SELECT ctid::text AS ctid FROM ${table} WHERE ${column} = $1`, duplicateId);
            let n = 0;
            for (const r of rows) {
              await tx.$executeRawUnsafe('SAVEPOINT merge_row');
              try {
                await tx.$executeRawUnsafe(`UPDATE ${table} SET ${column} = $1 WHERE ctid = $2::tid`, keepId, r.ctid);
                await tx.$executeRawUnsafe('RELEASE SAVEPOINT merge_row');
                n++;
              } catch {
                await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT merge_row');
                await tx.$executeRawUnsafe(`DELETE FROM ${table} WHERE ctid = $1::tid`, r.ctid);
              }
            }
            if (n) moved[`${tbl}.${col}`] = n;
          }
        }

        // The kept record mustn't end up pointing at itself.
        await tx.$executeRawUnsafe(`UPDATE "Person" SET "referredByPersonId" = NULL WHERE "id" = $1 AND "referredByPersonId" = $1`, keepId);
        await tx.$executeRawUnsafe(`UPDATE "Person" SET "guardianPersonId" = NULL WHERE "id" = $1 AND "guardianPersonId" = $1`, keepId);

        // Fill in what the kept record is missing, and keep the duplicate's email(s).
        const fill: Record<string, unknown> = {};
        for (const f of FILL) {
          const k = (keep as Record<string, unknown>)[f];
          const d = (dup as Record<string, unknown>)[f];
          if ((k === null || k === undefined || k === '') && d !== null && d !== undefined && d !== '') fill[f] = d;
        }
        if (dup.joinedChurchAt && (!keep.joinedChurchAt || dup.joinedChurchAt < keep.joinedChurchAt)) fill.joinedChurchAt = dup.joinedChurchAt;
        if (dup.createdAt < keep.createdAt) fill.createdAt = dup.createdAt;
        const emails = [dup.email, ...(dup.alternativeEmails ?? []), ...(keep.alternativeEmails ?? [])]
          .map((e) => e.trim().toLowerCase())
          .filter((e, i, all) => e && e !== keep.email.toLowerCase() && !e.endsWith('@deleted.invalid') && all.indexOf(e) === i);

        // Member numbers are permanent (the database refuses to delete a person
        // who has one), so such a duplicate is emptied and marked as merged
        // rather than deleted; it no longer appears anywhere or signs in.
        if (dup.memberNumber) {
          await tx.person.update({
            where: { id: duplicateId },
            data: {
              firstName: 'Merged',
              lastName: `into ${keep.memberNumber ?? keep.firstName}`,
              email: `merged-${duplicateId}@deleted.invalid`,
              alternativeEmails: [], copyEmailsTo: [],
              phone: null, alternativePhone: null, address: null, addressLine1: null, postcode: null, townCity: null, country: null,
              dateOfBirth: null, occupation: null, photoUrl: null, emergencyContact: Prisma.JsonNull,
              passwordHash: null, twoFactorSecret: null, twoFactorEnabled: false, familyId: null, familyRole: null, referredByPersonId: null,
            },
          });
        } else {
          await tx.person.delete({ where: { id: duplicateId } });
        }
        await tx.person.update({ where: { id: keepId }, data: { ...(fill as Prisma.PersonUpdateInput), alternativeEmails: emails } });
        await tx.auditLog.create({
          data: {
            parishId: keep.parishId, actorPersonId: actorId, action: 'person.merge', entityType: 'Person', entityId: keepId,
            afterJson: { mergedFrom: { id: dup.id, email: dup.email, memberNumber: dup.memberNumber }, moved, filled: Object.keys(fill), alternativeEmails: emails } as Prisma.InputJsonValue,
          },
        });
      },
      { timeout: 60_000 },
    );
    return { ok: true, keptId: keepId, removed: { email: dup.email, memberNumber: dup.memberNumber }, moved };
  }
}
