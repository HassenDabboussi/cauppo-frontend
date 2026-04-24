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
const runPhase3AuthScript = resolve(frontendRoot, 'e2e', 'run-phase-3-auth.mjs')
const commandTimeoutMs = 30_000

function writeRunnerProbe(stubDir: string, captureFile: string) {
  const probePath = resolve(stubDir, 'run-phase-3-auth-probe.mjs')

  writeFileSync(
    probePath,
    [
      "import fs from 'node:fs'",
      "import childProcess from 'node:child_process'",
      "import { syncBuiltinESMExports } from 'node:module'",
      "import { pathToFileURL } from 'node:url'",
      '',
      'const captureFile = process.env.CAUPPO_PHASE3_CAPTURE_FILE',
      'const runnerPath = process.env.CAUPPO_PHASE3_RUNNER_PATH',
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
      '      phase3ProofFlag: options.env?.CAUPPO_PLAYWRIGHT_PHASE3_PROOF ?? null,',
      '      proofLane: options.env?.CAUPPO_PLAYWRIGHT_PHASE3_PROOF_LANE ?? null,',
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

describe('Phase 3 auth Playwright entrypoint', () => {
  it(
    'delegates to the dedicated proof specs and enables the isolated proof lane flag',
    () => {
      const stubDir = mkdtempSync(resolve(tmpdir(), 'cauppo-phase3-auth-entrypoint-'))
      const captureFile = resolve(stubDir, 'phase3-entrypoint-capture.json')

      try {
        const probePath = writeRunnerProbe(stubDir, captureFile)
        const result = spawnSync(process.execPath, [probePath], {
          cwd: frontendRoot,
          encoding: 'utf8',
          env: {
            ...process.env,
            CAUPPO_PHASE3_CAPTURE_FILE: captureFile,
            CAUPPO_PHASE3_RUNNER_PATH: runPhase3AuthScript,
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
          phase3ProofFlag: string | null
          proofLane: string | null
        }

        expect(capture.command).toBe(process.execPath)
        expect(capture.args[0]).toContain('run-playwright.mjs')
        expect(capture.args).toContain('compose-backed')
        expect(capture.args).toContain('e2e/phase-3-auth-bootstrap.spec.ts')
        expect(capture.args).toContain('e2e/phase-3-auth-fail-closed.spec.ts')
        expect(capture.args).toContain('--reporter=line')
        expect(capture.phase3ProofFlag).toBe('true')
        expect(capture.proofLane).toBe('phase-3-auth')
      } finally {
        rmSync(stubDir, { force: true, recursive: true })
      }
    },
    commandTimeoutMs,
  )
})
