import { Building2, ClipboardList } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

type SettingsEmptyStateProps = {
  description?: string
  hint?: string
  title?: string
}

export function SettingsEmptyState({
  description = 'Manager settings need an assigned restaurant before identity details, service mode, and audit context can render.',
  hint = 'Once restaurant assignment is available, this workspace will show restaurant details, the current service mode, and the most recent audit trail together.',
  title = 'No restaurant settings available',
}: SettingsEmptyStateProps) {
  return (
    <Card className='overflow-hidden border-dashed border-neutral-300 bg-[linear-gradient(135deg,rgba(138,155,92,0.08),rgba(255,255,255,1),rgba(201,162,39,0.08))] shadow-sm'>
      <CardContent className='flex flex-col gap-6 p-8 lg:flex-row lg:items-center lg:justify-between'>
        <div className='space-y-4'>
          <Badge className='border-neutral-200 bg-surface text-neutral-dark' variant='outline'>
            Restaurant-scoped manager settings
          </Badge>
          <div className='space-y-2'>
            <h1 className='text-2xl font-semibold tracking-tight text-neutral-dark'>{title}</h1>
            <p className='max-w-2xl text-sm leading-relaxed text-neutral-600'>{description}</p>
            <p className='max-w-2xl text-sm leading-relaxed text-neutral-500'>{hint}</p>
          </div>
        </div>

        <div className='grid gap-3 sm:grid-cols-2'>
          <div className='rounded-2xl border border-white/80 bg-white/85 p-4 shadow-sm backdrop-blur'>
            <Building2 className='h-5 w-5 text-primary' />
            <p className='mt-3 text-sm font-semibold text-neutral-dark'>Identity details</p>
            <p className='mt-1 text-sm leading-relaxed text-neutral-500'>
              Restaurant name, contact details, address, and opening hours appear here once a
              restaurant context exists.
            </p>
          </div>

          <div className='rounded-2xl border border-white/80 bg-white/85 p-4 shadow-sm backdrop-blur'>
            <ClipboardList className='h-5 w-5 text-primary' />
            <p className='mt-3 text-sm font-semibold text-neutral-dark'>Operational settings</p>
            <p className='mt-1 text-sm leading-relaxed text-neutral-500'>
              Service-mode impact, latest audit change, and conflict handling stay ready for the
              assigned restaurant record.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
