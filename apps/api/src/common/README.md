# common/

Cross-cutting NestJS building blocks — populated in **Phase 6 (Authentication)**:

- `guards/` — `JwtAuthGuard`, `RolesGuard` (reads the `x-roles` contract from `docs/api/openapi.yaml`)
- `decorators/` — `@Roles()`, `@CurrentPerson()`
- `filters/` — global exception filter

Left empty deliberately at the Phase 5 scaffold stage — see `docs/architecture` ADR-006 (email/password-only auth for v1) and ADR-009 (module boundaries) for the constraints these will need to satisfy.
