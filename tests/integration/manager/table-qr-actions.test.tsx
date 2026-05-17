import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { TableQrActions } from '@/components/manager/tables/table-qr-actions'
import type { TableWorkspaceRecord } from '@/components/manager/tables/table-workspace-types'

function createTable(overrides: Partial<TableWorkspaceRecord> = {}): TableWorkspaceRecord {
  return {
    id: 'table-1',
    number: 'Table 1',
    capacity: 4,
    location: 'Main floor',
    isActive: true,
    qrCodeUrl: 'https://cdn.cauppo.test/qr/table-1-v1.png',
    currentOrderId: null,
    currentOrderLabel: null,
    qrVersion: 1,
    regenerateRequired: false,
    lastQrRegeneratedAt: null,
    ...overrides,
  }
}

function renderTableQrActions(table: TableWorkspaceRecord) {
  const onDownload = vi.fn()
  const onRequestRegenerate = vi.fn()

  render(
    <TableQrActions
      onDownload={onDownload}
      onRequestRegenerate={onRequestRegenerate}
      table={table}
    />,
  )

  return {
    onDownload,
    onRequestRegenerate,
  }
}

beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: false,
      media: '',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  )

  Object.defineProperties(HTMLElement.prototype, {
    hasPointerCapture: {
      configurable: true,
      value: vi.fn().mockReturnValue(false),
    },
    releasePointerCapture: {
      configurable: true,
      value: vi.fn(),
    },
    setPointerCapture: {
      configurable: true,
      value: vi.fn(),
    },
    scrollIntoView: {
      configurable: true,
      value: vi.fn(),
    },
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('table qr actions', () => {
  it('passes the selected download format and print size to the QR download callback', async () => {
    const user = userEvent.setup()
    const table = createTable()
    const { onDownload } = renderTableQrActions(table)

    await user.click(screen.getByRole('combobox', { name: /format/i }))
    await user.click(within(await screen.findByRole('listbox')).getByText('PDF'))

    await user.click(screen.getByRole('combobox', { name: /print size/i }))
    await user.click(within(await screen.findByRole('listbox')).getByText('Large'))

    await user.click(screen.getByRole('button', { name: /download current qr/i }))

    expect(onDownload).toHaveBeenCalledWith({
      format: 'pdf',
      size: 'large',
      table,
    })
  })

  it('shows the missing-qr blocker and disables download until a current asset exists', () => {
    renderTableQrActions(createTable({ qrCodeUrl: null, qrVersion: null }))

    expect(screen.getByText(/current qr asset is missing/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /download current qr/i })).toBeDisabled()
  })

  it('shows the replacement warning state and routes regenerate actions explicitly', async () => {
    const user = userEvent.setup()
    const table = createTable({
      regenerateRequired: true,
      lastQrRegeneratedAt: '2026-04-28T18:00:00.000Z',
    })
    const { onRequestRegenerate } = renderTableQrActions(table)

    expect(screen.getByText(/printed qr replacement required/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^regenerate qr$/i }))

    expect(onRequestRegenerate).toHaveBeenCalledWith(table)
  })
})
