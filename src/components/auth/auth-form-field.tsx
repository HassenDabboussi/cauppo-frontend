import type { ReactNode } from 'react'

import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

type AuthFormFieldProps = {
  id: string
  label: string
  error?: string
  children: ReactNode
  required?: boolean
  className?: string
  labelClassName?: string
  description?: ReactNode
}

export function getFieldDescribedBy(id: string, hasError: boolean, descriptionId?: string) {
  const ids = [descriptionId, hasError ? `${id}-error` : null].filter(Boolean)

  return ids.length > 0 ? ids.join(' ') : undefined
}

export function AuthFormField({
  id,
  label,
  error,
  children,
  required,
  className,
  labelClassName,
  description,
}: AuthFormFieldProps) {
  return (
    <div className={cn('space-y-1', className)}>
      <Label className={cn('text-sm font-medium text-neutral-dark', labelClassName)} htmlFor={id}>
        {label}
        {required ? ' *' : null}
      </Label>
      {children}
      {description}
      {error ? (
        <p className='mt-1 text-xs text-red-600' id={`${id}-error`} role='alert'>
          {error}
        </p>
      ) : null}
    </div>
  )
}
