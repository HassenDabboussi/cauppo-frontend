const filenameStarPattern = /filename\*=UTF-8''([^;]+)/i
const filenamePattern = /filename="?([^";]+)"?/i

const sanitizeFilename = (value: string) => value.replace(/[\\/:*?"<>|]+/g, '-').trim()

export const getDownloadFilenameFromContentDisposition = (
  contentDisposition: string | null | undefined,
) => {
  if (!contentDisposition) {
    return null
  }

  const filenameStarMatch = contentDisposition.match(filenameStarPattern)
  if (filenameStarMatch?.[1]) {
    return sanitizeFilename(decodeURIComponent(filenameStarMatch[1]))
  }

  const filenameMatch = contentDisposition.match(filenamePattern)
  if (filenameMatch?.[1]) {
    return sanitizeFilename(filenameMatch[1])
  }

  return null
}

export const triggerBlobDownload = ({
  blob,
  contentDisposition,
  contentType,
  fallbackFileName,
}: {
  blob: Blob
  contentDisposition?: string | null
  contentType?: string | null
  fallbackFileName: string
}) => {
  const resolvedFileName =
    getDownloadFilenameFromContentDisposition(contentDisposition) ??
    sanitizeFilename(fallbackFileName)
  const downloadBlob =
    contentType && blob.type !== contentType ? new Blob([blob], { type: contentType }) : blob
  const objectUrl = URL.createObjectURL(downloadBlob)
  const anchor = document.createElement('a')

  anchor.href = objectUrl
  anchor.download = resolvedFileName
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl)
  }, 0)

  return resolvedFileName
}
