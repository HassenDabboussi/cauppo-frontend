import { describe, expect, it } from 'vitest'

import {
  createApprovedProviderHandoffState,
  createAuthEntryApiErrorState,
  createAuthEntryValidationState,
} from '@/services/auth/auth-entry-state'

describe('auth entry state helpers', () => {
  it('maps validation details into inline field errors from the locked Task 2 contract', () => {
    const entryState = createAuthEntryApiErrorState('register', {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details: [
        {
          field: 'email',
          message: 'Email must be a valid address',
        },
        {
          field: 'password',
          message: 'Password must contain at least one special character',
        },
      ],
    })

    expect(entryState.errorCode).toBe('VALIDATION_ERROR')
    expect(entryState.fieldErrors).toEqual({
      email: 'Email must be a valid address',
      password: 'Password must contain at least one special character',
    })
    expect(entryState.message?.title).toBe('Check your details')
  })

  it('keeps duplicate-email recovery inside the app-owned register surface', () => {
    const entryState = createAuthEntryApiErrorState('register', {
      status: 409,
      code: 'EMAIL_EXISTS',
      message: 'An account already exists for this email address.',
    })

    expect(entryState.errorCode).toBe('EMAIL_EXISTS')
    expect(entryState.fieldErrors.email).toContain('account already exists')
    expect(entryState.message?.description).toContain('Use sign in or password recovery')
  })

  it('keeps secure-handoff messaging scoped to login continuation', () => {
    const handoffState = createApprovedProviderHandoffState('login', {
      nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION',
      authority: 'USER_SERVICE',
    })

    expect(handoffState.status).toBe('continuing')
    expect(handoffState.continuation).toEqual({
      nextStep: 'AUTHORITATIVE_ROUTE_RESOLUTION',
      authority: 'USER_SERVICE',
    })
    expect(handoffState.message?.title).toBe('Secure handoff approved')
    expect(handoffState.message?.description).toContain('approved secure sign-in handoff')
    expect(handoffState.message?.description).not.toContain('CUSTOMER-default continuation')
  })

  it('builds inline-only validation state without redefining contract error codes locally', () => {
    const entryState = createAuthEntryValidationState('login', {
      email: 'Email is required',
      password: 'Password is required',
    })

    expect(entryState.errorCode).toBe('VALIDATION_ERROR')
    expect(entryState.fieldErrors).toEqual({
      email: 'Email is required',
      password: 'Password is required',
    })
    expect(entryState.continuation).toBeNull()
  })
})
