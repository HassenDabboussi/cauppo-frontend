import { Check, Loader2, Pencil, User, X } from 'lucide-react'
import { useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useGetUserProfileQuery, useUpdateUserProfileMutation } from '@/services/api/profile-api'

export function ManagerProfilePage() {
  const { data: profile, isLoading, isError, refetch } = useGetUserProfileQuery()
  const [updateProfile, { isLoading: isUpdating }] = useUpdateUserProfileMutation()

  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState('')
  const [updateError, setUpdateError] = useState<string | null>(null)
  const [showSuccess, setShowSuccess] = useState(false)

  const handleEdit = () => {
    setEditName(profile?.name ?? '')
    setIsEditing(true)
    setUpdateError(null)
    setShowSuccess(false)
  }

  const handleCancel = () => {
    setIsEditing(false)
    setUpdateError(null)
  }

  const handleSave = async () => {
    if (!editName.trim()) {
      setUpdateError('Name is required')
      return
    }

    setUpdateError(null)

    try {
      await updateProfile({ name: editName.trim() }).unwrap()
      setIsEditing(false)
      setShowSuccess(true)
      setTimeout(() => setShowSuccess(false), 3000)
    } catch (err) {
      setUpdateError(
        (err as { data?: { error?: { message?: string } } })?.data?.error?.message ??
          'Failed to update profile.',
      )
    }
  }

  if (isLoading) {
    return (
      <div className='mx-auto max-w-md space-y-4 py-4'>
        <Skeleton className='h-8 w-1/3' />
        <Skeleton className='h-32 rounded-2xl' />
      </div>
    )
  }

  if (isError || !profile) {
    return (
      <div className='mx-auto max-w-md py-12 text-center'>
        <Alert variant='destructive'>
          <AlertDescription>
            Failed to load profile.{' '}
            <button className='underline' onClick={() => void refetch()} type='button'>
              Retry
            </button>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className='mx-auto max-w-md space-y-4'>
      <h1 className='text-xl font-semibold text-neutral-dark'>Profile</h1>

      {showSuccess ? (
        <Alert className='border-emerald-200 bg-emerald-50'>
          <AlertDescription className='text-emerald-800'>
            Profile updated successfully.
          </AlertDescription>
        </Alert>
      ) : null}

      {updateError ? (
        <Alert variant='destructive'>
          <AlertDescription>{updateError}</AlertDescription>
        </Alert>
      ) : null}

      <Card className='border border-neutral-200'>
        <CardContent className='space-y-4 p-4'>
          <div className='flex items-center justify-center'>
            <div className='flex h-20 w-20 items-center justify-center rounded-full bg-primary/10'>
              {profile.avatarUrl ? (
                <img
                  alt={profile.name}
                  className='h-full w-full rounded-full object-cover'
                  src={profile.avatarUrl}
                />
              ) : (
                <User className='h-10 w-10 text-primary' />
              )}
            </div>
          </div>

          <div className='space-y-3'>
            <div>
              <p className='text-xs font-medium text-neutral-400'>Name</p>
              {isEditing ? (
                <div className='mt-1 flex gap-2'>
                  <Input
                    className='flex-1'
                    id='profile-name'
                    onChange={(event) => setEditName(event.target.value)}
                    value={editName}
                  />
                  <Button
                    className='h-10 w-10 p-0'
                    disabled={isUpdating}
                    onClick={() => void handleSave()}
                    size='icon'
                  >
                    {isUpdating ? (
                      <Loader2 className='h-4 w-4 animate-spin' />
                    ) : (
                      <Check className='h-4 w-4' />
                    )}
                  </Button>
                  <Button
                    className='h-10 w-10 p-0'
                    disabled={isUpdating}
                    onClick={handleCancel}
                    size='icon'
                    variant='outline'
                  >
                    <X className='h-4 w-4' />
                  </Button>
                </div>
              ) : (
                <div className='mt-1 flex items-center justify-between gap-2'>
                  <p className='text-sm font-medium text-neutral-dark'>{profile.name}</p>
                  <Button className='h-8 w-8 p-0' onClick={handleEdit} size='icon' variant='ghost'>
                    <Pencil className='h-4 w-4' />
                  </Button>
                </div>
              )}
            </div>

            <div>
              <p className='text-xs font-medium text-neutral-400'>Email</p>
              <p className='mt-1 text-sm font-medium text-neutral-dark'>{profile.email}</p>
            </div>

            <div>
              <p className='text-xs font-medium text-neutral-400'>Username</p>
              <p className='mt-1 text-sm font-medium text-neutral-dark'>{profile.username}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {profile.roles.length > 0 ? (
        <Card className='border border-neutral-200'>
          <CardContent className='space-y-3 p-4'>
            <h2 className='text-sm font-semibold text-neutral-dark'>Roles</h2>
            <div className='space-y-2'>
              {profile.roles.map((role) => (
                <div
                  className='flex items-center justify-between rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2'
                  key={role.roleId}
                >
                  <div>
                    <p className='text-sm font-medium text-neutral-dark'>{role.role}</p>
                    <p className='text-xs text-neutral-400'>{role.contextName ?? 'No context'}</p>
                  </div>
                  {role.isActive ? (
                    <span className='rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary'>
                      Active
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
