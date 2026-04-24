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
const canonicalVerifierPath = resolve(repoRoot, 'scripts', 'verify-all-suites.mjs')

function readText(filePath: string) {
  return readFileSync(filePath, 'utf8')
}

function getMakeTargets(makefileSource: string) {
  return [...makefileSource.matchAll(/^([A-Za-z0-9][A-Za-z0-9_.-]*):(?:\s|$)/gm)].map(
    ([, target]) => target,
  )
}

describe('repo-root commit-readiness authority', () => {
  it('keeps repo-root authority on direct compose wrappers and focused service entrypoints instead of a meta verifier', () => {
    const makefile = readText(makefilePath)
    const makeTargets = getMakeTargets(makefile)

    expect(existsSync(canonicalVerifierPath)).toBe(false)
    expect(makeTargets).toEqual(
      expect.arrayContaining([
        'release-development-occupancy',
        'up',
        'down',
        'ps',
        'isolated-test-postgres',
        'frontend-e2e-debug',
        'user-service-verify-host',
        'feedback-service-verify-host',
      ]),
    )
    expect(makefile).not.toMatch(/^verify-all-suites:\s*$/m)
    expect(makefile).not.toContain('scripts/verify-all-suites.mjs')
    expect(makefile).toContain(
      'Thin aliases around the approved isolated-test direct-compose authority.',
    )
  })
})
