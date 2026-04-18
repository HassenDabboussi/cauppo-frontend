# Sprint 10 Owner Matrix

## Scope

- Base URL: `http://app.cauppo.localhost`
- Stack: live frontend, Traefik, user-service, analytics-service, feedback-service
- Network policy: no mocked network, no route fixtures, no placeholder adapters
- Role boundary: owner-only reads and mutations; invitee completion and non-owner flows are out of scope
- Phase: Live owner verification

## Ordered Verification Sequence

| Seq | Route | Live read or mutation proof | Spec | Expected proof |
| --- | --- | --- | --- | --- |
| 1 | `/owner` | `GET /v1/owner/analytics/overview` | `e2e/owner-dashboard.spec.ts` | Returns `200` and canonical owner overview aggregate keys render through the owner overview route |
| 1 | `/owner` | `GET /v1/owner/analytics/stats` | `e2e/owner-dashboard.spec.ts` | Returns `200` and canonical owner stats aggregate keys render through the owner overview route |
| 1 | `/owner/feedback` | `GET /v1/owner/analytics/feedback/global` | `e2e/owner-dashboard.spec.ts` | Returns `200` and canonical feedback-global aggregate keys remain owner-readable |
| 2 | `/owner/analytics` | Clean route render through the owner shell | `e2e/owner-dashboard.spec.ts` | Route loads with owner analytics heading and no route-shell crash |
| 2 | `/owner/feedback` | Clean route render through the owner shell | `e2e/owner-dashboard.spec.ts` | Route loads with aggregate-only owner feedback UI and no route-shell crash |
| 2 | `/owner/profile` | `GET /v1/owner/organization` | `e2e/owner-dashboard.spec.ts` | Route loads with organization profile heading and persisted owner organization read |
| 2 | `/owner/restaurants` | `GET /v1/owner/restaurants` | `e2e/owner-dashboard.spec.ts` | Route loads with restaurants heading and canonical owner restaurants list read |
| 2 | `/owner/managers` | `GET /v1/owner/restaurants` | `e2e/owner-dashboard.spec.ts` | Route loads with managers heading and restaurant-scoped owner handoff shell |
| 3 | `/owner/restaurants` | `POST /v1/owner/restaurants` | `e2e/owner-restaurant-onboarding.spec.ts` | Owner can submit the canonical restaurant create DTO and see the new restaurant immediately |
| 4 | `/owner/restaurants` | `PUT /v1/owner/restaurants/{restaurantId}` | `e2e/owner-restaurant-onboarding.spec.ts` | Owner can update branding and operational fields after canonical create and confirm persistence on reload |
| 4 | `/owner/restaurants` | Timed-out `PUT /v1/owner/restaurants/{restaurantId}` followed by the next authoritative owner read | `e2e/owner-restaurant-onboarding.spec.ts` | If the update response is uncertain from the test perspective, the next owner read shows the final persisted restaurant state without requiring a duplicate update |
| 5 | `/owner/managers` | `POST /v1/owner/restaurants/{restaurantId}/managers` | `e2e/owner-manager-invite.spec.ts` | Owner can send a manager invitation receipt for the selected restaurant without expanding scope into invitee completion |
| 6 | `/owner/managers` | `GET /v1/invitations?status=PENDING...` | `e2e/owner-manager-invite.spec.ts` | Pending invitation becomes visible via the canonical owner-scoped invitations feed, not the roster contract |
| 6 | `/owner/managers` | Uncertain `POST /v1/owner/restaurants/{restaurantId}/managers` followed by owner-scoped invitation and roster reads | `e2e/owner-manager-invite.spec.ts` | After a timeout or rerun, owner-only reads resolve to either the canonical pending invitation feed or the active or inactive roster contract without assuming a duplicate write receipt |
| 7 | `/owner/restaurants` | `DELETE /v1/owner/restaurants/{restaurantId}` launched from the `/owner/restaurants` table Actions menu only | `e2e/owner-restaurant-onboarding.spec.ts` | Owner must type the exact restaurant name before confirming delete intent, and the live delete resolves to soft-deactivation semantics that remain on `/owner/restaurants` with either inactive-row visibility or removal from the active table |
| 8 | `/owner/managers` | Inline resend through `POST /v1/owner/restaurants/{restaurantId}/managers` plus canonical `GET /v1/invitations` refresh | `e2e/owner-manager-invite.spec.ts` | Owner sees either explicit `EXPIRED` visibility or a refreshed 7-day validity window from the latest invitation read, while roster visibility remains assignment-only |
| 9 | `/owner/profile -> /owner/subscription` | Owner profile navigation plus `GET /v1/owner/subscriptions` and `GET /v1/owner/restaurants/{restaurantId}/subscription` | `e2e/owner-subscription.spec.ts` | Owner enters the read-only billing surface from the profile workspace, then inspects restaurant-scoped plan, status, next payment, and billing history without payment-execution or renewal controls |
| 10 | `/owner/profile -> /owner/transfer` | Owner profile navigation plus `POST /v1/owner/organization/transfer`, `GET /v1/owner/organization/transfer`, and `DELETE /v1/owner/organization/transfer/{transferId}` | `e2e/owner-transfer.spec.ts` | Current-owner visibility enters the transfer workspace from profile, then covers initiate and cancel reads with `expiresAt`, while recipient acceptance, completion, and payment controls remain absent |

## Owner-Only Verification Boundary

- The matrix must continue to prove real stack behavior, not selector drift or mocked data.
- The known live boundary is the canonical pending-invitation read path: `GET /v1/invitations` is the source of truth for owner-side pending visibility, and current live reads may still return an empty `invitations` array after a successful invite mutation.
- A successful `POST /v1/owner/restaurants/{restaurantId}/managers` receipt is not accepted as durable pending visibility proof.
- The retry-safety checks intentionally treat a live mutation as uncertain before its response is observed, then require the next owner-scoped read to prove the authoritative final state without a duplicate mutation assumption.

## Focused Suite

```powershell
$env:PLAYWRIGHT_BASE_URL='http://app.cauppo.localhost'
bunx playwright test e2e/owner-dashboard.spec.ts e2e/owner-restaurant-onboarding.spec.ts e2e/owner-manager-invite.spec.ts e2e/owner-subscription.spec.ts e2e/owner-transfer.spec.ts --reporter=list
```