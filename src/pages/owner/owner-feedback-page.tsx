import { Info, MessageSquareText } from 'lucide-react'

import { getApiErrorMessage, isApiError } from '@/components/auth/auth-helpers'
import { getFreshnessSummary } from '@/components/manager/manager-dashboard-helpers'
import { FeedbackRankingsTable } from '@/components/owner/feedback-rankings-table'
import { FeedbackSummaryCard } from '@/components/owner/feedback-summary-card'
import {
  ContentActivationStoppedState,
  ContentEmptyState,
  ContentForbiddenState,
  SectionUnavailableCard,
  StateBanner,
} from '@/components/state/read-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { resolveActiveRoleProtectedRestGateFailure } from '@/lib/active-role-protected-rest'
import { useGetOwnerFeedbackGlobalQuery } from '@/services/api/analytics-api'
import { useGetOwnerFeedbackQuery } from '@/services/api/feedback-api'

export function OwnerFeedbackPage() {
  const feedbackGlobalQuery = useGetOwnerFeedbackGlobalQuery()
  const ownerFeedbackQuery = useGetOwnerFeedbackQuery()
  const handleRefresh = () => {
    void Promise.all([feedbackGlobalQuery.refetch(), ownerFeedbackQuery.refetch()])
  }

  const feedback = feedbackGlobalQuery.data
  const ownerFeedback = ownerFeedbackQuery.data
  const feedbackGlobalLiveGateFailure = resolveActiveRoleProtectedRestGateFailure(
    feedbackGlobalQuery.error,
  )
  const ownerFeedbackLiveGateFailure = resolveActiveRoleProtectedRestGateFailure(
    ownerFeedbackQuery.error,
  )
  const isFeedbackAnalyticsForbidden =
    !feedbackGlobalLiveGateFailure &&
    isApiError(feedbackGlobalQuery.error) &&
    feedbackGlobalQuery.error.status === 403
  const isOwnerFeedbackForbidden =
    !ownerFeedbackLiveGateFailure &&
    isApiError(ownerFeedbackQuery.error) &&
    ownerFeedbackQuery.error.status === 403
  const hasFeedbackAnalytics = Boolean(feedback)
  const hasOwnerFeedback = Boolean(ownerFeedback)
  const hasAnyData = hasFeedbackAnalytics || hasOwnerFeedback
  const isLoading = !hasAnyData && (feedbackGlobalQuery.isLoading || ownerFeedbackQuery.isLoading)
  const isGlobalLoading = feedbackGlobalQuery.isLoading && !feedback
  const feedbackGlobalErrorMessage = feedbackGlobalQuery.error
    ? getApiErrorMessage(
        feedbackGlobalQuery.error,
        'Unable to load organization feedback analytics right now.',
      )
    : null
  const ownerFeedbackErrorMessage = ownerFeedbackQuery.error
    ? getApiErrorMessage(ownerFeedbackQuery.error, 'Unable to load owner feedback right now.')
    : null
  const isLiveActivationStopped =
    !hasAnyData && Boolean(feedbackGlobalLiveGateFailure || ownerFeedbackLiveGateFailure)
  const isForbidden = !hasAnyData && (isFeedbackAnalyticsForbidden || isOwnerFeedbackForbidden)
  const unavailableSections = [
    feedbackGlobalErrorMessage && !feedback ? 'feedback analytics' : null,
    ownerFeedbackErrorMessage && !ownerFeedback ? 'owner feedback rollups' : null,
  ].filter((value): value is string => value !== null)
  const hasFeedbackData =
    (!isLoading && (feedback?.totalReviews ?? 0) > 0) ||
    (feedback?.restaurantRankings.length ?? 0) > 0 ||
    (ownerFeedback?.total ?? 0) > 0 ||
    (ownerFeedback?.byRestaurant.length ?? 0) > 0
  const showEmptyState =
    !isLoading && !feedbackGlobalErrorMessage && !ownerFeedbackErrorMessage && !hasFeedbackData

  if (isLiveActivationStopped) {
    return (
      <ContentActivationStoppedState
        description='Owner feedback remains read-only and aggregate-first. This route stops explicitly until the lane B live REST gate is restored after a disablement or rollback.'
        redirectPath='/owner'
        retryAction={{ label: 'Retry', onClick: handleRefresh }}
        title='Owner feedback paused'
      />
    )
  }

  if (isForbidden) {
    return (
      <ContentForbiddenState description='Your current session cannot read organization feedback for this owner workspace. Switch roles or return to a route that matches your access scope.' />
    )
  }

  return (
    <div className='space-y-8'>
      <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
        <div>
          <div className='flex flex-wrap items-center gap-3'>
            <h1 className='text-2xl font-semibold tracking-tight text-neutral-dark'>
              Organization Feedback
            </h1>
            <Badge className='bg-primary/10 text-primary' variant='secondary'>
              Read only
            </Badge>
          </div>
          <p className='mt-1 max-w-2xl text-sm text-neutral-500'>
            Global, aggregate-only insight across your restaurants. Individual moderation and raw
            feedback workflows remain manager-owned.
            {ownerFeedback
              ? ` ${ownerFeedback.total} owner-visible feedback entr${ownerFeedback.total === 1 ? 'y' : 'ies'} across ${ownerFeedback.byRestaurant.length} restaurant${ownerFeedback.byRestaurant.length === 1 ? '' : 's'}.`
              : ''}
          </p>
        </div>

        <Badge className='border-neutral-200 bg-background text-neutral-500' variant='outline'>
          Aggregate first
        </Badge>
      </div>

      <Alert>
        <Info className='h-4 w-4' aria-hidden='true' />
        <AlertTitle>Owner feedback is organization-wide</AlertTitle>
        <AlertDescription>
          This page is limited to rollups, rankings, and aggregate sentiment. It does not expose a
          second moderation surface or individual customer queues.
        </AlertDescription>
      </Alert>

      {unavailableSections.length > 0 && hasAnyData ? (
        <StateBanner
          action={{ label: 'Retry', onClick: handleRefresh }}
          description={`${unavailableSections.join(' and ')} are temporarily unavailable. Available organization feedback data stays on screen while the lagging read path recovers.`}
          title='Some feedback data is temporarily unavailable'
        />
      ) : null}

      {feedbackGlobalErrorMessage && feedback ? (
        <StateBanner
          action={{ label: 'Retry', onClick: handleRefresh }}
          description={feedbackGlobalErrorMessage}
          title='Using the latest feedback analytics snapshot'
        />
      ) : null}

      {ownerFeedbackErrorMessage && ownerFeedback ? (
        <StateBanner
          action={{ label: 'Retry', onClick: handleRefresh }}
          description={ownerFeedbackErrorMessage}
          title='Using the latest owner feedback rollup'
        />
      ) : null}

      {feedback?.freshness.status === 'stale' ? (
        <StateBanner
          description={`Feedback analytics are coming from a delayed read model. ${getFreshnessSummary(feedback.freshness)}.`}
          title='Feedback analytics may be lagging'
        />
      ) : null}

      {feedback?.freshness.status === 'unavailable' && !showEmptyState ? (
        <StateBanner
          description='Feedback freshness is temporarily unavailable. Placeholder values stay visible so the owner shell remains stable while the service catches up.'
          title='Feedback freshness unavailable'
        />
      ) : null}

      {showEmptyState ? (
        <ContentEmptyState
          action={{ label: 'Refresh', onClick: handleRefresh }}
          description='Ratings and restaurant rankings will populate once your restaurants begin collecting customer reviews.'
          icon={MessageSquareText}
          title='No feedback data available yet'
        />
      ) : null}

      {!showEmptyState &&
      !isLoading &&
      !hasAnyData &&
      (feedbackGlobalErrorMessage || ownerFeedbackErrorMessage) ? (
        <SectionUnavailableCard
          action={{ label: 'Retry', onClick: handleRefresh }}
          description={
            feedbackGlobalErrorMessage ??
            ownerFeedbackErrorMessage ??
            'Feedback insights are temporarily unavailable.'
          }
          title='Feedback insights unavailable'
        />
      ) : null}

      {!showEmptyState && (hasAnyData || isLoading) ? (
        <div className='grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]'>
          <FeedbackSummaryCard
            feedback={feedback}
            isLoading={isGlobalLoading}
            isUnavailable={!feedback && !isGlobalLoading}
          />
          <FeedbackRankingsTable
            caption='Top performing locations by organization feedback rating'
            emptyMessage='Restaurant rankings will appear once the organization has enough review activity to compare locations.'
            isLoading={isGlobalLoading}
            rows={feedback?.restaurantRankings}
            title='Top Performing Locations'
            unavailableMessage={
              !feedback && !isGlobalLoading
                ? 'Restaurant rankings are temporarily unavailable while analytics catches up.'
                : undefined
            }
          />
        </div>
      ) : null}
    </div>
  )
}
