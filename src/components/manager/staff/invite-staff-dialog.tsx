import { Loader2, Mail, ShieldPlus, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'

import {
  type FieldErrors,
  validateEmail,
  validateRequiredName,
} from '@/components/auth/auth-helpers'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type {
  ManagerStaffCreateInvitationBody,
  ManagerStaffRole,
} from '@/contracts/rest/manager-staff.contract'

type InviteStaffDialogProps = {
  isSubmitting?: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: ManagerStaffCreateInvitationBody) => Promise<void> | void
  open: boolean
  restaurantName: string
}

const inviteableRoles: ReadonlyArray<ManagerStaffRole> = ['WAITER', 'CHEF', 'CASHIER']

const roleLabels: Record<ManagerStaffRole, string> = {
  CASHIER: 'Cashier',
  CHEF: 'Chef',
  WAITER: 'Waiter',
}

export function InviteStaffDialog({
  isSubmitting = false,
  onOpenChange,
  onSubmit,
  open,
  restaurantName,
}: InviteStaffDialogProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<ManagerStaffRole>('WAITER')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<'email' | 'name'>>({})

  useEffect(() => {
    if (!open) {
      setName('')
      setEmail('')
      setRole('WAITER')
      setFieldErrors({})
    }
  }, [open])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: FieldErrors<'email' | 'name'> = {}
    const nameError = validateRequiredName(name, 'Name')
    const emailError = validateEmail(email)

    if (nameError) {
      nextErrors.name = nameError
    }

    if (emailError) {
      nextErrors.email = emailError
    }

    setFieldErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      return
    }

    await onSubmit({
      email: email.trim(),
      name: name.trim(),
      role,
    })
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className='border-border bg-surface sm:max-w-xl'>
        <DialogHeader className='space-y-3'>
          <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
            <ShieldPlus className='h-6 w-6' aria-hidden='true' />
          </div>
          <div className='space-y-1'>
            <DialogTitle>Invite staff to {restaurantName}</DialogTitle>
            <DialogDescription>
              New staff still join through an invitation-first flow. This dialog prepares the
              waiter, chef, or cashier handoff without granting access locally.
            </DialogDescription>
          </div>
        </DialogHeader>

        <form className='space-y-5' onSubmit={handleSubmit}>
          <Alert className='border-primary/20 bg-primary/10 text-card-foreground'>
            <AlertTitle>Invitation-first handoff</AlertTitle>
            <AlertDescription>
              Invitations stay valid for seven days and remain visually separated from active staff
              until the invitee completes the approved acceptance path.
            </AlertDescription>
          </Alert>

          <div className='grid gap-4 sm:grid-cols-2'>
            <div className='space-y-2'>
              <Label htmlFor='invite-staff-name'>Staff name</Label>
              <div className='relative'>
                <UserRound className='pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-500' />
                <Input
                  aria-invalid={Boolean(fieldErrors.name)}
                  autoComplete='name'
                  className='h-11 pl-9'
                  disabled={isSubmitting}
                  id='invite-staff-name'
                  onChange={(event) => {
                    setName(event.target.value)
                    if (fieldErrors.name) {
                      setFieldErrors((current) => ({ ...current, name: undefined }))
                    }
                  }}
                  placeholder='Amina Trabelsi'
                  value={name}
                />
              </div>
              {fieldErrors.name ? <p className='text-sm text-red-600'>{fieldErrors.name}</p> : null}
            </div>

            <div className='space-y-2'>
              <Label htmlFor='invite-staff-email'>Email address</Label>
              <div className='relative'>
                <Mail className='pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-500' />
                <Input
                  aria-invalid={Boolean(fieldErrors.email)}
                  autoComplete='email'
                  className='h-11 pl-9'
                  disabled={isSubmitting}
                  id='invite-staff-email'
                  onChange={(event) => {
                    setEmail(event.target.value)
                    if (fieldErrors.email) {
                      setFieldErrors((current) => ({ ...current, email: undefined }))
                    }
                  }}
                  placeholder='amina@example.com'
                  type='email'
                  value={email}
                />
              </div>
              {fieldErrors.email ? (
                <p className='text-sm text-red-600'>{fieldErrors.email}</p>
              ) : null}
            </div>
          </div>

          <div className='space-y-2'>
            <Label htmlFor='invite-staff-role'>Offered role</Label>
            <Select
              disabled={isSubmitting}
              onValueChange={(value) => setRole(value as ManagerStaffRole)}
              value={role}
            >
              <SelectTrigger className='h-11' id='invite-staff-role'>
                <SelectValue placeholder='Select a role' />
              </SelectTrigger>
              <SelectContent>
                {inviteableRoles.map((inviteableRole) => (
                  <SelectItem key={inviteableRole} value={inviteableRole}>
                    {roleLabels[inviteableRole]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className='rounded-2xl border border-dashed border-neutral-300 bg-background/80 p-4 text-sm text-neutral-600'>
            The invitee must continue with the exact invited email. Cauppo sends the invitation
            through the manager staffing adapter and keeps the pending row separate from active
            access until acceptance completes.
          </div>

          <DialogFooter className='gap-2 sm:gap-0'>
            <Button onClick={() => onOpenChange(false)} type='button' variant='outline'>
              Cancel
            </Button>
            <Button
              className='bg-primary text-primary-foreground hover:bg-primary/90'
              disabled={isSubmitting}
              type='submit'
            >
              {isSubmitting ? (
                <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
              ) : null}
              {isSubmitting ? 'Sending invitation...' : 'Send invitation'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
