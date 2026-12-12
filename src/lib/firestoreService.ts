import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentReference,
  type DocumentSnapshot,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { auth, db, ensureFirestoreNetwork, handleFirestoreError, OperationType } from './firebase';
import {
  APP_VERSION,
  DAILY_CHAT_LIMIT,
  DAILY_IMAGE_LIMIT,
  DAILY_VIDEO_LIMIT,
  VIDEO_FIXED_DURATION_SECONDS,
  VIDEO_FIXED_RESOLUTION,
} from '../shared/logic';
import type {
  ChatConversationItem,
  ChatMessage,
  GeneratedImageHistoryItem,
  GeneratedVideoItem,
  SystemNoticeConfig,
} from '../shared/types';

function canWriteFirestore(uid?: string): boolean {
  const current = auth.currentUser;
  if (!current) return false;
  if (uid && current.uid !== uid) return false;
  return Boolean(current.emailVerified);
}

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function safeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `id_${Date.now()}`;
}

function isClientOfflineError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  const code = (err as { code?: string })?.code || '';
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore')
  );
}

async function resilientGetDoc<T>(ref: DocumentReference<T>): Promise<DocumentSnapshot<T>> {
  try {
    return await getDoc(ref);
  } catch (err) {
    if (!isClientOfflineError(err)) throw err;
    await ensureFirestoreNetwork();
    await new Promise((r) => setTimeout(r, 350));
    return await getDoc(ref);
  }
}

export async function syncUserProfileToFirestore(
  firebaseUser: FirebaseUser,
  options: { username?: string; likedToolIds?: string[] } = {}
): Promise<void> {
  if (!canWriteFirestore(firebaseUser.uid)) return;
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'info');
  const displayName = (
    options.username ||
    firebaseUser.displayName ||
    firebaseUser.email?.split('@')[0] ||
    'user'
  )
    .trim()
    .slice(0, 64);

  try {
    const snap = await resilientGetDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        username: displayName.length >= 2 ? displayName : `${displayName}_ai`,
        role: 'user',
        disabled: false,
        likedToolIds: (options.likedToolIds || []).slice(0, 200),
        updateSeenVersion: APP_VERSION,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const updatePayload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (options.username && options.username.trim().length >= 2) {
        updatePayload.username = options.username.trim().slice(0, 64);
      }
      if (Array.isArray(options.likedToolIds)) {
        updatePayload.likedToolIds = options.likedToolIds.slice(0, 200);
      }
      await updateDoc(userRef, updatePayload);
    }

    if (firebaseUser.email) {
      const privSnap = await resilientGetDoc(privateRef);
      if (!privSnap.exists()) {
        await setDoc(privateRef, {
          uid,
          email: firebaseUser.email.slice(0, 180),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(privateRef, {
          email: firebaseUser.email.slice(0, 180),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    if (isClientOfflineError(err) && typeof navigator !== 'undefined' && navigator.onLine === false) {
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function loadUserProfileFromFirestore(uid: string): Promise<{
  username?: string;
  disabled?: boolean;
  likedToolIds?: string[];
  updateSeenVersion?: string;
} | null> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      username: typeof d.username === 'string' ? d.username : undefined,
      disabled: Boolean(d.disabled),
      likedToolIds: Array.isArray(d.likedToolIds) ? d.likedToolIds : undefined,
      updateSeenVersion: typeof d.updateSeenVersion === 'string' ? d.updateSeenVersion : undefined,
    };
  } catch {
    return null;
  }
}

export async function listConversationsFromFirestore(uid: string): Promise<ChatConversationItem[]> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return [];
  const colPath = `users/${uid}/conversations`;
  try {
    const q = query(collection(db, colPath), orderBy('updatedAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid,
        title: String(data.title || 'Cuộc trò chuyện'),
        mode: data.mode === 'image' ? 'image' : 'chat',
        modelId: String(data.modelId || 'auto'),
        messageCount: Number(data.messageCount || 0),
        lastMessagePreview: String(data.lastMessagePreview || ''),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export async function loadConversationMessagesFromFirestore(
  uid: string,
  convId: string
): Promise<ChatMessage[]> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return [];
  const colPath = `users/${uid}/conversations/${convId}/messages`;
  try {
    const q = query(collection(db, colPath), orderBy('createdAt', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        role: data.role === 'user' ? 'user' : 'assistant',
        mode: data.mode === 'image' ? 'image' : 'chat',
        content: String(data.content || ''),
        imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
        promptUsed: typeof data.promptUsed === 'string' ? data.promptUsed : undefined,
        modelUsed: typeof data.modelUsed === 'string' ? data.modelUsed : undefined,
        switchedNotice: typeof data.switchedNotice === 'string' ? data.switchedNotice : undefined,
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export async function upsertConversationWithMessageInFirestore(
  uid: string,
  conv: {
    id: string;
    title: string;
    mode: 'chat' | 'image';
    modelId: string;
    messageCount: number;
    lastMessagePreview: string;
  },
  message: ChatMessage
): Promise<void> {
  if (!canWriteFirestore(uid)) return;
  const convId = safeId(conv.id);
  const msgId = safeId(message.id);
  const convRef = doc(db, 'users', uid, 'conversations', convId);
  const msgRef = doc(db, 'users', uid, 'conversations', convId, 'messages', msgId);

  try {
    const existingConv = await resilientGetDoc(convRef);
    const preview = conv.lastMessagePreview.slice(0, 280);
    if (!existingConv.exists()) {
      await setDoc(convRef, {
        id: convId,
        uid,
        title: (conv.title || 'Cuộc trò chuyện mới').slice(0, 150),
        mode: conv.mode,
        modelId: (conv.modelId || 'auto').slice(0, 120),
        messageCount: Math.max(0, Math.min(5000, conv.messageCount)),
        lastMessagePreview: preview,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(convRef, {
        title: (conv.title || 'Cuộc trò chuyện mới').slice(0, 150),
        mode: conv.mode,
        modelId: (conv.modelId || 'auto').slice(0, 120),
        messageCount: Math.max(0, Math.min(5000, conv.messageCount)),
        lastMessagePreview: preview,
        updatedAt: serverTimestamp(),
      });
    }

    const msgPayload: Record<string, unknown> = {
      id: msgId,
      uid,
      convId,
      role: message.role,
      mode: message.mode,
      content: (message.content || '').slice(0, 19500),
      createdAt: serverTimestamp(),
    };
    if (message.imageUrl && message.imageUrl.length <= 480000) {
      msgPayload.imageUrl = message.imageUrl;
    }
    if (message.promptUsed) {
      msgPayload.promptUsed = message.promptUsed.slice(0, 1950);
    }
    if (message.modelUsed) {
      msgPayload.modelUsed = message.modelUsed.slice(0, 120);
    }
    if (message.switchedNotice) {
      msgPayload.switchedNotice = message.switchedNotice.slice(0, 480);
    }
    if (message.attachments && message.attachments.length > 0) {
      msgPayload.attachmentNames = message.attachments
        .slice(0, 10)
        .map((a) => a.name.slice(0, 120));
    }

    await setDoc(msgRef, msgPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/conversations/${convId}`);
  }
}

export async function renameConversationInFirestore(
  uid: string,
  convId: string,
  title: string
): Promise<void> {
  if (!canWriteFirestore(uid)) return;
  const cleanId = safeId(convId);
  const path = `users/${uid}/conversations/${cleanId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', cleanId), {
      title: title.trim().slice(0, 150) || 'Cuộc trò chuyện',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteConversationInFirestore(
  uid: string,
  convId: string
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const cleanId = safeId(convId);
  const msgPath = `users/${uid}/conversations/${cleanId}/messages`;
  try {
    const snap = await getDocs(query(collection(db, msgPath), limit(200)));
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    batch.delete(doc(db, 'users', uid, 'conversations', cleanId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/conversations/${cleanId}`);
  }
}

export async function saveGeneratedImageToFirestore(
  uid: string,
  record: {
    id: string;
    prompt: string;
    modelUsed: string;
    imageUrl: string;
    attachmentNames?: string[];
    dateKey: string;
  }
): Promise<void> {
  if (!canWriteFirestore(uid)) return;
  if (record.imageUrl.length > 480000) return;
  const imgId = safeId(record.id);
  const path = `users/${uid}/generatedImages/${imgId}`;
  try {
    const payload: Record<string, unknown> = {
      id: imgId,
      uid,
      prompt: record.prompt.slice(0, 1950) || 'Generated image',
      modelUsed: record.modelUsed.slice(0, 120),
      imageUrl: record.imageUrl,
      dateKey: record.dateKey,
      createdAt: serverTimestamp(),
    };
    if (record.attachmentNames && record.attachmentNames.length > 0) {
      payload.attachmentNames = record.attachmentNames
        .slice(0, 10)
        .map((n) => n.slice(0, 120));
    }
    await setDoc(doc(db, 'users', uid, 'generatedImages', imgId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listGeneratedImagesFromFirestore(
  uid: string
): Promise<GeneratedImageHistoryItem[]> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return [];
  const colPath = `users/${uid}/generatedImages`;
  try {
    const q = query(collection(db, colPath), orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid,
        prompt: String(data.prompt || ''),
        modelUsed: String(data.modelUsed || ''),
        imageUrl: String(data.imageUrl || ''),
        attachmentNames: Array.isArray(data.attachmentNames) ? data.attachmentNames : undefined,
        dateKey: String(data.dateKey || ''),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export async function saveGeneratedVideoToFirestore(
  uid: string,
  video: GeneratedVideoItem
): Promise<void> {
  if (!canWriteFirestore(uid)) return;
  const vidId = safeId(video.id);
  const path = `users/${uid}/generatedVideos/${vidId}`;
  try {
    const docRef = doc(db, 'users', uid, 'generatedVideos', vidId);
    const snap = await resilientGetDoc(docRef);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        id: vidId,
        uid,
        prompt: video.prompt.slice(0, 1950),
        modelUsed: video.modelUsed.slice(0, 120),
        aspectRatio: video.aspectRatio,
        duration: VIDEO_FIXED_DURATION_SECONDS,
        resolution: VIDEO_FIXED_RESOLUTION,
        status: video.status,
        dateKey: video.dateKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (video.videoUrl) payload.videoUrl = video.videoUrl.slice(0, 1950);
      if (video.referenceImageName) {
        payload.referenceImageName = video.referenceImageName.slice(0, 180);
      }
      if (video.errorMessage) payload.errorMessage = video.errorMessage.slice(0, 480);
      await setDoc(docRef, payload);
    } else {
      const patch: Record<string, unknown> = {
        status: video.status,
        updatedAt: serverTimestamp(),
      };
      if (video.videoUrl) patch.videoUrl = video.videoUrl.slice(0, 1950);
      if (video.errorMessage) patch.errorMessage = video.errorMessage.slice(0, 480);
      await updateDoc(docRef, patch);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listGeneratedVideosFromFirestore(
  uid: string
): Promise<GeneratedVideoItem[]> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return [];
  const colPath = `users/${uid}/generatedVideos`;
  try {
    const q = query(collection(db, colPath), orderBy('createdAt', 'desc'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid,
        prompt: String(data.prompt || ''),
        modelUsed: String(data.modelUsed || ''),
        aspectRatio:
          data.aspectRatio === '9:16' || data.aspectRatio === '1:1'
            ? data.aspectRatio
            : '16:9',
        duration: 5,
        resolution: '480p',
        status:
          data.status === 'completed' ||
          data.status === 'failed' ||
          data.status === 'processing'
            ? data.status
            : 'queued',
        progress: data.status === 'completed' ? 100 : data.status === 'processing' ? 50 : 0,
        videoUrl: typeof data.videoUrl === 'string' ? data.videoUrl : undefined,
        referenceImageName:
          typeof data.referenceImageName === 'string' ? data.referenceImageName : undefined,
        errorMessage: typeof data.errorMessage === 'string' ? data.errorMessage : undefined,
        dateKey: String(data.dateKey || ''),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export async function syncDailyQuotaToFirestore(
  uid: string,
  dateKey: string,
  counts: { chatUsed: number; imageUsed: number; videoUsed: number }
): Promise<void> {
  if (!canWriteFirestore(uid)) return;
  const path = `users/${uid}/dailyQuotas/${dateKey}`;
  try {
    const ref = doc(db, 'users', uid, 'dailyQuotas', dateKey);
    const snap = await resilientGetDoc(ref);
    const payload = {
      uid,
      dateKey,
      chatUsed: Math.max(0, Math.min(DAILY_CHAT_LIMIT, Math.floor(counts.chatUsed))),
      imageUsed: Math.max(0, Math.min(DAILY_IMAGE_LIMIT, Math.floor(counts.imageUsed))),
      videoUsed: Math.max(0, Math.min(DAILY_VIDEO_LIMIT, Math.floor(counts.videoUsed))),
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      const prev = snap.data();
      const prevChat = Number(prev.chatUsed || 0);
      const prevImage = Number(prev.imageUsed || 0);
      const prevVideo = Number(prev.videoUsed || 0);
      await updateDoc(ref, {
        chatUsed:
          prevChat > DAILY_CHAT_LIMIT
            ? prevChat
            : Math.min(DAILY_CHAT_LIMIT, Math.max(prevChat, payload.chatUsed)),
        imageUsed:
          prevImage > DAILY_IMAGE_LIMIT
            ? prevImage
            : Math.min(DAILY_IMAGE_LIMIT, Math.max(prevImage, payload.imageUsed)),
        videoUsed: Math.min(DAILY_VIDEO_LIMIT, Math.max(prevVideo, payload.videoUsed)),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (isClientOfflineError(err) && typeof navigator !== 'undefined' && navigator.onLine === false) {
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadSystemNoticesFromFirestore(): Promise<SystemNoticeConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'systemConfig', 'notices'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: snap.id,
      version: String(d.version || APP_VERSION),
      headline: String(d.headline || ''),
      announcement: String(d.announcement || ''),
      maintenanceMode: Boolean(d.maintenanceMode),
      maintenanceMessage:
        typeof d.maintenanceMessage === 'string' ? d.maintenanceMessage : undefined,
      updatedAt: toIso(d.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function saveSystemNoticesToFirestore(
  notice: Omit<SystemNoticeConfig, 'id' | 'updatedAt'>
): Promise<void> {
  if (!auth.currentUser) return;
  const ref = doc(db, 'systemConfig', 'notices');
  try {
    const snap = await resilientGetDoc(ref);
    const payload: Record<string, unknown> = {
      id: 'notices',
      version: notice.version.slice(0, 32),
      headline: notice.headline.slice(0, 160),
      announcement: notice.announcement.slice(0, 600),
      maintenanceMode: Boolean(notice.maintenanceMode),
      updatedAt: serverTimestamp(),
    };
    if (notice.maintenanceMessage) {
      payload.maintenanceMessage = notice.maintenanceMessage.slice(0, 400);
    }
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'systemConfig/notices');
  }
}

export async function markUpdateSeenInFirestore(uid: string): Promise<void> {
  if (!canWriteFirestore(uid)) return;
  try {
    await updateDoc(doc(db, 'users', uid), {
      updateSeenVersion: APP_VERSION,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export async function listUsersForAdminFromFirestore(): Promise<
  Array<{ uid: string; username: string; disabled: boolean; role: string; createdAt: string }>
> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        username: String(data.username || 'user'),
        disabled: Boolean(data.disabled),
        role: String(data.role || 'user'),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch {
    return [];
  }
}

export async function toggleUserDisabledInFirestore(
  targetUid: string,
  disabled: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', safeId(targetUid)), {
      disabled,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Handled via server store fallback if Starter Tier IAM prevents admin claim
  }
}
