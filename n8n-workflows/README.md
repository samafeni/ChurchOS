# n8n-workflows

Exported workflow JSON lives here once Phase 13 (Automation) builds out the ~45 workflows listed in the spec (visitor welcome, prayer follow-up cadence, training nudges, certificate approval notifications, birthday/anniversary crons, the n8n-failure alert, and so on).

Every workflow is triggered by the NestJS `webhooks` module and nothing else — see ADR-008 in `docs/architecture/`. This directory is where each workflow gets exported from the n8n UI for version control, so a workflow's history lives in git, not only inside n8n's own database.
