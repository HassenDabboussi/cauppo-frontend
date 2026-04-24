// @vitest-environment node

import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const runnerPath = resolve(frontendRoot, 'e2e', 'run-sprint-18-phase-4-proof.mjs')
const commandTimeoutMs = 30_000

function writeRunnerProbe(stubDir: string, captureFile: string) {
  const probePath = resolve(stubDir, 'run-sprint-18-phase-4-proof-probe.mjs')

  writeFileSync(
    probePath,
    [
      "import fs from 'node:fs'",
      "import childProcess from 'node:child_process'",
      "import { syncBuiltinESMExports } from 'node:module'",
      "import { pathToFileURL } from 'node:url'",
      '',
      'const captureFile = process.env.CAUPPO_SPRINT18_CAPTURE_FILE',
      'const runnerPath = process.env.CAUPPO_SPRINT18_RUNNER_PATH',
      '',
      'if (!captureFile || !runnerPath) {',
      "  throw new Error('Probe missing required capture or runner env variables.')",
      '}',
      '',
      'childProcess.spawnSync = (command, args, options = {}) => {',
      '  fs.writeFileSync(',
      '    captureFile,',
      '    JSON.stringify({',
      '      command,',
      '      args,',
      '      dedicatedSpecs: args.filter((arg) => arg.includes(`sprint-18-phase-4-lane-`)),',
      '      sprint18Proof: options.env?.CAUPPO_PLAYWRIGHT_SPRINT18_PHASE4_PROOF ?? null,',
      '      proofLanes: options.env?.CAUPPO_PLAYWRIGHT_SPRINT18_PHASE4_LANES ?? null,',
      '      liveRuntime: options.env?.CAUPPO_PLAYWRIGHT_LIVE_RUNTIME ?? null,',
      '      proofScope: options.env?.CAUPPO_PLAYWRIGHT_PROOF_SCOPE ?? null,',
      '      rolloutActivation: options.env?.CAUPPO_PLAYWRIGHT_ROLLOUT_ACTIVATION ?? null,',
      '      legacyRetirement: options.env?.CAUPPO_PLAYWRIGHT_LEGACY_RETIREMENT ?? null,',
      '    }),',
      '  )',
      "  return { status: 0, stdout: '', stderr: '' }",
      '}',
      '',
      'syncBuiltinESMExports()',
      "process.argv = ['node', runnerPath, 'compose-backed', '--reporter=line']",
      'await import(pathToFileURL(runnerPath).href)',
    ].join('\n'),
  )

  return probePath
}

describe('Sprint 18 Phase 4 Playwright proof entrypoint', () => {
  it(
    'delegates to the shared compose-backed runner and makes the legacy-only proof policy explicit',
    () => {
      const stubDir = mkdtempSync(resolve(tmpdir(), 'cauppo-sprint18-phase4-proof-'))
      const captureFile = resolve(stubDir, 'sprint18-phase4-entrypoint-capture.json')

      try {
        const probePath = writeRunnerProbe(stubDir, captureFile)
        const result = spawnSync(process.execPath, [probePath], {
          cwd: frontendRoot,
          encoding: 'utf8',
          env: {
            ...process.env,
            CAUPPO_SPRINT18_CAPTURE_FILE: captureFile,
            CAUPPO_SPRINT18_RUNNER_PATH: runnerPath,
          },
          timeout: commandTimeoutMs,
        })

        if (result.error) {
          throw result.error
        }

        expect(result.status).toBe(0)

        const capture = JSON.parse(readFileSync(captureFile, 'utf8')) as {
          command: string
          args: string[]
          dedicatedSpecs: string[]
          sprint18Proof: string | null
          proofLanes: string | null
          liveRuntime: string | null
          proofScope: string | null
          rolloutActivation: string | null
          legacyRetirement: string | null
        }

        expect(capture.command).toBe(process.execPath)
        expect(capture.args[0]).toContain('run-playwright.mjs')
        expect(capture.args).toContain('compose-backed')
        expect(capture.dedicatedSpecs).toEqual([
          'e2e/sprint-18-phase-4-lane-a.spec.ts',
          'e2e/sprint-18-phase-4-lane-b.spec.ts',
        ])
        expect(capture.args).toContain('--reporter=line')
        expect(capture.sprint18Proof).toBe('true')
        expect(capture.proofLanes).toBe('lane-a,lane-b')
        expect(capture.liveRuntime).toBe('legacy-only')
        expect(capture.proofScope).toBe('implementation-proof-only')
        expect(capture.rolloutActivation).toBe('deferred')
        expect(capture.legacyRetirement).toBe('deferred')
      } finally {
        rmSync(stubDir, { force: true, recursive: true })
      }
    },
    commandTimeoutMs,
  )
})
