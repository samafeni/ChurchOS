-- Profile photos (small square JPEGs) uploaded by members.
CREATE TABLE "PersonPhoto" (
    "personId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PersonPhoto_pkey" PRIMARY KEY ("personId")
);

CREATE UNIQUE INDEX "PersonPhoto_token_key" ON "PersonPhoto"("token");

ALTER TABLE "PersonPhoto" ADD CONSTRAINT "PersonPhoto_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Photos now only come from uploads: clear any old links typed in by hand.
UPDATE "Person" SET "photoUrl" = NULL WHERE "photoUrl" IS NOT NULL;
