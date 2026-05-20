import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ownerSuiteIdentity } from './test-env.js'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = path.dirname(currentFile)
export const sprint32WorkspaceRoot = path.resolve(currentDir, '..', '..')
export const sprint32AuthStateDirectory = path.resolve(currentDir, '.auth')
export const sprint32ReadinessArtifactPath = path.resolve(
  sprint32WorkspaceRoot,
  'tmp-sprint32-all-issues-lane-readiness.json',
)

export const sprint32AcceptedManagerStorageStatePath = path.join(
  sprint32AuthStateDirectory,
  'sprint23-accepted-manager-storage.json',
)

export const sprint32AcceptedManagerMetadataPath = path.join(
  sprint32AuthStateDirectory,
  'sprint23-accepted-manager-metadata.json',
)

export const sprint32AlignedAcceptedManagerStorageStatePath = path.join(
  sprint32AuthStateDirectory,
  'sprint32-accepted-manager-storage.json',
)

export const sprint32AlignedAcceptedManagerMetadataPath = path.join(
  sprint32AuthStateDirectory,
  'sprint32-accepted-manager-metadata.json',
)

export const sprint32FixedStaffArtifacts = [
  {
    emailKey: 'managerEmail',
    metadataPath: sprint32AlignedAcceptedManagerMetadataPath,
    required: true,
    role: 'manager',
    storagePath: sprint32AlignedAcceptedManagerStorageStatePath,
  },
  {
    emailKey: 'waiterEmail',
    metadataPath: path.join(sprint32AuthStateDirectory, 'sprint24-accepted-waiter-metadata.json'),
    required: false,
    role: 'waiter',
    storagePath: path.join(sprint32AuthStateDirectory, 'sprint24-accepted-waiter-storage.json'),
  },
  {
    emailKey: 'chefEmail',
    metadataPath: path.join(sprint32AuthStateDirectory, 'sprint25-accepted-chef-metadata.json'),
    required: false,
    role: 'chef',
    storagePath: path.join(sprint32AuthStateDirectory, 'sprint25-accepted-chef-storage.json'),
  },
  {
    emailKey: 'cashierEmail',
    metadataPath: path.join(sprint32AuthStateDirectory, 'sprint26-accepted-cashier-metadata.json'),
    required: false,
    role: 'cashier',
    storagePath: path.join(sprint32AuthStateDirectory, 'sprint26-accepted-cashier-storage.json'),
  },
] 

const sprint27CustomerPassword = 'Sprint27Customer123!'
const sprint29CustomerPassword = 'Sprint29Customer123!'

export const sprint32FixedCustomerIdentities = [
  {
    email: 'sprint29.customer.primary@test.local',
    name: 'Sprint 29 Primary Customer',
    password: sprint29CustomerPassword,
    role: 'primary',
    source: 'fixed Sprint 29 primary customer fixture',
  },
  {
    email: 'sprint29.customer.secondary@test.local',
    name: 'Sprint 29 Secondary Customer',
    password: sprint29CustomerPassword,
    role: 'secondary',
    source: 'fixed Sprint 29 secondary customer fixture',
  },
  {
    email: 'sprint29.customer.browse@test.local',
    name: 'Sprint 29 Browse Customer',
    password: sprint29CustomerPassword,
    role: 'third',
    source: 'fixed Sprint 29 browse-only customer fixture',
  },
]

export const sprint32AnalyticsSeedFixture = {
  categories: [
    {
      itemNames: ['Sprint32 Truffle Risotto', 'Sprint32 Lemon Chicken'],
      name: 'Sprint32 Main Plates',
    },
    {
      itemNames: ['Sprint32 Matcha Tonic'],
      name: 'Sprint32 Drinks',
    },
    {
      itemNames: ['Sprint32 Lava Cake'],
      name: 'Sprint32 Desserts',
    },
  ],
  extras: ['Sprint32 Extra Cheese', 'Sprint32 Avocado', 'Sprint32 Dessert Add-On'],
  feedbackComment: 'Sprint 32 analytics projection proof comment.',
  promotionCode: 'SPRINT32PROOF',
  restaurantLabels: {
    crossOrg: 'Sprint32 Cross Org Restaurant',
    ownerPrimary: ownerSuiteIdentity.restaurantName,
    secondary: 'Sprint32 Owner Secondary Restaurant',
  },
  tableLabel: 'Sprint32 Analytics Proof Table',
}

export function readSprint32AcceptedManagerMetadata() {
  if (!fs.existsSync(sprint32AcceptedManagerMetadataPath)) {
    return null
  }

  try {
    return JSON.parse(fs.readFileSync(sprint32AcceptedManagerMetadataPath, 'utf8'))
  } catch {
    return null
  }
}

export function readSprint32AlignedAcceptedManagerMetadata() {
  if (!fs.existsSync(sprint32AlignedAcceptedManagerMetadataPath)) {
    return null
  }

  try {
    return JSON.parse(fs.readFileSync(sprint32AlignedAcceptedManagerMetadataPath, 'utf8'))
  } catch {
    return null
  }
}

export function resolveSprint32PreferredAcceptedManagerFixture() {
  const preferredArtifact =
    (process.env.CAUPPO_PLAYWRIGHT_SPRINT32_MANAGER_ARTIFACT ?? '').trim().toLowerCase() || 'legacy'

  const alignedMetadata = readSprint32AlignedAcceptedManagerMetadata()
  const legacyMetadata = readSprint32AcceptedManagerMetadata()

  if (preferredArtifact === 'aligned' && alignedMetadata?.managerEmail) {
    return {
      kind: 'aligned',
      metadata: alignedMetadata,
      metadataPath: sprint32AlignedAcceptedManagerMetadataPath,
      storagePath: sprint32AlignedAcceptedManagerStorageStatePath,
    }
  }

  if (legacyMetadata?.managerEmail) {
    return {
      kind: 'legacy',
      metadata: legacyMetadata,
      metadataPath: sprint32AcceptedManagerMetadataPath,
      storagePath: sprint32AcceptedManagerStorageStatePath,
    }
  }

  if (alignedMetadata?.managerEmail) {
    return {
      kind: 'aligned',
      metadata: alignedMetadata,
      metadataPath: sprint32AlignedAcceptedManagerMetadataPath,
      storagePath: sprint32AlignedAcceptedManagerStorageStatePath,
    }
  }

  return null
}

export function parseDotEnvFile(filePath) {
  const values = {}

  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim()

    if (line.length === 0 || line.startsWith('#')) {
      continue
    }

    const separatorIndex = line.indexOf('=')

    if (separatorIndex <= 0) {
      continue
    }

    const key = line.slice(0, separatorIndex).trim()
    let value = line.slice(separatorIndex + 1).trim()

    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1)
    }

    values[key] = value
  }

  return values
}

export function resolveSprint32CustomerCredentials(role = 'primary') {
  const envByRole = {
    primary: {
      email:
        process.env.CAUPPO_SPRINT29_CUSTOMER_EMAIL ??
        process.env.CAUPPO_SPRINT28_CUSTOMER_EMAIL ??
        process.env.CAUPPO_SPRINT27_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT29_CUSTOMER_PASSWORD ??
        process.env.CAUPPO_SPRINT28_CUSTOMER_PASSWORD ??
        process.env.CAUPPO_SPRINT27_CUSTOMER_PASSWORD ??
        '',
    },
    secondary: {
      email:
        process.env.CAUPPO_SPRINT29_SECOND_CUSTOMER_EMAIL ??
        process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT29_SECOND_CUSTOMER_PASSWORD ??
        process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD ??
        '',
    },
    third: {
      email: process.env.CAUPPO_SPRINT29_THIRD_CUSTOMER_EMAIL ?? '',
      password: process.env.CAUPPO_SPRINT29_THIRD_CUSTOMER_PASSWORD ?? '',
    },
  }

  return envByRole[role]
}

export function resolveSprint32CustomerCredentialsFromReadiness(role = 'primary') {
  const directCredentials = resolveSprint32CustomerCredentials(role)

  if (directCredentials.email && directCredentials.password) {
    return directCredentials
  }

  const readinessFilePath =
    process.env.CAUPPO_PLAYWRIGHT_SPRINT32_ALL_ISSUES_READINESS_FILE ?? sprint32ReadinessArtifactPath

  if (!fs.existsSync(readinessFilePath)) {
    return directCredentials
  }

  try {
    const readiness = JSON.parse(fs.readFileSync(readinessFilePath, 'utf8'))
    const selectedIdentityEmail = readiness?.customerIdentities?.[role]?.email

    if (typeof selectedIdentityEmail !== 'string' || selectedIdentityEmail.length === 0) {
      return directCredentials
    }

    const matchingCandidate = resolveSprint32ReusableCustomerCandidates().find(
      (candidate) => candidate.email === selectedIdentityEmail,
    )

    if (!matchingCandidate) {
      return directCredentials
    }

    return {
      email: matchingCandidate.email,
      password: matchingCandidate.password,
    }
  } catch {
    return directCredentials
  }
}

export function resolveSprint32ReusableCustomerCandidates(approvedHostEnv = {}) {
  const candidates = [
    {
      email:
        process.env.CAUPPO_SPRINT29_CUSTOMER_EMAIL ??
        approvedHostEnv.CAUPPO_SPRINT29_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT29_CUSTOMER_PASSWORD ??
        approvedHostEnv.CAUPPO_SPRINT29_CUSTOMER_PASSWORD ??
        '',
      source: 'CAUPPO_SPRINT29_CUSTOMER_EMAIL',
    },
    {
      email:
        process.env.CAUPPO_SPRINT29_SECOND_CUSTOMER_EMAIL ??
        approvedHostEnv.CAUPPO_SPRINT29_SECOND_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT29_SECOND_CUSTOMER_PASSWORD ??
        approvedHostEnv.CAUPPO_SPRINT29_SECOND_CUSTOMER_PASSWORD ??
        '',
      source: 'CAUPPO_SPRINT29_SECOND_CUSTOMER_EMAIL',
    },
    {
      email:
        process.env.CAUPPO_SPRINT29_THIRD_CUSTOMER_EMAIL ??
        approvedHostEnv.CAUPPO_SPRINT29_THIRD_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT29_THIRD_CUSTOMER_PASSWORD ??
        approvedHostEnv.CAUPPO_SPRINT29_THIRD_CUSTOMER_PASSWORD ??
        '',
      source: 'CAUPPO_SPRINT29_THIRD_CUSTOMER_EMAIL',
    },
    {
      email:
        process.env.CAUPPO_SPRINT28_CUSTOMER_EMAIL ??
        approvedHostEnv.CAUPPO_SPRINT28_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT28_CUSTOMER_PASSWORD ??
        approvedHostEnv.CAUPPO_SPRINT28_CUSTOMER_PASSWORD ??
        '',
      source: 'CAUPPO_SPRINT28_CUSTOMER_EMAIL',
    },
    {
      email:
        process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL ??
        approvedHostEnv.CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD ??
        approvedHostEnv.CAUPPO_SPRINT28_SECOND_CUSTOMER_PASSWORD ??
        '',
      source: 'CAUPPO_SPRINT28_SECOND_CUSTOMER_EMAIL',
    },
    {
      email:
        process.env.CAUPPO_SPRINT27_CUSTOMER_EMAIL ??
        approvedHostEnv.CAUPPO_SPRINT27_CUSTOMER_EMAIL ??
        '',
      password:
        process.env.CAUPPO_SPRINT27_CUSTOMER_PASSWORD ??
        approvedHostEnv.CAUPPO_SPRINT27_CUSTOMER_PASSWORD ??
        '',
      source: 'CAUPPO_SPRINT27_CUSTOMER_EMAIL',
    },
    {
      email: 'sprint27.customer.shared@test.local',
      password: sprint27CustomerPassword,
      source: 'reusable Sprint 27 shared customer fixture',
    },
    {
      email: 'sprint27.customer.browse@test.local',
      password: sprint27CustomerPassword,
      source: 'reusable Sprint 27 browse customer fixture',
    },
    {
      email: 'sprint27.customer.extra@test.local',
      password: sprint27CustomerPassword,
      source: 'reusable Sprint 27 extra customer fixture',
    },
    ...sprint32FixedCustomerIdentities,
  ]

  return candidates.filter(
    (candidate, index, all) =>
      candidate.email &&
      candidate.password &&
      all.findIndex((entry) => entry.email === candidate.email) === index,
  )
}

export function resolveSprint32OwnerFixture() {
  return ownerSuiteIdentity
}
