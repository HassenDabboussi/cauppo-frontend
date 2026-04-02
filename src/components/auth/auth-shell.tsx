import { Bot } from 'lucide-react'
import type { ReactNode } from 'react'

import { useAuthPageMotion } from '@/components/auth/auth-helpers'
import { cn } from '@/lib/utils'

type AuthShellProps = {
  title: string
  description: string
  children: ReactNode
}

export function AuthShell({ title, description, children }: AuthShellProps) {
  const { isMounted, prefersReducedMotion } = useAuthPageMotion()

  return (
    <div className='min-h-screen bg-background px-4 py-8'>
      <a
        className='sr-only absolute left-2 top-2 rounded-md bg-surface px-3 py-1 text-sm text-neutral-dark focus:not-sr-only focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2'
        href='#main'
      >
        Skip to main content
      </a>
      <main
        className='mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-sm flex-col justify-center'
        id='main'
      >
        <div
          className={cn(
            'space-y-6 motion-safe:transition-opacity motion-safe:duration-200',
            isMounted || prefersReducedMotion ? 'opacity-100' : 'opacity-0',
          )}
        >
          <div className='space-y-3 text-center'>
            <div className='mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary shadow-sm'>
              <Bot className='h-8 w-8' aria-hidden='true' />
            </div>
            <div className='space-y-2'>
              <h1 className='text-2xl font-semibold text-primary'>{title}</h1>
              <p className='text-sm text-neutral-500'>{description}</p>
            </div>
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
