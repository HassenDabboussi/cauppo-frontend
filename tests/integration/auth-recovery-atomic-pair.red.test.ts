// @vitest-environment node

import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const repoRoot = resolve(frontendRoot, '..')
const authRecoveryReadmePath = resolve(repoRoot, 'envs', 'auth-recovery', 'README.md')
const recoveryMetadataTemplatePath = resolve(
  repoRoot,
  'envs',
  'auth-recovery',
  'recovery-metadata.example.json',
)
const envReadmePath = resolve(repoRoot, 'envs', 'README.md')
const setupDocPath = resolve(repoRoot, 'docs', 'setup.md')
const authIntegrationDocPath = resolve(repoRoot, 'docs', 'zitadel-auth-integration.md')
const retiredAuthManifestPath = resolve(repoRoot, 'scripts', 'auth-manifest.mjs')
const retiredBootstrapScriptPath = resolve(
  repoRoot,
  'scripts',
  'bootstrap-zitadel-management-client.mjs',
)

function readText(filePath: string) {
  return readFileSync(filePath, 'utf8')
}

describe('repo-root auth recovery atomic pair contract', () => {
  it('keeps recovery template-only and operator-owned instead of reviving repo-root auth-manifest bootstrap metadata', () => {
    const authRecoveryReadme = readText(authRecoveryReadmePath)
    const envReadme = readText(envReadmePath)
    const setupDoc = readText(setupDocPath)
    const authIntegrationDoc = readText(authIntegrationDocPath)

    expect(existsSync(authRecoveryReadmePath)).toBe(true)
    expect(existsSync(recoveryMetadataTemplatePath)).toBe(true)
    expect(existsSync(retiredAuthManifestPath)).toBe(false)
    expect(existsSync(retiredBootstrapScriptPath)).toBe(false)

    expect(authRecoveryReadme).toContain('It is template-only.')
    expect(authRecoveryReadme).toContain(
      'Treat the Zitadel DB backup and `IAM_LOGIN_CLIENT` artifact as an inseparable pair.',
    )
    expect(envReadme).toContain('The DB backup and PAT are a required pair.')
    expect(setupDoc).toContain(
      'Repo-root auth manifests are retired from the approved operator and verification surfaces.',
    )
    expect(authIntegrationDoc).toContain(
      'Sprint 12a Task 1 retired the repo-root bootstrap-manifest helper layer.',
    )
    expect(authIntegrationDoc).toContain(
      'Each bundle must keep these artifacts together for one environment only:',
    )
  })
})
