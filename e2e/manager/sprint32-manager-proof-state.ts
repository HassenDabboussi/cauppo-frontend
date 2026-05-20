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

export const sprint32AcceptedManagerStorageStatePath = path.join(
  proofStateDirectory,
  'sprint32-accepted-manager-storage.json',
)

const sprint32AcceptedManagerMetadataPath = path.join(
  proofStateDirectory,
  'sprint32-accepted-manager-metadata.json',
)

export type Sprint32AcceptedManagerMetadata = {
  managerEmail: string
  restaurantId: string
  restaurantName: string
  persistedAt: string
}

export function clearSprint32AcceptedManagerState() {
  fs.rmSync(sprint32AcceptedManagerStorageStatePath, { force: true })
  fs.rmSync(sprint32AcceptedManagerMetadataPath, { force: true })
}

export async function persistSprint32AcceptedManagerState(
  page: Page,
  metadata: Omit<Sprint32AcceptedManagerMetadata, 'persistedAt'>,
) {
  fs.mkdirSync(proofStateDirectory, { recursive: true })
  await page.context().storageState({ path: sprint32AcceptedManagerStorageStatePath })

  const parsedStorageState = JSON.parse(
    fs.readFileSync(sprint32AcceptedManagerStorageStatePath, 'utf8'),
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
    sprint32AcceptedManagerStorageStatePath,
    JSON.stringify(parsedStorageState, null, 2),
    'utf8',
  )

  fs.writeFileSync(
    sprint32AcceptedManagerMetadataPath,
    JSON.stringify(
      {
        ...metadata,
        persistedAt: new Date().toISOString(),
      } satisfies Sprint32AcceptedManagerMetadata,
      null,
      2,
    ),
    'utf8',
  )
}

export function readSprint32AcceptedManagerMetadata(): Sprint32AcceptedManagerMetadata | null {
  if (
    !fs.existsSync(sprint32AcceptedManagerStorageStatePath) ||
    !fs.existsSync(sprint32AcceptedManagerMetadataPath)
  ) {
    return null
  }

  try {
    return JSON.parse(
      fs.readFileSync(sprint32AcceptedManagerMetadataPath, 'utf8'),
    ) as Sprint32AcceptedManagerMetadata
  } catch {
    return null
  }
}
