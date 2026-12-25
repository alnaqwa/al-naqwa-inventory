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

export const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Shipped',
  'Delivered',
  'Returned',
  'Cancelled',
];

export const STOCK_INACTIVE_STATUSES = ['Cancelled', 'Returned'];

export const PAYMENT_METHODS = ['COD', 'bKash', 'Nagad', 'Rocket', 'Cash', 'Bank'];

export const COURIERS = ['Steadfast', 'Pathao', 'RedX', 'Sundarban', 'SA Paribahan', 'Pickup', 'Other'];

export const SALES_CHANNELS = [
  'Facebook Ad',
  'Organic',
  'WhatsApp',
  'Instagram',
  'Referral',
  'Wholesale',
  'Walk-in',
];

export const EXPENSE_CATEGORIES = [
  'Meta / FB Ads',
  'Courier Absorbed',
  'Labels & Stickers',
  'Packaging Tape / Misc',
  'Rider / Delivery Fuel',
  'Rent / Utilities',
  'Samples & Gifts',
  'Other',
];

export const ADJUSTMENT_REASONS = [
  'Sample / Tester',
  'Spillage / Waste',
  'Damaged / Broken',
  'QC Check',
  'Stock Correction',
];

export const FRAGRANCE_FAMILIES = [
  'Oud',
  'Smoky / Bakhur',
  'Woody',
  'Amber / Oriental',
  'Sweet / Gourmand',
  'Fresh / Citrus',
  'Floral',
  'Musk',
  'Spicy',
];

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

export function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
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

export function addDaysISO(dateStr, days) {
  const [y, m, d] = (dateStr || getTodayISO()).split('-').map(Number);
  const dt = new Date(y, m - 1, d + Number(days || 0));
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function daysBetweenISO(fromStr, toStr) {
  const [y1, m1, d1] = (fromStr || getTodayISO()).split('-').map(Number);
  const [y2, m2, d2] = (toStr || getTodayISO()).split('-').map(Number);
  const a = new Date(y1, m1 - 1, d1);
  const b = new Date(y2, m2 - 1, d2);
  return Math.round((b - a) / 86400000);
}

export function getMonthKey(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return getTodayISO().slice(0, 7);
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
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

export function isItemLowStock(item) {
  return (Number(item.stock) || 0) <= (Number(item.threshold) || 0);
}

export function isItemOutOfStock(item) {
  return (Number(item.stock) || 0) <= 0;
}

export function isOrderActive(order) {
  return !STOCK_INACTIVE_STATUSES.includes(order?.status || 'Delivered');
}

export function getOrderItems(order) {
  if (Array.isArray(order?.items) && order.items.length > 0) {
    return order.items;
  }
  return [
    {
      productId: order?.productId || '',
      productName: order?.productName || 'Product',
      quantity: Number(order?.quantity) || 1,
      unitPrice: Number(order?.unitPrice) || 0,
      unitCost: Number(order?.unitCost) || 0,
      deductFrom: 'raw',
    },
  ];
}

// Expand a product (single or bundle with nested products) into flat raw inventory BOM map
export function expandProductBom(product, productsMap, multiplier = 1, depth = 0) {
  const result = new Map();
  if (!product || depth > 4) return result;

  if (Array.isArray(product.bom)) {
    for (const line of product.bom) {
      if (!line.itemId) continue;
      const qty = round2((Number(line.quantity) || 0) * multiplier);
      if (qty > 0) result.set(line.itemId, round2((result.get(line.itemId) || 0) + qty));
    }
  }

  if (product.type === 'bundle' && Array.isArray(product.bundleItems)) {
    for (const sub of product.bundleItems) {
      const child = productsMap.get(sub.productId);
      if (!child) continue;
      const childMap = expandProductBom(
        child,
        productsMap,
        (Number(sub.quantity) || 1) * multiplier,
        depth + 1
      );
      for (const [k, v] of childMap.entries()) {
        result.set(k, round2((result.get(k) || 0) + v));
      }
    }
  }

  return result;
}

export function computeProductAutoCost(product, inventoryMap, productsMap = new Map()) {
  const flat = expandProductBom(product, productsMap, 1);
  let total = 0;
  for (const [itemId, qty] of flat.entries()) {
    const item = inventoryMap.get(itemId);
    if (!item) continue;
    total += (Number(item.costPerUnit) || 0) * qty;
  }
  return round2(total);
}

export function getEffectiveUnitCost(product, inventoryMap, productsMap = new Map()) {
  if (!product) return 0;
  if (product.costMode === 'manual') return round2(product.manualCost);
  const auto = computeProductAutoCost(product, inventoryMap, productsMap);
  return auto > 0 ? auto : round2(product.manualCost);
}

// Compute estimated days of stock left based on last 30 days of order deductions
export function estimateDaysLeftMap(inventory, orders) {
  const today = getTodayISO();
  const cutoff = addDaysISO(today, -30);
  const usage = new Map();

  for (const order of orders) {
    if (!isOrderActive(order)) continue;
    if ((order.orderDate || '') < cutoff) continue;
    if (Array.isArray(order.deductions)) {
      for (const d of order.deductions) {
        usage.set(d.itemId, (usage.get(d.itemId) || 0) + (Number(d.quantity) || 0));
      }
    }
  }

  const daysMap = new Map();
  for (const item of inventory) {
    const used30 = usage.get(item.id) || 0;
    if (used30 <= 0) {
      daysMap.set(item.id, null);
    } else {
      const dailyRate = used30 / 30;
      daysMap.set(item.id, Math.max(0, Math.round((Number(item.stock) || 0) / dailyRate)));
    }
  }
  return daysMap;
}

export function getStatusBadgeClass(status) {
  switch (status) {
    case 'Delivered':
      return 'badge-ok';
    case 'Shipped':
      return 'badge-blue';
    case 'Confirmed':
      return 'badge-gold';
    case 'Pending':
      return 'badge-low';
    case 'Returned':
    case 'Cancelled':
      return 'badge-critical';
    default:
      return 'badge-neutral';
  }
}

export function toWhatsAppUrl(phone, text = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  let intl = digits;
  if (digits.startsWith('01') && digits.length === 11) intl = `88${digits}`;
  else if (digits.startsWith('880')) intl = digits;
  const qs = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${intl}${qs}`;
}

export async function hashPIN(pin) {
  const data = new TextEncoder().encode(`arcanum-al-naqwa-salt:${pin}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Simple fallback if SubtleCrypto unavailable
  let h = 2166136261;
  for (let i = 0; i < data.length; i++) {
    h ^= data[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}
