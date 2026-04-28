import { readFileSync } from 'node:fs'

import { type Page, type Request, expect } from '@playwright/test'

import {
  beginAppOwnedLogin,
  selectOwnerRole,
  waitForSettledOwnerBootstrap,
} from './phase-3-auth-proof'
import { ownerSuiteIdentity } from './test-env.js'

type Sprint18ComposeProofPolicy = {
  liveRuntime: string
  rolloutActivation: string
  legacyRetirement: string
  assertions: string[]
  lanes: Array<{
    id: string
    label: string
    evidenceChannels: string[]
  }>
}

type Sprint18ComposeProofFile = {
  proofPolicy?: Sprint18ComposeProofPolicy
}

export async function authenticateOwnerIntoProtectedRoute(page: Page) {
  await beginAppOwnedLogin(page, {
    email: ownerSuiteIdentity.email,
    password: ownerSuiteIdentity.password,
  })

  const settledBootstrap = await waitForSettledOwnerBootstrap(page)

  if (settledBootstrap.kind === 'role-picker') {
    await selectOwnerRole(page)
  }

  await expect(page).toHaveURL(/\/owner(?:\/|$)/, { timeout: 120_000 })
  await expect(page.getByRole('heading', { name: 'Portfolio Overview' })).toBeVisible()
}

export async function expectActiveRoleRestCarrier(request: Request, activeRoleSessionRef: string) {
  const headers = await request.allHeaders()

  expect(headers.authorization).toMatch(/^Bearer\s+/)
  expect(headers['x-cauppo-active-role']).toBe(activeRoleSessionRef)
  expect(headers['x-cauppo-zitadel-sid']).toBeUndefined()
  expect(headers['x-cauppo-client-id']).toBeUndefined()
}

export function readSprint18ComposeProofPolicy(): Sprint18ComposeProofPolicy {
  const proofFilePath = process.env.CAUPPO_PLAYWRIGHT_COMPOSE_PROOF_FILE

  if (!proofFilePath) {
    throw new Error(
      'Sprint 18 compose-backed proof policy requires CAUPPO_PLAYWRIGHT_COMPOSE_PROOF_FILE.',
    )
  }

  const proofFile = JSON.parse(readFileSync(proofFilePath, 'utf8')) as Sprint18ComposeProofFile

  if (!proofFile.proofPolicy) {
    throw new Error(`Sprint 18 compose-backed proof file is missing proofPolicy: ${proofFilePath}`)
  }

  return proofFile.proofPolicy
}
