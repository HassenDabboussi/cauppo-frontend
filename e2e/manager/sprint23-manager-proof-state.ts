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

export const sprint23AcceptedManagerStorageStatePath = path.join(
  proofStateDirectory,
  'sprint23-accepted-manager-storage.json',
)

const sprint23AcceptedManagerMetadataPath = path.join(
  proofStateDirectory,
  'sprint23-accepted-manager-metadata.json',
)

export type Sprint23AcceptedManagerMetadata = {
  managerEmail: string
  restaurantId: string
  restaurantName: string
  persistedAt: string
}

export function clearSprint23AcceptedManagerState() {
  fs.rmSync(sprint23AcceptedManagerStorageStatePath, { force: true })
  fs.rmSync(sprint23AcceptedManagerMetadataPath, { force: true })
}

export async function persistSprint23AcceptedManagerState(
  page: Page,
  metadata: Omit<Sprint23AcceptedManagerMetadata, 'persistedAt'>,
) {
  fs.mkdirSync(proofStateDirectory, { recursive: true })
  await page.context().storageState({ path: sprint23AcceptedManagerStorageStatePath })

  const parsedStorageState = JSON.parse(
    fs.readFileSync(sprint23AcceptedManagerStorageStatePath, 'utf8'),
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
    sprint23AcceptedManagerStorageStatePath,
    JSON.stringify(parsedStorageState, null, 2),
    'utf8',
  )

  fs.writeFileSync(
    sprint23AcceptedManagerMetadataPath,
    JSON.stringify(
      {
        ...metadata,
        persistedAt: new Date().toISOString(),
      } satisfies Sprint23AcceptedManagerMetadata,
      null,
      2,
    ),
    'utf8',
  )
}

export function readSprint23AcceptedManagerMetadata(): Sprint23AcceptedManagerMetadata | null {
  if (
    !fs.existsSync(sprint23AcceptedManagerStorageStatePath) ||
    !fs.existsSync(sprint23AcceptedManagerMetadataPath)
  ) {
    return null
  }

  try {
    return JSON.parse(
      fs.readFileSync(sprint23AcceptedManagerMetadataPath, 'utf8'),
    ) as Sprint23AcceptedManagerMetadata
  } catch {
    return null
  }
}
