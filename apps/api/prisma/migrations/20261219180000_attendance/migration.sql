-- Attendance after each meeting.
CREATE TABLE "AttendanceRecord" (
  "id" TEXT NOT NULL,
  "parishId" TEXT NOT NULL,
  "date" DATE NOT NULL,
  "service" TEXT NOT NULL,
  "men" INTEGER NOT NULL DEFAULT 0,
  "women" INTEGER NOT NULL DEFAULT 0,
  "teens" INTEGER NOT NULL DEFAULT 0,
  "children" INTEGER NOT NULL DEFAULT 0,
  "total" INTEGER NOT NULL DEFAULT 0,
  "sundaySchool" INTEGER,
  "newComers" INTEGER,
  "newConverts" INTEGER,
  "notes" TEXT,
  "enteredById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AttendanceRecord_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AttendanceRecord_parishId_date_service_key" ON "AttendanceRecord"("parishId", "date", "service");
CREATE INDEX "AttendanceRecord_parishId_date_idx" ON "AttendanceRecord"("parishId", "date");
ALTER TABLE "AttendanceRecord" ADD CONSTRAINT "AttendanceRecord_parishId_fkey" FOREIGN KEY ("parishId") REFERENCES "Parish"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Starts empty: each church enters its own weekly attendance.
