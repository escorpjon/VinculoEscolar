import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { OfflineQueueItem } from '../types/domain';

const QUEUE_STORAGE_KEY = 'vinculo_escolar_offline_queue_v1';

export function readOfflineQueue(): OfflineQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeOfflineQueue(items: OfflineQueueItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function enqueueOfflineItem(item: OfflineQueueItem): OfflineQueueItem[] {
  const current = readOfflineQueue();
  const exists = current.some((x) => x.docId === item.docId);
  const next = exists ? current : [...current, item];
  writeOfflineQueue(next);
  return next;
}

export async function flushOfflineQueue(schoolId?: string): Promise<{ synced: number; remaining: number }> {
  const items = readOfflineQueue();
  if (items.length === 0) return { synced: 0, remaining: 0 };

  const remaining: OfflineQueueItem[] = [];
  let synced = 0;

  for (const item of items) {
    if (schoolId && item.schoolId !== schoolId) {
      remaining.push(item);
      continue;
    }
    try {
      const colName = item.kind === 'attendance' ? 'attendance' : 'alerts';
      const ref = doc(db, 'schools', item.schoolId, colName, item.docId);
      const payload = {
        ...item.payload,
        createdAt: serverTimestamp(),
        ...(item.kind === 'alert' ? { updatedAt: serverTimestamp() } : {}),
      };
      await setDoc(ref, payload);
      synced += 1;
    } catch {
      remaining.push({ ...item, attempts: item.attempts + 1 });
    }
  }

  writeOfflineQueue(remaining);
  return { synced, remaining: remaining.length };
}
