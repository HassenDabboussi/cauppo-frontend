export type PlaywrightHarnessEnvSource = 'isolated-test'

export type PlaywrightHarnessEnv = {
  envFilePath: string
  envSource: PlaywrightHarnessEnvSource
  baseURL: string
}

export type OwnerSuiteIdentity = {
  email: string
  password: string
  zitadelUserId: string
  ownerRoleId: string
  organizationId: string
  organizationName: string
  restaurantId: string
  restaurantName: string
  envFilePath: string
  recordPath: string
}

export const playwrightHarnessEnv: PlaywrightHarnessEnv
export const ownerSuiteIdentity: OwnerSuiteIdentity
