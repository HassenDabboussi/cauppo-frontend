// @vitest-environment node

import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const repoRoot = resolve(frontendRoot, '..')
const runPlaywrightScript = resolve(frontendRoot, 'e2e', 'run-playwright.mjs')
const composeProofPath = resolve(repoRoot, 'tmp-compose-e2e-sequencing-proof.json')
const commandTimeoutMs = 30_000

function readComposeProof() {
  if (!existsSync(composeProofPath)) {
    return null
  }

  return JSON.parse(readFileSync(composeProofPath, 'utf8')) as {
    status?: string
    stages?: Record<string, boolean>
    blockers?: string[]
  }
}

function writeRunnerProbe(stubDir: string, captureFile: string) {
  const probePath = resolve(stubDir, 'run-playwright-probe.mjs')

  writeFileSync(
    probePath,
    [
      "import fs from 'node:fs'",
      "import childProcess from 'node:child_process'",
      "import { syncBuiltinESMExports } from 'node:module'",
      "import { pathToFileURL } from 'node:url'",
      '',
      'const captureFile = process.env.CAUPPO_E2E_CAPTURE_FILE',
      'const runnerPath = process.env.CAUPPO_RUN_PLAYWRIGHT_SCRIPT',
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
      '      envSource: options.env?.CAUPPO_PLAYWRIGHT_ENV_SOURCE ?? null,',
      '    }),',
      '  )',
      "  return { status: 0, stdout: '', stderr: '' }",
      '}',
      '',
      'syncBuiltinESMExports()',
      "process.argv = ['node', runnerPath, 'compose-backed', '--list']",
      'await import(pathToFileURL(runnerPath).href)',
    ].join('\n'),
  )

  return probePath
}

function formatFailure(result: ReturnType<typeof spawnSync>, captureFile: string) {
  const stdout = result.stdout?.toString().trim()
  const stderr = result.stderr?.toString().trim()
  const capture = existsSync(captureFile) ? readFileSync(captureFile, 'utf8').trim() : '<missing>'
  const fragments = [
    `Exit code: ${result.status ?? 'null'}`,
    `Playwright handoff capture: ${capture}`,
  ]

  if (stdout) {
    fragments.push(`stdout:\n${stdout}`)
  }

  if (stderr) {
    fragments.push(`stderr:\n${stderr}`)
  }

  if (result.error) {
    fragments.push(`error: ${result.error.message}`)
  }

  return fragments.join('\n\n')
}

describe('compose-backed Playwright sequencing', () => {
  it(
    'fails closed before the Playwright handoff when the isolated-test auth record is incomplete',
    () => {
      const stubDir = mkdtempSync(resolve(tmpdir(), 'cauppo-compose-e2e-sequencing-'))
      const captureFile = resolve(stubDir, 'playwright-handoff.txt')

      try {
        const probePath = writeRunnerProbe(stubDir, captureFile)

        const result = spawnSync(process.execPath, [probePath], {
          cwd: frontendRoot,
          encoding: 'utf8',
          env: {
            ...process.env,
            CAUPPO_E2E_CAPTURE_FILE: captureFile,
            CAUPPO_RUN_PLAYWRIGHT_SCRIPT: runPlaywrightScript,
          },
          timeout: commandTimeoutMs,
        })

        const handedOffToPlaywright = existsSync(captureFile)

        if (result.error) {
          throw new Error(formatFailure(result, captureFile))
        }

        const handoff = handedOffToPlaywright
          ? (JSON.parse(readFileSync(captureFile, 'utf8')) as {
              command: string
              args: string[]
              envSource: string | null
            })
          : null
        const composeProof = readComposeProof()

        expect(
          result.status,
          [
            'Compose-backed browser verification must stop before the Playwright handoff while the isolated-test auth record is still incomplete.',
            formatFailure(result, captureFile),
          ].join('\n\n'),
        ).toBe(1)
        expect(
          handedOffToPlaywright,
          [
            'Compose-backed browser verification must not capture a Playwright handoff while fail-closed auth-record blockers remain visible.',
            formatFailure(result, captureFile),
          ].join('\n\n'),
        ).toBe(false)
        expect(handoff).toBeNull()
        expect(composeProof?.status).toBe('blocked')
        expect(composeProof?.stages?.authRecord).toBe(false)
        expect(composeProof?.stages?.realAuthLogin).toBe(false)
        expect(formatFailure(result, captureFile)).toContain(
          'Approved isolated-test auth record is incomplete.',
        )
      } finally {
        rmSync(stubDir, { force: true, recursive: true })
      }
    },
    commandTimeoutMs,
  )
})
