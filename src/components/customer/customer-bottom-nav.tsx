import { CreditCard, ScanLine, UserRound } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type CustomerBottomNavProps = {
  cartItemCount?: number
  activeView: 'cart' | 'menu'
  onOpenCart?: () => void
  onOpenHub: () => void
  onScanAgain: () => void
}

type NavTabProps = {
  active: boolean
  disabled?: boolean
  label: string
  onClick?: () => void
  icon: typeof CreditCard
  badge?: number
}

function NavTab({ active, badge, disabled = false, icon: Icon, label, onClick }: NavTabProps) {
  return (
    <Button
      className={cn(
        'relative h-full flex-1 flex-col gap-1 rounded-none px-0',
        active
          ? 'text-primary hover:bg-primary/5'
          : 'text-neutral-500 hover:bg-muted hover:text-neutral-dark',
        disabled &&
          'cursor-not-allowed text-neutral-300 hover:bg-transparent hover:text-neutral-300',
      )}
      disabled={disabled}
      onClick={onClick}
      type='button'
      variant='ghost'
    >
      <Icon aria-hidden='true' className='size-4' />
      <span className='text-[11px] font-medium'>{label}</span>
      {typeof badge === 'number' && badge > 0 ? (
        <Badge className='absolute right-4 top-2 h-4 min-w-4 border-0 bg-primary px-1 text-[9px] text-white'>
          {badge}
        </Badge>
      ) : null}
    </Button>
  )
}

export function CustomerBottomNav({
  cartItemCount = 0,
  activeView,
  onOpenCart,
  onOpenHub,
  onScanAgain,
}: CustomerBottomNavProps) {
  return (
    <nav
      aria-label='Customer navigation'
      className='fixed inset-x-0 bottom-0 z-50 h-16 border-t border-neutral-200 bg-surface'
    >
      <div className='mx-auto grid h-full w-full max-w-md grid-cols-3 items-center'>
        <NavTab active={false} icon={UserRound} label='Hub' onClick={onOpenHub} />
        <NavTab
          active={activeView === 'cart'}
          badge={cartItemCount}
          disabled={!onOpenCart}
          icon={CreditCard}
          label='Cart'
          onClick={onOpenCart}
        />
        <NavTab active={false} icon={ScanLine} label='Scan Again' onClick={onScanAgain} />
      </div>
    </nav>
  )
}
