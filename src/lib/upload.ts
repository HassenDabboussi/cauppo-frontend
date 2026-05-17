const MENU_ITEM_IMAGE_MAX_SIZE_BYTES = 2 * 1024 * 1024

const allowedMenuItemImageTypes = new Map<string, string>([
  ['image/jpeg', 'JPEG'],
  ['image/png', 'PNG'],
  ['image/webp', 'WebP'],
])

export type MenuItemImageValidationErrorCode = 'INVALID_FILE_TYPE' | 'FILE_TOO_LARGE'

export type MenuItemImageValidationResult =
  | { ok: true }
  | { ok: false; code: MenuItemImageValidationErrorCode; message: string }

export function validateMenuItemImage(file: File): MenuItemImageValidationResult {
  if (!allowedMenuItemImageTypes.has(file.type)) {
    return {
      ok: false,
      code: 'INVALID_FILE_TYPE',
      message: 'Menu item images must be JPEG, PNG, or WebP.',
    }
  }

  if (file.size > MENU_ITEM_IMAGE_MAX_SIZE_BYTES) {
    return {
      ok: false,
      code: 'FILE_TOO_LARGE',
      message: 'Menu item images must be 2 MB or smaller.',
    }
  }

  return { ok: true }
}

export function buildMenuItemImageFormData(file: File) {
  const formData = new FormData()
  formData.append('image', file)
  return formData
}

export function deriveMenuItemImageLabel(
  source: { name?: string | null } | string | null,
  fallback: string,
) {
  if (!source) {
    return fallback
  }

  const rawName = typeof source === 'string' ? source : source.name

  if (!rawName) {
    return fallback
  }

  const segments = rawName.split('/')
  const lastSegment = segments.at(-1)?.trim()

  return lastSegment && lastSegment.length > 0 ? lastSegment : fallback
}

export const menuItemImageAccept = Array.from(allowedMenuItemImageTypes.keys()).join(',')
