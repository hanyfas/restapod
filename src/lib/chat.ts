import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from './firebase'

export interface ChatThread {
  id: string
  visitorId: string
  visitorName: string
  codeId: string
  lastText: string
  lastAt: Timestamp | null
  ownerUnread: boolean
  visitorUnread: boolean
}

export interface ChatMessage {
  id: string
  from: 'visitor' | 'owner'
  senderId: string
  text: string
  createdAt: Timestamp | null
}

function threadFrom(id: string, data: Record<string, unknown>): ChatThread {
  return {
    id,
    visitorId: String(data.visitorId ?? id),
    visitorName: String(data.visitorName ?? 'Visitor'),
    codeId: String(data.codeId ?? ''),
    lastText: String(data.lastText ?? ''),
    lastAt: (data.lastAt as Timestamp | null) ?? null,
    ownerUnread: data.ownerUnread === true,
    visitorUnread: data.visitorUnread === true,
  }
}

export function watchChatThreads(pageId: string, onThreads: (threads: ChatThread[]) => void): Unsubscribe {
  const threads = query(collection(db, 'pages', pageId, 'chats'), orderBy('lastAt', 'desc'))
  return onSnapshot(threads, (snap) => {
    onThreads(snap.docs.map((item) => threadFrom(item.id, item.data())))
  })
}

export function watchChatMessages(pageId: string, visitorId: string, onMessages: (messages: ChatMessage[]) => void): Unsubscribe {
  const messages = query(collection(db, 'pages', pageId, 'chats', visitorId, 'messages'), orderBy('createdAt', 'asc'))
  return onSnapshot(messages, (snap) => {
    onMessages(
      snap.docs.map((item) => {
        const data = item.data()
        return {
          id: item.id,
          from: data.from === 'owner' ? 'owner' : 'visitor',
          senderId: String(data.senderId ?? ''),
          text: String(data.text ?? ''),
          createdAt: (data.createdAt as Timestamp | null) ?? null,
        }
      }),
    )
  })
}

export async function sendVisitorChat(pageId: string, visitorId: string, visitorName: string, text: string, codeId = '') {
  const body = text.trim()
  if (!body) throw new Error('Write a message first.')
  if (body.length > 2000) throw new Error('Keep the message under 2000 characters.')
  const threadRef = doc(db, 'pages', pageId, 'chats', visitorId)
  const existing = await getDoc(threadRef)
  const messageRef = doc(collection(threadRef, 'messages'))
  if (!existing.exists()) {
    await setDoc(threadRef, {
      visitorId,
      visitorName,
      codeId,
      lastText: body,
      lastAt: serverTimestamp(),
      ownerUnread: true,
      visitorUnread: false,
    })
  } else {
    await updateDoc(threadRef, {
      visitorName,
      codeId,
      lastText: body,
      lastAt: serverTimestamp(),
      ownerUnread: true,
      visitorUnread: false,
    })
  }
  await setDoc(messageRef, {
    from: 'visitor',
    senderId: visitorId,
    text: body,
    createdAt: serverTimestamp(),
  })
}

export async function sendOwnerChat(pageId: string, visitorId: string, ownerId: string, text: string) {
  const body = text.trim()
  if (!body) throw new Error('Write a message first.')
  if (body.length > 2000) throw new Error('Keep the message under 2000 characters.')
  const threadRef = doc(db, 'pages', pageId, 'chats', visitorId)
  const messageRef = doc(collection(threadRef, 'messages'))
  const batch = writeBatch(db)
  batch.update(threadRef, {
    lastText: body,
    lastAt: serverTimestamp(),
    ownerUnread: false,
    visitorUnread: true,
  })
  batch.set(messageRef, {
    from: 'owner',
    senderId: ownerId,
    text: body,
    createdAt: serverTimestamp(),
  })
  await batch.commit()
}

export async function markVisitorChatRead(pageId: string, visitorId: string) {
  const threadRef = doc(db, 'pages', pageId, 'chats', visitorId)
  const existing = await getDoc(threadRef)
  if (!existing.exists() || existing.data().visitorUnread !== true) return
  await updateDoc(threadRef, { visitorUnread: false })
}

export async function markOwnerChatRead(pageId: string, visitorId: string) {
  const threadRef = doc(db, 'pages', pageId, 'chats', visitorId)
  const existing = await getDoc(threadRef)
  if (!existing.exists() || existing.data().ownerUnread !== true) return
  await updateDoc(threadRef, { ownerUnread: false })
}