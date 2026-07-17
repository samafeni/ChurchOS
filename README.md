# ChurchOS

RCCG Carlisle Prayer Chapel — *...a church for all people*

One platform, one codebase, one database — three access layers (Public Website, Member Portal, Admin Portal), built module by module per the 15-phase process below. See `docs/architecture/` for the ADR log and C4 diagrams, and `docs/api/openapi.yaml` for the full API contract.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, TypeScript, Tailwind CSS |
| API | NestJS, Prisma (pinned to `^6`, see ADR note below), PostgreSQL |
| Jobs | Bull + Redis (isolated container, see ADR-003) |
| Automation | n8n (existing instance, new workflows only) |
| Infra | Docker Compose, Nginx, Hetzner VPS |
| Integrations | Twilio, Bunny.net Stream, Cloudflare R2, Microsoft 365, Stewardship |

**Prisma is pinned to `^6.19`, not the current `7.x` release.** Prisma 7 moved datasource connection config out of `schema.prisma` into a separate `prisma.config.ts` file — a breaking change from the pattern this schema (and most current NestJS/Prisma guides) assumes. Revisit this pin deliberately if upgrading later.

## Ports & isolation

This app runs on 3002 (web) / 3003 (api), on its own Docker network (`churchos_net`) and its own Redis container. It shares the host's existing Postgres instance (new database + role only) and the host's existing n8n instance (new workflows only). It does **not** touch `raphanations-next` (3000), `facnations` (3001), or any existing Nginx server blocks — see `infrastructure/nginx/churchos.conf`, which is additive only.

## Getting started

```bash
npm install
cp .env.example .env   # fill in real values — never commit .env

# Database
npm run --workspace=apps/api prisma:generate
npm run --workspace=apps/api prisma:migrate

# Dev servers
npm run dev:api    # NestJS on :3003
npm run dev:web    # Next.js on :3002
```

Docker (mirrors production topology):

```bash
docker compose -f infrastructure/docker-compose.yml up --build
```

## Folder structure

```
apps/
  web/   Next.js — route groups: (public) (member) (admin)
  api/   NestJS — one module per domain in src/modules/, Prisma schema + seed in prisma/
packages/
  shared-types/     Types shared between web and api
  email-templates/  Shared email template source
infrastructure/
  docker-compose.yml, docker-compose.prod.yml, nginx/churchos.conf
n8n-workflows/  Exported workflow JSON (populated in Phase 13)
docs/
  architecture/  ADR-001..010 + C4 diagrams (Phase 2)
  api/           openapi.yaml (Phase 4)
  runbooks/      Operational runbooks (deployment, incident response)
```

## Development phases

Built phase by phase, per the project's own non-negotiable process — no phase starts before the previous one is explicitly approved, and no code is written before its schema/API/architecture has been reviewed.

| # | Phase | Status |
|---|---|---|
| 1 | Requirements Analysis | ✅ Approved |
| 2 | System Architecture | ✅ Approved |
| 3 | Database Design | ✅ Approved |
| 4 | API Design | ✅ Approved |
| 5 | Folder Structure | 🟡 In progress |
| 6 | Authentication | ⬜ |
| 7 | Design System | ⬜ |
| 8 | Homepage | ⬜ |
| 9 | Remaining Website | ⬜ |
| 10 | Member Portal | ⬜ |
| 11 | Admin Portal | ⬜ |
| 12 | Training Platform | ⬜ |
| 13 | Automation | ⬜ |
| 14 | Testing | ⬜ |
| 15 | Deployment | ⬜ |

## Non-negotiables

- TypeScript strict mode, no `any`
- Every module independent — a new module never edits an existing one's internals
- All automation through n8n, triggered only via the `webhooks` module — never from the frontend
- Every entity is `parishId`-scoped, even with multi-parish inactive
- Environment variables for all secrets — never hardcoded
- Mobile-first CSS
