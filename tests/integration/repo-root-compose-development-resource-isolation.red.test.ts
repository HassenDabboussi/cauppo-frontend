// @vitest-environment node

import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const repoRoot = resolve(frontendRoot, '..')
const dockerComposePath = resolve(repoRoot, 'docker-compose.yml')
const composeEnvPath = resolve(repoRoot, 'envs', '.env.test')
const setupDocPath = resolve(repoRoot, 'docs', 'setup.md')
const envReadmePath = resolve(repoRoot, 'envs', 'README.md')
const makefilePath = resolve(repoRoot, 'Makefile')
const retiredCiEnvPath = resolve(repoRoot, 'envs', '.env.ci')
const retiredComposeOwnerBootstrapPath = resolve(
  repoRoot,
  'scripts',
  'bootstrap-compose-test-owner.mjs',
)
const verifyAllSuitesScript = resolve(repoRoot, 'scripts', 'verify-all-suites.mjs')

function readText(filePath: string) {
  return readFileSync(filePath, 'utf8')
}

describe('repo-root compose development resource isolation', () => {
  it('keeps development isolated by releasing development occupancy before the isolated-test direct-compose lane starts', () => {
    const composeEnvSource = readText(composeEnvPath)
    const dockerComposeSource = readText(dockerComposePath)
    const setupDoc = readText(setupDocPath)
    const envReadme = readText(envReadmePath)
    const makefile = readText(makefilePath)

    expect(existsSync(retiredCiEnvPath)).toBe(false)
    expect(existsSync(retiredComposeOwnerBootstrapPath)).toBe(false)
    expect(existsSync(verifyAllSuitesScript)).toBe(false)

    expect(composeEnvSource).toMatch(/^COMPOSE_PROJECT_NAME=cauppo-isolated-test$/m)
    expect(composeEnvSource).toMatch(/^CAUPPO_COMPOSE_EDGE_NETWORK=cauppo-isolated-test-edge$/m)
    expect(composeEnvSource).toMatch(
      /^CAUPPO_COMPOSE_INTERNAL_NETWORK=cauppo-isolated-test-internal$/m,
    )
    expect(dockerComposeSource).toContain(
      'traefik.docker.network=${CAUPPO_COMPOSE_INTERNAL_NETWORK}',
    )
    expect(dockerComposeSource).toContain('name: ${CAUPPO_COMPOSE_EDGE_NETWORK}')
    expect(dockerComposeSource).toContain('name: ${CAUPPO_COMPOSE_INTERNAL_NETWORK}')

    expect(makefile).toMatch(/^release-development-occupancy:\s+guard-development-env$/m)
    expect(makefile).toContain('$(DEVELOPMENT_COMPOSE) down')
    expect(makefile).toMatch(/^up:\s+guard-isolated-test-env$/m)
    expect(makefile).toContain(
      '$(ISOLATED_TEST_COMPOSE) up -d --wait --wait-timeout $(COMPOSE_WAIT_TIMEOUT)',
    )
    expect(envReadme).toContain(
      'release development occupancy with `docker compose --env-file envs/.env.development down` or `make release-development-occupancy`',
    )
    expect(setupDoc).toContain(
      'Release development occupancy before the isolated-test regression lane starts:',
    )
  })
})
