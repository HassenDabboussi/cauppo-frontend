// @vitest-environment node

import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const repoRoot = resolve(frontendRoot, '..')
const userServiceRoot = resolve(repoRoot, 'user-service')
const feedbackServiceRoot = resolve(repoRoot, 'feedback-service')
const makefilePath = resolve(repoRoot, 'Makefile')
const frontendPackageJsonPath = resolve(frontendRoot, 'package.json')
const verifyAllSuitesScript = resolve(repoRoot, 'scripts', 'verify-all-suites.mjs')

type FrontendPackageJson = {
  scripts?: Record<string, string>
}

function readText(filePath: string) {
  return readFileSync(filePath, 'utf8')
}

function hasMakeTarget(makefileSource: string, target: string) {
  return new RegExp(`^${target}:(?:\\s|$)`, 'm').test(makefileSource)
}

describe('repo-root suite inventory authority', () => {
  it('keeps suite inventory on service-owned entrypoints instead of a repo-root all-suites verifier', () => {
    const makefile = readText(makefilePath)
    const frontendPackageJson = JSON.parse(readText(frontendPackageJsonPath)) as FrontendPackageJson
    const feedbackHostWrapperDeclared = hasMakeTarget(makefile, 'feedback-service-verify-host')
    const userHostWrapperDeclared = hasMakeTarget(makefile, 'user-service-verify-host')

    expect(existsSync(verifyAllSuitesScript)).toBe(false)
    expect(userHostWrapperDeclared).toBe(true)
    expect(feedbackHostWrapperDeclared).toBe(true)
    expect(makefile).toContain(
      `cd ${userServiceRoot.includes(' ') ? 'user-service' : 'user-service'} && bun run verify:host`,
    )
    expect(makefile).toContain(
      `cd ${feedbackServiceRoot.includes(' ') ? 'feedback-service' : 'feedback-service'} && bun run verify:host`,
    )
    expect(frontendPackageJson.scripts?.test).toBe('vitest run')
    expect(frontendPackageJson.scripts?.['test:integration:compose-backed']).toBe(
      'vitest run --config vitest.compose-backed.config.ts',
    )
    expect(frontendPackageJson.scripts?.['test:e2e']).toBe('node ./e2e/run-playwright.mjs host-run')
    expect(frontendPackageJson.scripts?.['test:e2e:compose-backed']).toBe(
      'node ./e2e/run-playwright.mjs compose-backed',
    )
  })
})
