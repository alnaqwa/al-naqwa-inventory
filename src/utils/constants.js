export const CATEGORIES = [
  'Attar Oils',
  'Perfume Oils',
  'Perfumes',
  'Fragrance Oils', // legacy compatibility
  'IPM',
  "Perfumer's Alcohol",
  'Perfume Bottles',
  'Attar Bottles',
  'Boxes',
  'Packets',
  'Custom/Other',
];

export const OIL_CATEGORIES = ['Attar Oils', 'Perfume Oils', 'Fragrance Oils'];
export const PERFUME_CATEGORIES = ['Perfumes'];
export const FRAGRANCE_LIQUID_CATEGORIES = ['Attar Oils', 'Perfume Oils', 'Perfumes', 'Fragrance Oils'];
export const BASE_MIX_CATEGORIES = ['IPM', "Perfumer's Alcohol"];

export const isOilCategory = (cat) => OIL_CATEGORIES.includes(cat);
export const isPerfumeCategory = (cat) => PERFUME_CATEGORIES.includes(cat);
export const isFragranceLiquidCategory = (cat) => FRAGRANCE_LIQUID_CATEGORIES.includes(cat);

export const FORMULA_PRESETS = [
  { key: 'attar_50_50', label: 'Attar Oil (50% / 50%)', kind: 'attar', oilPct: 50, otherPct: 50 },
  { key: 'perfume_25_75', label: 'Perfume (25% / 75%)', kind: 'perfume', oilPct: 25, otherPct: 75 },
  { key: 'extrait_30_70', label: 'Extrait (30% / 70%)', kind: 'perfume', oilPct: 30, otherPct: 70 },
  { key: 'pure_100', label: 'Pure Oil (100%)', kind: 'attar', oilPct: 100, otherPct: 0 },
];

export const CATEGORY_DEFAULTS = {
  'Attar Oils': { unit: 'ml', threshold: 150, hasGrade: true },
  'Perfume Oils': { unit: 'ml', threshold: 150, hasGrade: true },
  Perfumes: { unit: 'ml', threshold: 200, hasGrade: true },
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

/**
 * Return the base volume (ml) of a single product, reading explicit volumeMl or parsing name.
 */
export function getProductBaseVolumeMl(product, inventoryMap = new Map()) {
  if (!product) return 0;
  if (Number(product.volumeMl) > 0) return Number(product.volumeMl);
  const nameLower = String(product.name || '').toLowerCase();
  const m = nameLower.match(/(\d+(?:\.\d+)?)\s*ml\b/);
  if (m) return Number(m[1]) || 0;
  if (Array.isArray(product.bom)) {
    const liq = product.bom.find((l) => {
      const inv = inventoryMap.get(l.itemId);
      return inv && isFragranceLiquidCategory(inv.category);
    });
    if (liq) return Number(liq.quantity) || 0;
  }
  return 0;
}

/**
 * Calculate the exact oil + "other things" ml split and cost breakdown for a formula object
 * at any target volumeMl (e.g., 6ml attar at 50/50 -> 3ml raw oil + 3ml other; 500ml -> 250ml + 250ml;
 * perfume 500ml at 25/75 -> 125ml raw oil + 375ml other).
 */
export function computeFormulaBreakdown(formula, volumeMl, inventoryMap = new Map()) {
  const vol = Math.max(0, Number(volumeMl) || 0);
  const oilPct = Math.max(0, Number(formula?.oilPct) || 0);
  const oilItem = formula?.oilItemId ? inventoryMap.get(formula.oilItemId) : null;
  const oilCostPerMl = oilItem ? Number(oilItem.costPerUnit) || 0 : 0;
  const oilMl = round2((vol * oilPct) / 100);
  const oilCost = round2(oilMl * oilCostPerMl);

  const otherItems = Array.isArray(formula?.otherItems) ? formula.otherItems : [];
  const otherBreakdown = [];
  let otherTotalPct = 0;
  let otherTotalMl = 0;
  let otherTotalCost = 0;

  for (const row of otherItems) {
    const pct = Math.max(0, Number(row?.pct) || 0);
    if (pct <= 0) continue;
    const ml = round2((vol * pct) / 100);
    const inv = row?.itemId ? inventoryMap.get(row.itemId) : null;
    const costPerMl =
      row?.costPerMlOverride !== '' && row?.costPerMlOverride != null && !Number.isNaN(Number(row.costPerMlOverride))
        ? Math.max(0, Number(row.costPerMlOverride))
        : inv
        ? Number(inv.costPerUnit) || 0
        : 0;
    const cost = round2(ml * costPerMl);
    otherTotalPct = round2(otherTotalPct + pct);
    otherTotalMl = round2(otherTotalMl + ml);
    otherTotalCost = round2(otherTotalCost + cost);
    otherBreakdown.push({
      itemId: row?.itemId || '',
      name: inv?.name || row?.label || 'Other Mix',
      pct,
      ml,
      costPerMl,
      cost,
      tracked: Boolean(inv),
    });
  }

  // Optional fallback extra "other things" cost per ml (for untagged additives like distilled water/fixatives)
  const customOtherCostPerMl = Math.max(0, Number(formula?.customOtherCostPerMl) || 0);
  const totalPct = round2(oilPct + otherTotalPct);
  const remainingPct = Math.max(0, round2(100 - totalPct));
  const customOtherMl = round2((vol * remainingPct) / 100);
  const customOtherCost =
    customOtherCostPerMl > 0
      ? round2((otherBreakdown.length === 0 ? vol * ((100 - oilPct) / 100) : customOtherMl) * customOtherCostPerMl)
      : 0;
  if (customOtherCost > 0) {
    otherTotalCost = round2(otherTotalCost + customOtherCost);
  }

  const liquidCost = round2(oilCost + otherTotalCost);
  const liquidCostPerMl = vol > 0 ? round2(liquidCost / vol) : 0;

  return {
    volumeMl: vol,
    oilItemId: formula?.oilItemId || '',
    oilName: oilItem?.name || 'Raw Oil',
    oilPct,
    oilMl,
    oilCostPerMl,
    oilCost,
    otherBreakdown,
    otherTotalPct,
    otherTotalMl,
    otherTotalCost,
    customOtherCostPerMl,
    customOtherCost,
    totalPct,
    liquidCost,
    liquidCostPerMl,
  };
}

// Expand a product (single formula, legacy BOM, or bundle) into flat raw inventory deduction map.
// Supports options.customVolumeMl to dynamically scale oil & other ingredients in custom-ml orders.
export function expandProductBom(product, productsMap, multiplier = 1, depth = 0, options = {}) {
  const result = new Map();
  if (!product || depth > 4) return result;
  const inventoryMap = options.inventoryMap || new Map();
  const customVol = Number(options.customVolumeMl) || 0;

  if (product.type === 'single' && product.formula?.enabled) {
    const targetVol = customVol > 0 ? customVol : getProductBaseVolumeMl(product, inventoryMap) || 30;
    const fb = computeFormulaBreakdown(product.formula, targetVol, inventoryMap);
    if (fb.oilItemId && fb.oilMl > 0) {
      const q = round2(fb.oilMl * multiplier);
      result.set(fb.oilItemId, round2((result.get(fb.oilItemId) || 0) + q));
    }
    for (const o of fb.otherBreakdown) {
      if (o.itemId && o.ml > 0) {
        const q = round2(o.ml * multiplier);
        result.set(o.itemId, round2((result.get(o.itemId) || 0) + q));
      }
    }
    // Add fixed packaging items (bottles, boxes, packets) per unit sold — NOT scaled by ml
    if (Array.isArray(product.bom)) {
      for (const line of product.bom) {
        if (!line.itemId) continue;
        const qty = round2((Number(line.quantity) || 0) * multiplier);
        if (qty > 0) result.set(line.itemId, round2((result.get(line.itemId) || 0) + qty));
      }
    }
    return result;
  }

  // Legacy BOM mode (with smart proportional ml scaling when customVolumeMl is ordered)
  if (Array.isArray(product.bom)) {
    const baseVol = product.type === 'single' ? getProductBaseVolumeMl(product, inventoryMap) : 0;
    const scaleMl = customVol > 0 && baseVol > 0 ? customVol / baseVol : 1;
    for (const line of product.bom) {
      if (!line.itemId) continue;
      const inv = inventoryMap.get(line.itemId);
      const shouldScale = scaleMl !== 1 && inv && (inv.unit === 'ml' || isFragranceLiquidCategory(inv.category));
      const qty = round2((Number(line.quantity) || 0) * (shouldScale ? scaleMl : 1) * multiplier);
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
        depth + 1,
        { inventoryMap }
      );
      for (const [k, v] of childMap.entries()) {
        result.set(k, round2((result.get(k) || 0) + v));
      }
    }
  }

  return result;
}

export function computeProductAutoCost(product, inventoryMap, productsMap = new Map(), options = {}) {
  const opts = { ...options, inventoryMap };
  const flat = expandProductBom(product, productsMap, 1, 0, opts);
  let total = 0;
  for (const [itemId, qty] of flat.entries()) {
    const item = inventoryMap.get(itemId);
    if (!item) continue;
    total += (Number(item.costPerUnit) || 0) * qty;
  }
  // Include optional un-tracked custom "other things" cost per ml from formula
  if (product?.type === 'single' && product?.formula?.enabled) {
    const vol = Number(options.customVolumeMl) > 0
      ? Number(options.customVolumeMl)
      : getProductBaseVolumeMl(product, inventoryMap) || 30;
    const fb = computeFormulaBreakdown(product.formula, vol, inventoryMap);
    if (fb.customOtherCost > 0) total += fb.customOtherCost;
  } else if (product?.type === 'bundle' && Array.isArray(product.bundleItems)) {
    for (const sub of product.bundleItems) {
      const child = productsMap.get(sub.productId);
      if (child?.formula?.enabled) {
        const vol = getProductBaseVolumeMl(child, inventoryMap) || 30;
        const fb = computeFormulaBreakdown(child.formula, vol, inventoryMap);
        if (fb.customOtherCost > 0) total += fb.customOtherCost * (Number(sub.quantity) || 1);
      }
    }
  }
  return round2(total);
}

export function getEffectiveUnitCost(product, inventoryMap, productsMap = new Map(), options = {}) {
  if (!product) return 0;
  if (product.formula?.enabled) {
    return computeProductAutoCost(product, inventoryMap, productsMap, options);
  }
  if (product.costMode === 'manual') {
    const customVol = Number(options.customVolumeMl) || 0;
    const baseVol = getProductBaseVolumeMl(product, inventoryMap);
    if (customVol > 0 && baseVol > 0 && customVol !== baseVol) {
      return round2((Number(product.manualCost) || 0) * (customVol / baseVol));
    }
    return round2(product.manualCost);
  }
  const auto = computeProductAutoCost(product, inventoryMap, productsMap, options);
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
