import { Check, ChevronDown, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  useGetCustomerProfileQuery,
  useUpdateCustomerProfileMutation,
} from '@/services/api/customer-api'

export function CustomerProfileAccountPage() {
  const { data: profile, isLoading, isError, error } = useGetCustomerProfileQuery()
  const [updateProfile, updateState] = useUpdateCustomerProfileMutation()
  const [formState, setFormState] = useState({
    name: '',
    sex: '',
    birthDate: '',
    province: '',
  })
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [detailsExpanded, setDetailsExpanded] = useState(false)

  useEffect(() => {
    if (!profile) {
      return
    }

    setDetailsExpanded(Boolean(profile.sex || profile.birthDate || profile.province))

    setFormState({
      name: profile.name,
      sex: profile.sex ?? '',
      birthDate: profile.birthDate ?? '',
      province: profile.province ?? '',
    })
  }, [profile])

  if (isLoading) {
    return <div className='text-sm text-neutral-500'>Loading profile...</div>
  }

  if (isError || !profile) {
    return (
      <Alert variant='destructive'>
        <AlertDescription>
          {typeof error === 'object' && error && 'message' in error
            ? String(error.message)
            : 'Profile data could not be loaded.'}
        </AlertDescription>
      </Alert>
    )
  }

  const hasChanges =
    formState.name !== profile.name ||
    formState.sex !== (profile.sex ?? '') ||
    formState.birthDate !== (profile.birthDate ?? '') ||
    formState.province !== (profile.province ?? '')
  const hasSavedOptionalDetails = Boolean(profile.sex || profile.birthDate || profile.province)

  return (
    <Card>
      <CardHeader>
        <div className='flex items-start justify-between gap-3'>
          <div>
            <CardTitle>Account info</CardTitle>
            <CardDescription>
              Update your profile details without changing your email or username.
            </CardDescription>
          </div>
          <div className='rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600'>
            {updateState.isLoading
              ? 'Saving...'
              : saveMessage
                ? 'All changes saved'
                : hasChanges
                  ? 'Unsaved changes'
                  : 'Up to date'}
          </div>
        </div>
      </CardHeader>
      <CardContent className='space-y-4'>
        <div className='grid gap-4 md:grid-cols-2'>
          <div className='space-y-2 md:col-span-2'>
            <Label htmlFor='customer-name'>Full name</Label>
            <div className='relative'>
              <UserRound
                aria-hidden='true'
                className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400'
              />
              <Input
                className='pl-9'
                id='customer-name'
                onChange={(event) =>
                  setFormState((current) => ({ ...current, name: event.target.value }))
                }
                value={formState.name}
              />
            </div>
          </div>
          <div className='space-y-2'>
            <Label htmlFor='customer-email'>Email</Label>
            <Input disabled id='customer-email' value={profile.email} />
            <p className='text-xs text-neutral-500'>Contact support to change email.</p>
          </div>
          <div className='space-y-2'>
            <Label htmlFor='customer-username'>Username</Label>
            <Input disabled id='customer-username' value={profile.username} />
          </div>
          <div className='rounded-2xl border border-neutral-100 p-4 md:col-span-2'>
            <button
              className='flex w-full items-center justify-between text-left'
              onClick={() =>
                setDetailsExpanded((current) => {
                  if (current && hasSavedOptionalDetails) {
                    return true
                  }

                  return !current
                })
              }
              type='button'
            >
              <div>
                <p className='text-sm font-medium text-neutral-dark'>Personal details (optional)</p>
                <p className='text-xs text-neutral-500'>Help us personalize your experience.</p>
              </div>
              <ChevronDown
                aria-hidden='true'
                className={`size-4 transition-transform ${detailsExpanded ? 'rotate-180' : ''}`}
              />
            </button>
            {detailsExpanded ? (
              <div className='mt-4 grid gap-4 md:grid-cols-2'>
                <div className='space-y-2'>
                  <Label htmlFor='customer-sex'>Sex</Label>
                  <Input
                    id='customer-sex'
                    onChange={(event) =>
                      setFormState((current) => ({ ...current, sex: event.target.value }))
                    }
                    placeholder='MALE or FEMALE'
                    value={formState.sex}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='customer-birth-date'>Birth date</Label>
                  <Input
                    id='customer-birth-date'
                    onChange={(event) =>
                      setFormState((current) => ({ ...current, birthDate: event.target.value }))
                    }
                    placeholder='YYYY-MM-DD'
                    value={formState.birthDate}
                  />
                </div>
                <div className='space-y-2 md:col-span-2'>
                  <Label htmlFor='customer-province'>Province</Label>
                  <Input
                    id='customer-province'
                    onChange={(event) =>
                      setFormState((current) => ({ ...current, province: event.target.value }))
                    }
                    value={formState.province}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {saveMessage ? (
          <Alert>
            <AlertDescription>{saveMessage}</AlertDescription>
          </Alert>
        ) : null}

        {updateState.isError ? (
          <Alert variant='destructive'>
            <AlertDescription>
              {typeof updateState.error === 'object' &&
              updateState.error &&
              'message' in updateState.error
                ? String(updateState.error.message)
                : 'Profile changes could not be saved.'}
            </AlertDescription>
          </Alert>
        ) : null}

        <Button
          disabled={!hasChanges || updateState.isLoading}
          onClick={async () => {
            try {
              await updateProfile({
                name: formState.name,
                sex: formState.sex === 'MALE' || formState.sex === 'FEMALE' ? formState.sex : null,
                birthDate: formState.birthDate || null,
                province: formState.province || null,
              }).unwrap()

              setSaveMessage('Profile updated.')
            } catch {
              setSaveMessage(null)
            }
          }}
          type='button'
        >
          {!updateState.isLoading && saveMessage ? (
            <Check aria-hidden='true' className='size-4' />
          ) : null}
          {updateState.isLoading ? 'Saving...' : 'Save changes'}
        </Button>

        <div className='space-y-1 border-t border-neutral-100 pt-4 text-sm text-neutral-600'>
          <p className='font-medium text-neutral-dark'>Account settings</p>
          <p>Notifications: In-app updates are enabled for order progress.</p>
          <p>Language: English</p>
        </div>
      </CardContent>
    </Card>
  )
}
