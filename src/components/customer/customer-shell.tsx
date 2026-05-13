import type { PropsWithChildren } from 'react'

import { CustomerBottomNav } from '@/components/customer/customer-bottom-nav'
import { TableContextHeader } from '@/components/customer/table-context-header'
import type { GetTableContextSuccessResponse } from '@/contracts/rest/menu.contract'

type CustomerShellProps = PropsWithChildren<{
  activeView: 'cart' | 'menu'
  cartItemCount?: number
  context?: GetTableContextSuccessResponse
  isLoading?: boolean
  onOpenCart?: () => void
  onOpenHub: () => void
  onScanAgain: () => void
}>

export function CustomerShell({
  activeView,
  cartItemCount = 0,
  children,
  context,
  isLoading = false,
  onOpenCart,
  onOpenHub,
  onScanAgain,
}: CustomerShellProps) {
  return (
    <div className='min-h-screen bg-background'>
      <TableContextHeader context={context} isLoading={isLoading} />
      <main className='mx-auto min-h-screen w-full max-w-md px-0 pb-16 pt-16'>{children}</main>
      <CustomerBottomNav
        activeView={activeView}
        cartItemCount={cartItemCount}
        onOpenCart={onOpenCart}
        onOpenHub={onOpenHub}
        onScanAgain={onScanAgain}
      />
    </div>
  )
}
