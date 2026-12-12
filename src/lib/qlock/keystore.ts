"use client";

import type { KeyFile } from "./keyfile";

/*
 * Encrypted SLH-DSA keys kept in this browser's IndexedDB (database "ql-keys", store "keys", keyed by public key). Only the
 * encrypted key file is stored. Clearing site data deletes it, which is why the page asks for a backup download first.
 */
const DB = "ql-keys";
const STORE = "keys";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "publicKey" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB is not available here."));
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed."));
  }).finally(() => db.close());
}

export const listKeys = () => tx<KeyFile[]>("readonly", (s) => s.getAll() as IDBRequest<KeyFile[]>);
export const saveKey = (k: KeyFile) => tx("readwrite", (s) => s.put(k));
export const deleteKey = (publicKey: string) => tx("readwrite", (s) => s.delete(publicKey));
