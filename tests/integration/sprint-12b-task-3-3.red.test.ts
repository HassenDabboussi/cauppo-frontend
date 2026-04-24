// @vitest-environment node

import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, it } from 'vitest'

import {
  ensureComposeBackedPlaywrightRunway,
  resolveComposeRunwayInputs,
} from '../../e2e/compose-runway-proof.mjs'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const repoRoot = resolve(frontendRoot, '..')
const approvedEnvFilePath = resolve(repoRoot, 'envs', '.env.test')
const proofArtifactPath = resolve(repoRoot, 'tmp-sprint12b-task-3-3-proof.json')
const commandTimeoutMs = 60_000

type CheckResult = {
  name: string
  ok: boolean
  details: string
}

function addCheck(results: CheckResult[], name: string, ok: boolean, details: string) {
  results.push({ name, ok, details })
}

function parseDotEnv(filePath: string) {
  const entries: Record<string, string> = {}

  for (const rawLine of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim()

    if (line.length === 0 || line.startsWith('#')) {
      continue
    }

    const separatorIndex = line.indexOf('=')

    if (separatorIndex <= 0) {
      continue
    }

    const key = line.slice(0, separatorIndex).trim()
    let value = line.slice(separatorIndex + 1).trim()

    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1)
    }

    entries[key] = value
  }

  return entries
}

async function postLogin(email: string, password: string) {
  const response = await fetch('http://api.cauppo.localhost/v1/auth/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(commandTimeoutMs),
  })

  const bodyText = await response.text()
  let bodyJson: Record<string, unknown> | null = null

  try {
    bodyJson = JSON.parse(bodyText) as Record<string, unknown>
  } catch {
    bodyJson = null
  }

  return {
    status: response.status,
    bodyText,
    bodyJson,
  }
}

describe('Sprint 12b Task 3.3 isolated-test identity-auth preflight', () => {
  it(
    'fails closed until the auth preflight proves selected-role completion before suites or Playwright claim green',
    async () => {
      const tempProofDir = mkdtempSync(join(tmpdir(), 'cauppo-sprint12b-task-3-3-'))
      const composeProofPath = join(tempProofDir, 'compose-proof.json')
      const checks: CheckResult[] = []
      const blockers: string[] = []
      const envEntries = parseDotEnv(approvedEnvFilePath)

      try {
        let composeProofFailure: Error | undefined

        try {
          await ensureComposeBackedPlaywrightRunway(
            resolveComposeRunwayInputs(repoRoot, composeProofPath),
          )
        } catch (error) {
          composeProofFailure = error instanceof Error ? error : new Error(String(error))
        }

        const composeProof = existsSync(composeProofPath)
          ? (JSON.parse(readFileSync(composeProofPath, 'utf8')) as Record<string, unknown>)
          : null

        addCheck(
          checks,
          'Current compose-backed auth runway stays green through real login',
          composeProofFailure === undefined &&
            composeProof?.status === 'ready-for-playwright' &&
            composeProof?.stages?.realAuthLogin === true,
          composeProofFailure
            ? composeProofFailure.message
            : `compose-backed proof status=${composeProof?.status ?? '<missing>'}, realAuthLogin=${String(composeProof?.stages?.realAuthLogin)}`,
        )

        if (composeProofFailure) {
          blockers.push(
            'Current compose-backed auth runway could not prove the live isolated-test login path before the Task 3.3 red gate evaluated selected-role completion.',
          )
        }

        const loginProbe = await postLogin(
          envEntries.OWNER_E2E_EMAIL ?? '',
          envEntries.OWNER_E2E_PASSWORD ?? '',
        )
        const loginRoles = Array.isArray(loginProbe.bodyJson?.roles)
          ? (loginProbe.bodyJson.roles as Array<Record<string, unknown>>)
          : []
        const ownerRole = loginRoles.find((role) => role?.role === 'OWNER')
        const requiresRoleSelection = loginProbe.bodyJson?.requiresRoleSelection === true
        const tempToken =
          typeof loginProbe.bodyJson?.tempToken === 'string' ? loginProbe.bodyJson.tempToken : null

        addCheck(
          checks,
          'Live isolated-test owner login still returns an OWNER role that requires a selected-role handoff',
          loginProbe.status === 200 &&
            requiresRoleSelection &&
            ownerRole !== undefined &&
            tempToken !== null,
          `status=${loginProbe.status}, requiresRoleSelection=${String(loginProbe.bodyJson?.requiresRoleSelection)}, ownerRoleId=${String(ownerRole?.roleId ?? '<missing>')}, tempTokenPresent=${String(tempToken !== null)}`,
        )

        if (loginProbe.status !== 200) {
          blockers.push(
            'The live isolated-test owner login probe no longer returned 200, so the red gate could not confirm the expected selected-role entry precondition.',
          )
        }

        if (!requiresRoleSelection || ownerRole === undefined || tempToken === null) {
          blockers.push(
            'The live isolated-test login response did not expose the expected temp-token plus OWNER-role handoff that should feed the mandatory selected-role preflight.',
          )
        }

        const selectedRoleStagePresent = composeProof?.stages?.realAuthSelectedRole === true
        addCheck(
          checks,
          'Compose-backed auth runway records a dedicated selected-role completion stage',
          selectedRoleStagePresent,
          selectedRoleStagePresent
            ? 'The compose-backed proof exposes realAuthSelectedRole=true.'
            : `compose-backed proof stages currently expose: ${JSON.stringify(composeProof?.stages ?? null)}`,
        )

        if (!selectedRoleStagePresent) {
          blockers.push(
            'tmp-compose-e2e-sequencing-proof.json proves real login only; it does not expose a realAuthSelectedRole stage before suites or Playwright can claim green.',
          )
        }

        const selectRoleProbeRecorded = composeProof?.checks?.selectRoleProbe !== undefined
        addCheck(
          checks,
          'Compose-backed auth runway records a real POST /v1/auth/select-role proof surface',
          selectRoleProbeRecorded,
          selectRoleProbeRecorded
            ? 'The compose-backed proof records checks.selectRoleProbe.'
            : `compose-backed proof checks currently expose: ${JSON.stringify(Object.keys(composeProof?.checks ?? {}))}`,
        )

        if (!selectRoleProbeRecorded) {
          blockers.push(
            'The current preflight never records a real POST /v1/auth/select-role result, so it cannot prove the selected-role path completed for the isolated-test owner identity.',
          )
        }

        const selectedRoleIdentityRecorded =
          composeProof?.checks?.selectedRoleIdentity !== undefined
        addCheck(
          checks,
          'Compose-backed auth runway records the selected-role identity that reached the owner session boundary',
          selectedRoleIdentityRecorded,
          selectedRoleIdentityRecorded
            ? 'The compose-backed proof records checks.selectedRoleIdentity.'
            : 'No selected-role identity evidence is written to the current compose-backed proof artifact.',
        )

        if (!selectedRoleIdentityRecorded) {
          blockers.push(
            'The current auth preflight never writes the selected-role identity and context that reached the real owner session boundary, so the gate remains incomplete.',
          )
        }

        writeFileSync(
          proofArtifactPath,
          `${JSON.stringify(
            {
              kind: 'sprint-12b-task-3-3-red-proof',
              status: blockers.length === 0 ? 'ready-for-green' : 'blocked',
              checkedAt: new Date().toISOString(),
              checks,
              blockers,
              composeProofPath,
              loginProbe: {
                status: loginProbe.status,
                requiresRoleSelection,
                ownerRoleId: String(ownerRole?.roleId ?? '<missing>'),
                ownerContextId: String(ownerRole?.contextId ?? '<missing>'),
                tempTokenPresent: tempToken !== null,
              },
            },
            null,
            2,
          )}\n`,
          'utf8',
        )

        if (blockers.length > 0) {
          throw new Error(
            [
              'Sprint 12b Task 3.3 red gate is correctly failing.',
              'The isolated-test identity-auth preflight still stops at login and does not yet prove selected-role completion before suites or Playwright can claim green.',
              ...blockers.map((blocker) => `- ${blocker}`),
              `Proof artifact: ${proofArtifactPath}`,
            ].join('\n'),
          )
        }
      } finally {
        rmSync(tempProofDir, { force: true, recursive: true })
      }
    },
    commandTimeoutMs,
  )
})
