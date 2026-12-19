import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { storage } from './firebase'
import { safeFileName } from './ids'

const limits = {
  avatar: 5 * 1024 * 1024,
  background: 8 * 1024 * 1024,
  photo: 10 * 1024 * 1024,
  gallery: 8 * 1024 * 1024,
  pdf: 16 * 1024 * 1024,
  menu: 8 * 1024 * 1024,
  video: 50 * 1024 * 1024,
  voice: 8 * 1024 * 1024,
}

function fileType(file: File, kind: 'photo' | 'video' | 'voice' | 'avatar' | 'background') {
  if (file.type) return file.type
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (kind === 'video') {
    if (ext === 'webm') return 'video/webm'
    if (ext === 'mov') return 'video/quicktime'
    return 'video/mp4'
  }
  if (kind === 'voice') {
    if (ext === 'mp4' || ext === 'm4a') return 'audio/mp4'
    if (ext === 'ogg') return 'audio/ogg'
    if (ext === 'mp3') return 'audio/mpeg'
    if (ext === 'wav') return 'audio/wav'
    return 'audio/webm'
  }
  if (ext === 'png') return 'image/png'
  if (ext === 'webp') return 'image/webp'
  if (ext === 'gif') return 'image/gif'
  if (ext === 'heic' || ext === 'heif') return 'image/heic'
  return 'image/jpeg'
}

function assertImage(file: File, max: number, label: string) {
  const type = fileType(file, 'photo')
  if (!type.startsWith('image/')) throw new Error(`${label} needs an image file.`)
  if (file.size > max) throw new Error(`${label} must be under ${Math.round(max / (1024 * 1024))} MB.`)
}

export async function uploadOwnerImage(uid: string, file: File, kind: 'avatar' | 'background'): Promise<string> {
  assertImage(file, limits[kind], kind === 'avatar' ? 'Profile picture' : 'Background picture')
  const path = `${kind === 'avatar' ? 'avatars' : 'backgrounds'}/${uid}/${Date.now()}-${safeFileName(file.name)}`
  const stored = ref(storage, path)
  await uploadBytes(stored, file, { contentType: fileType(file, kind) })
  return getDownloadURL(stored)
}

export async function uploadGalleryImage(uid: string, file: File): Promise<string> {
  assertImage(file, limits.gallery, 'Gallery image')
  const path = `gallery/${uid}/${Date.now()}-${safeFileName(file.name)}`
  const stored = ref(storage, path)
  await uploadBytes(stored, file, { contentType: fileType(file, 'photo') })
  return getDownloadURL(stored)
}

function assertPdf(file: File) {
  const type = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : '')
  if (type !== 'application/pdf') throw new Error('Choose a PDF file.')
  if (file.size > limits.pdf) throw new Error('PDF must be under 16 MB.')
}

export async function uploadPdf(uid: string, file: File): Promise<{ pdfUrl: string; pdfPath: string }> {
  assertPdf(file)
  const pdfPath = `pdfs/${uid}/${Date.now()}-${safeFileName(file.name)}`
  const stored = ref(storage, pdfPath)
  await uploadBytes(stored, file, { contentType: 'application/pdf' })
  return { pdfUrl: await getDownloadURL(stored), pdfPath }
}

export async function uploadMenuImage(uid: string, file: File): Promise<string> {
  assertImage(file, limits.menu, 'Menu image')
  const path = `menu/${uid}/${Date.now()}-${safeFileName(file.name)}`
  const stored = ref(storage, path)
  await uploadBytes(stored, file, { contentType: fileType(file, 'photo') })
  return getDownloadURL(stored)
}

export async function uploadPdfPage(uid: string, page: Blob, index: number): Promise<string> {
  const path = `pdfs/${uid}/${Date.now()}-page-${index + 1}.jpg`
  const stored = ref(storage, path)
  await uploadBytes(stored, page, { contentType: 'image/jpeg' })
  return getDownloadURL(stored)
}

export async function uploadInboxMedia(
  pageId: string,
  callerId: string,
  file: File,
  kind: 'photo' | 'video' | 'voice',
): Promise<{ mediaPath: string; mediaUrl: string }> {
  const contentType = fileType(file, kind)
  if (kind === 'photo') {
    assertImage(file, limits.photo, 'Photo')
  } else if (kind === 'voice') {
    if (!contentType.startsWith('audio/')) throw new Error('Voice message needs an audio recording.')
    if (file.size > limits.voice) throw new Error('Voice message must be under 8 MB.')
  } else if (!contentType.startsWith('video/')) {
    throw new Error('Video needs a video file.')
  } else if (file.size > limits.video) {
    throw new Error('Video must be under 50 MB.')
  }
  const mediaPath = `inbox/${pageId}/${callerId}/${Date.now()}-${safeFileName(file.name)}`
  const stored = ref(storage, mediaPath)
  await uploadBytes(stored, file, { contentType })
  const mediaUrl = await getDownloadURL(stored)
  return { mediaPath, mediaUrl }
}
