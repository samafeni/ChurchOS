-- A daily online prayer meeting as its own kind of service for Quality Assurance.
-- Which churches hold one, and its checks and running order, come from the church config.
ALTER TYPE "QaServiceKind" ADD VALUE IF NOT EXISTS 'NIGHT';
