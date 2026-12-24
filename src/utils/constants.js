export const CATEGORIES = [
  'Fragrance Oils',
  'IPM',
  "Perfumer's Alcohol",
  'Perfume Bottles',
  'Attar Bottles',
  'Boxes',
  'Packets',
  'Custom/Other',
];

export const CATEGORY_DEFAULTS = {
  'Fragrance Oils': { unit: 'ml', threshold: 150, hasGrade: true },
  IPM: { unit: 'ml', threshold: 250, hasGrade: false },
  "Perfumer's Alcohol": { unit: 'ml', threshold: 300, hasGrade: false },
  'Perfume Bottles': { unit: 'pcs', threshold: 50, hasGrade: false },
  'Attar Bottles': { unit: 'pcs', threshold: 50, hasGrade: false },
  Boxes: { unit: 'pcs', threshold: 50, hasGrade: false },
  Packets: { unit: 'pcs', threshold: 30, hasGrade: false },
  'Custom/Other': { unit: 'pcs', threshold: 20, hasGrade: false },
};

export const GRADES = ['Grade A', 'Premium', 'Standard', 'Royal', 'Super'];

export function getDefaultUnit(category) {
  return CATEGORY_DEFAULTS[category]?.unit || 'pcs';
}

export function getDefaultThreshold(category) {
  return CATEGORY_DEFAULTS[category]?.threshold ?? 20;
}

export function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatBDT(value, { decimals = 0 } = {}) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);
  return `${num < 0 ? '-' : ''}৳${formatted}`;
}

export function formatQty(value, unit = '') {
  const num = Number(value) || 0;
  const clean = Number.isInteger(num) ? num : Number(num.toFixed(2));
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(clean);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthKey(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') {
    return getTodayISO().slice(0, 7);
  }
  return dateStr.slice(0, 7);
}

export function getCurrentMonthKey() {
  return getTodayISO().slice(0, 7);
}

export function formatMonthLabel(monthKey, { short = false } = {}) {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || '';
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('en-US', {
    month: short ? 'short' : 'long',
    year: short ? '2-digit' : 'numeric',
  });
}

export function formatDateShort(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getLastNMonthKeys(count = 6, endMonthKey = getCurrentMonthKey()) {
  const [y, m] = endMonthKey.split('-').map(Number);
  const keys = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    keys.push(`${yy}-${mm}`);
  }
  return keys;
}

export function isItemLowStock(item) {
  const stock = Number(item.stock) || 0;
  const threshold = Number(item.threshold) || 0;
  return stock <= threshold;
}

export function isItemOutOfStock(item) {
  return (Number(item.stock) || 0) <= 0;
}

export function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function computeProductAutoCost(product, inventoryMap) {
  if (!product?.bom?.length) return 0;
  let total = 0;
  for (const line of product.bom) {
    const item = inventoryMap.get(line.itemId);
    if (!item) continue;
    total += (Number(item.costPerUnit) || 0) * (Number(line.quantity) || 0);
  }
  return round2(total);
}

export function getEffectiveUnitCost(product, inventoryMap) {
  if (product.costMode === 'manual') {
    return round2(product.manualCost);
  }
  const auto = computeProductAutoCost(product, inventoryMap);
  return auto > 0 ? auto : round2(product.manualCost);
}
