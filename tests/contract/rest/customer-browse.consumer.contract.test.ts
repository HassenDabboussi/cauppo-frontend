import {
  CUSTOMER_BROWSE_CONTRACT_NOTES,
  CUSTOMER_BROWSE_ENDPOINTS,
  CUSTOMER_SCANNER_ENTRY_MODES,
  CUSTOMER_SCANNER_TABLE_TARGET_SOURCES,
} from '@/contracts/rest/customer-browse.contract'
import type {
  CustomerBrowseErrorResponse,
  CustomerBrowseProducerTableContextResponse,
  CustomerBrowseTableContextResponse,
  CustomerScannerContextResolution,
} from '@/contracts/rest/customer-browse.contract'
import { describe, expect, it } from 'vitest'

const cameraResolution = {
  route: '/scanner',
  entryMode: 'CAMERA_QR',
  resolutionEndpoint: '/v1/tables/{tableId}/context',
  normalizedTarget: {
    source: 'QR_CODE',
    tableId: '660e8400-e29b-41d4-a716-446655440001',
  },
} satisfies CustomerScannerContextResolution

const manualResolutionFromUrl = {
  route: '/scanner',
  entryMode: 'MANUAL_TABLE_TARGET',
  resolutionEndpoint: '/v1/tables/{tableId}/context',
  normalizedTarget: {
    source: 'PASTED_TABLE_URL',
    tableId: '660e8400-e29b-41d4-a716-446655440001',
  },
} satisfies CustomerScannerContextResolution

const manualResolutionFromTableId = {
  route: '/scanner',
  entryMode: 'MANUAL_TABLE_TARGET',
  resolutionEndpoint: '/v1/tables/{tableId}/context',
  normalizedTarget: {
    source: 'PASTED_TABLE_ID',
    tableId: '660e8400-e29b-41d4-a716-446655440001',
  },
} satisfies CustomerScannerContextResolution

const tableContextFixture = {
  table: {
    id: '660e8400-e29b-41d4-a716-446655440001',
    number: 'Table 5',
    restaurantId: '770e8400-e29b-41d4-a716-446655440002',
  },
  restaurant: {
    id: '770e8400-e29b-41d4-a716-446655440002',
    name: 'Spizzala',
    logoImageUrl: 'https://cdn.cauppo.app/logos/spizzala.png',
    address: '123 Main Street, Tunis, Tunisia',
    phone: '+216 71 123 456',
    serviceMode: 'WAITER',
  },
  menuId: '880e8400-e29b-41d4-a716-446655440003',
  activeSession: {
    id: 'ts-001',
    status: 'ACTIVE',
    participantCount: 3,
    organizerName: 'Ahmed Ben Salem',
    joinOptions: ['SHARED_ORDER', 'BROWSE_ONLY'],
  },
} satisfies CustomerBrowseTableContextResponse

const producerAlignedTableContextFixture =
  tableContextFixture satisfies CustomerBrowseProducerTableContextResponse

const notFoundError = {
  error: {
    code: 'TABLE_NOT_FOUND',
    message: 'Table does not exist',
  },
  traceId: 'trace-customer-browse-404-001',
  timestamp: '2026-05-07T10:01:00Z',
  path: '/v1/tables/nonexistent-table/context',
} satisfies CustomerBrowseErrorResponse

describe('CDC Consumer Contract - Customer scanner browse boundary', () => {
  it('freezes /scanner as the single customer browse route for camera and manual entry', () => {
    expect(CUSTOMER_BROWSE_ENDPOINTS.scannerRoute).toBe('/scanner')
    expect(CUSTOMER_SCANNER_ENTRY_MODES).toEqual(['CAMERA_QR', 'MANUAL_TABLE_TARGET'])
  })

  it('keeps camera and manual entry on the same table-context resolution contract', () => {
    expect(cameraResolution).toMatchObject({
      route: '/scanner',
      resolutionEndpoint: '/v1/tables/{tableId}/context',
    })

    expect(manualResolutionFromUrl).toMatchObject({
      route: '/scanner',
      resolutionEndpoint: '/v1/tables/{tableId}/context',
    })

    expect(manualResolutionFromTableId).toMatchObject({
      route: '/scanner',
      resolutionEndpoint: '/v1/tables/{tableId}/context',
    })
  })

  it('restricts manual entry to pasted canonical table targets only', () => {
    expect(CUSTOMER_SCANNER_TABLE_TARGET_SOURCES).toEqual([
      'QR_CODE',
      'PASTED_TABLE_URL',
      'PASTED_TABLE_ID',
    ])
    expect(CUSTOMER_BROWSE_CONTRACT_NOTES).toMatch(/full table URL encoded by the QR payload/i)
    expect(CUSTOMER_BROWSE_CONTRACT_NOTES).toMatch(/raw tableId UUID/i)
    expect(CUSTOMER_BROWSE_CONTRACT_NOTES).toMatch(
      /table-number lookup are explicitly out of scope/i,
    )
  })

  it('preserves restaurant serviceMode, menuId, and activeSession summary in a single browse read', () => {
    expect(tableContextFixture).toMatchObject({
      restaurant: {
        serviceMode: 'WAITER',
      },
      menuId: expect.any(String),
      activeSession: {
        status: 'ACTIVE',
        participantCount: 3,
        organizerName: expect.any(String),
        joinOptions: ['SHARED_ORDER', 'BROWSE_ONLY'],
      },
    })

    expect(producerAlignedTableContextFixture).toMatchObject(tableContextFixture)
  })

  it('keeps canonical error envelopes for table-context resolution failures', () => {
    expect(notFoundError).toMatchObject({
      error: {
        code: 'TABLE_NOT_FOUND',
        message: expect.any(String),
      },
      traceId: expect.any(String),
      timestamp: expect.any(String),
      path: '/v1/tables/nonexistent-table/context',
    })
  })
})
