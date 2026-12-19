import { addDoc, collection, serverTimestamp, writeBatch, doc } from 'firebase/firestore'
import { db } from './firebase'

interface VisitorNote {
  pageId: string
  callerId: string
  callerName: string
  codeId?: string
}

export async function sendTextMessage(note: VisitorNote, text: string) {
  await addDoc(collection(db, 'pages', note.pageId, 'inbox'), {
    type: 'text',
    callerId: note.callerId,
    callerName: note.callerName,
    text,
    mediaPath: '',
    mediaUrl: '',
    callStatus: '',
    command: '',
    callId: '',
    codeId: note.codeId ?? '',
    createdAt: serverTimestamp(),
    read: false,
  })
}

export async function sendMediaMessage(
  note: VisitorNote,
  kind: 'photo' | 'video' | 'voice',
  media: { mediaPath: string; mediaUrl: string },
  caption: string,
) {
  await addDoc(collection(db, 'pages', note.pageId, 'inbox'), {
    type: kind,
    callerId: note.callerId,
    callerName: note.callerName,
    text: caption,
    mediaPath: media.mediaPath,
    mediaUrl: media.mediaUrl,
    callStatus: '',
    command: '',
    callId: '',
    codeId: note.codeId ?? '',
    createdAt: serverTimestamp(),
    read: false,
  })
}

export async function sendCloudCommand(note: VisitorNote, widgetId: string, command: string) {
  const batch = writeBatch(db)
  const commandRef = doc(collection(db, 'pages', note.pageId, 'commands'))
  batch.set(commandRef, {
    widgetId,
    command,
    callerId: note.callerId,
    callerName: note.callerName,
    codeId: note.codeId ?? '',
    status: 'pending',
    createdAt: serverTimestamp(),
  })
  batch.set(doc(collection(db, 'pages', note.pageId, 'inbox')), {
    type: 'command',
    callerId: note.callerId,
    callerName: note.callerName,
    text: `Command sent: ${command}`,
    mediaPath: '',
    mediaUrl: '',
    callStatus: '',
    command,
    callId: '',
    codeId: note.codeId ?? '',
    createdAt: serverTimestamp(),
    read: false,
  })
  await batch.commit()
}
