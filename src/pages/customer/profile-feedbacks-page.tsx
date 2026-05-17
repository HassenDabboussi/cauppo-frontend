import { MessageSquareText } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router-dom'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useGetCustomerFeedbackHistoryQuery } from '@/services/api/customer-api'

const feedbackRatingLabels = ['Very poor', 'Needs work', 'Okay', 'Great', 'Excellent'] as const

export function CustomerProfileFeedbacksPage() {
  const { data, isLoading, isError, error } = useGetCustomerFeedbackHistoryQuery({ limit: 20 })
  const [expandedIds, setExpandedIds] = useState<string[]>([])

  if (isLoading) {
    return <div className='text-sm text-neutral-500'>Loading feedback history...</div>
  }

  if (isError) {
    return (
      <Alert variant='destructive'>
        <AlertDescription>
          {typeof error === 'object' && error && 'message' in error
            ? String(error.message)
            : 'Feedback history could not be loaded.'}
        </AlertDescription>
      </Alert>
    )
  }

  if (!data || data.feedback.length === 0) {
    return (
      <Card>
        <CardContent className='space-y-4 p-6 text-center'>
          <div className='mx-auto flex size-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-500'>
            <MessageSquareText aria-hidden='true' className='size-5' />
          </div>
          <div className='space-y-1'>
            <h2 className='text-lg font-semibold text-neutral-dark'>No reviews yet</h2>
            <p className='text-sm text-neutral-500'>
              Share your dining experience after your next order.
            </p>
          </div>
          <Button asChild type='button' variant='ghost'>
            <NavLink to='/profile/orders'>View order history</NavLink>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className='space-y-3'>
      {data.feedback.map((item) => (
        <NavLink className='block' key={item.id} to={`/profile/orders/${item.orderId}`}>
          <Card className='transition-shadow hover:shadow-md'>
            <CardContent className='space-y-2 p-4'>
              <div className='flex items-center justify-between gap-3'>
                <p className='font-semibold text-neutral-dark'>{item.restaurantName}</p>
                <span className='text-xs text-neutral-500'>
                  {new Date(item.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className='space-y-1'>
                <p className='text-sm text-amber-500'>{'★'.repeat(Math.max(1, item.rating))}</p>
                <p className='text-xs text-neutral-500'>
                  {feedbackRatingLabels[Math.max(0, Math.min(4, item.rating - 1))]}
                </p>
              </div>
              <p className='text-sm text-neutral-600'>
                {item.comment
                  ? expandedIds.includes(item.id) || item.comment.length <= 120
                    ? item.comment
                    : `${item.comment.slice(0, 120)}...`
                  : 'No written comment.'}
              </p>
              {item.comment && item.comment.length > 120 ? (
                <button
                  className='text-xs font-medium text-primary'
                  onClick={(event) => {
                    event.preventDefault()
                    setExpandedIds((current) =>
                      current.includes(item.id)
                        ? current.filter((id) => id !== item.id)
                        : [...current, item.id],
                    )
                  }}
                  type='button'
                >
                  {expandedIds.includes(item.id) ? 'Show less' : 'Read more'}
                </button>
              ) : null}
              <div className='text-xs font-medium text-primary'>View order</div>
            </CardContent>
          </Card>
        </NavLink>
      ))}
    </div>
  )
}
