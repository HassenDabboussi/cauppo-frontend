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
    <div className='app-atmosphere min-h-screen bg-[radial-gradient(circle_at_top,_rgba(107,123,60,0.14),_transparent_42%),linear-gradient(180deg,_rgba(201,162,39,0.08),_transparent_28%),hsl(var(--background))] px-4 py-8 sm:px-6 sm:py-10'>
      <a
        className='sr-only absolute left-2 top-2 rounded-md bg-surface px-3 py-1 text-sm text-neutral-dark focus:not-sr-only focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2'
        href='#main'
      >
        Skip to main content
      </a>
      <main
        className='mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-sm flex-col justify-center sm:max-w-md'
        id='main'
      >
        <section
          className={cn(
            'space-y-6 transition-opacity duration-200 motion-reduce:transition-none',
            isMounted || prefersReducedMotion ? 'opacity-100' : 'opacity-0',
            isMounted ? 'fade-up' : null,
          )}
        >
          <header className='space-y-3 text-center'>
            <div className='mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-primary/10 bg-surface/80 text-primary shadow-sm backdrop-blur-sm'>
              <Bot className='h-8 w-8' aria-hidden='true' />
            </div>
            <div className='space-y-2'>
              <p className='text-xs font-medium uppercase tracking-[0.24em] text-primary/80'>
                Cauppo secure access
              </p>
              <h1 className='text-2xl font-semibold tracking-tight text-primary'>{title}</h1>
              <p className='mx-auto max-w-md text-sm leading-relaxed text-muted-foreground'>
                {description}
              </p>
            </div>
          </header>
          {children}
        </section>
      </main>
    </div>
  )
}
