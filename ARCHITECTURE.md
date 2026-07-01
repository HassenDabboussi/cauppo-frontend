# frontend Architecture

Version: 1.1-hardened
Date: 2026-05-31
Language: TypeScript
Framework: React + Vite

## 1. Responsibility

frontend owns the Cauppo browser/PWA experience:

- Public auth, registration, recovery, invitation, and role selection pages.
- Customer scanner, table workspace, menu, shared cart, order tracking, feedback, and profile/hub routes.
- Waiter, kitchen, cashier, manager, and owner workspaces.
- API adapters, WebSocket clients, route guards, active-role session handling, and UI state.
- Tunisian dinar display formatting with `DT` suffix.

It does not own backend data, identity issuance, credentials, role authority, table/order state, feedback authority, analytics calculations, or event delivery.

## 2. Runtime Dependencies

| Dependency | Purpose |
|---|---|
| user-service | Auth orchestration, active-role sessions, profile, manager/owner organization data |
| menu-service | Table context, menu browsing, manager catalog/table/promotion management |
| order-service | Customer table sessions, shared cart, orders, waiter/kitchen/cashier workflows |
| feedback-service | Customer feedback and manager/owner feedback views |
| analytics-service | Manager/owner analytics and manager live analytics socket |
| notification-service | Operational WebSocket |
| Zitadel | OIDC identity authority behind user-service/browser auth |

The production container serves the built frontend on port `8080`; local Vite dev uses `5173`.

## 3. Routes

Routes are registered in `src/routes/app-router.tsx`.

| Route family | Purpose |
|---|---|
| `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/role-picker` | Public auth and recovery |
| `/invitation/:token` | Invitation validation/acceptance |
| `/scanner` | Customer QR/manual table entry |
| `/table/:tableId`, `/table/:tableId/menu`, `/table/:tableId/cart` | Customer table workspace |
| `/order/:orderId`, `/order/:orderId/feedback` | Customer order tracking and feedback |
| `/profile/*` | Customer hub/account/history/feedback profile area |
| `/waiter`, `/waiter/orders`, `/waiter/orders/:orderId`, `/waiter/scan`, `/waiter/assist`, `/waiter/profile` | Waiter workspace |
| `/kitchen` | Kitchen workspace |
| `/cashier`, `/cashier/profile` | Cashier workspace |
| `/manager/overview`, `/manager/analytics`, `/manager/menu`, `/manager/staff`, `/manager/tables`, `/manager/promotions`, `/manager/feedback`, `/manager/profile`, `/manager/settings` | Manager workspace |
| `/owner`, `/owner/analytics`, `/owner/restaurants`, `/owner/managers`, `/owner/feedback`, `/owner/profile`, `/owner/subscription`, `/owner/transfer` | Owner workspace |

## 4. Auth and Role Handling

- Zitadel access tokens prove identity.
- user-service active-role sessions prove Cauppo business role/context.
- Protected REST requests send `Authorization: Bearer <token>` and `X-Cauppo-Active-Role`.
- WebSocket requests use the shared subprotocol carrier because browsers cannot attach custom headers to WebSocket upgrades.
- The frontend stores an opaque active-role reference; it must not synthesize role authority from local state.
- On token refresh, the frontend refreshes the active-role session before continuing protected requests.
- On logout or explicit role switch, the frontend revokes active-role state and clears identity tokens.

## 5. API Client Boundaries

The frontend consumes service-owned contracts rather than a backend-for-frontend.

| Client area | Backend owner |
|---|---|
| Auth, active role, user profile, manager/owner org data | user-service |
| Table context, menus, catalog, tables, promotions | menu-service |
| Table sessions, shared cart, readiness, orders, staff operational flows | order-service |
| Feedback submission/history/moderation/owner summaries | feedback-service |
| Manager and owner analytics | analytics-service |
| Operational realtime | notification-service |

The final API catalog is [docs/api-contract.md](C:/Users/hasse/OneDrive/Desktop/cauppo/docs/api-contract.md).

## 6. Realtime

| Socket | Backend | Used by |
|---|---|---|
| `/v1/ws` | notification-service | Customer table/order updates, waiter/kitchen/cashier operational updates, manager operational notifications |
| `/v1/manager/analytics/live` | analytics-service | Manager live analytics dashboard |

Owner analytics is refreshed through REST.

## 7. Product Rules Reflected in UI

- Scanner is the single customer entry point and supports QR camera scanning plus manual table target entry.
- Table workspace is menu-first.
- Shared table ordering uses one table session and one shared cart.
- Browse-only participants can view but cannot mutate.
- Readiness places one shared order when the final active shared participant is ready.
- After placement, attached participants leave the table workspace and track the same placed order.
- Manager overview is today's operational pulse.
- Manager analytics is historical and period-based.
- Owner analytics is organization-wide with restaurant comparison/drill-down.
- Currency is displayed as Tunisian dinar with the `DT` suffix, for example `48.00 DT`.
- Backend schema hardening is intentionally invisible to UI state. The frontend consumes stable service contracts and treats all relational ownership, projection repair, and database constraints as backend concerns.

## 8. Environment Variables

| Variable | Purpose |
|---|---|
| `VITE_PUBLIC_APP_URL` | Public frontend origin |
| `VITE_API_BASE_URL` | REST API base URL through Traefik |
| `VITE_AUTH_BASE_URL` | Zitadel/auth base URL |
| `VITE_APP_ENV` | Runtime environment label |
| `VITE_ZITADEL_CLIENT_ID` | Browser OIDC client ID |
| `VITE_ZITADEL_PROJECT_ID` | Zitadel project ID |
| `VITE_ZITADEL_AUDIENCE` | Expected audience value |
| `VITE_ZITADEL_AUDIENCE_SCOPE` | Audience scope requested from Zitadel |
| `VITE_WS_URL` | notification-service WebSocket URL |
| `VITE_ANALYTICS_WS_URL` | analytics-service WebSocket URL |
| `VITE_TRACE_HEADER` | Trace header name |
| `VITE_PWA_NAME`, `VITE_PWA_SHORT_NAME` | PWA manifest names |

## 9. Verification

Run from `frontend/`:

```bash
bun run type-check
bun run test
bun run test:e2e
```

After meaningful UI changes, verify with browser coverage or Playwright against the appropriate `isolated-test` or `development` lane.
