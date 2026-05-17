import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Page } from '@playwright/test'

const authStorageKey = 'cauppo_auth_v1'

const proofStateDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '.auth',
)

export const sprint26AcceptedCashierStorageStatePath = path.join(
  proofStateDirectory,
  'sprint26-accepted-cashier-storage.json',
)

const sprint26AcceptedCashierMetadataPath = path.join(
  proofStateDirectory,
  'sprint26-accepted-cashier-metadata.json',
)

export type Sprint26AcceptedCashierMetadata = {
  cashierEmail: string
  restaurantId: string
  restaurantName: string
  persistedAt: string
}

export function clearSprint26AcceptedCashierState() {
  fs.rmSync(sprint26AcceptedCashierStorageStatePath, { force: true })
  fs.rmSync(sprint26AcceptedCashierMetadataPath, { force: true })
}

export async function persistSprint26AcceptedCashierState(
  page: Page,
  metadata: Omit<Sprint26AcceptedCashierMetadata, 'persistedAt'>,
) {
  fs.mkdirSync(proofStateDirectory, { recursive: true })
  await page.context().storageState({ path: sprint26AcceptedCashierStorageStatePath })

  const parsedStorageState = JSON.parse(
    fs.readFileSync(sprint26AcceptedCashierStorageStatePath, 'utf8'),
  ) as {
    origins?: Array<{
      origin?: string
      localStorage?: Array<{ name?: string; value?: string }>
    }>
  }

  for (const origin of parsedStorageState.origins ?? []) {
    for (const entry of origin.localStorage ?? []) {
      if (entry.name !== authStorageKey || typeof entry.value !== 'string') {
        continue
      }

      const parsedAuthState = JSON.parse(entry.value) as {
        roles?: unknown[]
        activeRole?: unknown
      }

      entry.value = JSON.stringify({
        ...parsedAuthState,
        roles: [],
        activeRole: null,
      })
    }
  }

  fs.writeFileSync(
    sprint26AcceptedCashierStorageStatePath,
    JSON.stringify(parsedStorageState, null, 2),
    'utf8',
  )

  fs.writeFileSync(
    sprint26AcceptedCashierMetadataPath,
    JSON.stringify(
      {
        ...metadata,
        persistedAt: new Date().toISOString(),
      } satisfies Sprint26AcceptedCashierMetadata,
      null,
      2,
    ),
    'utf8',
  )
}

export function readSprint26AcceptedCashierMetadata(): Sprint26AcceptedCashierMetadata | null {
  if (
    !fs.existsSync(sprint26AcceptedCashierStorageStatePath) ||
    !fs.existsSync(sprint26AcceptedCashierMetadataPath)
  ) {
    return null
  }

  try {
    return JSON.parse(
      fs.readFileSync(sprint26AcceptedCashierMetadataPath, 'utf8'),
    ) as Sprint26AcceptedCashierMetadata
  } catch {
    return null
  }
}
