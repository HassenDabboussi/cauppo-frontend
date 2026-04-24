// @vitest-environment node

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const runnerPath = resolve(frontendRoot, 'e2e', 'run-playwright.mjs')
const packageJsonPath = resolve(frontendRoot, 'package.json')

type PackageJsonShape = {
  scripts?: Record<string, string>
}

function readPackageJson() {
  return JSON.parse(readFileSync(packageJsonPath, 'utf8')) as PackageJsonShape
}

function readRunnerSource() {
  return readFileSync(runnerPath, 'utf8')
}

describe('frontend provenance wrapper', () => {
  it('keeps service-owned host-run and compose-backed Playwright entrypoints on isolated-test provenance', () => {
    const packageJson = readPackageJson()
    const runnerSource = readRunnerSource()

    expect(packageJson.scripts?.['test:e2e']).toBe('node ./e2e/run-playwright.mjs host-run')
    expect(packageJson.scripts?.['test:e2e:host-run']).toBe(
      'node ./e2e/run-playwright.mjs host-run',
    )
    expect(packageJson.scripts?.['test:e2e:compose-backed']).toBe(
      'node ./e2e/run-playwright.mjs compose-backed',
    )
    expect(runnerSource).toContain(
      "const approvedIsolatedTestEnvFile = resolve(repoRoot, 'envs', '.env.test')",
    )
    expect(runnerSource).toContain('CAUPPO_TEST_ENV_APPROVED=true')
    expect(runnerSource).toContain("CAUPPO_PLAYWRIGHT_ENV_SOURCE: 'isolated-test'")
    expect(runnerSource).toContain('ensureComposeBackedPlaywrightRunway')
    expect(runnerSource).not.toContain('CAUPPO_AUTH_MANIFEST_FILE')
  })
})
