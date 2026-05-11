export type ImageValidation = {
  valid: boolean
  error?: string
  warning?: string
}

const MAX_FILE_SIZE_BYTES = 12 * 1024 * 1024
const COMPRESSION_TARGET_BYTES = 2.5 * 1024 * 1024
const SUPPORTED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])

export function validateImageFile(file: File | null | undefined): ImageValidation {
  if (!file) return { valid: false, error: 'No image selected.' }
  if (!SUPPORTED_TYPES.has(file.type.toLowerCase())) {
    return { valid: false, error: 'Unsupported file type. Please upload JPG, PNG, WEBP, or HEIC image.' }
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: 'Image is too large. Please use an image under 12 MB.' }
  }
  if (file.size > COMPRESSION_TARGET_BYTES) {
    return { valid: true, warning: 'Large images may take longer to scan.' }
  }
  return { valid: true }
}

export function createImagePreview(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('Could not create image preview.'))
    reader.readAsDataURL(file)
  })
}

function imageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read image.'))
    }
    image.src = url
  })
}

export async function compressImageIfNeeded(file: File): Promise<File> {
  if (file.size <= COMPRESSION_TARGET_BYTES) return file
  const image = await imageFromFile(file)
  const maxDimension = 1800
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return file
  ctx.drawImage(image, 0, 0, width, height)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84))
  if (!blob || blob.size >= file.size) return file
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + '-compressed.jpg', {
    type: 'image/jpeg',
    lastModified: Date.now(),
  })
}
