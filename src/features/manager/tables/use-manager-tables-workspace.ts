import { useCallback, useMemo, useState } from 'react'

import type { ApiError } from '@/services/api/base-api'
import {
  useCreateManagerTableMutation,
  useDeleteManagerTableMutation,
  useDownloadManagerTableQrMutation,
  useManagerTablesWorkspaceQuery,
  useRegenerateManagerTableQrMutation,
  useUpdateManagerTableMutation,
  useUpdateManagerTableStatusMutation,
} from '@/services/api/menu-api'
import { triggerBlobDownload } from '@/lib/download'
import type {
  TableDialogErrorState,
  TableQrDownloadFormat,
  TableQrDownloadSize,
  TableWorkspaceDraft,
  TableWorkspaceRecord,
} from '@/components/manager/tables/table-workspace-types'

export type ManagerTablesWorkspaceNotice = {
  tone: 'destructive' | 'success' | 'warning'
  title: string
  description: string
} | null

export type SaveTableResult =
  | { status: 'success' }
  | { status: 'dialog-error'; errorState: TableDialogErrorState }
  | { status: 'validation'; validationMessage: string }

type QrOverrideState = {
  lastQrRegeneratedAt: string
  qrCodeUrl: string | null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isApiError = (error: unknown): error is ApiError => {
  if (!error || typeof error !== 'object') {
    return false
  }

  const candidate = error as Partial<ApiError>

  return (
    (typeof candidate.status === 'number' || typeof candidate.status === 'string') &&
    typeof candidate.code === 'string' &&
    typeof candidate.message === 'string'
  )
}

const toApiErrorMessage = (error: unknown, fallback: string) => {
  if (isApiError(error)) {
    return error.message
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallback
}

const extractValidationMessage = (error: unknown) => {
  if (!isApiError(error) || error.code !== 'VALIDATION_ERROR') {
    return null
  }

  const details = Array.isArray(error.details) ? error.details : []
  const messages = details
    .map((detail) => {
      if (!isRecord(detail) || typeof detail.message !== 'string') {
        return null
      }

      return typeof detail.field === 'string'
        ? `${detail.field}: ${detail.message}`
        : detail.message
    })
    .filter((detail): detail is string => Boolean(detail))

  if (messages.length > 0) {
    return messages.join(' ')
  }

  return error.message
}

const isDuplicateNumberError = (error: unknown) =>
  isApiError(error) &&
  error.status === 409 &&
  (error.code === 'TABLE_NUMBER_EXISTS' || error.code === 'CONFLICT')

const isActiveOrderBlockError = (error: unknown) =>
  isApiError(error) && error.status === 409 && error.code === 'TABLE_HAS_ACTIVE_ORDER'

const toDownloadExtension = (format: TableQrDownloadFormat) =>
  format === 'svg' ? 'svg' : format === 'pdf' ? 'pdf' : 'png'

const toDownloadBasename = (tableNumber: string) =>
  tableNumber
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'table'

const extractQrVersion = (qrCodeUrl: string | null) => {
  if (!qrCodeUrl) {
    return null
  }

  const versionMatch = qrCodeUrl.match(/(?:-|_)v(\d+)(?=\.[a-z]+(?:\?|$))/i)
  if (!versionMatch) {
    return null
  }

  const version = Number(versionMatch[1])
  return Number.isFinite(version) ? version : null
}

export function useManagerTablesWorkspace() {
  const [notice, setNotice] = useState<ManagerTablesWorkspaceNotice>(null)
  const [qrOverridesById, setQrOverridesById] = useState<Record<string, QrOverrideState>>({})

  const workspaceQuery = useManagerTablesWorkspaceQuery()
  const [createTable, createTableState] = useCreateManagerTableMutation()
  const [updateTable, updateTableState] = useUpdateManagerTableMutation()
  const [updateTableStatus, updateTableStatusState] = useUpdateManagerTableStatusMutation()
  const [deleteTable, deleteTableState] = useDeleteManagerTableMutation()
  const [regenerateTableQr, regenerateTableQrState] = useRegenerateManagerTableQrMutation()
  const [downloadTableQr, downloadTableQrState] = useDownloadManagerTableQrMutation()

  const tables = useMemo<ReadonlyArray<TableWorkspaceRecord>>(
    () =>
      (workspaceQuery.data?.tables ?? []).map((table) => {
        const qrOverride = qrOverridesById[table.id]
        const qrCodeUrl = qrOverride?.qrCodeUrl ?? table.qrCodeUrl

        return {
          id: table.id,
          number: table.number,
          capacity: table.capacity,
          location: table.location,
          isActive: table.isActive,
          qrCodeUrl,
          currentOrderId: table.currentOrderId,
          currentOrderLabel: table.currentOrderId ? 'Active order in progress' : null,
          qrVersion: extractQrVersion(qrCodeUrl),
          regenerateRequired: Boolean(qrOverride),
          lastQrRegeneratedAt: qrOverride?.lastQrRegeneratedAt ?? null,
        }
      }),
    [qrOverridesById, workspaceQuery.data?.tables],
  )

  const summary = useMemo(
    () => ({
      total: workspaceQuery.data?.summary.total ?? tables.length,
      active:
        workspaceQuery.data?.summary.active ?? tables.filter((table) => table.isActive).length,
      occupied:
        workspaceQuery.data?.summary.occupied ??
        tables.filter((table) => Boolean(table.currentOrderId)).length,
      attention: tables.filter((table) => !table.qrCodeUrl || table.regenerateRequired).length,
    }),
    [tables, workspaceQuery.data?.summary],
  )

  const mutationInFlight =
    createTableState.isLoading ||
    updateTableState.isLoading ||
    updateTableStatusState.isLoading ||
    deleteTableState.isLoading ||
    regenerateTableQrState.isLoading ||
    downloadTableQrState.isLoading

  const errorMessage = useMemo(() => {
    if (!workspaceQuery.error) {
      return null
    }

    return toApiErrorMessage(
      workspaceQuery.error,
      'The manager tables workspace could not be loaded from menu-service.',
    )
  }, [workspaceQuery.error])

  const refreshWorkspace = useCallback(async () => {
    const result = await workspaceQuery.refetch()

    if ('error' in result && result.error) {
      setNotice({
        tone: 'destructive',
        title: 'Tables refresh failed',
        description: toApiErrorMessage(
          result.error,
          'The manager tables workspace could not be refreshed from menu-service.',
        ),
      })
      return
    }

    setNotice({
      tone: 'success',
      title: 'Tables refreshed',
      description:
        'The latest table list, status, and QR metadata were reloaded from menu-service.',
    })
  }, [workspaceQuery])

  const saveTable = useCallback(
    async ({
      draft,
      table,
    }: {
      draft: TableWorkspaceDraft
      table: TableWorkspaceRecord | null
    }): Promise<SaveTableResult> => {
      if (!table) {
        try {
          const createdTable = await createTable({
            number: draft.number,
            capacity: draft.capacity,
            ...(draft.location.length > 0 ? { location: draft.location } : {}),
          }).unwrap()

          if (!draft.isActive) {
            try {
              await updateTableStatus({
                tableId: createdTable.id,
                body: { isActive: false },
              }).unwrap()
              setNotice({
                tone: 'success',
                title: 'Table created',
                description: `${createdTable.number} was created and explicitly marked inactive for new orders.`,
              })
            } catch (statusError) {
              setNotice({
                tone: 'warning',
                title: 'Table created, status still active',
                description: `${createdTable.number} was created, but the follow-up deactivate request did not complete. ${toApiErrorMessage(statusError, 'The table remains active until the status change succeeds.')}`,
              })
            }
          } else {
            setNotice({
              tone: 'success',
              title: 'Table created',
              description: `${createdTable.number} now appears in the live manager tables workspace with its current QR target.`,
            })
          }

          return { status: 'success' }
        } catch (error) {
          if (isDuplicateNumberError(error)) {
            return {
              status: 'dialog-error',
              errorState: { kind: 'duplicate-number', tableLabel: draft.number },
            }
          }

          const validationMessage = extractValidationMessage(error)
          if (validationMessage) {
            return { status: 'validation', validationMessage }
          }

          setNotice({
            tone: 'destructive',
            title: 'Table could not be created',
            description: toApiErrorMessage(error, 'The create table request failed.'),
          })
          return { status: 'success' }
        }
      }

      const metadataChanged =
        table.number !== draft.number ||
        table.capacity !== draft.capacity ||
        (table.location ?? '') !== draft.location
      const statusChanged = table.isActive !== draft.isActive

      if (!metadataChanged && !statusChanged) {
        setNotice({
          tone: 'warning',
          title: 'No changes to save',
          description: `${table.number} already matches the current table details and status.`,
        })
        return { status: 'success' }
      }

      try {
        let savedNumber = table.number

        if (metadataChanged) {
          const updatedTable = await updateTable({
            tableId: table.id,
            body: {
              ...(table.number !== draft.number ? { number: draft.number } : {}),
              ...(table.capacity !== draft.capacity ? { capacity: draft.capacity } : {}),
              ...((table.location ?? '') !== draft.location ? { location: draft.location } : {}),
            },
          }).unwrap()
          savedNumber = updatedTable.number
        }

        if (statusChanged) {
          try {
            await updateTableStatus({
              tableId: table.id,
              body: { isActive: draft.isActive },
            }).unwrap()
          } catch (statusError) {
            if (isActiveOrderBlockError(statusError)) {
              setNotice({
                tone: 'warning',
                title: 'Table details saved, status unchanged',
                description: `${savedNumber} kept its previous status because the backend still reports an active order blocker.`,
              })
              return { status: 'success' }
            }

            setNotice({
              tone: 'warning',
              title: 'Table details saved, status unchanged',
              description: `${savedNumber} kept its previous status because the follow-up toggle request failed. ${toApiErrorMessage(statusError, 'Retry the status change when the service recovers.')}`,
            })
            return { status: 'success' }
          }
        }

        setNotice({
          tone: 'success',
          title: 'Table updated',
          description: `${savedNumber} now reflects the latest manager table metadata and status from menu-service.`,
        })
        return { status: 'success' }
      } catch (error) {
        if (isDuplicateNumberError(error)) {
          return {
            status: 'dialog-error',
            errorState: { kind: 'duplicate-number', tableLabel: draft.number },
          }
        }

        if (isActiveOrderBlockError(error)) {
          return {
            status: 'dialog-error',
            errorState: { kind: 'active-order-block', tableLabel: table.number },
          }
        }

        const validationMessage = extractValidationMessage(error)
        if (validationMessage) {
          return { status: 'validation', validationMessage }
        }

        setNotice({
          tone: 'destructive',
          title: 'Table could not be updated',
          description: toApiErrorMessage(error, 'The update table request failed.'),
        })
        return { status: 'success' }
      }
    },
    [createTable, updateTable, updateTableStatus],
  )

  const removeTable = useCallback(
    async (table: TableWorkspaceRecord) => {
      setNotice(null)

      try {
        await deleteTable({ tableId: table.id }).unwrap()
        setNotice({
          tone: 'success',
          title: 'Table deleted',
          description: `${table.number} was removed from the live manager table list.`,
        })
      } catch (error) {
        if (isActiveOrderBlockError(error)) {
          setNotice({
            tone: 'warning',
            title: 'Table cannot be deleted yet',
            description: `${table.number} still has an active-order blocker upstream, so the delete request was rejected.`,
          })
          return
        }

        setNotice({
          tone: 'destructive',
          title: 'Table could not be deleted',
          description: toApiErrorMessage(error, 'The delete table request failed.'),
        })
      }
    },
    [deleteTable],
  )

  const regenerateQr = useCallback(
    async (table: TableWorkspaceRecord) => {
      setNotice(null)

      try {
        const response = await regenerateTableQr({ tableId: table.id }).unwrap()
        setQrOverridesById((currentValue) => ({
          ...currentValue,
          [table.id]: {
            qrCodeUrl: response.qrCodeUrl,
            lastQrRegeneratedAt: response.regeneratedAt,
          },
        }))
        setNotice({
          tone: 'warning',
          title: 'QR regenerated',
          description: `${response.number} now has a new QR target. Replace any physical print that still shows the old code before relying on the new identity.`,
        })
      } catch (error) {
        setNotice({
          tone: 'destructive',
          title: 'QR could not be regenerated',
          description: toApiErrorMessage(
            error,
            'The current QR asset remains authoritative until regeneration succeeds.',
          ),
        })
      }
    },
    [regenerateTableQr],
  )

  const downloadQr = useCallback(
    async ({
      format,
      size,
      table,
    }: {
      format: TableQrDownloadFormat
      size: TableQrDownloadSize
      table: TableWorkspaceRecord
    }) => {
      if (!table.qrCodeUrl) {
        setNotice({
          tone: 'warning',
          title: 'QR download blocked',
          description: `${table.number} does not have a current QR asset to download yet.`,
        })
        return
      }

      setNotice(null)

      try {
        const payload = await downloadTableQr({
          tableId: table.id,
          format,
          size,
        }).unwrap()
        const fileName = triggerBlobDownload({
          blob: payload.blob,
          contentDisposition: payload.contentDisposition,
          contentType: payload.contentType,
          fallbackFileName: `${toDownloadBasename(table.number)}-qr-${size}.${toDownloadExtension(format)}`,
        })

        setNotice({
          tone: table.regenerateRequired ? 'warning' : 'success',
          title: table.regenerateRequired
            ? 'Download completed, replacement still required'
            : 'QR download started',
          description: table.regenerateRequired
            ? `${fileName} was prepared for ${table.number}. Replace the physical QR on the floor before treating the regenerated code as live.`
            : `${fileName} was prepared using the requested ${size} ${format.toUpperCase()} parameters.`,
        })
      } catch (error) {
        const validationMessage = extractValidationMessage(error)
        if (validationMessage) {
          setNotice({
            tone: 'warning',
            title: 'QR download parameters rejected',
            description: validationMessage,
          })
          return
        }

        setNotice({
          tone: 'destructive',
          title: 'QR download failed',
          description: toApiErrorMessage(error, 'The QR download request failed.'),
        })
      }
    },
    [downloadTableQr],
  )

  return {
    downloadQr,
    errorMessage,
    hasOccupancyContextWarning: true,
    hasQrVersionGap: tables.some((table) => Boolean(table.qrCodeUrl) && table.qrVersion === null),
    isError: workspaceQuery.isError,
    isFetching: workspaceQuery.isFetching,
    isLoading: workspaceQuery.isLoading,
    mutationInFlight,
    notice,
    refreshWorkspace,
    regenerateQr,
    removeTable,
    saveTable,
    setNotice,
    summary,
    tables,
  }
}
