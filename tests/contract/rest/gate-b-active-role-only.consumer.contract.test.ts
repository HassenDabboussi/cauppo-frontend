import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const currentDirectory = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(currentDirectory, '../../../../')

const baseApiPath = resolve(repoRoot, 'frontend/src/services/api/base-api.ts')
const webSocketContractPath = resolve(
  repoRoot,
  'frontend/contracts/ws/active-role-handshake.contract.ts',
)
const frontendArchitecturePath = resolve(repoRoot, 'frontend/ARCHITECTURE.md')

const baseApiSource = readFileSync(baseApiPath, 'utf8')
const webSocketContractSource = readFileSync(webSocketContractPath, 'utf8')
const frontendArchitectureSource = readFileSync(frontendArchitecturePath, 'utf8')

describe('Gate B active-role-only consumer contract - frontend carriers', () => {
  it('red: migrated REST carriers are no longer scoped to the temporary Gate A dual-mode allowlist', () => {
    expect(baseApiSource).toContain("headers.set('X-Cauppo-Active-Role'")
    expect(baseApiSource).not.toContain('gateADualModePathPrefixes')
    expect(baseApiSource).not.toContain('pathRequiresGateADualModeCarrier')
    expect(frontendArchitectureSource).not.toContain('During dual-mode migration')
  })

  it('red: websocket carrier contracts advertise active-role-only instead of live dual mode', () => {
    expect(webSocketContractSource).toContain("runtime: 'active-role-only'")
    expect(webSocketContractSource).not.toContain("runtime: 'dual'")
    expect(webSocketContractSource).not.toContain("lane: 'live-dual'")
    expect(frontendArchitectureSource).not.toContain('live dual-mode')
  })
})
