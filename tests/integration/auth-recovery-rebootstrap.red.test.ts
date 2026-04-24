// @vitest-environment node

import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const repoRoot = resolve(frontendRoot, '..')
const makefilePath = resolve(repoRoot, 'Makefile')
const envReadmePath = resolve(repoRoot, 'envs', 'README.md')
const setupDocPath = resolve(repoRoot, 'docs', 'setup.md')
const authIntegrationDocPath = resolve(repoRoot, 'docs', 'zitadel-auth-integration.md')
const retiredRecoveryScriptPath = resolve(repoRoot, 'scripts', 'auth-recovery-bundle.mjs')
const retiredBootstrapScriptPath = resolve(
  repoRoot,
  'scripts',
  'bootstrap-zitadel-management-client.mjs',
)

function readText(filePath: string) {
  return readFileSync(filePath, 'utf8')
}

describe('repo-root auth recovery rebootstrap guard', () => {
  it('fails closed on stale recovery bundles and keeps manual reconfiguration outside repo-root authority', () => {
    const makefile = readText(makefilePath)
    const envReadme = readText(envReadmePath)
    const setupDoc = readText(setupDocPath)
    const authIntegrationDoc = readText(authIntegrationDocPath)

    expect(existsSync(retiredRecoveryScriptPath)).toBe(false)
    expect(existsSync(retiredBootstrapScriptPath)).toBe(false)
    expect(makefile).not.toContain('auth-recovery-bundle')
    expect(makefile).not.toContain('bootstrap-zitadel-management-client')
    expect(makefile).not.toContain('auth-manifest')

    expect(envReadme).toContain(
      'if no valid bundle exists, redo manual Zitadel console setup for that environment instead of falling back to a repo-root helper',
    )
    expect(setupDoc).toContain(
      'If no valid bundle exists, treat the restore as a clean environment initialization.',
    )
    expect(authIntegrationDoc).toContain('The fallback is a clean init for that environment')
    expect(authIntegrationDoc).toContain('Do not reuse or copy a PAT from another environment.')
  })
})
