import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const currentDirectory = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(currentDirectory, '../../../../')
const composeFilePath = resolve(repoRoot, 'docker-compose.yml')
const loginFormPath = resolve(repoRoot, 'frontend/src/components/auth/login-form.tsx')
const rolePickerPath = resolve(repoRoot, 'frontend/src/pages/auth/role-picker-page.tsx')
const authApiPath = resolve(repoRoot, 'frontend/src/services/api/auth-api.ts')
const zitadelAuthPath = resolve(repoRoot, 'frontend/src/services/auth/zitadel-auth.ts')
const appRouterPath = resolve(repoRoot, 'frontend/src/routes/app-router.tsx')

const composeFileSource = readFileSync(composeFilePath, 'utf8')
const loginFormSource = readFileSync(loginFormPath, 'utf8')
const rolePickerSource = readFileSync(rolePickerPath, 'utf8')
const authApiSource = readFileSync(authApiPath, 'utf8')
const zitadelAuthSource = readFileSync(zitadelAuthPath, 'utf8')
const appRouterSource = readFileSync(appRouterPath, 'utf8')

describe('Gate B retirement-preparation browser auth consumer contract', () => {
  it('uses app-owned login plus role-picker active-role creation as the normal browser path', () => {
    expect(loginFormSource).toContain('useLoginMutation')
    expect(loginFormSource).toContain('setAuthenticatedSession')
    expect(authApiSource).toContain("url: '/v1/auth/login'")
    expect(rolePickerSource).toContain('useActiveRoleCreateMutation')
    expect(authApiSource).toContain("url: '/v1/auth/active-role'")
    expect(composeFileSource).toContain(
      'traefik.http.routers.zitadel.rule=Host(`auth.cauppo.localhost`)',
    )
  })

  it('does not model normal browser auth as tempToken plus /v1/auth/select-role continuation', () => {
    expect(loginFormSource).not.toContain('tempToken')
    expect(rolePickerSource).not.toContain('tempToken')
    expect(authApiSource).not.toContain('/v1/auth/select-role')
    expect(zitadelAuthSource).not.toContain('/v1/auth/select-role')
  })

  it('does not keep the retired delegated browser callback as a frontend route or helper', () => {
    expect(appRouterSource).not.toContain('auth/callback')
    expect(appRouterSource).not.toContain('PkceCallbackPage')
    expect(zitadelAuthSource).not.toContain('beginPkceLogin')
    expect(zitadelAuthSource).not.toContain('exchangePkceCallback')
    expect(zitadelAuthSource).not.toContain('code_challenge_method')
  })
})
