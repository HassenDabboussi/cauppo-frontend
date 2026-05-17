import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Page } from '@playwright/test'

const authStorageKey = 'cauppo_auth_v1'

const proofStateDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '.auth',
)

export const sprint24AcceptedWaiterStorageStatePath = path.join(
  proofStateDirectory,
  'sprint24-accepted-waiter-storage.json',
)

const sprint24AcceptedWaiterMetadataPath = path.join(
  proofStateDirectory,
  'sprint24-accepted-waiter-metadata.json',
)

export type Sprint24AcceptedWaiterMetadata = {
  waiterEmail: string
  restaurantId: string
  restaurantName: string
  persistedAt: string
}

export function clearSprint24AcceptedWaiterState() {
  fs.rmSync(sprint24AcceptedWaiterStorageStatePath, { force: true })
  fs.rmSync(sprint24AcceptedWaiterMetadataPath, { force: true })
}

export async function persistSprint24AcceptedWaiterState(
  page: Page,
  metadata: Omit<Sprint24AcceptedWaiterMetadata, 'persistedAt'>,
) {
  fs.mkdirSync(proofStateDirectory, { recursive: true })
  await page.context().storageState({ path: sprint24AcceptedWaiterStorageStatePath })

  const parsedStorageState = JSON.parse(
    fs.readFileSync(sprint24AcceptedWaiterStorageStatePath, 'utf8'),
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
    sprint24AcceptedWaiterStorageStatePath,
    JSON.stringify(parsedStorageState, null, 2),
    'utf8',
  )

  fs.writeFileSync(
    sprint24AcceptedWaiterMetadataPath,
    JSON.stringify(
      {
        ...metadata,
        persistedAt: new Date().toISOString(),
      } satisfies Sprint24AcceptedWaiterMetadata,
      null,
      2,
    ),
    'utf8',
  )
}

export function readSprint24AcceptedWaiterMetadata(): Sprint24AcceptedWaiterMetadata | null {
  if (
    !fs.existsSync(sprint24AcceptedWaiterStorageStatePath) ||
    !fs.existsSync(sprint24AcceptedWaiterMetadataPath)
  ) {
    return null
  }

  try {
    return JSON.parse(
      fs.readFileSync(sprint24AcceptedWaiterMetadataPath, 'utf8'),
    ) as Sprint24AcceptedWaiterMetadata
  } catch {
    return null
  }
}
