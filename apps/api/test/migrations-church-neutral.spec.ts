// Every church's database runs the same migrations (Carlisle on main,
// Limelight on its own branch). So a migration may change the structure of
// the database, never put one church's people, events, sermons or wording
// into it: that belongs in packages/church-config, prisma/seed.ts or the
// admin screens. The migrations below were written for church 1 before
// there was a second church; they stay as they are (they have already run).
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const DIR = join(__dirname, '../prisma/migrations');

const WRITTEN_BEFORE_SECOND_CHURCH = new Set([
  '20260717204318_init',
  '20260718073714_phase9_intake_giftaid_feedback',
  '20260718095708_phase10_notification_prefs_emergency_contact',
  '20261202190000_two_sunday_services',
  '20261202210000_smart_family_registration',
  '20261202220000_church_staff_access',
  '20261202223000_lead_pastors_super_admin',
  '20261203103000_finance_and_super_admins',
  '20261203110000_staff_two_factor_switch',
  '20261203113000_daily_greetings',
  '20261203140000_appointment_booking',
  '20261203170000_youtube_sermon_archive',
  '20261203180000_monthly_events',
  '20261203190000_crossover_service',
  '20261205090000_full_church_name',
  '20261205091000_vulnerable_flag',
  '20261205100000_household_partner',
  '20261205120000_follow_up',
  '20261205140000_bank_giving_gift_aid_xero',
  '20261205170000_household_size_joined',
  '20261205180000_international_address',
  '20261206180000_pastors_assistant',
  '20261206220000_member_numbers_locked',
  '20261207100000_assistant_contact',
  '20261209100000_gift_needs_full_household',
  '20261209110000_reset_gift_test_household',
]);

// Names, places and addresses of any church, and inserts of church data.
const CHURCH_WORDS = /carlisle|botcherby|afeni|limelight|midland street|oyewo|rccgtlc|@rccg[a-z]*\.org/i;
const CHURCH_DATA = /insert\s+into\s+"(Person|PersonRole|Event|Sermon|Speaker|CommunicationTemplate|Parish|ParishSettings)"/i;

const migrations = readdirSync(DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

describe('migrations stay church-neutral', () => {
  it('still sees the migrations folder', () => {
    expect(migrations.length).toBeGreaterThanOrEqual(WRITTEN_BEFORE_SECOND_CHURCH.size);
  });

  const newer = migrations.filter((m) => !WRITTEN_BEFORE_SECOND_CHURCH.has(m));
  it.each(newer.length ? newer : ['(none yet)'])('%s holds no church data', (name) => {
    if (name === '(none yet)') return;
    const sql = readFileSync(join(DIR, name, 'migration.sql'), 'utf8');
    expect(sql).not.toMatch(CHURCH_WORDS);
    expect(sql).not.toMatch(CHURCH_DATA);
  });

  it('catches a migration that would add one church\'s people to every church', () => {
    const bad = `INSERT INTO "PersonRole" ("personId","role") SELECT id, 'SUPER_ADMIN' FROM "Person" WHERE email = 'x@rccgcarlisle.org';`;
    expect(CHURCH_WORDS.test(bad) || CHURCH_DATA.test(bad)).toBe(true);
    expect(CHURCH_WORDS.test('ALTER TABLE "Person" ADD COLUMN "nickname" TEXT;')).toBe(false);
  });
});
