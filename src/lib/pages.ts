import type { User } from 'firebase/auth'
import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from './firebase'
import { makeSlug, slugPattern } from './ids'
import { defaultTheme, normalizeTheme } from './theme'
import { normalizeVideoQuality, type PageRecord, type Widget } from './types'
import { widgetTextAlign, widgetTextColor, widgetTextFont, widgetTextHtml, widgetTextSize } from './text'
import { pageSubQrs } from './subqr'
import { buildAllowedCommands, galleryAutoSlide, galleryDisplay, galleryFit, gallerySlideEffect, gallerySlideSeconds, menuCategories, menuCurrency, menuItems, validateWidgets, widgetImages, widgetPdfPages, widgetPdfPath, widgetPdfUrl } from './widgets'
import type { SubQr } from './types'

export interface PageDraft {
  slug: string
  title: string
  greeting: string
  avatarUrl: string
  published: boolean
  videoQuality: PageRecord['videoQuality']
  theme: PageRecord['theme']
  widgets: Widget[]
}

export function toPage(id: string, data: DocumentData): PageRecord {
  return {
    id,
    ownerId: String(data.ownerId ?? id),
    slug: String(data.slug ?? ''),
    title: String(data.title ?? 'My page'),
    greeting: String(data.greeting ?? ''),
    avatarUrl: String(data.avatarUrl ?? ''),
    published: data.published !== false,
    videoQuality: normalizeVideoQuality(data.videoQuality),
    theme: normalizeTheme(data.theme),
    widgets: Array.isArray(data.widgets) ? data.widgets : [],
    allowedCommands: data.allowedCommands ?? {},
    subQrs: pageSubQrs(data.subQrs),
  }
}

export function draftFromPage(page: PageRecord): PageDraft {
  return {
    slug: page.slug,
    title: page.title,
    greeting: page.greeting,
    avatarUrl: page.avatarUrl,
    published: page.published,
    videoQuality: page.videoQuality,
    theme: page.theme,
    widgets: page.widgets,
  }
}

export async function ensurePage(user: User): Promise<void> {
  const pageRef = doc(db, 'pages', user.uid)
  const pendingName = sessionStorage.getItem('restapod.signupName')?.trim().slice(0, 80)
  const existing = await getDoc(pageRef)
  if (!existing.exists()) {
    const slug = makeSlug()
    const title = (pendingName || user.displayName?.trim() || 'My page').slice(0, 80)
    await runTransaction(db, async (tx) => {
      const again = await tx.get(pageRef)
      if (again.exists()) return
      tx.set(pageRef, {
        ownerId: user.uid,
        slug,
        title,
        greeting: 'Scan, say hello, or leave something for me.',
        avatarUrl: user.photoURL ?? '',
        published: true,
        videoQuality: 'standard',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        theme: defaultTheme,
        widgets: [],
        allowedCommands: {},
        subQrs: [],
      })
      tx.set(doc(db, 'slugs', slug), { pageId: user.uid, ownerId: user.uid })
    })
  }
  if (pendingName) sessionStorage.removeItem('restapod.signupName')
  await setDoc(
    doc(db, 'users', user.uid),
    {
      displayName: pendingName || user.displayName || '',
      email: user.email ?? '',
      photoURL: user.photoURL ?? '',
    },
    { merge: true },
  )
}

export function watchPage(uid: string, onPage: (page: PageRecord | null) => void): Unsubscribe {
  return onSnapshot(doc(db, 'pages', uid), (snap) => {
    onPage(snap.exists() ? toPage(snap.id, snap.data()) : null)
  })
}

export async function getPublishedPage(slug: string): Promise<PageRecord | null> {
  const slugSnap = await getDoc(doc(db, 'slugs', slug))
  if (!slugSnap.exists()) return null
  const pageId = String(slugSnap.data().pageId ?? '')
  if (!pageId) return null
  try {
    const pageSnap = await getDoc(doc(db, 'pages', pageId))
    if (!pageSnap.exists()) return null
    const page = toPage(pageSnap.id, pageSnap.data())
    return page.published ? page : null
  } catch {
    return null
  }
}

export async function savePage(uid: string, currentSlug: string, draft: PageDraft): Promise<void> {
  const slug = draft.slug.trim().toLowerCase()
  if (!slugPattern.test(slug)) {
    throw new Error('The link must be 3–32 characters: letters, numbers, and hyphens.')
  }
  const title = draft.title.trim()
  if (!title || title.length > 80) throw new Error('Add a title of 80 characters or fewer.')
  const greeting = draft.greeting.trim()
  if (greeting.length > 280) throw new Error('Keep the greeting under 280 characters.')
  validateWidgets(draft.widgets)
  const allowedCommands = buildAllowedCommands(draft.widgets)
  const widgets = [...draft.widgets]
    .sort((a, b) => a.order - b.order)
    .map((widget, order) => ({
    ...widget,
    label: widget.label.trim(),
    order,
    hidden: widget.hidden === true,
    config: {
      ...(widget.config.phone != null ? { phone: widget.config.phone.trim() } : {}),
      ...(widget.config.prefill != null ? { prefill: widget.config.prefill.trim() } : {}),
      ...(widget.config.command != null ? { command: widget.config.command.trim().toLowerCase() } : {}),
      ...(widget.type === 'images' ? { images: widgetImages(widget), display: galleryDisplay(widget), fit: galleryFit(widget), autoSlide: galleryAutoSlide(widget), slideSeconds: gallerySlideSeconds(widget), slideEffect: gallerySlideEffect(widget) } : {}),
      ...(widget.type === 'pdf' ? { pdfUrl: widgetPdfUrl(widget), pdfPath: widgetPdfPath(widget), pages: widgetPdfPages(widget), display: galleryDisplay(widget) } : {}),
      ...(widget.type === 'menu'
        ? {
            currency: menuCurrency(widget),
            categories: menuCategories(widget).map((category) => ({ id: category.id, name: category.name.trim() })),
            items: menuItems(widget).map((item) => ({
              id: item.id,
              categoryId: item.categoryId,
              name: item.name.trim(),
              description: item.description.trim(),
              price: item.price.trim(),
              imageUrl: item.imageUrl.trim(),
            })),
          }
        : {}),
      ...(widget.type === 'text'
        ? {
            textHtml: widgetTextHtml(widget),
            textFont: widgetTextFont(widget),
            textSize: widgetTextSize(widget),
            textAlign: widgetTextAlign(widget),
            color: widgetTextColor(widget),
          }
        : {}),
      ...(widget.type === 'data' ? { dataSource: 'code' as const } : {}),
    },
  }))

  await runTransaction(db, async (tx) => {
    const pageRef = doc(db, 'pages', uid)
    if (slug !== currentSlug) {
      const nextSlug = await tx.get(doc(db, 'slugs', slug))
      if (nextSlug.exists() && nextSlug.data().ownerId !== uid) {
        throw new Error('That link is already taken.')
      }
      tx.delete(doc(db, 'slugs', currentSlug))
      tx.set(doc(db, 'slugs', slug), { pageId: uid, ownerId: uid })
    }
    tx.update(pageRef, {
      slug,
      title,
      greeting,
      avatarUrl: draft.avatarUrl,
      published: draft.published,
      videoQuality: draft.videoQuality,
      theme: draft.theme,
      widgets,
      allowedCommands,
      updatedAt: serverTimestamp(),
    })
  })
}

export async function saveSubQrs(uid: string, subQrs: SubQr[]): Promise<void> {
  const next = pageSubQrs(subQrs)
  if (next.length !== subQrs.length) throw new Error('Each sub QR needs a unique code identifier.')
  await setDoc(doc(db, 'pages', uid), { subQrs: next, updatedAt: serverTimestamp() }, { merge: true })
}
