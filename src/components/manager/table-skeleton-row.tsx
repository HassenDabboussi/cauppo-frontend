import { Skeleton } from '@/components/ui/skeleton'
import { TableCell, TableRow } from '@/components/ui/table'

type TableSkeletonRowProps = {
  cols: number
}

export function TableSkeletonRow({ cols }: TableSkeletonRowProps) {
  return (
    <TableRow aria-hidden='true'>
      {Array.from({ length: cols }, (_, index) => `table-cell-skeleton-${index + 1}`).map((key) => (
        <TableCell key={key}>
          <Skeleton className='h-4 w-full' />
        </TableCell>
      ))}
    </TableRow>
  )
}
