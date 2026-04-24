// @vitest-environment node

import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, it } from 'vitest'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const repoRoot = resolve(frontendRoot, '..')
const verifyAllSuitesScript = resolve(repoRoot, 'scripts', 'verify-all-suites.mjs')
const commandTimeoutMs = 30_000

function writeVerifierProbe(stubDir: string, captureFile: string) {
  const probePath = resolve(stubDir, 'verify-all-suites-provenance-probe.mjs')

  writeFileSync(
    probePath,
    [
      "import fs from 'node:fs'",
      "import childProcess from 'node:child_process'",
      "import { syncBuiltinESMExports } from 'node:module'",
      "import { pathToFileURL } from 'node:url'",
      '',
      'const captureFile = process.env.CAUPPO_ENV_PROVENANCE_CAPTURE_FILE',
      'const verifierPath = process.env.CAUPPO_VERIFY_ALL_SUITES_SCRIPT',
      '',
      'if (!captureFile || !verifierPath) {',
      "  throw new Error('Probe missing required capture or verifier env variables.')",
      '}',
      '',
      "process.env.CAUPPO_ENV = 'development'",
      "process.env.NODE_ENV = 'development'",
      "process.env.CAUPPO_ENV_PROVENANCE = 'development-shell'",
      "process.env.CAUPPO_AUTH_MANIFEST_FILE = 'envs/auth-manifests/development.auth-manifest.env'",
      "process.env.FRONTEND_VITE_APP_ENV = 'development'",
      '',
      'childProcess.spawnSync = (command, args, options = {}) => {',
      '  if (!fs.existsSync(captureFile)) {',
      '    fs.writeFileSync(',
      '      captureFile,',
      '      JSON.stringify(',
      '        {',
      '          command,',
      '          args,',
      '          liveEnv: {',
      '            CAUPPO_ENV: options.env?.CAUPPO_ENV ?? null,',
      '            NODE_ENV: options.env?.NODE_ENV ?? null,',
      '            CAUPPO_ENV_PROVENANCE: options.env?.CAUPPO_ENV_PROVENANCE ?? null,',
      '            CAUPPO_AUTH_MANIFEST_FILE: options.env?.CAUPPO_AUTH_MANIFEST_FILE ?? null,',
      '            FRONTEND_VITE_APP_ENV: options.env?.FRONTEND_VITE_APP_ENV ?? null,',
      '          },',
      '        },',
      '        null,',
      '        2,',
      '      ),',
      '    )',
      '  }',
      '',
      "  return { status: 23, stdout: '', stderr: 'probe blocked compose invocation' }",
      '}',
      '',
      'syncBuiltinESMExports()',
      "process.argv = ['node', verifierPath, '--compose-e2e-only']",
      '',
      'const verifierModule = await import(pathToFileURL(verifierPath).href)',
      '',
      'try {',
      '  await verifierModule.main()',
      '} catch (error) {',
      '  const message = error instanceof Error ? error.stack ?? error.message : String(error)',
      '  console.error(message)',
      '  process.exitCode = 1',
      '}',
    ].join('\n'),
  )

  return probePath
}

function formatFailure(result: ReturnType<typeof spawnSync>, captureFile: string) {
  const stdout = result.stdout?.toString().trim()
  const stderr = result.stderr?.toString().trim()
  const capture = existsSync(captureFile) ? readFileSync(captureFile, 'utf8').trim() : '<missing>'
  const fragments = [`Exit code: ${result.status ?? 'null'}`, `Compose handoff capture: ${capture}`]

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

describe('repo-root compose env provenance', () => {
  it(
    'fails closed before compose sees development-targeted live env provenance',
    () => {
      const stubDir = mkdtempSync(resolve(tmpdir(), 'cauppo-compose-env-provenance-'))
      const captureFile = resolve(stubDir, 'compose-invocation.json')

      try {
        const probePath = writeVerifierProbe(stubDir, captureFile)

        const result = spawnSync(process.execPath, [probePath], {
          cwd: frontendRoot,
          encoding: 'utf8',
          env: {
            ...process.env,
            CAUPPO_ENV_PROVENANCE_CAPTURE_FILE: captureFile,
            CAUPPO_VERIFY_ALL_SUITES_SCRIPT: verifyAllSuitesScript,
          },
          timeout: commandTimeoutMs,
        })

        const composeInvocationCaptured = existsSync(captureFile)

        if (result.error) {
          throw new Error(formatFailure(result, captureFile))
        }

        if (result.status === 0 || composeInvocationCaptured) {
          throw new Error(
            [
              'Repo-root compose verification accepted development-targeted live env provenance instead of failing closed before the compose gate.',
              'Expected behavior for Task 1.5: the repo root must reject ambiguous, mixed, or development-targeted provenance before any compose-backed verification step is spawned.',
              formatFailure(result, captureFile),
            ].join('\n\n'),
          )
        }
      } finally {
        rmSync(stubDir, { force: true, recursive: true })
      }
    },
    commandTimeoutMs,
  )
})
