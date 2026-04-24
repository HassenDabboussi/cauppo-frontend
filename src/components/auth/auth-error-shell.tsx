import { AlertTriangle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

type AuthErrorShellProps = {
  title: string
  description: string
}

export function AuthErrorShell({ title, description }: AuthErrorShellProps) {
  const navigate = useNavigate()

  return (
    <Card className='w-full max-w-md rounded-3xl border-border bg-surface/95 shadow-lg'>
      <CardHeader>
        <CardTitle>Authentication Error</CardTitle>
      </CardHeader>
      <CardContent className='space-y-4'>
        <Alert variant='destructive'>
          <AlertTriangle className='h-4 w-4' aria-hidden='true' />
          <AlertTitle>{title}</AlertTitle>
          <AlertDescription>{description}</AlertDescription>
        </Alert>
        <Button
          className='w-full bg-primary text-primary-foreground hover:bg-primary/90'
          onClick={() => navigate('/login', { replace: true })}
          type='button'
        >
          Return to Sign In
        </Button>
      </CardContent>
    </Card>
  )
}
