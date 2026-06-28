// js/db.js
// Minimal IndexedDB wrapper. Deliberately uses IndexedDB (not localStorage)
// because that is the storage Bloom would actually rely on, and it is what iOS
// evicts most aggressively for non-installed sites.

const DB = (() => {
  const DB_NAME = 'storage-durability-test';
  const STORE = 'entries';
  const META_STORE = 'meta';
  const VERSION = 1;

  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function tx(store, mode) {
    return open().then((db) => db.transaction(store, mode).objectStore(store));
  }

  async function addEntries(n) {
    const db = await open();
    const transaction = db.transaction([STORE, META_STORE], 'readwrite');
    const store = transaction.objectStore(STORE);
    const now = Date.now();

    for (let i = 0; i < n; i++) {
      // A small but non-trivial payload so volume tests move the quota needle.
      store.add({
        createdAt: now,
        note: 'entry',
        filler: 'x'.repeat(200),
      });
    }

    // Record the first-write timestamp exactly once.
    const meta = transaction.objectStore(META_STORE);
    await new Promise((resolve, reject) => {
      const getReq = meta.get('firstWritten');
      getReq.onsuccess = () => {
        if (!getReq.result) {
          meta.put({ key: 'firstWritten', value: now });
        }
        meta.put({ key: 'lastWritten', value: now });
        resolve();
      };
      getReq.onerror = () => reject(getReq.error);
    });

    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async function count() {
    const store = await tx(STORE, 'readonly');
    return new Promise((resolve, reject) => {
      const req = store.count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function meta(key) {
    const store = await tx(META_STORE, 'readonly');
    return new Promise((resolve, reject) => {
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => reject(req.error);
    });
  }

  async function recent(limit) {
    const store = await tx(STORE, 'readonly');
    return new Promise((resolve, reject) => {
      const results = [];
      const req = store.openCursor(null, 'prev');
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor && results.length < limit) {
          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function clear() {
    const db = await open();
    const transaction = db.transaction([STORE, META_STORE], 'readwrite');
    transaction.objectStore(STORE).clear();
    transaction.objectStore(META_STORE).clear();
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  return { addEntries, count, meta, recent, clear };
})();
