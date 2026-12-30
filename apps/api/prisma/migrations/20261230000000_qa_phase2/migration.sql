-- QA phase 2: running order, congregation feedback and monthly department scorecards.
ALTER TABLE "QaService" ADD COLUMN "endedAt" TIMESTAMP(3);

CREATE TABLE "QaProgrammeItem" (
  "id" TEXT NOT NULL,
  "parishId" TEXT NOT NULL,
  "kind" "QaServiceKind" NOT NULL,
  "label" TEXT NOT NULL,
  "minutes" INTEGER NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "QaProgrammeItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "QaProgrammeItem_parishId_kind_idx" ON "QaProgrammeItem"("parishId", "kind");

CREATE TABLE "QaSegment" (
  "id" TEXT NOT NULL,
  "serviceId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "plannedMinutes" INTEGER NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "startedAt" TIMESTAMP(3),
  "startedById" TEXT,
  CONSTRAINT "QaSegment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QaSegment_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "QaService"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "QaSegment_serviceId_idx" ON "QaSegment"("serviceId");

CREATE TABLE "QaFeedback" (
  "id" TEXT NOT NULL,
  "serviceId" TEXT NOT NULL,
  "personId" TEXT,
  "welcome" INTEGER,
  "worship" INTEGER,
  "sound" INTEGER,
  "cleanliness" INTEGER,
  "timing" INTEGER,
  "comment" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QaFeedback_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QaFeedback_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "QaService"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "QaFeedback_serviceId_idx" ON "QaFeedback"("serviceId");

CREATE TABLE "QaScorecard" (
  "id" TEXT NOT NULL,
  "parishId" TEXT NOT NULL,
  "teamId" TEXT NOT NULL,
  "month" TEXT NOT NULL,
  "overrides" JSONB,
  "comment" TEXT,
  "hodResponse" TEXT,
  "publishedAt" TIMESTAMP(3),
  "publishedById" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "QaScorecard_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "QaScorecard_teamId_month_key" ON "QaScorecard"("teamId", "month");

-- The usual running order (QA officers can change it).
INSERT INTO "QaProgrammeItem" ("id","parishId","kind","label","minutes","sortOrder")
SELECT gen_random_uuid()::text, p."id", v.kind::"QaServiceKind", v.label, v.minutes, v.ord
FROM "Parish" p CROSS JOIN (VALUES
  ('SUNDAY', 'Solemn service (prayer and Bible study)', 60, 0),
  ('SUNDAY', 'Praise and worship', 20, 1),
  ('SUNDAY', 'Welcome and announcements', 10, 2),
  ('SUNDAY', 'Testimonies and thanksgiving', 10, 3),
  ('SUNDAY', 'Offering', 10, 4),
  ('SUNDAY', 'Special song', 5, 5),
  ('SUNDAY', 'Sermon', 45, 6),
  ('SUNDAY', 'Altar call and prayer', 10, 7),
  ('SUNDAY', 'Closing and benediction', 10, 8),
  ('MIDWEEK', 'Opening prayer', 5, 0),
  ('MIDWEEK', 'Worship', 10, 1),
  ('MIDWEEK', 'Bible study', 30, 2),
  ('MIDWEEK', 'Prayer', 10, 3),
  ('MIDWEEK', 'Closing', 5, 4),
  ('EVENT', 'Opening prayer', 10, 0),
  ('EVENT', 'Praise and worship', 20, 1),
  ('EVENT', 'Main programme', 60, 2),
  ('EVENT', 'Closing prayer', 10, 3)
) AS v(kind, label, minutes, ord);
