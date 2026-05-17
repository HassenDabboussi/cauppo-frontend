import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { TableWorkspaceRecord } from '@/components/manager/tables/table-workspace-types'
import { ManagerTablesPage } from '@/pages/manager/manager-tables-page'

const managerTablesWorkspaceMocks = vi.hoisted(() => ({
  useManagerTablesWorkspace: vi.fn(),
}))

vi.mock('@/features/manager/tables/use-manager-tables-workspace', () => ({
  useManagerTablesWorkspace: managerTablesWorkspaceMocks.useManagerTablesWorkspace,
}))

type SaveTableResult =
  | { status: 'success' }
  | {
      status: 'dialog-error'
      errorState: {
        kind: 'active-order-block' | 'duplicate-number'
        tableLabel: string
      }
    }
  | { status: 'validation'; validationMessage: string }

type WorkspaceMock = {
  downloadQr: ReturnType<typeof vi.fn>
  errorMessage: string | null
  hasOccupancyContextWarning: boolean
  hasQrVersionGap: boolean
  isError: boolean
  isFetching: boolean
  isLoading: boolean
  mutationInFlight: boolean
  notice: null
  refreshWorkspace: ReturnType<typeof vi.fn>
  regenerateQr: ReturnType<typeof vi.fn>
  removeTable: ReturnType<typeof vi.fn>
  saveTable: ReturnType<typeof vi.fn<(...args: Array<unknown>) => Promise<SaveTableResult>>>
  setNotice: ReturnType<typeof vi.fn>
  summary: {
    active: number
    attention: number
    occupied: number
    total: number
  }
  tables: ReadonlyArray<TableWorkspaceRecord>
}

const originalResizeObserver = globalThis.ResizeObserver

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

function createWorkspaceMock(overrides: Partial<WorkspaceMock> = {}): WorkspaceMock {
  const tables = overrides.tables ?? [createTable()]

  return {
    downloadQr: vi.fn().mockResolvedValue(undefined),
    errorMessage: null,
    hasOccupancyContextWarning: false,
    hasQrVersionGap: false,
    isError: false,
    isFetching: false,
    isLoading: false,
    mutationInFlight: false,
    notice: null,
    refreshWorkspace: vi.fn().mockResolvedValue(undefined),
    regenerateQr: vi.fn().mockResolvedValue(undefined),
    removeTable: vi.fn().mockResolvedValue(undefined),
    saveTable: vi.fn().mockResolvedValue({ status: 'success' } satisfies SaveTableResult),
    setNotice: vi.fn(),
    summary: {
      total: tables.length,
      active: tables.filter((table) => table.isActive).length,
      occupied: tables.filter((table) => Boolean(table.currentOrderId)).length,
      attention: tables.filter((table) => !table.qrCodeUrl || table.regenerateRequired).length,
    },
    tables,
    ...overrides,
  }
}

function installBrowserStubs() {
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

  globalThis.ResizeObserver = class ResizeObserverMock {
    observe() {}

    unobserve() {}

    disconnect() {}
  } as unknown as typeof ResizeObserver
}

function renderManagerTablesPage() {
  return render(
    <MemoryRouter initialEntries={['/manager/tables']}>
      <ManagerTablesPage />
    </MemoryRouter>,
  )
}

function getTableRow(tableNumber: string) {
  const row = screen.getByText(tableNumber).closest('tr')
  if (!row) {
    throw new Error(`Unable to locate row for ${tableNumber}`)
  }

  return row
}

beforeEach(() => {
  installBrowserStubs()
  managerTablesWorkspaceMocks.useManagerTablesWorkspace.mockReturnValue(createWorkspaceMock())
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

afterAll(() => {
  globalThis.ResizeObserver = originalResizeObserver
  vi.unstubAllGlobals()
})

describe('manager tables page', () => {
  it('renders the empty state and submits a trimmed create request from the add-table dialog', async () => {
    const user = userEvent.setup()
    const workspace = createWorkspaceMock({
      tables: [],
      summary: {
        total: 0,
        active: 0,
        occupied: 0,
        attention: 0,
      },
    })

    managerTablesWorkspaceMocks.useManagerTablesWorkspace.mockReturnValue(workspace)

    renderManagerTablesPage()

    expect(screen.getByRole('heading', { name: /no tables yet/i })).toBeInTheDocument()

    const addTableButtons = screen.getAllByRole('button', { name: /^add table$/i })
    await user.click(addTableButtons[addTableButtons.length - 1])

    expect(screen.getByText(/add a new table/i)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/table number or name/i), '  Terrace 7  ')
    await user.type(screen.getByLabelText(/location/i), '  Rooftop  ')
    await user.click(screen.getByRole('button', { name: /create table/i }))

    await waitFor(() =>
      expect(workspace.saveTable).toHaveBeenCalledWith({
        draft: {
          number: 'Terrace 7',
          capacity: 4,
          location: 'Rooftop',
          isActive: true,
        },
        table: null,
      }),
    )
    await waitFor(() => {
      expect(screen.queryByText(/add a new table/i)).not.toBeInTheDocument()
    })
  })

  it('opens edit mode and blocks duplicate table numbers before the save call leaves the page', async () => {
    const user = userEvent.setup()
    const workspace = createWorkspaceMock({
      tables: [
        createTable(),
        createTable({ id: 'table-2', number: 'Booth 2', location: 'Terrace' }),
      ],
    })

    managerTablesWorkspaceMocks.useManagerTablesWorkspace.mockReturnValue(workspace)

    renderManagerTablesPage()

    await user.click(within(getTableRow('Booth 2')).getByRole('button', { name: /edit/i }))

    expect(screen.getByText(/edit booth 2/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/table number or name/i)).toHaveValue('Booth 2')

    await user.clear(screen.getByLabelText(/table number or name/i))
    await user.type(screen.getByLabelText(/table number or name/i), 'Table 1')
    await user.click(screen.getByRole('button', { name: /save table/i }))

    expect(await screen.findByText(/duplicate table number/i)).toBeInTheDocument()
    expect(workspace.saveTable).not.toHaveBeenCalled()
  })

  it('disables delete for occupied tables and blocks inactive edits while active-order context still exists', async () => {
    const user = userEvent.setup()
    const occupiedTable = createTable({
      id: 'table-2',
      number: 'Table 9',
      currentOrderId: 'order-9',
      currentOrderLabel: 'Active order in progress',
    })
    const workspace = createWorkspaceMock({
      tables: [occupiedTable],
      summary: {
        total: 1,
        active: 1,
        occupied: 1,
        attention: 0,
      },
    })

    managerTablesWorkspaceMocks.useManagerTablesWorkspace.mockReturnValue(workspace)

    renderManagerTablesPage()

    const rowButtons = within(getTableRow('Table 9')).getAllByRole('button')
    expect(rowButtons.at(-1)).toBeDisabled()

    await user.click(within(getTableRow('Table 9')).getByRole('button', { name: /edit/i }))
    await user.click(screen.getByRole('radio', { name: /inactive/i }))
    await user.click(screen.getByRole('button', { name: /save table/i }))

    expect(await screen.findByText(/active order still blocks this table/i)).toBeInTheDocument()
    expect(workspace.saveTable).not.toHaveBeenCalled()
  })

  it('downloads the default row QR payload and surfaces the regenerate warning dialog', async () => {
    const user = userEvent.setup()
    const table = createTable({ number: 'Table 4' })
    const workspace = createWorkspaceMock({ tables: [table] })

    managerTablesWorkspaceMocks.useManagerTablesWorkspace.mockReturnValue(workspace)

    renderManagerTablesPage()

    await user.click(screen.getByRole('button', { name: /open qr actions for table 4/i }))
    await user.click(screen.getByText(/download current qr/i))

    await waitFor(() =>
      expect(workspace.downloadQr).toHaveBeenCalledWith({
        format: 'png',
        size: 'medium',
        table,
      }),
    )

    await user.click(screen.getByRole('button', { name: /open qr actions for table 4/i }))
    await user.click(screen.getByText(/^regenerate qr$/i))

    expect(await screen.findByText(/physical replacement required/i)).toBeInTheDocument()
    expect(screen.getByText(/old printed codes should be treated as obsolete/i)).toBeInTheDocument()
  })
})
