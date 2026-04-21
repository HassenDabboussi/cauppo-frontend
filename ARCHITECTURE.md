# Frontend ARCHITECTURE.md
Version: 0.1.6
Date: 2026-04-18
Language: TypeScript
Framework: React 19.2.4 + Vite

## 1. Service Responsibility
frontend owns the installable Cauppo PWA for customers, staff, managers, and owners, including routing, client-side state, API integration, and realtime subscriptions. It does not own backend data or authentication issuance, and it must consume the contracts exposed by the backend services without introducing a new authority layer. Its main job is presenting role-specific experiences with resilient mobile-first behavior.

### Runtime Status (2026-04-04)
- The live application ships the routed shell with auth pages, customer table flow, manager overview, and the accepted Sprint 10 owner workspace route family registered in `src/routes/app-router.tsx`: `/owner`, `/owner/analytics`, `/owner/restaurants`, `/owner/managers`, `/owner/feedback`, and `/owner/profile`.
- Owner UI is no longer limited to the overview shell. The repo includes the owner layout, sidebar, route pages, and supporting owner components for analytics, restaurants, manager roster and pending invitations, feedback review, and organization profile maintenance. Restaurant detail sub-routes under `/owner/restaurants/:id/*` remain intentionally out of Sprint 10 scope and are not wired.
- RTK Query base wiring is live for auth, table, analytics, owner, and owner-feedback adapters. Owner-side user-service-backed organization, restaurant, manager, and invitation flows plus owner feedback reads are wired in the frontend.
- The owner auth readiness path is no longer blocked on Task 7: the OWNER bearer returned after `select-role` and `refresh` is accepted by the owner-dashboard path in Playwright through Traefik, and the frontend type-check is clean.
- Plan C Phase 2 is architecture-only: the approved target contract moves selected business role out of the bearer and into a user-service-owned active-role session, but PKCE-first rollout and downstream migration remain blocked until that contract is explicitly approved and sprint-planned.
- Sprint 12b Task 1.6 recorded repo-root parity for the frontend entry surface: `development` and `isolated-test` now share the same full compose proof inventory, but frontend auth readiness still starts only after the selected environment's manual auth record is complete.
- Remaining owner-side gaps are limited to the Sprint 10 Task 6 subscription and transfer surfaces and reopened backend contract gates such as durable resend or expiry visibility for pending invitations.

## 2. Technology Stack
| Component | Library/Version | Purpose |
|---|---|---|
| Runtime | Bun 1.3.11 | Package manager and local script runtime baseline |
| Language | TypeScript 5.8.2 | Frontend implementation language |
| UI Framework | React 19.2.4 | Component model and rendering |
| Build Tool | Vite 5.4.21 | Development server and production bundling |
| Routing | react-router-dom 6.30.1 | Role-aware client routing |
| State / Data | @reduxjs/toolkit 2.6.1 | Client state and API caching foundation |
| Styling | tailwindcss 4.2.1 | Utility-first styling system |
| Component Utilities | class-variance-authority 0.7.1 + @radix-ui/react-slot 1.1.2 | Typed component variants and slot composition |
| PWA | vite-plugin-pwa 0.21.1 | Service worker and installability support |
| Testing | vitest 3.1.1 + @testing-library/react 16.3.0 | Unit and integration testing |
| E2E | @playwright/test 1.51.1 | Browser-level end-to-end testing |
| Lint / Format | @biomejs/biome 1.9.4 | Static analysis and formatting |
| Containerization | Docker | Static frontend build and runtime packaging |

## 3. Directory Structure
```text
frontend/
├── src/
│   ├── app/
│   ├── components/
│   ├── features/
│   ├── hooks/
│   ├── lib/
│   ├── pages/
│   ├── pwa/
│   ├── routes/
│   ├── services/
│   │   ├── api/
│   │   ├── offline/
│   │   └── ws/
│   ├── stores/
│   ├── styles/
│   ├── types/
│   ├── App.tsx
│   ├── main.tsx
│   └── vite-env.d.ts
├── contracts/
├── e2e/
├── public/
├── tests/
│   ├── e2e/
│   ├── fixtures/
│   ├── integration/
│   └── unit/
├── ARCHITECTURE.md
├── Dockerfile
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## 4. API Catalog
| Method | Path | Auth | Role(s) | Summary |
|---|---|---|---|---|
| GET | /health | No | — | Static frontend health check |

⚠️ DOC DISCREPANCY: docs/api-contracts.md does not define a frontend section or browser-route catalog. This architecture therefore treats frontend as a consumer of backend contracts, not as an API producer beyond /health.

### Internal Endpoints (if any)
No internal service-to-service endpoints are exposed by the frontend.

## 5. Data Models
No service-owned relational tables are defined for frontend in docs/data-dictionary.md.

## 6. Events Published
| Exchange | Routing Key | Trigger | Payload Fields |
|---|---|---|---|
| — | — | Frontend does not publish canonical RabbitMQ events | — |

## 7. Events Consumed
| Exchange | Routing Key | Handler Action |
|---|---|---|
| notification-service | /v1/ws messages | Update customer and staff realtime operational state |
| analytics-service | /v1/manager/analytics/live messages | Update manager realtime analytics views |

## 8. Dependencies
### Upstream (services this service calls)
| Service | Purpose | Contract Location |
|---|---|---|
| Zitadel | Browser-facing OIDC/OAuth2 authority, issuer and JWKS metadata, and external identity-provider handoff only | SYSTEM_ARCHITECTURE.md §2.3 |
| user-service | Current Cauppo auth REST plus future active-role session surfaces, profile, staff, owner, subscription, and restaurant management views | SYSTEM_ARCHITECTURE.md §2.3 |
| menu-service | Menu browsing, tables, extras, and promotions | docs/api-contracts.md §4 |
| order-service | Ordering, waiter, kitchen, and cashier flows | docs/api-contracts.md §5 |
| feedback-service | Feedback submission and review flows | docs/api-contracts.md §3 |
| analytics-service | Manager and owner analytics plus manager live stream | docs/api-contracts.md §6 |
| notification-service | Unified operational websocket | docs/api-contracts.md §7 |

### Downstream (services that call this service)
| Service | Via | Purpose |
|---|---|---|
| — | — | No backend service calls the frontend directly |

### Auth Environment Scope
- Official Zitadel documentation is the governing authority for protocol behavior, token semantics, issuer rules, and password-recovery expectations. `docs/setup.md` and `docs/zitadel-auth-integration.md` are Cauppo implementation notes that describe the approved manual per-environment console setup and the current environment-local reset workflow.
- Repo-root Compose proves stack health for `development` or `isolated-test`, but frontend auth is not ready until the operator has completed the manual Zitadel console setup for that same environment.
- Sprint 12a Task 4.5 confirmed the current stripped-model isolated-test runtime is fail-closed when the expected environment-local Zitadel user is missing: the frontend can reach the healthy login surface, but `/v1/auth/login` returns the upstream `INTERNAL_ERROR` and the UI has no supported session bootstrap path around it.
- Frontend runtime auth traffic must follow the Cauppo service boundary: `/v1/auth/login`, `/v1/auth/select-role`, `/v1/auth/refresh`, and `/v1/auth/logout` are consumed from user-service, while `VITE_AUTH_BASE_URL` points at the Zitadel-managed browser-facing OIDC/OAuth2 surface. The canonical post-login role-selection page route is `/role-picker`; `/select-role` is legacy doc wording only.
- Repo-root direct-compose parity does not allow cross-environment auth reuse. When Task 2 switches from `development` to `isolated-test`, the frontend must consume the isolated-test auth record on the same shared graph instead of carrying forward development values.
- The frontend consumes environment-scoped auth values only: the public auth base URL, issuer host, project ID, OIDC client ID, and concrete audience scope or value for the active environment. These values are recorded from manual console setup for that environment's current state and are not shared constants across `development`, `test`, `staging`, and `production`.
- Backend-only runtime inputs such as `IAM_LOGIN_CLIENT`, client secrets, PAT file paths, or complement-token wiring artifacts do not participate in frontend startup authority.
- Selected-role runtime ownership lives upstream: the legacy complement-token path remains migration-only, and the approved target contract moves role authority to a user-service-owned active-role session. The frontend is only the holder of a Zitadel token set plus an opaque active-role reference; it is never the authority for role context.
- Compose-backed browser entry must also fail closed on persisted frontend auth drift. Treat the isolated-test owner handoff as one fail-closed record across `envs/.env.test` `OWNER_E2E_*`, `user-service/tests/fixtures/test-owner-bootstrap.json`, and the live isolated-test Zitadel plus projection state. Any owner storage state under `frontend/e2e/.auth/` is reusable cache only when it still matches that same record exactly; stale persisted owner email, owner subject metadata, or OWNER role-context data are explicit blockers and must not be auto-repaired or silently reused.
- If login fails before legacy `tempToken` issuance, or if the approved active-role session cannot be established, the frontend must remain signed out or return to explicit role selection. It may surface the upstream failure state, but it must not synthesize a role-picker session, local selected-role claims, local active-role state, or an alternate bearer.
- If an environment is rebuilt or restored, the frontend must wait for that environment's auth values to be re-recorded before auth flows are considered valid. Backup is not a frontend-owned startup path.
- The current development caveat remains upstream and `PARTIAL` rather than management-auth fail-closed. Development management-auth is validated, but frontend auth-dependent sign-off still stops before post-login role-picker verification until development-only browser identities and any required complement-token wiring are ready. Do not use isolated-test identities, PATs, project IDs, audience values, or recovery artifacts as a workaround.
- This isolation rule does not change the approved split. The live legacy path may still expose selected-role claims in the bearer as migration-baseline data, but the approved target keeps selected business-role authority in `user-service`-owned active-role state above Zitadel identity.

### Phase 2 Auth Contract Assumptions

Planning note: `docs/api-contracts.md`, `docs/SRS.md`, `docs/shared-ui-canvas.md`, and `docs/zitadel-auth-integration.md` now treat legacy temp-token plus selected-role bearer behavior as migration-baseline only. `project_management/SYSTEM_ARCHITECTURE.md` Section 2.3.1 remains authoritative for the approved frontend boundary.

1. PKCE-first rollout is blocked until the active-role contract is approved and Phase 3 planning opens. This file records the target browser behavior only.
2. After cutover, the frontend authenticates with Zitadel via Authorization Code + PKCE and treats the Zitadel access token as identity proof only.
3. After role selection, the frontend stores an opaque `activeRoleSessionRef` separately from the Zitadel token set. The reference may be persisted only as opaque data; the frontend must not decode, derive, or locally enrich role authority from it.
4. Every protected REST call and WebSocket handshake on migrated routes must send both `Authorization: Bearer <zitadel-access-token>` and `X-Cauppo-Active-Role: <activeRoleSessionRef>`.
5. Public browser requests must not emit `X-Cauppo-Zitadel-Sid` or `X-Cauppo-Client-Id`. `sid` and `clientId` stay in the active-role create or refresh request body only when user-service is creating or rotating the bound session.
6. The frontend may cache a display-only active-role summary returned by user-service, but route guards and API authorization must depend on user-service-owned session validity, not on locally cached role labels.
7. On successful PKCE token refresh, the frontend must call the active-role refresh surface before continuing protected navigation. If token refresh or active-role refresh fails, the frontend must clear both artifacts and return to sign-in or role selection.
8. On logout or explicit role switch, the frontend must call the active-role revoke surface, clear the local `activeRoleSessionRef`, and then clear the Zitadel token set. Silent retention of role context across logout is forbidden.
9. During dual-mode migration, the frontend treats a valid `activeRoleSessionRef` as authoritative. Legacy selected-role bearer claims remain migration-only compatibility data and must not be re-promoted to the final frontend authority model.
10. No frontend code path may synthesize local fallback role claims when `X-Cauppo-Active-Role` is missing or stale. The only supported fallback is explicit sign-out or re-entry into user-service role selection.

## 9. Coding Standards
- Components and types use PascalCase; hooks, helpers, and variables use camelCase; route or utility files use kebab-case where practical.
- Backend failures must be normalized to the shared error shape from SYSTEM_ARCHITECTURE.md §5.2 before surfacing in UI state.
- Client telemetry must avoid tokens and sensitive payloads; structured logs should include traceId when available.
- Test files live under tests/ and e2e/ and focus on route behavior, user-visible state, and contract adapters rather than implementation-only selectors.

## 10. Testing Strategy
| Test Type | Tooling | Location | Notes |
|---|---|---|---|
| Unit | vitest | tests/unit | Pure UI utilities, reducers, and hooks |
| Integration | vitest + @testing-library/react | tests/integration | Route, state, and API-adapter behavior |
| E2E | Playwright | e2e | Role-based browser journeys across customer and staff flows; cross-service smoke authority is documented separately from this service architecture |

Frontend verification rules:

1. Frontend service-local verification uses type-checking, Vitest coverage, and Playwright browser coverage.
2. Host-run frontend suites consume `envs/.env.test` when they need the approved repo-root isolated-test provenance file.
3. Compose-backed frontend verification uses that same env file; host-run and compose-backed are execution modes inside one isolated-test environment, not separate `test-host` or `test-compose` identities.
4. `e2e/run-playwright.mjs` is the frontend browser entrypoint, but it is not the orchestration authority.
5. Sprint 12a Task 1 retired the old repo-root verifier and removed bootstrap or seed prerequisites from the approved startup model. Task 2 defines the successor minimal direct-compose verification authority.

### Task Mode Classification Guide
| Scenario | Task Mode | Rationale |
|---|---|---|
| Config, scaffold, env setup | NO-TEST | Structural or build-pipeline changes with no user-visible behavior |
| New HTTP endpoint | CONTRACT-TDD | Frontend adapters depend on stable backend contracts |
| Business rule (e.g., role guards, offline queue ordering) | BDD-TDD | Client-side behavior has precise pass/fail outcomes |
| Cross-service API change | CONTRACT-CDC | Backend contracts directly impact frontend adapters and tests |
| UI page or component | IMPLEMENT-FIRST | Visual verification is primary for frontend changes |

## 11. Infrastructure
| Requirement | Value |
|---|---|
| Database | None |
| Redis | No |
| RabbitMQ | No |
| MinIO/R2 | No |
| SMTP (Mailpit/Resend) | No |
| Internal port | 5173 |

## 12. Environment Variables
| Variable | Required | Description |
|---|---|---|
| VITE_PUBLIC_APP_URL | Yes | Public app origin |
| VITE_API_BASE_URL | Yes | Base URL for backend REST calls |
| VITE_AUTH_BASE_URL | Yes | Base URL for the active environment's Zitadel auth surface |
| VITE_WS_URL | Yes | Notification WebSocket URL |
| VITE_ANALYTICS_WS_URL | Yes | Analytics WebSocket URL |
| VITE_TRACE_HEADER | Yes | Trace header name propagated to APIs |
| VITE_PWA_NAME | Yes | Full PWA display name |
| VITE_PWA_SHORT_NAME | Yes | Short install name |

Auth environment rule:

1. Frontend auth config must be injected from the target environment's manual console setup for its current state, not copied from another environment.
2. If a Zitadel environment is rebuilt or recovered, the frontend must consume the re-recorded issuer, project, client, and audience values for that environment before auth flows are considered valid again.
