import { collection, getDocs, query, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'

const BATCH_LIMIT = 400

export async function markAllNotificationsRead(pageId: string) {
  const [inboxSnap, chatSnap] = await Promise.all([
    getDocs(query(collection(db, 'pages', pageId, 'inbox'), where('read', '==', false))),
    getDocs(query(collection(db, 'pages', pageId, 'chats'), where('ownerUnread', '==', true))),
  ])

  const updates = [
    ...inboxSnap.docs.map((item) => ({ ref: item.ref, data: { read: true } })),
    ...chatSnap.docs.map((item) => ({ ref: item.ref, data: { ownerUnread: false } })),
  ]

  for (let index = 0; index < updates.length; index += BATCH_LIMIT) {
    const batch = writeBatch(db)
    for (const item of updates.slice(index, index + BATCH_LIMIT)) {
      batch.update(item.ref, item.data)
    }
    await batch.commit()
  }
}
