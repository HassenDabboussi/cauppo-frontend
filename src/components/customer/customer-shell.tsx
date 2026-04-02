import type { PropsWithChildren } from 'react'

import type { GetTableContextSuccessResponse } from '@/contracts/rest/menu.contract'
import { CustomerBottomNav } from '@/components/customer/customer-bottom-nav'
import { TableContextHeader } from '@/components/customer/table-context-header'

type CustomerShellProps = PropsWithChildren<{
  activeView: 'menu' | 'session'
  context?: GetTableContextSuccessResponse
  isLoading?: boolean
  onOpenMenu: () => void
}>

export function CustomerShell({
  activeView,
  children,
  context,
  isLoading = false,
  onOpenMenu,
}: CustomerShellProps) {
  return (
    <div className='min-h-screen bg-background'>
      <TableContextHeader context={context} isLoading={isLoading} />
      <main className='mx-auto min-h-screen w-full max-w-md px-0 pb-16 pt-16'>
        {children}
      </main>
      <CustomerBottomNav activeView={activeView} onOpenMenu={onOpenMenu} />
    </div>
  )
}