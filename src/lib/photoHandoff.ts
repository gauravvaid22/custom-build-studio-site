export interface VisualizerHandoffPayload {
  targetProductId: string;
  files: File[];
  captionText: string;
  createdAt: number;
}

const DB_NAME = "cbs-valentine-visualizer-v2";
const STORE_NAME = "handoff";
const RECORD_KEY = "latest";
const MAX_AGE_MS = 30 * 60 * 1000;

let memoryHandoff: VisualizerHandoffPayload | null = null;

function openHandoffDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
  });
}

export async function saveVisualizerHandoff(payload: {
  targetProductId: string;
  files: File[];
  captionText: string;
}): Promise<void> {
  const record: VisualizerHandoffPayload = {
    targetProductId: payload.targetProductId,
    files: payload.files,
    captionText: payload.captionText.trim(),
    createdAt: Date.now(),
  };
  memoryHandoff = record;
  try {
    const db = await openHandoffDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(record, RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Same-tab SPA navigation still succeeds via memoryHandoff.
  }
}

export async function consumeVisualizerHandoff(
  productId: string,
): Promise<VisualizerHandoffPayload | null> {
  const matchesTarget = (rec: VisualizerHandoffPayload | null): rec is VisualizerHandoffPayload => {
    if (!rec) return false;
    if (Date.now() - rec.createdAt > MAX_AGE_MS) return false;
    return (
      rec.targetProductId === productId ||
      productId.startsWith(rec.targetProductId)
    );
  };

  if (matchesTarget(memoryHandoff)) {
    const hit = memoryHandoff;
    memoryHandoff = null;
    void clearIndexedHandoff();
    return hit;
  }

  try {
    const db = await openHandoffDb();
    const stored = await new Promise<VisualizerHandoffPayload | null>(resolve => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as VisualizerHandoffPayload) || null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
    if (matchesTarget(stored)) {
      await clearIndexedHandoff();
      return stored;
    }
  } catch {
    // Ignore storage lookup errors
  }
  return null;
}

async function clearIndexedHandoff(): Promise<void> {
  try {
    const db = await openHandoffDb();
    await new Promise<void>(resolve => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore
  }
}
