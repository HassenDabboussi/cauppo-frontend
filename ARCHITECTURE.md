# Frontend ARCHITECTURE.md
Version: 0.1.12
Date: 2026-05-07
Language: TypeScript
Framework: React 19.2.4 + Vite

## 1. Service Responsibility
frontend owns the installable Cauppo PWA for customers, staff, managers, and owners, including routing, client-side state, API integration, and realtime subscriptions. It does not own backend data or authentication issuance, and it must consume the contracts exposed by the backend services without introducing a new authority layer. Its main job is presenting role-specific experiences with resilient mobile-first behavior.

### Runtime Status (2026-04-25)
- The live application ships the routed shell with auth pages, customer table flow, manager overview, and the accepted Sprint 10 owner workspace route family registered in `src/routes/app-router.tsx`: `/owner`, `/owner/analytics`, `/owner/restaurants`, `/owner/managers`, `/owner/feedback`, and `/owner/profile`.
- Owner UI is no longer limited to the overview shell. The repo includes the owner layout, sidebar, route pages, and supporting owner components for analytics, restaurants, manager roster and pending invitations, feedback review, and organization profile maintenance. Restaurant detail sub-routes under `/owner/restaurants/:id/*` remain intentionally out of Sprint 10 scope and are not wired.
- RTK Query base wiring is live for auth, table, analytics, owner, and owner-feedback adapters. Owner-side user-service-backed organization, restaurant, manager, and invitation flows plus owner feedback reads are wired in the frontend.
- The owner auth readiness path is no longer blocked: owner routes accept the final PKCE bearer plus active-role session model through Traefik, and the frontend type-check remains clean.
- Sprint 22 finalizes the normal email/password auth model: the Cauppo `/login` page calls `user-service`, `user-service` completes Zitadel Session API plus OIDC auth-request finalization behind the scenes, and the frontend hydrates from the returned Zitadel token set and binding. Selected business role still lives in a user-service-owned active-role session, migrated REST routes are `active-role-only`, and legacy selected-role bearer authority plus proof-only websocket lanes are retired from normal human runtime.
- Sprint 12b Task 1.6 recorded repo-root parity for the frontend entry surface: `development` and `isolated-test` now share the same full compose proof inventory, but frontend auth readiness still starts only after the selected environment's manual auth record is complete.
- Remaining owner-side gaps are limited to the Sprint 10 Task 6 subscription and transfer surfaces and reopened backend contract gates such as durable resend or expiry visibility for pending invitations.

### Sprint 22 Final Auth Boundary
- Cauppo-owned `/login`, `/register`, `/forgot-password`, `/reset-password`, and `/role-picker` are the final browser-entry and browser-state routes for auth. Hosted Zitadel pages may appear only as delegated continuation surfaces and must not be the first-step credential UX for core email/password flows.
- The frontend remains a consumer only: Zitadel is still the identity authority, and `user-service` remains the active-role authority. The frontend must not infer or synthesize role authority locally.
- Successful self-registration ends with a redirect to `/login` after the Cauppo projection guarantees an active default `CUSTOMER` role. The frontend must not auto-land a newly registered user in `/scanner`.
- Successful email/password login hydrates the frontend from the `/v1/auth/login` `session` payload and must not call `beginPkceLogin` or redirect to a hosted Zitadel password screen.
- Successful login still resolves routing from the authoritative active-role set: one active role skips `/role-picker`, a single-role `CUSTOMER` lands on `/scanner`, and only users with two or more active roles see `/role-picker`.
- Forgot-password initiation, `GET /v1/auth/reset-password/validate`, and reset completion remain Zitadel-backed and are proven in local environments through Mailpit interception only.
- Sprint 22 frontend cleanup must remove all remaining hosted-login-first assumptions, complement-token dependencies, temp-token expectations, selected-role-in-bearer assumptions, and proof-only websocket auth carriers.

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
| user-service | Current Cauppo auth REST plus active-role session surfaces, customer profile, staff, owner, subscription, and restaurant management views | SYSTEM_ARCHITECTURE.md §2.3 |
| menu-service | Menu browsing, tables, extras, and promotions | docs/api-contracts.md §4 |
| order-service | Customer ordering-round flows, customer order reads or writes, waiter, kitchen, and cashier flows | docs/api-contracts.md §5 |
| feedback-service | Customer feedback submission and history plus manager or owner review flows | docs/api-contracts.md §3 |
| analytics-service | Manager and owner analytics plus manager live stream | docs/api-contracts.md §6 |
| notification-service | Unified operational websocket | docs/api-contracts.md §7 |

### Downstream (services that call this service)
| Service | Via | Purpose |
|---|---|---|
| — | — | No backend service calls the frontend directly |

### Auth Environment Scope
- Official Zitadel documentation is the governing authority for protocol behavior, token semantics, issuer rules, and password-recovery expectations. `docs/setup.md` and `docs/zitadel-auth-integration.md` are Cauppo implementation notes that describe the approved manual per-environment console setup and the current environment-local reset workflow.
- Repo-root Compose proves stack health for `development` or `isolated-test`, but frontend auth is not ready until the operator has completed the manual Zitadel console setup for that same environment.
- Sprint 12a Task 4.5 confirmed the current stripped-model isolated-test runtime is fail-closed when the expected environment-local Zitadel user is missing: the frontend can reach the healthy login entry surface, but `user-service` cannot mint the Zitadel-backed session and the UI has no supported session bootstrap path around it.
- Frontend runtime auth traffic must follow the final split boundary: normal email/password browser identity is returned by `user-service` after Zitadel custom-login finalization, delegated provider continuations may use the Zitadel-managed OIDC/OAuth2 surface at `VITE_AUTH_BASE_URL`, and Cauppo role/session traffic uses user-service active-role create/read/refresh/revoke plus supporting role/session discovery surfaces. The canonical post-login role-selection page route is `/role-picker`; `/select-role` is legacy doc wording only.
- Repo-root direct-compose parity does not allow cross-environment auth reuse. When Task 2 switches from `development` to `isolated-test`, the frontend must consume the isolated-test auth record on the same shared graph instead of carrying forward development values.
- The frontend consumes environment-scoped auth values only: the runtime environment label (`VITE_APP_ENV`), the public auth base URL, issuer host, project ID, OIDC client ID, the concrete audience value, and the derived audience scope (`VITE_ZITADEL_AUDIENCE_SCOPE`) for the active environment. `VITE_APP_ENV` must identify the active runtime as `development`, `test`, `staging`, or `production`. These values are recorded from manual console setup for that environment's current state and are not shared constants across `development`, `test`, `staging`, and `production`.
- For `development` and `test`, the frontend must use issued numeric Zitadel client and project IDs, `VITE_ZITADEL_AUDIENCE` must equal the active project ID, and `VITE_ZITADEL_AUDIENCE_SCOPE` must be derived from that same active project ID.
- Backend-only runtime inputs such as `IAM_LOGIN_CLIENT`, client secrets, PAT file paths, or complement-token wiring artifacts do not participate in frontend startup authority.
- Role runtime ownership lives upstream: the frontend is only the holder of a Zitadel token set plus an opaque active-role reference; it is never the authority for role context. Legacy selected-role bearer authority and complement-token browser wiring are retired from normal human runtime.
- Compose-backed browser entry must also fail closed on persisted frontend auth drift. Treat the isolated-test owner handoff as one fail-closed record across `envs/.env.test` `OWNER_E2E_*`, `user-service/tests/fixtures/test-owner-bootstrap.json`, and the live isolated-test Zitadel plus projection state. Any owner storage state under `frontend/e2e/.auth/` is reusable cache only when it still matches that same record exactly; stale persisted owner email, owner subject metadata, or OWNER role-context data are explicit blockers and must not be auto-repaired or silently reused.
- If `/v1/auth/login`, delegated PKCE continuation, token refresh, or active-role session establishment fails, the frontend must remain signed out or return to explicit role selection. It may surface the upstream failure state, but it must not synthesize a role-picker session, local selected-role claims, local active-role state, or an alternate bearer.
- If an environment is rebuilt or restored, the frontend must wait for that environment's auth values to be re-recorded before auth flows are considered valid. Backup is not a frontend-owned startup path.
- The current development caveat remains upstream and `PARTIAL` rather than management-auth fail-closed. Development management-auth is validated, but frontend auth-dependent sign-off still stops before post-login role-picker verification until development-only browser identities are ready. Do not use isolated-test identities, PATs, project IDs, audience values, or recovery artifacts as a workaround.
- This isolation rule does not change the live contract. Any surviving selected-role claims in older fixtures or docs are migration-baseline artifacts only and must not be treated as runtime authority; selected business-role authority lives in `user-service`-owned active-role state above Zitadel identity.

### Final Active-Role Runtime Contract

`project_management/SYSTEM_ARCHITECTURE.md` Section 2.3.1 is authoritative for the live frontend boundary after Sprint 19 Task 8.

1. The live runtime is `active-role-only`. Zitadel browser identity is live, and legacy temp-token plus selected-role bearer behavior is migration history only.
2. The frontend obtains normal email/password identity from the `user-service` custom-login response and treats the Zitadel access token as identity proof only. Frontend-started Authorization Code + PKCE is reserved for delegated/provider continuations and compatible refresh behavior, not for a second password prompt after Cauppo login succeeds.
3. After role selection, the frontend stores an opaque `activeRoleSessionRef` separately from the Zitadel token set. The reference may be persisted only as opaque data; the frontend must not decode, derive, or locally enrich role authority from it.
4. Every protected REST call on migrated routes must send both `Authorization: Bearer <zitadel-access-token>` and `X-Cauppo-Active-Role: <activeRoleSessionRef>`.
5. Every migrated WebSocket handshake must use the shared browser-compatible carrier: the bearer token and the opaque `activeRoleSessionRef` travel through `Sec-WebSocket-Protocol`, not query parameters, proof-only subprotocols, or custom browser headers.
6. Public browser requests must not emit `X-Cauppo-Zitadel-Sid`, `X-Cauppo-Client-Id`, or any `X-Cauppo-Actor-*` headers. `sid` and `clientId` stay inside user-service-owned create or refresh binding flows only.
7. The frontend may cache a display-only active-role summary returned by user-service, but route guards and API authorization must depend on user-service-owned session validity, not on locally cached role labels.
8. On successful Zitadel token refresh, the frontend must call the active-role refresh surface before continuing protected navigation. If token refresh or active-role refresh fails, the frontend must clear both artifacts and return to sign-in or role selection.
9. On logout or explicit role switch, the frontend must call the active-role revoke surface, clear the local `activeRoleSessionRef`, and then clear the Zitadel token set. Silent retention of role context across logout is forbidden.
10. OWNER remains excluded from realtime admission. Analytics live WebSocket is `MANAGER`-only, and notification `/v1/ws` admits `CUSTOMER`, `WAITER`, `CHEF`, `CASHIER`, and `MANAGER` only.
11. No frontend code path may synthesize local fallback role claims when the active-role carrier is missing or stale. The only supported fallback is explicit sign-out or re-entry into user-service role selection.
12. Registration success is a browser redirect to `/login`, not an automatic protected-route landing. Post-login landing remains authoritative and separate from registration completion.

### Sprint 28 Customer Entry Contract

1. `/scanner` is the single customer-entry route and must host both the real camera scanner and the desktop-safe manual entry path on the same page.
2. The approved manual-entry payload is the canonical Cauppo table target in text form only: a full Cauppo table URL containing `/table/{tableId}` or the raw `tableId` UUID encoded by that QR payload.
3. The frontend must normalize both scanner-decoded and manually entered values to `tableId` and resolve them through `GET /v1/tables/{tableId}/context`; no separate restaurant-code or table-number lookup flow exists in Sprint 28.
4. The real scanner path must use actual browser camera capability (`navigator.mediaDevices.getUserMedia`) and a QR decode pipeline that hands the decoded canonical table target into the same resolver used by manual entry.
5. Scanner is a focused entry surface and must not render persistent table-workspace bottom navigation. It may expose a circular Customer Hub affordance plus the manual fallback.
6. Compose-backed certification proves the same-page manual path and downstream real-stack journey. Focused frontend browser proof must separately verify camera acquisition, permission-denied or unavailable states, and decoded-target handoff. Physical-device proof is deferred to the later phone lane.

### Sprint 28 Customer Product Flow Authority

1. `docs/customer_app_product_design.md` is the product authority for scanner, table workspace, order tracking, Customer Hub, and ordering-round lifecycle behavior.
2. The table workspace is menu-first, not session-first. `/table/:tableId/menu` and `/table/:tableId/cart` are first-class protected customer routes, while `/table/:tableId` is a compatibility/default entry route.
3. If no active ordering round exists, the first diner auto-starts a shared session as organizer and lands directly in menu. If an active ordering round exists, later diners choose shared table order or browse-only once and then land directly in menu.
4. Shared ordering uses one persistent table cart scoped to `tableId + tableSessionId`. Each shared participant owns their own cart lines, may edit or remove only those lines, and sees participant sections, participant subtotals, and a table total.
5. `INDEPENDENT_ORDER` and separate per-customer carts/orders inside the same active table session are removed from the intended customer model.
6. Browse-only diners may browse the menu but cannot add cart lines, mark readiness, submit orders, or block placement.
7. The table bottom nav contains Hub, Cart, and Scan Again only; Session/Menu are not equal navigation tabs.
8. The cart action is `Ready to order`, not `Place order`. Participant readiness resets only when that same participant changes their own contribution; the last active shared participant to become ready places one table order atomically.
9. Placement completes the session and redirects or realtime-updates every attached participant out of the table workspace and into the same confirmation page. No attached participant may remain on `/table/:tableId/menu`, `/table/:tableId/cart`, or another completed table-workspace route after placement.
10. Confirmation exposes only `Track Order` and guarded `Scan Again to Order More`.
11. Scan Again from an active table workspace must open a confirmation before navigation. Organizer confirmation calls the order-service end-session mutation and closes the round for everyone; non-organizer confirmation calls the participant-leave mutation and removes only that participant.
12. Customer Hub is the product framing for the existing `/profile/*` route family until an explicit route rename is approved. Hub must expose Live Now first, order history, feedbacks, account, `Back to table` while an active dining session exists, and a guarded Scan to Order path back to `/scanner` only when scanner access is valid.
13. Active-order and Customer Hub views must consume `order-service` customer order APIs plus `notification-service /v1/ws`; the frontend must not synthesize aggregate order state locally.
14. Customer feedback history belongs to `feedback-service`, while customer account/profile data belongs to `user-service`.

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
6. Sprint 27 scanner verification is split intentionally: the compose-backed certification lane proves same-page manual entry end to end on the real isolated-test stack, while focused browser coverage proves the actual camera integration and the shared resolver path.
7. A rendered scanner shell or route-existence-only proof is insufficient; frontend verification must show `getUserMedia` start or explicit permission failure together with decoded-target handoff into the table-context resolver.
8. Sprint 28 customer verification must prove URL-driven menu/cart refresh and back behavior, scanner-to-hub and hub-to-scanner navigation, first-diner auto-start, later-diner one-time participation, and Customer Hub Live Now behavior.

### Task Mode Classification Guide
| Scenario | Task Mode | Rationale |
|---|---|---|
| Config, scaffold, env setup | NO-TEST | Structural or build-pipeline changes with no user-visible behavior |
| New HTTP endpoint | CONTRACT-TDD | Frontend adapters depend on stable backend contracts |
| Business rule (e.g., role guards, offline queue ordering) | BDD-TDD | Client-side behavior has precise pass/fail outcomes |
| Cross-service API change | CONTRACT-CDC | Backend contracts directly impact frontend adapters and tests |
| UI page or component | IMPLEMENT-FIRST | Visual verification is primary for frontend changes |

Sprint 22 auth-closure rule: the package uses `IMPLEMENT-FIRST` for auth pages, `BDD-TDD` for registration or login or recovery behavior, `NO-TEST` for pure DevOps image or compose work, and `CONTRACT-CDC` for the final frontend <-> user-service auth contract plus the retirement of legacy auth carriers.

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
| VITE_APP_ENV | Yes | Frontend runtime environment label; must be one of `development`, `test`, `staging`, or `production` |
| VITE_AUTH_BASE_URL | Yes | Base URL for the active environment's Zitadel auth surface |
| VITE_ZITADEL_CLIENT_ID | Yes | Issued browser OIDC client ID for the active environment |
| VITE_ZITADEL_PROJECT_ID | Yes | Issued Zitadel project ID for the active environment |
| VITE_ZITADEL_AUDIENCE | Yes | Active environment audience value used for frontend-issued auth requests |
| VITE_ZITADEL_AUDIENCE_SCOPE | Yes | Active environment audience scope derived from the active Zitadel project ID |
| VITE_WS_URL | Yes | Notification WebSocket URL |
| VITE_ANALYTICS_WS_URL | Yes | Analytics WebSocket URL |
| VITE_TRACE_HEADER | Yes | Trace header name propagated to APIs |
| VITE_PWA_NAME | Yes | Full PWA display name |
| VITE_PWA_SHORT_NAME | Yes | Short install name |

Auth environment rule:

1. Frontend auth config must be injected from the target environment's manual console setup for its current state, not copied from another environment.
2. If a Zitadel environment is rebuilt or recovered, the frontend must consume the re-recorded app-environment label, issuer, project, client, audience, and derived audience-scope values for that environment before auth flows are considered valid again.
