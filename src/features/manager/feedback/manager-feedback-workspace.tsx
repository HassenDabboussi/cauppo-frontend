import { Loader2, RefreshCw, Star } from 'lucide-react'

import { FeedbackBatchActions } from '@/components/manager/feedback/feedback-batch-actions'
import { FeedbackDetailSheet } from '@/components/manager/feedback/feedback-detail-sheet'
import { FeedbackErrorState } from '@/components/manager/feedback/feedback-error-state'
import { FeedbackSummaryCards } from '@/components/manager/feedback/feedback-summary-cards'
import { FeedbackTable } from '@/components/manager/feedback/feedback-table'
import { ContentActivationStoppedState, ContentForbiddenState } from '@/components/state/read-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

import {
  feedbackWorkspaceTabs,
  type FeedbackWorkspaceTab,
  useManagerFeedbackWorkspace,
} from './use-manager-feedback-workspace'

function getTabCount(
  feedbackRecords: ReadonlyArray<{ status: 'SUBMITTED' | 'READ' | 'ARCHIVED' }>,
  tab: FeedbackWorkspaceTab,
) {
  if (tab === 'all') {
    return feedbackRecords.length
  }

  const status = tab === 'submitted' ? 'SUBMITTED' : tab === 'read' ? 'READ' : 'ARCHIVED'
  return feedbackRecords.filter((record) => record.status === status).length
}

export function ManagerFeedbackWorkspace() {
  const workspace = useManagerFeedbackWorkspace()

  if (workspace.isLiveActivationStopped) {
    return (
      <ContentActivationStoppedState
        description='Manager feedback moderation stays on the approved active-role REST path. This route stops explicitly until the live protected REST gate is restored.'
        redirectPath='/manager/overview'
        retryAction={{ label: 'Retry', onClick: workspace.refreshWorkspace }}
        title='Manager feedback paused'
      />
    )
  }

  if (workspace.isForbidden) {
    return (
      <ContentForbiddenState description='This feedback workspace is manager-only. Switch back to a manager role or return to a route that matches your current access scope.' />
    )
  }

  return (
    <>
      <div className='space-y-6'>
        <Card className='overflow-hidden border-primary/15 bg-[linear-gradient(135deg,rgba(138,155,92,0.12),rgba(201,162,39,0.10),rgba(255,255,255,0.96))] shadow-sm'>
          <CardContent className='flex flex-col gap-5 p-6 lg:flex-row lg:items-start lg:justify-between'>
            <div className='space-y-3'>
              <div className='flex flex-wrap items-center gap-2'>
                <Badge className='border-primary/20 bg-primary/10 text-primary' variant='outline'>
                  Manager feedback workspace
                </Badge>
                <Badge
                  className='border-neutral-200 bg-surface text-neutral-dark'
                  variant='outline'
                >
                  Status-led triage
                </Badge>
                {workspace.isRefreshing ? (
                  <Badge
                    className='border-neutral-200 bg-surface text-neutral-600'
                    variant='outline'
                  >
                    Refreshing
                  </Badge>
                ) : null}
              </div>
              <div className='space-y-2'>
                <h1 className='text-3xl font-semibold tracking-tight text-neutral-dark'>
                  Feedback
                </h1>
                <p className='max-w-3xl text-sm leading-relaxed text-neutral-600'>
                  Keep new guest signals obvious, move reviewed feedback into archive intentionally,
                  and preserve order context in one manager-owned queue.
                </p>
              </div>
            </div>

            <div className='flex flex-col gap-3 sm:items-end'>
              <Button
                onClick={() => {
                  void workspace.refreshWorkspace()
                }}
                type='button'
                variant='outline'
              >
                <RefreshCw className='h-4 w-4' />
                Refresh workspace
              </Button>

              <div className='grid gap-3 sm:grid-cols-3'>
                <div className='rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur'>
                  <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                    Queue pressure
                  </p>
                  <p className='mt-2 text-2xl font-semibold text-neutral-dark'>
                    {workspace.summary.submittedCount}
                  </p>
                  <p className='mt-1 text-sm text-neutral-500'>
                    New items waiting for first review.
                  </p>
                </div>
                <div className='rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur'>
                  <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                    Average rating
                  </p>
                  <div className='mt-2 flex items-center gap-2'>
                    <Star className='h-5 w-5 fill-primary/80 text-primary' aria-hidden='true' />
                    <p className='text-2xl font-semibold text-neutral-dark'>
                      {workspace.summary.averageRating.toFixed(1)}
                    </p>
                  </div>
                  <p className='mt-1 text-sm text-neutral-500'>{workspace.summary.periodLabel}</p>
                </div>
                <div className='rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur'>
                  <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                    Archive retention
                  </p>
                  <p className='mt-2 text-2xl font-semibold text-neutral-dark'>
                    {workspace.summary.archivedCount}
                  </p>
                  <p className='mt-1 text-sm text-neutral-500'>
                    Explicit unarchive remains the only restore path.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {workspace.notice ? (
          <Alert
            className={
              workspace.notice.tone === 'destructive'
                ? 'border-destructive/30 bg-destructive/5 text-destructive'
                : 'border-amber-200 bg-amber-50/80 text-amber-950'
            }
          >
            <AlertTitle>{workspace.notice.title}</AlertTitle>
            <AlertDescription>{workspace.notice.description}</AlertDescription>
          </Alert>
        ) : null}

        {workspace.listErrorMessage && workspace.feedbackRecords.length > 0 ? (
          <Alert>
            <AlertTitle>Feedback queue may be stale</AlertTitle>
            <AlertDescription>{workspace.listErrorMessage}</AlertDescription>
          </Alert>
        ) : null}

        {workspace.summaryState === 'degraded' && workspace.feedbackRecords.length > 0 ? (
          <FeedbackErrorState variant='degraded-summary' />
        ) : null}

        {workspace.summaryErrorMessage && workspace.feedbackRecords.length > 0 ? (
          <Alert>
            <AlertTitle>Live summary unavailable</AlertTitle>
            <AlertDescription>{workspace.summaryErrorMessage}</AlertDescription>
          </Alert>
        ) : null}

        {workspace.isInitialLoading ? (
          <Card className='border-neutral-200 bg-surface shadow-sm'>
            <CardContent className='flex items-center gap-3 p-6 text-neutral-600'>
              <Loader2 className='h-5 w-5 animate-spin' aria-hidden='true' />
              Loading manager feedback workspace...
            </CardContent>
          </Card>
        ) : null}

        {!workspace.isInitialLoading &&
        workspace.listErrorMessage &&
        workspace.feedbackRecords.length === 0 ? (
          <Alert className='border-destructive/30 bg-destructive/5 text-destructive'>
            <AlertTitle>Feedback queue unavailable</AlertTitle>
            <AlertDescription>{workspace.listErrorMessage}</AlertDescription>
          </Alert>
        ) : null}

        {!workspace.isInitialLoading &&
        !workspace.listErrorMessage &&
        workspace.feedbackRecords.length === 0 ? (
          <FeedbackErrorState variant='empty' />
        ) : null}

        {!workspace.isInitialLoading && workspace.feedbackRecords.length > 0 ? (
          <>
            <FeedbackSummaryCards summary={workspace.summary} />

            <Tabs
              onValueChange={(value) => workspace.handleTabChange(value as FeedbackWorkspaceTab)}
              value={workspace.activeTab}
            >
              <div className='rounded-3xl border border-neutral-200 bg-surface p-3 shadow-sm'>
                <div className='flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between'>
                  <div className='space-y-1'>
                    <p className='text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500'>
                      Primary interaction
                    </p>
                    <h2 className='text-lg font-semibold text-neutral-dark'>
                      Triage by status first
                    </h2>
                  </div>
                  <TabsList className='grid w-full grid-cols-2 gap-2 bg-background p-1 lg:w-auto lg:grid-cols-4'>
                    {feedbackWorkspaceTabs.map((tab) => (
                      <TabsTrigger className='gap-2' key={tab.value} value={tab.value}>
                        <span>{tab.label}</span>
                        <Badge
                          className='border-neutral-200 bg-surface text-neutral-600'
                          variant='outline'
                        >
                          {getTabCount(workspace.feedbackRecords, tab.value)}
                        </Badge>
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </div>
              </div>

              <div className='mt-6'>
                <FeedbackBatchActions
                  archivedCount={workspace.selectionSummary.archived}
                  onArchiveSelected={() => {
                    void workspace.applyBatchAction('archive')
                  }}
                  onClearSelection={workspace.clearSelection}
                  onMarkReadSelected={() => {
                    void workspace.applyBatchAction('mark-read')
                  }}
                  readCount={workspace.selectionSummary.read}
                  result={workspace.batchResult}
                  selectedCount={workspace.selectedRecords.length}
                  submittedCount={workspace.selectionSummary.submitted}
                />
              </div>

              {feedbackWorkspaceTabs.map((tab) => (
                <TabsContent className='mt-6' key={tab.value} value={tab.value}>
                  <FeedbackTable
                    activeTab={tab.value}
                    onArchive={(feedbackId) => {
                      void workspace.archiveFeedback(feedbackId)
                    }}
                    onMarkRead={(feedbackId) => {
                      void workspace.markFeedbackRead(feedbackId)
                    }}
                    onOpenDetails={workspace.openDetails}
                    onSelectAllVisible={workspace.toggleAllVisibleFeedback}
                    onSelectRecord={workspace.toggleFeedbackSelection}
                    onUnarchive={(feedbackId) => {
                      void workspace.unarchiveFeedback(feedbackId)
                    }}
                    records={
                      tab.value === workspace.activeTab
                        ? workspace.visibleRecords
                        : workspace.feedbackRecords.filter(
                            (record) => getTabCount([record], tab.value) > 0,
                          )
                    }
                    selectedIds={
                      new Set(tab.value === workspace.activeTab ? workspace.selectedVisibleIds : [])
                    }
                    visibleCount={getTabCount(workspace.feedbackRecords, tab.value)}
                  />
                </TabsContent>
              ))}
            </Tabs>
          </>
        ) : null}
      </div>

      <FeedbackDetailSheet
        feedback={workspace.selectedFeedback}
        onArchive={(feedbackId) => {
          void workspace.archiveFeedback(feedbackId)
        }}
        onMarkRead={(feedbackId) => {
          void workspace.markFeedbackRead(feedbackId)
        }}
        onOpenChange={workspace.setIsDetailOpen}
        onUnarchive={(feedbackId) => {
          void workspace.unarchiveFeedback(feedbackId)
        }}
        open={workspace.isDetailOpen}
      />
    </>
  )
}
