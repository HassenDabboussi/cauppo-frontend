import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const currentDirectory = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(currentDirectory, '../../../../')

const developmentEnvPath = resolve(repoRoot, 'envs/.env.development')
const isolatedTestEnvPath = resolve(repoRoot, 'envs/.env.test')
const envReadmePath = resolve(repoRoot, 'envs/README.md')

const developmentEnv = readFileSync(developmentEnvPath, 'utf8')
const isolatedTestEnv = readFileSync(isolatedTestEnvPath, 'utf8')
const envReadme = readFileSync(envReadmePath, 'utf8')

describe('Gate B active-role-only consumer contract - repo-root runtime docs', () => {
  it('red: repo-root env surfaces no longer publish the Sprint 19 Gate A dual-mode control plane as the live runtime target', () => {
    expect(developmentEnv).not.toContain('CAUPPO_ACTIVE_ROLE_GATE_A_MODE=dual')
    expect(isolatedTestEnv).not.toContain('CAUPPO_ACTIVE_ROLE_GATE_A_MODE=dual')
    expect(envReadme).not.toContain(
      'The current compose graph may still start `zitadel-complement-token-target`',
    )
    expect(envReadme).not.toContain(
      'if Session API login brokering remains enabled',
    )
  })
})