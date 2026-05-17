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

export const sprint25AcceptedChefStorageStatePath = path.join(
  proofStateDirectory,
  'sprint25-accepted-chef-storage.json',
)

const sprint25AcceptedChefMetadataPath = path.join(
  proofStateDirectory,
  'sprint25-accepted-chef-metadata.json',
)

export type Sprint25AcceptedChefMetadata = {
  chefEmail: string
  restaurantId: string
  restaurantName: string
  persistedAt: string
}

export function clearSprint25AcceptedChefState() {
  fs.rmSync(sprint25AcceptedChefStorageStatePath, { force: true })
  fs.rmSync(sprint25AcceptedChefMetadataPath, { force: true })
}

export async function persistSprint25AcceptedChefState(
  page: Page,
  metadata: Omit<Sprint25AcceptedChefMetadata, 'persistedAt'>,
) {
  fs.mkdirSync(proofStateDirectory, { recursive: true })
  await page.context().storageState({ path: sprint25AcceptedChefStorageStatePath })

  const parsedStorageState = JSON.parse(
    fs.readFileSync(sprint25AcceptedChefStorageStatePath, 'utf8'),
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
    sprint25AcceptedChefStorageStatePath,
    JSON.stringify(parsedStorageState, null, 2),
    'utf8',
  )

  fs.writeFileSync(
    sprint25AcceptedChefMetadataPath,
    JSON.stringify(
      {
        ...metadata,
        persistedAt: new Date().toISOString(),
      } satisfies Sprint25AcceptedChefMetadata,
      null,
      2,
    ),
    'utf8',
  )
}

export function readSprint25AcceptedChefMetadata(): Sprint25AcceptedChefMetadata | null {
  if (
    !fs.existsSync(sprint25AcceptedChefStorageStatePath) ||
    !fs.existsSync(sprint25AcceptedChefMetadataPath)
  ) {
    return null
  }

  try {
    return JSON.parse(
      fs.readFileSync(sprint25AcceptedChefMetadataPath, 'utf8'),
    ) as Sprint25AcceptedChefMetadata
  } catch {
    return null
  }
}
