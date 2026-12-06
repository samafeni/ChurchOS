-- A member number, once given, is permanent: it can never be changed,
-- cleared or given to anyone else (also after the person is deleted).
CREATE OR REPLACE FUNCTION person_member_number_locked() RETURNS trigger AS $$
BEGIN
  IF OLD."memberNumber" IS NOT NULL AND NEW."memberNumber" IS DISTINCT FROM OLD."memberNumber" THEN
    RAISE EXCEPTION 'Member number % is permanent and cannot be changed', OLD."memberNumber";
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS person_member_number_locked ON "Person";
CREATE TRIGGER person_member_number_locked
  BEFORE UPDATE OF "memberNumber" ON "Person"
  FOR EACH ROW EXECUTE FUNCTION person_member_number_locked();

-- The number counter only ever moves forward, so numbers are never reused.
CREATE OR REPLACE FUNCTION number_sequence_forward_only() RETURNS trigger AS $$
BEGIN
  IF NEW."nextValue" < OLD."nextValue" THEN
    RAISE EXCEPTION 'Number sequences can only move forward';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS number_sequence_forward_only ON "NumberSequence";
CREATE TRIGGER number_sequence_forward_only
  BEFORE UPDATE OF "nextValue" ON "NumberSequence"
  FOR EACH ROW EXECUTE FUNCTION number_sequence_forward_only();

-- Members who are deleted keep their number on the anonymised record, and
-- people rows are never hard-deleted, so a number can't be freed up that way.
CREATE OR REPLACE FUNCTION person_with_number_not_deleted() RETURNS trigger AS $$
BEGIN
  IF OLD."memberNumber" IS NOT NULL THEN
    RAISE EXCEPTION 'Person % has member number % and cannot be removed', OLD.id, OLD."memberNumber";
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS person_with_number_not_deleted ON "Person";
CREATE TRIGGER person_with_number_not_deleted
  BEFORE DELETE ON "Person"
  FOR EACH ROW EXECUTE FUNCTION person_with_number_not_deleted();
