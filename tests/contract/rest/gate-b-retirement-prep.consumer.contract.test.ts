import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const currentDirectory = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(currentDirectory, '../../../../')
const isolatedTestEnvPath = resolve(repoRoot, 'envs/.env.test')
const composeFilePath = resolve(repoRoot, 'docker-compose.yml')

const isolatedTestEnv = readFileSync(isolatedTestEnvPath, 'utf8')
const composeFile = readFileSync(composeFilePath, 'utf8')

describe('Gate B retirement-preparation consumer contract', () => {
  it('removes the explicit Gate A dual fallback allowlist once retirement-prep completes and cutover lands', () => {
    expect(isolatedTestEnv).not.toContain('CAUPPO_ACTIVE_ROLE_GATE_A_MODE=')
    expect(isolatedTestEnv).not.toContain('CAUPPO_ACTIVE_ROLE_GATE_A_APPROVED_CONSUMERS=')
    expect(isolatedTestEnv).not.toContain('CAUPPO_ACTIVE_ROLE_GATE_A_BLOCKED_CONSUMERS=')
  })

  it('red: normal isolated-test browser runtime does not depend on PAT-backed login-client artifacts', () => {
    expect(isolatedTestEnv).not.toMatch(/^IAM_LOGIN_CLIENT=/m)
    expect(isolatedTestEnv).not.toMatch(
      /^USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE=/m,
    )
    expect(composeFile).not.toContain('zitadel-isolated-test-state-guard:')
    expect(composeFile).not.toContain('IAM_LOGIN_CLIENT: ${IAM_LOGIN_CLIENT}')
    expect(composeFile).not.toContain(
      'USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE: ${USER_SERVICE_ZITADEL_LOGIN_CLIENT_PAT_FILE}',
    )
  })

  it('red: normal isolated-test browser runtime does not keep complement-token wiring on the shared compose graph', () => {
    expect(composeFile).not.toContain('zitadel-complement-token-target:')
    expect(composeFile).not.toContain('/zitadel-complement-token-target')
    expect(composeFile).not.toContain('complement-token')
  })
})