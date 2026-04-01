# Frontend ARCHITECTURE.md
Version: 0.1.0
Date: 2026-03-23
Language: TypeScript
Framework: React 19.2.4 + Vite

## 1. Service Responsibility
frontend owns the installable Cauppo PWA for customers, staff, managers, and owners, including routing, client-side state, API integration, and realtime subscriptions. It does not own backend data or authentication issuance, and it must consume the contracts exposed by the backend services without introducing a new authority layer. Its main job is presenting role-specific experiences with resilient mobile-first behavior.

### Runtime Status (2026-03-30)
- The live application renders only `AppShell`, which currently shows a static title container.
- `src/routes/` and `src/pages/` are empty, so no product route tree is registered yet.
- RTK Query base wiring exists, but `src/services/api/base-api.ts` registers zero endpoints, so no real data calls reach backend services.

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
| Zitadel | OIDC login, role selection, refresh, and logout flows | docs/api-contracts.md §1 |
| user-service | Profile, staff, owner, subscription, and restaurant management views | docs/api-contracts.md §2 |
| menu-service | Menu browsing, tables, extras, and promotions | docs/api-contracts.md §4 |
| order-service | Ordering, waiter, kitchen, and cashier flows | docs/api-contracts.md §5 |
| feedback-service | Feedback submission and review flows | docs/api-contracts.md §3 |
| analytics-service | Manager and owner analytics plus manager live stream | docs/api-contracts.md §6 |
| notification-service | Unified operational websocket | docs/api-contracts.md §7 |

### Downstream (services that call this service)
| Service | Via | Purpose |
|---|---|---|
| — | — | No backend service calls the frontend directly |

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
| E2E | Playwright | e2e | Role-based browser journeys across customer and staff flows |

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
| VITE_AUTH_BASE_URL | Yes | Base URL for Zitadel auth flows |
| VITE_WS_URL | Yes | Notification WebSocket URL |
| VITE_ANALYTICS_WS_URL | Yes | Analytics WebSocket URL |
| VITE_TRACE_HEADER | Yes | Trace header name propagated to APIs |
| VITE_PWA_NAME | Yes | Full PWA display name |
| VITE_PWA_SHORT_NAME | Yes | Short install name |
