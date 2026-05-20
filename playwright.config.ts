import { defineConfig } from '@playwright/test'

import { playwrightHarnessEnv } from './e2e/test-env.js'
import { sprint27CustomerCertificationSpecs } from './e2e/sprint27-customer-certification-plan.js'
import { sprint28CustomerProductCertificationSpecs } from './e2e/sprint28-customer-product-certification-plan.js'
import { sprint29TableOrderingCertificationSpecs } from './e2e/sprint29-table-ordering-certification-plan.js'
import { sprint30WaiterCertificationSpecs } from './e2e/sprint30-waiter-certification-plan.js'

const phase3ProofLaneEnabled = process.env.CAUPPO_PLAYWRIGHT_PHASE3_PROOF === 'true'
const sprint18Phase4ProofLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_SPRINT18_PHASE4_PROOF === 'true'
const sprint23ManagerCertificationLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_SPRINT23_MANAGER_CERTIFICATION === 'true'
const finalAuthCertificationLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_FINAL_AUTH_CERTIFICATION === 'true'
const sprint24RemediationCertificationLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_SPRINT24_REMEDIATION_CERTIFICATION === 'true'
const sprint25RemediationCertificationLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_SPRINT25_REMEDIATION_CERTIFICATION === 'true'
const sprint26CashierCertificationLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_SPRINT26_CASHIER_CERTIFICATION === 'true'
const sprint27CustomerCertificationLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_SPRINT27_CUSTOMER_CERTIFICATION === 'true'
const sprint28CustomerProductCertificationLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_SPRINT28_CUSTOMER_PRODUCT_CERTIFICATION === 'true'
const sprint29TableOrderingCertificationLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_SPRINT29_TABLE_ORDERING_CERTIFICATION === 'true'
const sprint30WaiterCertificationLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_SPRINT30_WAITER_CERTIFICATION === 'true'
const sprint32AllIssuesCertificationLaneEnabled =
  process.env.CAUPPO_PLAYWRIGHT_SPRINT32_ALL_ISSUES_CERTIFICATION === 'true'
const phase3ProofSpecs = ['phase-3-auth-bootstrap.spec.ts', 'phase-3-auth-fail-closed.spec.ts']
const sprint18Phase4ProofSpecs = [
  'sprint-18-phase-4-lane-a.spec.ts',
  'sprint-18-phase-4-lane-b.spec.ts',
]
const finalAuthCertificationSpecs = [
  'final-auth-registration.spec.ts',
  'final-auth-login.spec.ts',
  'final-auth-recovery.spec.ts',
  'final-auth-owner.spec.ts',
]
const sprint23ManagerCertificationSpecs = [
  'manager/owner-to-manager-invite.spec.ts',
  'manager/manager-to-staff-invite.spec.ts',
  'manager/manager-overview-and-analytics.spec.ts',
  'manager/manager-menu-operations.spec.ts',
  'manager/manager-tables-qr-operations.spec.ts',
  'manager/manager-settings-service-mode.spec.ts',
  'manager/manager-promotions-operations.spec.ts',
  'manager/manager-feedback-operations.spec.ts',
]
const sprint24RemediationCertificationSpecs = [
  'waiter/remediation/waiter-replay-isolation.spec.ts',
  'waiter/remediation/waiter-active-role-and-layout.spec.ts',
  'waiter/remediation/waiter-history-and-table-metadata.spec.ts',
]
const sprint25RemediationCertificationSpecs = [
  'kitchen/kitchen-invitation-flow.spec.ts',
  'kitchen/kitchen-queue-view.spec.ts',
  'kitchen/kitchen-start-preparing.spec.ts',
  'kitchen/kitchen-mark-ready.spec.ts',
  'kitchen/kitchen-ready-completion.spec.ts',
  'kitchen/kitchen-realtime-notifications.spec.ts',
  'kitchen/kitchen-self-service-empty-state.spec.ts',
  'kitchen/kitchen-stats-modal.spec.ts',
]
const sprint26CashierCertificationSpecs = [
  'cashier/cashier-invitation-flow.spec.ts',
  'cashier/cashier-dashboard.spec.ts',
  'cashier/cashier-ticket-modal.spec.ts',
  'cashier/cashier-mark-paid.spec.ts',
  'cashier/cashier-paid-tab.spec.ts',
  'cashier/cashier-realtime-notifications.spec.ts',
  'cashier/cashier-realtime-replay.spec.ts',
  'cashier/cashier-realtime-degraded.spec.ts',
]
const dedicatedProofLaneEnabled =
  phase3ProofLaneEnabled ||
  sprint18Phase4ProofLaneEnabled ||
  sprint23ManagerCertificationLaneEnabled ||
  finalAuthCertificationLaneEnabled ||
  sprint24RemediationCertificationLaneEnabled ||
  sprint25RemediationCertificationLaneEnabled ||
  sprint26CashierCertificationLaneEnabled ||
  sprint27CustomerCertificationLaneEnabled ||
  sprint28CustomerProductCertificationLaneEnabled ||
  sprint29TableOrderingCertificationLaneEnabled ||
  sprint30WaiterCertificationLaneEnabled ||
  sprint32AllIssuesCertificationLaneEnabled
const dedicatedProofSpecs = phase3ProofLaneEnabled
  ? phase3ProofSpecs
  : sprint18Phase4ProofLaneEnabled
    ? sprint18Phase4ProofSpecs
    : sprint23ManagerCertificationLaneEnabled
      ? sprint23ManagerCertificationSpecs
      : finalAuthCertificationLaneEnabled
        ? finalAuthCertificationSpecs
        : sprint24RemediationCertificationLaneEnabled
          ? sprint24RemediationCertificationSpecs
          : sprint25RemediationCertificationLaneEnabled
            ? sprint25RemediationCertificationSpecs
            : sprint26CashierCertificationLaneEnabled
              ? sprint26CashierCertificationSpecs
              : sprint27CustomerCertificationLaneEnabled
                ? sprint27CustomerCertificationSpecs
                : sprint28CustomerProductCertificationLaneEnabled
                  ? sprint28CustomerProductCertificationSpecs
                  : sprint29TableOrderingCertificationLaneEnabled
                    ? sprint29TableOrderingCertificationSpecs
                    : sprint30WaiterCertificationLaneEnabled
                      ? sprint30WaiterCertificationSpecs
                      : sprint32AllIssuesCertificationLaneEnabled
                        ? undefined
                        : []

export default defineConfig({
  testDir: './e2e',
  fullyParallel: !dedicatedProofLaneEnabled,
  testIgnore: dedicatedProofLaneEnabled
    ? []
    : [
        ...phase3ProofSpecs,
        ...sprint18Phase4ProofSpecs,
        ...finalAuthCertificationSpecs,
        ...sprint24RemediationCertificationSpecs,
        ...sprint25RemediationCertificationSpecs,
        ...sprint26CashierCertificationSpecs,
        ...sprint27CustomerCertificationSpecs,
        ...sprint28CustomerProductCertificationSpecs,
        ...sprint29TableOrderingCertificationSpecs,
        ...sprint30WaiterCertificationSpecs,
        'waiter/sprint30-waiter-routes.spec.ts',
        'waiter/sprint30-waiter-certification.spec.ts',
      ],
  testMatch: dedicatedProofLaneEnabled ? dedicatedProofSpecs : undefined,
  timeout: dedicatedProofLaneEnabled ? 240_000 : undefined,
  use: {
    baseURL: playwrightHarnessEnv.baseURL,
    trace: 'on-first-retry',
  },
  workers: dedicatedProofLaneEnabled ? 1 : undefined,
})
