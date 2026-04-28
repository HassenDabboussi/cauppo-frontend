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
const approvedEnvFile = resolve(repoRoot, 'envs', '.env.test')
const composeProofPath = resolve(repoRoot, 'tmp-compose-e2e-sequencing-proof.json')
const commandTimeoutMs = 30_000
const restartDurabilityMismatch = 'CAUPPO_ISOLATED_TEST_ZITADEL_STATE_MODE=legacy-only'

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
  const patchedEnvText = readFileSync(approvedEnvFile, 'utf8').replace(
    'CAUPPO_ISOLATED_TEST_ZITADEL_STATE_MODE=preserve-only',
    restartDurabilityMismatch,
  )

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
      'const approvedEnvFile = process.env.CAUPPO_APPROVED_ENV_FILE',
      'const patchedEnvText = process.env.CAUPPO_PATCHED_ENV_TEXT',
      '',
      'if (!captureFile || !runnerPath) {',
      "  throw new Error('Probe missing required capture or runner env variables.')",
      '}',
      '',
      'const originalExistsSync = fs.existsSync.bind(fs)',
      'const originalReadFileSync = fs.readFileSync.bind(fs)',
      '',
      'if (approvedEnvFile && patchedEnvText) {',
      '  fs.existsSync = (filePath) => {',
      '    if (typeof filePath === "string" && filePath === approvedEnvFile) {',
      '      return true',
      '    }',
      '',
      '    return originalExistsSync(filePath)',
      '  }',
      '',
      '  fs.readFileSync = (filePath, options) => {',
      '    if (typeof filePath === "string" && filePath === approvedEnvFile) {',
      '      const encoding = typeof options === "string" ? options : options?.encoding',
      '',
      '      if (encoding === "utf8" || encoding === "utf-8") {',
      '        return patchedEnvText',
      '      }',
      '',
      '      return Buffer.from(patchedEnvText)',
      '    }',
      '',
      '    return originalReadFileSync(filePath, options)',
      '  }',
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

  return { patchedEnvText, probePath }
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
    'fails closed before the Playwright handoff when the isolated-test restart durability contract is incomplete',
    () => {
      const stubDir = mkdtempSync(resolve(tmpdir(), 'cauppo-compose-e2e-sequencing-'))
      const captureFile = resolve(stubDir, 'playwright-handoff.txt')

      try {
        const { patchedEnvText, probePath } = writeRunnerProbe(stubDir, captureFile)

        const result = spawnSync(process.execPath, [probePath], {
          cwd: frontendRoot,
          encoding: 'utf8',
          env: {
            ...process.env,
            CAUPPO_APPROVED_ENV_FILE: approvedEnvFile,
            CAUPPO_E2E_CAPTURE_FILE: captureFile,
            CAUPPO_PATCHED_ENV_TEXT: patchedEnvText,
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
            'Compose-backed browser verification must stop before the Playwright handoff while the isolated-test restart durability contract is still incomplete.',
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
        expect(composeProof?.stages?.isolatedRestartDurability).toBe(false)
        expect(composeProof?.stages?.authRecord).toBe(true)
        expect(formatFailure(result, captureFile)).toContain(
          'envs/.env.test must declare CAUPPO_ISOLATED_TEST_ZITADEL_STATE_MODE=preserve-only; received legacy-only.',
        )
      } finally {
        rmSync(stubDir, { force: true, recursive: true })
      }
    },
    commandTimeoutMs,
  )
})
