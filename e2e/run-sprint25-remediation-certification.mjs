import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  sprint25RemediationEvidenceMatrix,
  sprint25RemediationCertificationSpecs,
  sprint25RemediationEvidenceTargets,
} from './kitchen/sprint25-remediation-proof-lane.mjs'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const workspaceRoot = resolve(currentDir, '..', '..')
const delegatedRunnerPath = resolve(currentDir, 'run-playwright.mjs')
const certificationArtifactPath = resolve(
  workspaceRoot,
  'tmp-sprint25-remediation-certification.json',
)
const supportedExecutionModes = new Set(['host-run', 'compose-backed'])

const [requestedMode, ...forwardedArgs] = process.argv.slice(2)
const executionMode = supportedExecutionModes.has(requestedMode) ? requestedMode : 'host-run'
const extraArgs = supportedExecutionModes.has(requestedMode) ? forwardedArgs : process.argv.slice(2)

const resolveDockerEnv = () => {
  if (executionMode !== 'compose-backed' || process.env.DOCKER_CONTEXT) {
    return process.env
  }

  const activeContextProbe = spawnSync('docker', ['version'], {
    env: process.env,
    stdio: 'ignore',
  })

  if (activeContextProbe.status === 0) {
    return process.env
  }

  const defaultContextProbe = spawnSync('docker', ['--context', 'default', 'version'], {
    env: process.env,
    stdio: 'ignore',
  })

  if (defaultContextProbe.status === 0) {
    return {
      ...process.env,
      DOCKER_CONTEXT: 'default',
    }
  }

  return process.env
}

const dockerEnv = resolveDockerEnv()

const readEnvValue = (name) => {
  const envFile = readFileSync(resolve(workspaceRoot, 'envs/.env.test'), 'utf8')
  const line = envFile
    .split(/\r?\n/)
    .find((candidate) => candidate.trim().startsWith(`${name}=`))

  return line?.slice(line.indexOf('=') + 1).trim()
}

const resetAuthRateLimitState = () => {
  if (
    executionMode !== 'compose-backed' ||
    process.env.CAUPPO_SPRINT25_REMEDIATION_SKIP_RATE_LIMIT_RESET === 'true'
  ) {
    return
  }

  const redisPassword = readEnvValue('REDIS_PASSWORD')

  if (!redisPassword) {
    console.warn(
      'REDIS_PASSWORD not found in envs/.env.test — skipping auth rate-limit reset',
    )
    return
  }

  const result = spawnSync(
    'docker',
    [
      'compose',
      '--env-file',
      'envs/.env.test',
      'exec',
      '-e',
      `REDISCLI_AUTH=${redisPassword}`,
      '-T',
      'redis',
      'sh',
      '-lc',
      "keys=$(redis-cli -n 1 --scan --pattern 'auth:ratelimit:*'); if [ -n \"$keys\" ]; then printf '%s\\n' \"$keys\" | xargs redis-cli -n 1 del >/dev/null; fi",
    ],
    {
      cwd: workspaceRoot,
      env: {
        ...dockerEnv,
        REDISCLI_AUTH: redisPassword,
      },
      stdio: 'inherit',
    },
  )

  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

resetAuthRateLimitState()

const result = spawnSync(
  process.execPath,
  [delegatedRunnerPath, executionMode, ...sprint25RemediationCertificationSpecs, ...extraArgs],
  {
    env: {
      ...dockerEnv,
      CAUPPO_PLAYWRIGHT_SPRINT25_REMEDIATION_CERTIFICATION: 'true',
      CAUPPO_PLAYWRIGHT_SPRINT25_REMEDIATION_LANE: 'task-6-ready',
    },
    stdio: 'inherit',
  },
)

writeFileSync(
  certificationArtifactPath,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      command: `node ./e2e/run-sprint25-remediation-certification.mjs ${executionMode}`,
      executionMode,
      lane: 'task-6-ready',
      certification: 'sprint25-remediation',
      specs: sprint25RemediationCertificationSpecs,
      exitCode: result.status ?? 1,
      success: result.status === 0,
      signal: result.signal ?? null,
      artifactPath: 'tmp-sprint25-remediation-certification.json',
      evidence: sprint25RemediationEvidenceTargets,
      evidenceMatrix: sprint25RemediationEvidenceMatrix,
      replacementCertificationAuthority:
        'This compose-backed artifact is the approved replacement certification authority for Sprint 25 kitchen defects when success is true.',
      finalVerdict:
        result.status === 0
          ? 'Reviewer/Architect-ready replacement certification lane is green.'
          : 'Replacement certification lane is not yet ready for Reviewer/Architect sign-off.',
      persistedAuthReusePolicy: {
        mode: 'fail-closed',
        acceptedWhen:
          'Persisted manager, waiter, and chef states are reused only after isolated-test validation against the same actor and restaurant context.',
        rejectedWhen:
          'Stale, mismatched, or invalid persisted artifacts are rejected and reprovisioned before proof execution continues.',
      },
    },
    null,
    2,
  )}\n`,
  'utf8',
)

process.exit(result.status ?? 1)