import { createSeedData } from './seedData';

const DB_NAME = 'al_naqwa_fragrances_db';
const DB_VERSION = 1;
const LS_FALLBACK_KEY = 'al_naqwa_fallback_state_v1';
const STORES = ['inventory', 'products', 'orders', 'meta'];

let dbPromise = null;
let usingFallback = false;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      usingFallback = true;
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = event.target.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      usingFallback = true;
      reject(req.error || new Error('Failed to open IndexedDB'));
    };
  });
  return dbPromise;
}

export function getStorageMode() {
  return usingFallback ? 'localStorage (fallback)' : 'IndexedDB (on-device)';
}

function readLocalFallback() {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeLocalFallback(state) {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

async function idbGetAll(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function idbPutAll(storeName, records, { clear = true } = {}) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    if (clear) store.clear();
    for (const rec of records) {
      store.put(rec);
    }
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAppState() {
  try {
    const [inventory, products, orders, metaList] = await Promise.all([
      idbGetAll('inventory'),
      idbGetAll('products'),
      idbGetAll('orders'),
      idbGetAll('meta'),
    ]);
    const meta = metaList.find((m) => m.id === 'app_meta');

    if (!meta) {
      const seed = createSeedData();
      await saveAppState(seed);
      return seed;
    }

    return {
      inventory,
      products,
      orders,
      meta,
    };
  } catch {
    usingFallback = true;
    const cached = readLocalFallback();
    if (cached && cached.meta) {
      return cached;
    }
    const seed = createSeedData();
    writeLocalFallback(seed);
    return seed;
  }
}

export async function saveAppState(state) {
  const payload = {
    inventory: state.inventory || [],
    products: state.products || [],
    orders: state.orders || [],
    meta: state.meta || { id: 'app_meta', initializedAt: new Date().toISOString(), demoSeeded: false },
  };
  // Always mirror a lightweight copy in localStorage fallback for extra safety
  writeLocalFallback(payload);

  if (usingFallback) return true;
  try {
    await Promise.all([
      idbPutAll('inventory', payload.inventory),
      idbPutAll('products', payload.products),
      idbPutAll('orders', payload.orders),
      idbPutAll('meta', [payload.meta]),
    ]);
    return true;
  } catch {
    usingFallback = true;
    return false;
  }
}

export function exportBackupJSON(state) {
  const backup = {
    app: 'Arcanum of Al Naqwa Fragrances',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      inventory: state.inventory || [],
      products: state.products || [],
      orders: state.orders || [],
      meta: state.meta || { id: 'app_meta' },
    },
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `al-naqwa-backup-${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseBackupJSON(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON file. Please select a valid Al Naqwa backup.');
  }

  const data = parsed?.data || parsed;
  if (!Array.isArray(data?.inventory) || !Array.isArray(data?.products) || !Array.isArray(data?.orders)) {
    throw new Error('Backup format is missing inventory, products, or orders lists.');
  }

  return {
    inventory: data.inventory,
    products: data.products,
    orders: data.orders,
    meta: {
      id: 'app_meta',
      initializedAt: data.meta?.initializedAt || new Date().toISOString(),
      demoSeeded: Boolean(data.meta?.demoSeeded),
      notificationsEnabled: Boolean(data.meta?.notificationsEnabled),
      lastBackupAt: new Date().toISOString(),
    },
  };
}
