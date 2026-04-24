import type { AuthRecoveryState } from '@/types/auth'

export const loginRecoveryState = (): AuthRecoveryState => ({
  title: 'Authentication Failed',
  description: 'Your secure sign-in could not be validated. Please sign in again.',
  action: 'login',
  notice: 'Sign in again to continue.',
})

export const activeRoleRecoveryState = (): AuthRecoveryState => ({
  title: 'Session Expired',
  description: 'Your active role session has ended, or a secure refresh could not be validated.',
  action: 'login',
  notice: 'Sign in again to continue.',
})
