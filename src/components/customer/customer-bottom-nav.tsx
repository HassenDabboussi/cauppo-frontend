import { CreditCard, ShoppingBag, UtensilsCrossed } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type CustomerBottomNavProps = {
  activeView: 'menu' | 'session'
  onOpenMenu: () => void
}

type DeferredTabProps = {
  icon: typeof ShoppingBag
  label: string
}

function DeferredTab({ icon: Icon, label }: DeferredTabProps) {
  return (
    <Button
      aria-disabled='true'
      className='h-full flex-1 cursor-not-allowed flex-col gap-1 rounded-none px-0 text-neutral-300'
      disabled
      tabIndex={-1}
      type='button'
      variant='ghost'
    >
      <Icon aria-hidden='true' className='size-4' />
      <span className='text-[11px] font-medium'>{label}</span>
    </Button>
  )
}

export function CustomerBottomNav({ activeView, onOpenMenu }: CustomerBottomNavProps) {
  return (
    <nav
      aria-label='Customer navigation'
      className='fixed inset-x-0 bottom-0 z-50 h-16 border-t border-neutral-200 bg-surface'
    >
      <div className='mx-auto grid h-full w-full max-w-md grid-cols-3 items-center'>
        <Button
          className={cn(
            'h-full flex-col gap-1 rounded-none px-0',
            activeView === 'menu'
              ? 'text-primary hover:bg-primary/5'
              : 'text-neutral-500 hover:bg-muted hover:text-neutral-dark',
          )}
          onClick={onOpenMenu}
          type='button'
          variant='ghost'
        >
          <UtensilsCrossed aria-hidden='true' className='size-4' />
          <span className='text-[11px] font-medium'>Menu</span>
        </Button>
        <DeferredTab icon={ShoppingBag} label='Order' />
        <DeferredTab icon={CreditCard} label='Pay' />
      </div>
    </nav>
  )
}
