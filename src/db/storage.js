import { createSeedData } from './seedData';

const DB_NAME = 'al_naqwa_fragrances_db';
const DB_VERSION = 3; // Non-destructive v3 upgrade adding personalUses store
const LS_FALLBACK_KEY = 'al_naqwa_fallback_state_v2';
const LS_LEGACY_KEY = 'al_naqwa_fallback_state_v1';
const STORES = [
  'inventory',
  'products',
  'orders',
  'expenses',
  'batches',
  'suppliers',
  'adjustments',
  'customers',
  'personalUses',
  'meta',
];

let dbPromise = null;
let usingFallback = false;

export const DEFAULT_META = {
  id: 'app_meta',
  initializedAt: null,
  demoSeeded: false,
  notificationsEnabled: false,
  lastBackupAt: null,
  monthlyProfitGoal: 50000,
  defaultDeliveryCharge: 100,
  estimatedAdCostPerOrder: 120,
  loyaltyOrdersRequired: 5,
  lang: 'en',
  theme: 'slate',
  customBottleSizes: [3, 6, 10, 12, 15, 30, 50, 100],
  customRecipes: [],
  pinHash: null,
};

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
  return usingFallback ? 'localStorage (fallback)' : 'IndexedDB v3 (on-device)';
}

function normalizeState(raw) {
  return {
    inventory: Array.isArray(raw?.inventory) ? raw.inventory : [],
    products: Array.isArray(raw?.products) ? raw.products : [],
    orders: Array.isArray(raw?.orders) ? raw.orders : [],
    expenses: Array.isArray(raw?.expenses) ? raw.expenses : [],
    batches: Array.isArray(raw?.batches) ? raw.batches : [],
    suppliers: Array.isArray(raw?.suppliers) ? raw.suppliers : [],
    adjustments: Array.isArray(raw?.adjustments) ? raw.adjustments : [],
    customers: Array.isArray(raw?.customers) ? raw.customers : [],
    personalUses: Array.isArray(raw?.personalUses) ? raw.personalUses : [],
    meta: { ...DEFAULT_META, ...(raw?.meta || {}), id: 'app_meta' },
  };
}

function readLocalFallback() {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY) || localStorage.getItem(LS_LEGACY_KEY);
    if (!raw) return null;
    return normalizeState(JSON.parse(raw));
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
    if (!db.objectStoreNames.contains(storeName)) {
      resolve([]);
      return;
    }
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function idbPutAll(storeName, records) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    for (const rec of records) {
      store.put(rec);
    }
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAppState() {
  try {
    const results = await Promise.all(STORES.map((s) => idbGetAll(s)));
    const dataMap = {};
    STORES.forEach((s, idx) => {
      dataMap[s] = results[idx];
    });
    const meta = dataMap.meta.find((m) => m.id === 'app_meta');
    if (!meta) {
      const seed = createSeedData();
      await saveAppState(seed);
      return seed;
    }
    return normalizeState({ ...dataMap, meta });
  } catch {
    usingFallback = true;
    const cached = readLocalFallback();
    if (cached && cached.meta?.initializedAt) {
      return cached;
    }
    const seed = createSeedData();
    writeLocalFallback(seed);
    return seed;
  }
}

export async function saveAppState(state) {
  const payload = normalizeState(state);
  writeLocalFallback(payload);

  if (usingFallback) return true;
  try {
    await Promise.all([
      idbPutAll('inventory', payload.inventory),
      idbPutAll('products', payload.products),
      idbPutAll('orders', payload.orders),
      idbPutAll('expenses', payload.expenses),
      idbPutAll('batches', payload.batches),
      idbPutAll('suppliers', payload.suppliers),
      idbPutAll('adjustments', payload.adjustments),
      idbPutAll('customers', payload.customers),
      idbPutAll('personalUses', payload.personalUses),
      idbPutAll('meta', [payload.meta]),
    ]);
    return true;
  } catch {
    usingFallback = true;
    return false;
  }
}

export function exportBackupJSON(state) {
  const normalized = normalizeState(state);
  const backup = {
    app: 'Arcanum of Al Naqwa Fragrances',
    version: 3,
    exportedAt: new Date().toISOString(),
    data: normalized,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `arcanum-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
    throw new Error('Invalid JSON file. Please select a valid Arcanum backup.');
  }
  const data = parsed?.data || parsed;
  if (!Array.isArray(data?.inventory) || !Array.isArray(data?.products) || !Array.isArray(data?.orders)) {
    throw new Error('Backup format is missing inventory, products, or orders lists.');
  }
  return normalizeState({
    ...data,
    meta: {
      ...DEFAULT_META,
      ...(data.meta || {}),
      initializedAt: data.meta?.initializedAt || new Date().toISOString(),
      lastBackupAt: new Date().toISOString(),
    },
  });
}
