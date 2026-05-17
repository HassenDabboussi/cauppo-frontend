import * as React from 'react'

import { cn } from '@/lib/utils'

type SwitchProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'type'> & {
  onCheckedChange?: (checked: boolean) => void
}

const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  ({ checked, className, defaultChecked, disabled, onCheckedChange, ...props }, ref) => (
    <label
      className={cn(
        'relative inline-flex cursor-pointer items-center',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <input
        {...props}
        checked={checked}
        className='peer sr-only'
        defaultChecked={defaultChecked}
        disabled={disabled}
        onChange={(event) => onCheckedChange?.(event.target.checked)}
        ref={ref}
        type='checkbox'
      />
      <span className='relative h-6 w-11 rounded-full bg-neutral-200 transition-colors duration-150 peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2'>
        <span className='absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface shadow-sm transition-transform duration-150 peer-checked:translate-x-5' />
      </span>
    </label>
  ),
)

Switch.displayName = 'Switch'

export { Switch }
