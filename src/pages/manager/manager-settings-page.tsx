import { BellRing, Clock3, PauseCircle, Settings2, Store } from 'lucide-react'

import { RestaurantSettingsForm } from '@/components/manager/settings/restaurant-settings-form'
import { ServiceModeImpactPanel } from '@/components/manager/settings/service-mode-impact-panel'
import { ServiceModeCard } from '@/components/manager/settings/service-mode-card'
import { SettingsEmptyState } from '@/components/manager/settings/settings-empty-state'
import { SettingsErrorState } from '@/components/manager/settings/settings-error-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useManagerSettingsWorkspace } from '@/features/manager/settings/use-manager-settings-workspace'

export function ManagerSettingsPage() {
  const workspace = useManagerSettingsWorkspace()

  if (workspace.isEmpty) {
    return <SettingsEmptyState />
  }

  if (workspace.isInitialLoading) {
    return (
      <SettingsEmptyState
        description='Loading the manager restaurant settings workspace from the live service contracts.'
        hint='Restaurant identity details and service-mode governance will render as soon as both reads settle.'
        title='Loading restaurant settings'
      />
    )
  }

  return (
    <div className='space-y-6'>
      <Card className='overflow-hidden border-primary/15 bg-[linear-gradient(135deg,rgba(138,155,92,0.12),rgba(201,162,39,0.08),rgba(255,255,255,0.96))] shadow-sm'>
        <CardContent className='flex flex-col gap-5 p-6 lg:flex-row lg:items-start lg:justify-between'>
          <div className='space-y-3'>
            <div className='flex flex-wrap items-center gap-2'>
              <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                Manager settings workspace
              </Badge>
              <Badge className='border-neutral-200 bg-surface text-neutral-dark' variant='outline'>
                M7 settings shell
              </Badge>
            </div>
            <div className='space-y-2'>
              <h1 className='text-3xl font-semibold tracking-tight text-neutral-dark'>Settings</h1>
              <p className='max-w-3xl text-sm leading-relaxed text-neutral-600'>
                Maintain restaurant identity details and control service mode from one manager
                workspace without mixing brand information with operational behavior.
              </p>
            </div>
          </div>

          <div className='grid gap-3 sm:grid-cols-3'>
            <div className='rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur'>
              <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                Profile fields
              </p>
              <p className='mt-2 text-2xl font-semibold text-neutral-dark'>5</p>
              <p className='mt-1 text-sm text-neutral-500'>
                Name, contact, address, copy, and weekly hours.
              </p>
            </div>
            <div className='rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur'>
              <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                Current mode
              </p>
              <p className='mt-2 text-2xl font-semibold text-neutral-dark'>
                {workspace.savedServiceMode === 'WAITER' ? 'Waiter' : 'Self-service'}
              </p>
              <p className='mt-1 text-sm text-neutral-500'>
                Separate from restaurant identity edits.
              </p>
            </div>
            <div className='rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur'>
              <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                Restaurant status
              </p>
              <p className='mt-2 text-2xl font-semibold text-neutral-dark'>
                {workspace.restaurantStatusLabel}
              </p>
              <p className='mt-1 text-sm text-neutral-500'>
                Inactive restaurants keep settings visible but block edits until reactivated.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {workspace.pageNotice ? (
        <Alert
          className={
            workspace.pageNotice.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : workspace.pageNotice.tone === 'error'
                ? 'border-red-200 bg-red-50 text-red-900'
                : 'border-neutral-200 bg-surface text-neutral-dark'
          }
        >
          <BellRing className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>{workspace.pageNotice.title}</AlertTitle>
          <AlertDescription>{workspace.pageNotice.description}</AlertDescription>
        </Alert>
      ) : null}

      {workspace.isRestaurantInactive ? (
        <SettingsErrorState
          description='This restaurant is inactive. Managers can still review the latest settings and audit context, but service-mode and profile edits stay disabled until the restaurant returns to active service.'
          title='Restaurant is inactive'
          tone='inactive'
        />
      ) : null}

      <Tabs className='space-y-6' defaultValue='identity'>
        <TabsList className='w-full justify-start gap-2 rounded-2xl border border-neutral-200 bg-surface p-2'>
          <TabsTrigger
            className='gap-2 data-[state=active]:bg-primary data-[state=active]:text-white'
            value='identity'
          >
            <Store className='h-4 w-4' />
            Restaurant details
          </TabsTrigger>
          <TabsTrigger
            className='gap-2 data-[state=active]:bg-primary data-[state=active]:text-white'
            value='service-mode'
          >
            <Settings2 className='h-4 w-4' />
            Service mode
          </TabsTrigger>
        </TabsList>

        <TabsContent className='space-y-6' value='identity'>
          <div className='grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]'>
            {workspace.restaurantReadErrorMessage ? (
              <SettingsErrorState
                actionLabel='Retry identity read'
                description={workspace.restaurantReadErrorMessage}
                onAction={() => {
                  void workspace.refetchRestaurant()
                }}
                title='Restaurant identity settings are unavailable'
                tone='degraded'
              />
            ) : (
              <RestaurantSettingsForm
                disabled={workspace.isRestaurantInactive}
                fieldErrors={workspace.restaurantFieldErrors}
                isDirty={workspace.isRestaurantDirty}
                isSubmitting={workspace.isSavingRestaurant}
                onChange={workspace.handleRestaurantFieldChange}
                onReset={workspace.handleResetRestaurantDetails}
                onSubmit={() => {
                  void workspace.handleSaveRestaurantDetails()
                }}
                value={workspace.restaurantDraft}
              />
            )}

            <Card className='border-neutral-200 bg-surface shadow-sm'>
              <CardContent className='space-y-5 p-6'>
                <div className='space-y-2'>
                  <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                    Identity guidance
                  </p>
                  <h2 className='text-xl font-semibold text-neutral-dark'>
                    Keep the public profile current
                  </h2>
                </div>

                <div className='space-y-4 text-sm leading-relaxed text-neutral-600'>
                  <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
                    <div className='flex items-start gap-3'>
                      <Store className='mt-0.5 h-4 w-4 text-primary' />
                      <div>
                        <p className='font-medium text-neutral-dark'>Guest-facing identity</p>
                        <p>
                          The form keeps restaurant name, address, contact details, and descriptive
                          copy together so menu, QR, and management surfaces can share one live
                          source.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className='rounded-2xl border border-neutral-200 bg-background p-4'>
                    <div className='flex items-start gap-3'>
                      {workspace.isRestaurantInactive ? (
                        <PauseCircle className='mt-0.5 h-4 w-4 text-primary' />
                      ) : (
                        <Clock3 className='mt-0.5 h-4 w-4 text-primary' />
                      )}
                      <div>
                        <p className='font-medium text-neutral-dark'>
                          {workspace.isRestaurantInactive
                            ? 'Inactive restaurants remain reviewable'
                            : 'Operating hours map to the weekly contract'}
                        </p>
                        <p>
                          {workspace.isRestaurantInactive
                            ? 'The page keeps profile data visible for audit and reactivation workflows even while edit controls are paused.'
                            : 'The textarea accepts one line per day and saves it back as the canonical weekly opening-hours schedule.'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent className='space-y-6' value='service-mode'>
          <div className='grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]'>
            <div className='space-y-6'>
              {workspace.serviceModeReadErrorMessage ? (
                <SettingsErrorState
                  actionLabel='Retry mode read'
                  description={workspace.serviceModeReadErrorMessage}
                  onAction={() => {
                    void workspace.refetchServiceMode()
                  }}
                  title='Service-mode settings are unavailable'
                  tone='degraded'
                />
              ) : (
                <>
                  <ServiceModeCard
                    currentMode={workspace.savedServiceMode}
                    disabled={workspace.isRestaurantInactive}
                    isDirty={workspace.isServiceModeDirty}
                    isSubmitting={workspace.isSavingServiceMode}
                    onModeChange={workspace.handleServiceModeChange}
                    onReset={workspace.handleResetServiceMode}
                    onSubmit={() => {
                      void workspace.handleSaveServiceMode()
                    }}
                    value={workspace.serviceModeDraft}
                  />

                  {workspace.serviceModeConflictMessage ? (
                    <SettingsErrorState
                      description={workspace.serviceModeConflictMessage}
                      title='Repeated service-mode request'
                      tone='conflict'
                    />
                  ) : null}
                </>
              )}
            </div>

            <ServiceModeImpactPanel
              auditContext={workspace.latestAuditContext}
              currentMode={workspace.savedServiceMode}
              draftMode={workspace.serviceModeDraft}
              isInactive={workspace.isRestaurantInactive}
            />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
