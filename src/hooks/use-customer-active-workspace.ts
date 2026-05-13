import { useEffect, useState } from 'react'

import {
  readCustomerActiveWorkspace,
  subscribeCustomerActiveWorkspace,
  type CustomerActiveWorkspace,
} from '@/lib/customer-active-workspace'

export function useCustomerActiveWorkspace() {
  const [workspace, setWorkspace] = useState<CustomerActiveWorkspace | null>(() =>
    readCustomerActiveWorkspace(),
  )

  useEffect(() => {
    const updateWorkspace = () => {
      setWorkspace(readCustomerActiveWorkspace())
    }

    updateWorkspace()

    return subscribeCustomerActiveWorkspace(updateWorkspace)
  }, [])

  return workspace
}
