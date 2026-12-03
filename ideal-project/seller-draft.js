(() => {
  'use strict';
  const keyName = 'idealSellerDraft';
  const lifetime = 24 * 60 * 60 * 1000;

  async function access(action) {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('ideal-seller', 1);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore('drafts');
        store.createIndex('expires', 'expires');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('drafts', 'readwrite');
        const store = tx.objectStore('drafts');
        const expired = store.index('expires').openCursor(IDBKeyRange.upperBound(Date.now()));
        expired.onsuccess = () => {
          const cursor = expired.result;
          if (cursor) {
            if (cursor.primaryKey !== sessionStorage.getItem(keyName)) cursor.delete();
            cursor.continue();
          }
        };
        const request = action(store);
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error || new Error('초안 저장이 취소되었습니다.'));
      });
    } finally { db.close(); }
  }

  window.IdealDraft = {
    async save(data) {
      let id = sessionStorage.getItem(keyName);
      if (!id) {
        id = crypto.randomUUID();
        sessionStorage.setItem(keyName, id);
      }
      try {
        await access(store => store.put({ data, expires: Date.now() + lifetime }, id));
      } catch (_) {
        throw new Error('초안을 보관할 수 없습니다. 브라우저 저장 공간을 확인해주세요.');
      }
    },
    async load() {
      const id = sessionStorage.getItem(keyName);
      if (!id) return null;
      const record = await access(store => store.get(id));
      return record && record.expires > Date.now() ? record.data : null;
    },
    async clear() {
      const id = sessionStorage.getItem(keyName);
      if (id) await access(store => store.delete(id));
      sessionStorage.removeItem(keyName);
    }
  };
})();
