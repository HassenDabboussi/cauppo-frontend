export type MenuWorkspaceTab = 'items' | 'extras'

export type MenuPublishState = 'draft' | 'queued' | 'published'

export type MenuWorkspaceCategory = {
  id: string
  name: string
  description: string
  isActive: boolean
  sortOrder: number
  publishState: MenuPublishState
}

export type MenuWorkspaceCategorySummary = MenuWorkspaceCategory & {
  itemCount: number
}

export type MenuWorkspaceItem = {
  id: string
  categoryId: string
  name: string
  description: string
  price: number
  isAvailable: boolean
  hasImage: boolean
  imageLabel: string
  imageUrl: string | null
  linkedExtraIds: string[]
  publishState: MenuPublishState
}

export type MenuWorkspaceExtra = {
  id: string
  name: string
  price: number
  isAvailable: boolean
  publishState: MenuPublishState
}

export type MenuWorkspaceExtraSummary = MenuWorkspaceExtra & {
  linkedItemCount: number
}

export type MenuWorkspaceCategoryDraft = {
  name: string
  description: string
  isActive: boolean
  sortOrder: number
}

export type MenuWorkspaceItemImageDraft =
  | { kind: 'keep'; label: string }
  | { kind: 'remove'; label: string }
  | { kind: 'upload'; file: File; label: string }

export type MenuWorkspaceItemDraft = {
  categoryId: string
  description: string
  image: MenuWorkspaceItemImageDraft
  isAvailable: boolean
  linkedExtraIds: string[]
  name: string
  price: number
}

export type MenuWorkspaceExtraDraft = {
  isAvailable: boolean
  name: string
  price: number
}
