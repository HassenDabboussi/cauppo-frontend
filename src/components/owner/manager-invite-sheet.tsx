import { CircleAlert, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import {
  type FieldErrors,
  validateEmail,
  validateRequiredName,
} from '@/components/auth/auth-helpers'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import type { OwnerCreateRestaurantManagerBody } from '@/contracts/rest/owner.contract'
import { cn } from '@/lib/utils'

type InviteSheetNotice = {
  description: string
  title: string
  tone: 'destructive' | 'success' | 'warning'
} | null

type ManagerInviteSheetProps = {
  feedback: InviteSheetNotice
  isRestricted?: boolean
  isSubmitting?: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: OwnerCreateRestaurantManagerBody) => Promise<void> | void
  open: boolean
  restaurantName?: string | null
}

const successNoticeClassName =
  'border-emerald-200 bg-emerald-50 text-emerald-800 [&>svg]:text-emerald-700'
const warningNoticeClassName = 'border-amber-200 bg-amber-50 text-amber-900 [&>svg]:text-amber-700'

export function ManagerInviteSheet({
  feedback,
  isRestricted = false,
  isSubmitting = false,
  onOpenChange,
  onSubmit,
  open,
  restaurantName,
}: ManagerInviteSheetProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<'email' | 'name'>>({})

  useEffect(() => {
    if (!open) {
      setName('')
      setEmail('')
      setFieldErrors({})
    }
  }, [open])

  useEffect(() => {
    if (feedback?.tone === 'success') {
      setName('')
      setEmail('')
      setFieldErrors({})
    }
  }, [feedback])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: FieldErrors<'email' | 'name'> = {}
    const emailError = validateEmail(email)
    const nameError = validateRequiredName(name, 'Name')

    if (emailError) {
      nextErrors.email = emailError
    }

    if (nameError) {
      nextErrors.name = nameError
    }

    setFieldErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      return
    }

    await onSubmit({
      email: email.trim(),
      name: name.trim(),
    })
  }

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent className='w-full overflow-hidden p-0 sm:max-w-lg' side='right'>
        <div className='flex h-full flex-col'>
          <SheetHeader className='border-b border-neutral-200 px-6 py-5'>
            <SheetTitle>Invite a new Manager</SheetTitle>
            <SheetDescription>
              Send a manager invitation for {restaurantName ?? 'the selected restaurant'}. Pending
              visibility refreshes from the shared invitations feed after the mutation succeeds.
            </SheetDescription>
          </SheetHeader>

          <form className='flex flex-1 flex-col overflow-y-auto' onSubmit={handleSubmit}>
            <div className='space-y-5 px-6 py-5'>
              {feedback ? (
                <Alert
                  className={cn(
                    feedback.tone === 'success'
                      ? successNoticeClassName
                      : feedback.tone === 'warning'
                        ? warningNoticeClassName
                        : undefined,
                  )}
                  variant={feedback.tone === 'destructive' ? 'destructive' : 'default'}
                >
                  <CircleAlert className='h-4 w-4' aria-hidden='true' />
                  <AlertTitle>{feedback.title}</AlertTitle>
                  <AlertDescription>{feedback.description}</AlertDescription>
                </Alert>
              ) : null}

              {isRestricted ? (
                <Alert className={warningNoticeClassName}>
                  <CircleAlert className='h-4 w-4' aria-hidden='true' />
                  <AlertTitle>Invites are temporarily restricted</AlertTitle>
                  <AlertDescription>
                    The selected organization is inactive, so new manager invitations are blocked
                    until the owner scope is reactivated.
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className='space-y-2'>
                <Label htmlFor='owner-manager-name'>Manager name</Label>
                <Input
                  aria-invalid={Boolean(fieldErrors.name)}
                  autoComplete='name'
                  disabled={isRestricted || isSubmitting}
                  id='owner-manager-name'
                  onChange={(event) => {
                    setName(event.target.value)
                    if (fieldErrors.name) {
                      setFieldErrors((current) => ({ ...current, name: undefined }))
                    }
                  }}
                  placeholder='Leila Mansouri'
                  value={name}
                />
                {fieldErrors.name ? (
                  <p className='text-sm text-red-600'>{fieldErrors.name}</p>
                ) : null}
              </div>

              <div className='space-y-2'>
                <Label htmlFor='owner-manager-email'>Email address</Label>
                <Input
                  aria-invalid={Boolean(fieldErrors.email)}
                  autoComplete='email'
                  disabled={isRestricted || isSubmitting}
                  id='owner-manager-email'
                  onChange={(event) => {
                    setEmail(event.target.value)
                    if (fieldErrors.email) {
                      setFieldErrors((current) => ({ ...current, email: undefined }))
                    }
                  }}
                  placeholder='manager@example.com'
                  type='email'
                  value={email}
                />
                {fieldErrors.email ? (
                  <p className='text-sm text-red-600'>{fieldErrors.email}</p>
                ) : null}
              </div>

              <div className='rounded-2xl border border-neutral-200 bg-background px-4 py-3 text-sm text-neutral-500'>
                The role is fixed to{' '}
                <span className='font-semibold text-neutral-dark'>MANAGER</span>. The selected
                restaurant is the assignment scope for the invitation, and lifecycle controls stay
                visible in the managers workspace after sending.
              </div>
            </div>

            <SheetFooter className='border-t border-neutral-200 px-6 py-5'>
              <Button onClick={() => onOpenChange(false)} type='button' variant='outline'>
                Cancel
              </Button>
              <Button disabled={isRestricted || isSubmitting} type='submit'>
                {isSubmitting ? <Loader2 className='h-4 w-4 animate-spin' /> : null}
                {isSubmitting ? 'Sending Invitation...' : 'Send Invitation'}
              </Button>
            </SheetFooter>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  )
}
