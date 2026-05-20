import { Loader2, PencilLine, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'

import { validateRequiredName } from '@/components/auth/auth-helpers'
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
  ManagerStaffMember,
  ManagerStaffRole,
  ManagerStaffUpdateBody,
} from '@/contracts/rest/manager-staff.contract'

type EditStaffDialogProps = {
  member: ManagerStaffMember | null
  isSubmitting?: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: ManagerStaffUpdateBody) => Promise<void> | void
  open: boolean
}

const editableRoles: ReadonlyArray<ManagerStaffRole> = [
  'WAITER',
  'CHEF',
  'CASHIER',
]

const roleLabels: Record<ManagerStaffRole, string> = {
  CASHIER: 'Cashier',
  CHEF: 'Chef',
  WAITER: 'Waiter',
}

export function EditStaffDialog({
  member,
  isSubmitting = false,
  onOpenChange,
  onSubmit,
  open,
}: EditStaffDialogProps) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<ManagerStaffRole>('WAITER')
  const [nameError, setNameError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !member) {
      setName('')
      setRole('WAITER')
      setNameError(null)
      return
    }

    setName(member.name)
    setRole(member.role)
    setNameError(null)
  }, [member, open])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextName = name.trim()
    const nextNameError = validateRequiredName(nextName, 'Name')

    if (nextNameError) {
      setNameError(nextNameError)
      return
    }

    await onSubmit({
      name: nextName,
      role,
    })
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className='border-border bg-surface sm:max-w-lg'>
        <DialogHeader className='space-y-3'>
          <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
            <PencilLine className='h-6 w-6' aria-hidden='true' />
          </div>
          <div className='space-y-1'>
            <DialogTitle>Edit staff member</DialogTitle>
            <DialogDescription>
              Update the assignment-backed roster record for this restaurant. Email stays read-only
              here because identity changes remain owned by Zitadel.
            </DialogDescription>
          </div>
        </DialogHeader>

        <form className='space-y-5' onSubmit={handleSubmit}>
          <Alert className='border-primary/20 bg-primary/10 text-card-foreground'>
            <AlertTitle>Roster-safe edits only</AlertTitle>
            <AlertDescription>
              This dialog updates the local restaurant assignment and display name. It does not
              attempt to rewrite the staff member&apos;s auth email.
            </AlertDescription>
          </Alert>

          <div className='space-y-2'>
            <Label htmlFor='edit-staff-name'>Staff name</Label>
            <div className='relative'>
              <UserRound className='pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-500' />
              <Input
                aria-invalid={Boolean(nameError)}
                className='h-11 pl-9'
                disabled={isSubmitting}
                id='edit-staff-name'
                onChange={(event) => {
                  setName(event.target.value)
                  if (nameError) {
                    setNameError(null)
                  }
                }}
                value={name}
              />
            </div>
            {nameError ? <p className='text-sm text-red-600'>{nameError}</p> : null}
          </div>

          <div className='space-y-2'>
            <Label htmlFor='edit-staff-email'>Email</Label>
            <Input
              className='h-11'
              disabled
              id='edit-staff-email'
              value={member?.email ?? ''}
            />
          </div>

          <div className='space-y-2'>
            <Label htmlFor='edit-staff-role'>Role</Label>
            <Select
              disabled={isSubmitting}
              onValueChange={(value) => setRole(value as ManagerStaffRole)}
              value={role}
            >
              <SelectTrigger className='h-11' id='edit-staff-role'>
                <SelectValue placeholder='Select a role' />
              </SelectTrigger>
              <SelectContent>
                {editableRoles.map((editableRole) => (
                  <SelectItem key={editableRole} value={editableRole}>
                    {roleLabels[editableRole]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
              {isSubmitting ? <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' /> : null}
              {isSubmitting ? 'Saving...' : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
