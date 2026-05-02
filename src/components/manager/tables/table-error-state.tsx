import { AlertTriangle, RefreshCcw, ShieldAlert } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

type TableErrorStateKind =
  | 'active-order-block'
  | 'duplicate-number'
  | 'missing-qr'
  | 'regenerate-required'

type TableErrorStateProps = {
  kind: TableErrorStateKind
  tableLabel: string
}

const destructiveKinds = new Set<TableErrorStateKind>(['active-order-block', 'duplicate-number'])

function getCopy(kind: TableErrorStateKind, tableLabel: string) {
  switch (kind) {
    case 'duplicate-number':
      return {
        title: 'Duplicate table number',
        description: `${tableLabel} already exists in this restaurant preview. Keep table identity unique per restaurant so QR scans remain predictable.`,
      }
    case 'active-order-block':
      return {
        title: 'Active order still blocks this table',
        description: `${tableLabel} still shows an active order. Leave it active or clear the order-state blocker before deactivating or deleting it.`,
      }
    case 'missing-qr':
      return {
        title: 'Current QR asset is missing',
        description: `${tableLabel} does not have a usable QR asset yet. Download stays blocked until a current asset exists.`,
      }
    default:
      return {
        title: 'Printed QR replacement required',
        description: `${tableLabel} has been marked for QR replacement. Reprint and replace the physical code before relying on the regenerated identity.`,
      }
  }
}

export function TableErrorState({ kind, tableLabel }: TableErrorStateProps) {
  const copy = getCopy(kind, tableLabel)
  const isDestructive = destructiveKinds.has(kind)
  const Icon = isDestructive ? ShieldAlert : kind === 'missing-qr' ? AlertTriangle : RefreshCcw

  return (
    <Alert
      className={
        isDestructive
          ? undefined
          : 'border-amber-200 bg-amber-50 text-amber-900'
      }
      variant={isDestructive ? 'destructive' : 'default'}
    >
      <Icon className='h-4 w-4' aria-hidden='true' />
      <AlertTitle>{copy.title}</AlertTitle>
      <AlertDescription>{copy.description}</AlertDescription>
    </Alert>
  )
}
