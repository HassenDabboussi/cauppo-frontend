import { CheckCircle2, ChevronDown, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { NavLink, useParams } from 'react-router-dom'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import {
  isCustomerOrderFeedbackEligible,
  useGetCustomerOrderDetailQuery,
  useSubmitCustomerFeedbackMutation,
} from '@/services/api/customer-api'

const ratingLabels = [
  'Not good',
  'Could be better',
  'It was okay',
  'Really good!',
  'Loved it!',
] as const

const ratingTags = {
  high: ['Fast service', 'Great food', 'Good portions', 'Friendly staff', 'Nice presentation'],
  low: [
    'Slow service',
    'Food quality',
    'Order accuracy',
    'Wait time',
    'Temperature',
    'Missing items',
  ],
} as const

export function CustomerOrderFeedbackPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const {
    data: order,
    isLoading,
    isError,
    error,
  } = useGetCustomerOrderDetailQuery(orderId ?? '', {
    skip: !orderId,
  })
  const [submitFeedback, submitState] = useSubmitCustomerFeedbackMutation()
  const [rating, setRating] = useState<number>(0)
  const [comment, setComment] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [showMoreSection, setShowMoreSection] = useState(true)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const quickTags = useMemo(() => (rating >= 4 ? ratingTags.high : ratingTags.low), [rating])

  if (!orderId) {
    return (
      <Alert variant='destructive'>
        <AlertDescription>Missing order id.</AlertDescription>
      </Alert>
    )
  }

  if (isLoading) {
    return (
      <div className='mx-auto min-h-screen w-full max-w-2xl bg-background px-4 py-6 text-sm text-neutral-500'>
        Loading order details...
      </div>
    )
  }

  if (isError || !order) {
    return (
      <div className='mx-auto min-h-screen w-full max-w-2xl bg-background px-4 py-6'>
        <Alert variant='destructive'>
          <AlertDescription>
            {typeof error === 'object' && error && 'message' in error
              ? String(error.message)
              : 'Order details could not be loaded.'}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  if (order.feedbackSubmitted || !isCustomerOrderFeedbackEligible(order)) {
    return (
      <div className='mx-auto min-h-screen w-full max-w-2xl bg-background px-4 py-6'>
        <Alert>
          <AlertDescription>This order is not currently eligible for feedback.</AlertDescription>
        </Alert>
      </div>
    )
  }

  if (isSubmitted) {
    return (
      <div className='mx-auto flex min-h-screen w-full max-w-2xl items-center justify-center bg-background px-4 py-6'>
        <div className='w-full space-y-4 rounded-3xl border border-emerald-100 bg-emerald-50 p-8 text-center'>
          <CheckCircle2 aria-hidden='true' className='mx-auto size-14 text-emerald-600' />
          <h1 className='text-2xl font-semibold text-neutral-dark'>Thank you!</h1>
          <p className='text-sm text-neutral-600'>Your feedback helps us improve the next visit.</p>
          <Button asChild type='button'>
            <NavLink to='/profile/feedbacks'>View my feedbacks</NavLink>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className='mx-auto min-h-screen w-full max-w-2xl bg-background px-4 py-6'>
      <div className='space-y-4'>
        <div className='flex items-center justify-between gap-3'>
          <h1 className='text-2xl font-semibold text-neutral-dark'>Rate your order</h1>
          <Button asChild type='button' variant='ghost'>
            <NavLink to={`/order/${orderId}`}>Skip</NavLink>
          </Button>
        </div>

        {order ? (
          <Card>
            <CardHeader>
              <CardTitle>{order.restaurantName}</CardTitle>
            </CardHeader>
            <CardContent className='text-sm text-neutral-500'>
              Order #{order.id.slice(-6).toUpperCase()} · {order.tableNumber}
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>How was your order?</CardTitle>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='flex gap-2'>
              {Array.from({ length: 5 }, (_, index) => index + 1).map((value) => (
                <button
                  aria-label={`Rate ${value} star${value === 1 ? '' : 's'}`}
                  className={cn(
                    'flex size-12 items-center justify-center rounded-full border text-lg transition-colors',
                    value <= rating
                      ? 'border-amber-300 bg-amber-100 text-amber-500'
                      : 'border-neutral-200 bg-white text-neutral-300',
                  )}
                  key={value}
                  onClick={() => setRating(value)}
                  type='button'
                >
                  <Star aria-hidden='true' className='size-5 fill-current' />
                </button>
              ))}
            </div>
            {rating > 0 ? (
              <p className='text-sm text-neutral-600'>{ratingLabels[rating - 1]}</p>
            ) : null}
            {rating > 0 ? (
              <div className='space-y-3 rounded-2xl border border-neutral-100 p-4'>
                <button
                  className='flex w-full items-center justify-between text-left text-sm font-medium text-neutral-dark'
                  onClick={() => setShowMoreSection((current) => !current)}
                  type='button'
                >
                  Want to tell us more?
                  <ChevronDown
                    aria-hidden='true'
                    className={`size-4 transition-transform ${showMoreSection ? 'rotate-180' : ''}`}
                  />
                </button>
                {showMoreSection ? (
                  <>
                    <div className='flex flex-wrap gap-2'>
                      {quickTags.map((tag) => {
                        const isSelected = selectedTags.includes(tag)

                        return (
                          <button
                            className={cn(
                              'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                              isSelected
                                ? 'border-primary bg-primary text-white'
                                : 'border-neutral-200 bg-white text-neutral-600',
                            )}
                            key={tag}
                            onClick={() =>
                              setSelectedTags((current) =>
                                current.includes(tag)
                                  ? current.filter((item) => item !== tag)
                                  : [...current, tag],
                              )
                            }
                            type='button'
                          >
                            {tag}
                          </button>
                        )
                      })}
                    </div>
                    <Textarea
                      maxLength={1000}
                      onChange={(event) => setComment(event.target.value)}
                      placeholder={rating >= 4 ? 'What made it great?' : 'How can we improve?'}
                      value={comment}
                    />
                    <p className='text-xs text-neutral-500'>{comment.length}/1000</p>
                  </>
                ) : null}
              </div>
            ) : null}
            {submitState.isError ? (
              <Alert variant='destructive'>
                <AlertDescription>
                  {typeof submitState.error === 'object' &&
                  submitState.error &&
                  'message' in submitState.error
                    ? String(submitState.error.message)
                    : 'Feedback could not be submitted.'}
                </AlertDescription>
              </Alert>
            ) : null}
            <Button
              disabled={rating < 1 || submitState.isLoading}
              onClick={async () => {
                try {
                  await submitFeedback({
                    orderId,
                    rating,
                    comment:
                      [comment.trim(), ...selectedTags]
                        .filter(Boolean)
                        .join(comment.trim() ? '\n\n' : ', ') || undefined,
                  }).unwrap()

                  setIsSubmitted(true)
                } catch {
                  // Error UI is driven by RTK Query mutation state.
                }
              }}
              type='button'
            >
              {submitState.isLoading
                ? 'Submitting...'
                : comment.trim() && selectedTags.length > 0
                  ? 'Submit detailed review'
                  : selectedTags.length > 0
                    ? 'Submit feedback'
                    : 'Submit rating'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
