# Frontend Architecture
Version: 0.1.0
Language: TypeScript
Framework: React 19.2.4 + Vite + Bun 1.3.10

## 1. Service Overview

- Responsibility in the system:
  - Delivers the installable multi-role PWA for Customer, Waiter, Chef, Cashier, Manager, and Owner experiences.
  - Orchestrates route protection, backend API consumption, websocket subscriptions, offline menu caching, and offline order queueing.
- What it owns:
  - Browser UI state, route composition, service worker strategy, and client-side API/WS contract adapters
  - Brand system application using Olive Green (`#6B7B3C`) and Gold (`#C9A227`)
- What it does NOT own:
  - Any server-side domain authority or backend persistence
  - Authentication token issuance; Zitadel owns that

## 2. Tech Stack

- Language/runtime:
  - TypeScript 5.x on Bun 1.3.10
- Framework:
  - React 19.2.4 with Vite 5.x
- Key dependencies:
  - Redux Toolkit + RTK Query 2.x for state and API caching
  - React Router 6.x for role-based routing
  - Tailwind CSS 4.2.1
  - shadcn/ui on top of Radix primitives
  - Native WebSocket API for realtime streams
  - ZXing or equivalent browser QR scanning library
  - PWA/service worker tooling for offline shell, menu cache, and queued order sync
- Test runner and libraries:
  - Vitest
  - React Testing Library
  - Playwright for E2E

## 3. Directory Structure

```text
.
├── src/
│   ├── app/                    # Router, providers, store, auth bootstrap
│   ├── components/
│   │   ├── ui/                 # shadcn/ui primitives
│   │   └── shared/             # Shared app chrome and reusable widgets
│   ├── features/
│   │   ├── auth/
│   │   ├── customer/
│   │   ├── waiter/
│   │   ├── kitchen/
│   │   ├── cashier/
│   │   ├── manager/
│   │   └── owner/
│   ├── routes/                 # Route modules and loaders/guards
│   ├── services/
│   │   ├── api/                # RTK Query API slices per backend service
│   │   ├── ws/                 # Notification + analytics websocket clients
│   │   └── offline/            # IndexedDB queue and sync orchestration
│   ├── lib/                    # Utilities, schema adapters, date/format helpers
│   ├── hooks/                  # Role-aware and device/browser hooks
│   ├── styles/                 # Global CSS, Tailwind layers, design tokens
│   ├── types/                  # Shared DTO and view-model types
│   └── pwa/                    # Manifest, service worker, cache config
├── contracts/
│   ├── rest/                   # Backend REST contract fixtures
│   └── ws/                     # WebSocket message schemas/fixtures
├── public/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
├── e2e/
├── Dockerfile
├── package.json
├── bun.lock
├── vite.config.ts
└── ARCHITECTURE.md
```

## 4. API Catalog

Frontend exposes no backend API of its own. Its externally visible HTTP surface is the SPA route catalog rendered from the frontend container.

| Method | Path | Auth Required | Description | Request summary | Success summary |
|---|---|---|---|---|---|
| GET | `/login` | No | Login page | Browser navigation | Login view |
| GET | `/register` | No | Customer registration | Browser navigation | Registration view |
| GET | `/forgot-password` | No | Password reset request view | Browser navigation | Forgot password view |
| GET | `/reset-password/:token` | No | Password reset completion | Token in route | Reset password view |
| GET | `/select-role` | Authenticated multi-role user | Role picker | Browser navigation | Role selection view |
| GET | `/invitation/:token` | No | Invitation landing page | Invitation token | Invitation landing view |
| GET | `/invitation/:token/register` | No | Invitation registration | Invitation token | Registration flow view |
| GET | `/invitation/:token/accept` | Authenticated invitee | Invitation acceptance | Invitation token | Accept-invite view |
| GET | `/scanner` | CUSTOMER | Default customer QR scanner | Browser navigation + camera permission | Scanner view |
| GET | `/menu/:restaurantId` | CUSTOMER | Menu browsing | Restaurant context | Menu page |
| GET | `/cart` | CUSTOMER | Cart and order summary | Browser navigation | Cart view |
| GET | `/checkout/confirmation` | CUSTOMER | Order confirmation | Order context | Confirmation ticket |
| GET | `/order/:orderId` | CUSTOMER | Active order tracking | Order ID | Realtime tracking page |
| GET | `/order/:orderId/feedback` | CUSTOMER | Feedback submission | Order ID | Feedback form |
| GET | `/profile` | CUSTOMER | Customer profile hub | Browser navigation | Profile shell |
| GET | `/profile/account` | CUSTOMER | Account info tab | Browser navigation | Account tab |
| GET | `/profile/active-orders` | CUSTOMER | Active orders tab | Browser navigation | Active orders tab |
| GET | `/profile/orders` | CUSTOMER | Order history tab | Browser navigation | History tab |
| GET | `/profile/orders/:orderId` | CUSTOMER | Historical order detail | Order ID | Order detail view |
| GET | `/profile/feedbacks` | CUSTOMER | Submitted feedback history | Browser navigation | Feedback history view |
| GET | `/waiter` | WAITER | Waiter dashboard | Browser navigation | Waiter dashboard |
| GET | `/waiter/orders/:orderId` | WAITER | Waiter order detail | Order ID | Operational order detail |
| GET | `/waiter/scanner` | WAITER | Waiter-assisted QR scanner | Browser navigation + camera permission | Waiter scanner |
| GET | `/waiter/menu/:restaurantId` | WAITER | Waiter-assisted ordering menu | Restaurant context | Waiter menu |
| GET | `/waiter/cart` | WAITER | Waiter-assisted cart | Browser navigation | Waiter cart |
| GET | `/kitchen` | CHEF | Kitchen tri-panel KDS | Browser navigation | Kitchen display |
| GET | `/kitchen/orders/:orderId` | CHEF | Kitchen order detail | Order ID | Kitchen detail view |
| GET | `/cashier` | CASHIER | Cashier dashboard | Browser navigation | Cashier console |
| GET | `/cashier/orders/:orderId` | CASHIER | Order ticket detail | Order ID | Payable order ticket |
| GET | `/manager` | MANAGER | Redirect to overview | Browser navigation | Redirect response |
| GET | `/manager/overview` | MANAGER | Manager realtime overview | Browser navigation | Overview dashboard |
| GET | `/manager/analytics` | MANAGER | Historical restaurant analytics | Browser navigation | Analytics dashboard |
| GET | `/manager/menu` | MANAGER | Menu management UI | Browser navigation | Menu management |
| GET | `/manager/staff` | MANAGER | Staff management UI | Browser navigation | Staff management |
| GET | `/manager/tables` | MANAGER | Tables and QR management | Browser navigation | Table management |
| GET | `/manager/promotions` | MANAGER | Promotions list | Browser navigation | Promotion management |
| GET | `/manager/promotions/new` | MANAGER | Promotion create flow | Browser navigation | Promotion create view |
| GET | `/manager/promotions/:id` | MANAGER | Promotion edit flow | Promotion ID | Promotion edit view |
| GET | `/manager/feedback` | MANAGER | Feedback management | Browser navigation | Feedback dashboard |
| GET | `/manager/settings` | MANAGER | Restaurant settings | Browser navigation | Settings view |
| GET | `/owner` | OWNER | Redirect to overview | Browser navigation | Redirect response |
| GET | `/owner/overview` | OWNER | Owner overview | Browser navigation | Owner dashboard |
| GET | `/owner/subscription` | OWNER | Subscription view | Browser navigation | Subscription dashboard |
| GET | `/owner/subscription/history` | OWNER | Invoice/payment history | Browser navigation | Billing history |
| GET | `/owner/restaurants` | OWNER | Restaurant list | Browser navigation | Restaurants list |
| GET | `/owner/restaurants/new` | OWNER | Restaurant creation | Browser navigation | Create restaurant view |
| GET | `/owner/restaurants/:id` | OWNER | Restaurant detail | Restaurant ID | Restaurant detail view |
| GET | `/owner/restaurants/:id/managers` | OWNER | Manager list | Restaurant ID | Manager list view |
| GET | `/owner/restaurants/:id/analytics` | OWNER | Per-restaurant analytics | Restaurant ID | Restaurant analytics view |
| GET | `/owner/restaurants/:id/feedback` | OWNER | Per-restaurant feedback | Restaurant ID | Restaurant feedback view |
| GET | `/owner/analytics` | OWNER | Cross-restaurant analytics | Browser navigation | Owner analytics view |
| GET | `/owner/settings` | OWNER | Organization settings | Browser navigation | Owner settings view |

## 5. Data Models

Database: none

### Client-owned persistence structures

| Store / Key | Medium | Structure / constraints |
|---|---|---|
| `offline_orders` | IndexedDB | Queued order mutations with `{ id, tableId, payload, createdAt, retryCount, status }` |
| `menu_cache` | IndexedDB / Cache Storage | Restaurant/menu snapshots keyed by `menuId` and version |
| `selected_role` | localStorage or secure browser storage | Last selected role/context ID |
| `auth_session` | secure in-memory + refresh cookie strategy | Access token metadata only; no credential storage |
| `ws_subscription_state` | in-memory | Active notification + analytics socket state |
| `shell-v*`, `menu-api-v*`, `images-v*` | Service Worker caches | Versioned cache buckets for app shell, menu responses, and media |

Constraints:
- Offline queue must preserve write order and attach trace IDs where available.
- Sensitive tokens stay out of localStorage when possible.
- Owner analytics pages do not maintain a websocket cache because that role is REST-only.

## 6. Events

### Published

- No broker events are published directly by the frontend.
- Client-side mutations are expressed as authenticated HTTP requests to backend services.

### Subscribed

| Source | Message / contract | Purpose |
|---|---|---|
| `notification-service` | `connected` | Websocket handshake confirmation |
| `notification-service` | `ORDER_CREATED`, `ORDER_QUEUED`, `ORDER_ACCEPTED`, `ORDER_PREPARING`, `ORDER_READY`, `ORDER_SERVED`, `ORDER_CANCELLED` | Role-specific operational realtime updates |
| `notification-service` | `TABLE_SESSION_UPDATED` | Shared dining realtime updates |
| `notification-service` | `ITEM_AVAILABILITY_CHANGED`, `SERVICE_MODE_CHANGED`, `FEEDBACK_RECEIVED`, `STATS_UPDATED` | Staff realtime updates |
| `analytics-service` | `analytics.live_update`, `analytics.popular_items`, `order.status_changed` | Manager overview realtime stream |

## 7. External Integrations

| Integration | Usage | Auth pattern |
|---|---|---|
| Zitadel | OIDC login, role selection, refresh/logout flows | Authorization Code + PKCE |
| `user-service` | Customer, staff, owner, organization, subscription screens | Bearer access token |
| `menu-service` | Menu browsing, tables, promotions, QR context | Bearer access token |
| `order-service` | Order placement and staff operational views | Bearer access token |
| `feedback-service` | Feedback submission and management views | Bearer access token |
| `analytics-service` | Manager/owner analytics REST and manager live stream | Bearer access token |
| `notification-service` | Unified operational websocket | Access token on connect |
| Browser camera + QR scanner library | QR scan flow | User-granted camera permission |
| Service worker / PWA install APIs | Offline caching and installability | Browser capability checks |

## 8. Coding Standards

- Naming conventions:
  - Components/types: PascalCase
  - Hooks/functions/variables: camelCase
  - Files: kebab-case or route-file conventions by feature
- Error handling:
  - Backend failures are normalized to the shared `error.code` / `error.message` / `error.details[]` shape.
  - Route-level error boundaries handle fatal navigation failures.
- Logging:
  - Client telemetry is structured and redacted; never log raw access tokens or PII-heavy payloads.
- File organization rules:
  - Feature folders own screens, slices, hooks, and tests for that role/domain.
  - API contract types live in `contracts/` or shared `types/`; do not duplicate DTO shapes across features.
  - Websocket clients are centralized under `src/services/ws/`.

## 9. Testing Strategy

- Runner/configuration:
  - Vitest + React Testing Library for unit/integration tests
  - Playwright for role-based E2E flows across customer, waiter, kitchen, cashier, manager, and owner journeys
  - Contract fixture validation for consumed REST and websocket payloads
- Test locations:
  - `tests/unit/` for pure client logic and helpers
  - `tests/integration/` for route + state + API-client coordination
  - `e2e/` for full-browser flows
- Task Mode classification guide:
  - `NO-TEST`: Tailwind token wiring, Docker static-host config, manifest updates, route scaffolding
  - `IMPLEMENT-FIRST`: dashboard shells, responsive layout work, visual polish, QR scanner UX, role-specific empty/error states
  - `BDD-TDD`: offline queue ordering, role-guard logic, cart math, websocket reconnection behavior
  - `CONTRACT-TDD`: API client adapters, route loaders/actions, websocket schema adapters
  - `CONTRACT-CDC`: consumed REST fixtures and websocket message fixtures for `/v1/ws` and `/v1/manager/analytics/live`
- E2E approach:
  - Cover register/login -> select role -> scan QR -> place order -> realtime order updates -> feedback
  - Cover waiter, kitchen, cashier, manager, and owner role journeys separately
- Performance/load approach:
  - Track Core Web Vitals, bundle size, and PWA installability scores
  - Validate mobile performance on QR scan, menu browsing, and dashboard hydration

## 10. Infrastructure Requirements

- Database setup:
  - None
  - Client-side persistence uses IndexedDB + Cache Storage only
- Environment variables:
  - `VITE_PUBLIC_APP_URL`
  - `VITE_API_BASE_URL`
  - `VITE_AUTH_BASE_URL`
  - `VITE_WS_URL`
  - `VITE_ANALYTICS_WS_URL`
  - `VITE_TRACE_HEADER`
  - `VITE_PWA_NAME`
  - `VITE_PWA_SHORT_NAME`
- Environment contract:
  - Supported build and deployment environments: `development`, `test`, `staging`, `production`.
  - The repository-local `.env.example` is the canonical onboarding contract for the Vite variables above. No parent-workspace or sibling-repository env file is part of this frontend contract.
  - `VITE_PUBLIC_APP_URL` must resolve to the canonical Cauppo public domain for the target environment, for example `https://app.cauppo.com` in production.
- Required Docker configuration:
  - Multi-stage Bun build for the SPA bundle
  - Minimal static runtime image with a `/health` endpoint
  - Expose port `5173` in local development and container runtime port `8080` behind Traefik in deployed mode
- Health check endpoint specification:
  - `GET /health`
  - Returns static `ok` plus build version metadata
- Port assignment:
  - Dev server `5173`
  - Container runtime `8080` behind Traefik

## 11. Service-Specific Notes

- The design system must keep the Olive Green / Gold brand identity from `docs/ui-canvas.md` while preserving role-specific layouts.
- The app is installable and must support offline menu browsing plus queued order submission when connectivity returns.
- Manager uses two realtime channels: unified operational `/v1/ws` and dedicated `/v1/manager/analytics/live`.
- Owner views are REST-only in the canonical model; do not create owner websocket flows.