import { getOrderItems, isFragranceLiquidCategory, isOrderActive } from './constants.js';

export const normPhone = (p) => String(p || '').replace(/\D/g, '');

export function getCustomerKey(phone, name = '') {
  const digits = normPhone(phone);
  if (digits) return `p:${digits}`;
  const cleanName = String(name || '').trim().toLowerCase();
  return cleanName ? `n:${cleanName}` : '';
}

/**
 * Determine a product's fragrance kind ('attar' | 'perfume' | 'other') and volume in ml.
 * Uses explicit product.productKind / product.volumeMl when present, with smart fallback
 * parsing from product name & linked inventory BOM so existing products work seamlessly.
 */
export function detectProductSpec(product, inventoryMap = new Map()) {
  if (!product) return { kind: 'other', volumeMl: 0 };

  const nameLower = String(product.name || '').toLowerCase();

  // 1. Volume detection (explicit field > name regex > BOM bottle/oil heuristic)
  let volumeMl = Number(product.volumeMl) || 0;
  if (volumeMl <= 0) {
    const mlMatch = nameLower.match(/(\d+(?:\.\d+)?)\s*ml\b/);
    if (mlMatch) {
      volumeMl = Number(mlMatch[1]) || 0;
    } else if (Array.isArray(product.bom) && product.bom.length > 0) {
      // Check if an attar/perfume bottle item carries an ml size in its name
      for (const line of product.bom) {
        const inv = inventoryMap.get(line.itemId);
        if (!inv) continue;
        if (inv.category === 'Attar Bottles' || inv.category === 'Perfume Bottles') {
          const bm = String(inv.name || '').toLowerCase().match(/(\d+(?:\.\d+)?)\s*ml\b/);
          if (bm) {
            volumeMl = Number(bm[1]) || 0;
            break;
          }
        }
      }
      // Fallback to fragrance oil/perfume ml amount in BOM
      if (volumeMl <= 0) {
        const oilLine = product.bom.find((line) => {
          const inv = inventoryMap.get(line.itemId);
          return inv && isFragranceLiquidCategory(inv.category);
        });
        if (oilLine) volumeMl = Number(oilLine.quantity) || 0;
      }
    }
  }

  // 2. Kind detection (explicit field > name keywords > BOM bottle category > size heuristic)
  let kind = product.productKind || '';
  if (kind !== 'attar' && kind !== 'perfume' && kind !== 'other') {
    if (/\b(attar|atar|roll[\s-]?on|itr|tola|oil|concentrate)\b/.test(nameLower)) {
      kind = 'attar';
    } else if (/\b(perfume|edp|edt|extrait|parfum|spray|mist|cologne|eau de)\b/.test(nameLower)) {
      kind = 'perfume';
    } else if (Array.isArray(product.bom) && product.bom.length > 0) {
      const hasAttarBottle = product.bom.some((l) => inventoryMap.get(l.itemId)?.category === 'Attar Bottles');
      const hasPerfumeBottle = product.bom.some((l) => inventoryMap.get(l.itemId)?.category === 'Perfume Bottles');
      if (hasAttarBottle && !hasPerfumeBottle) kind = 'attar';
      else if (hasPerfumeBottle) kind = 'perfume';
    }

    if (!kind) {
      if (volumeMl > 0 && volumeMl <= 12) kind = 'attar';
      else if (volumeMl >= 15) kind = 'perfume';
      else kind = 'other';
    }
  }

  return { kind, volumeMl: Math.max(0, Number(volumeMl) || 0) };
}

/**
 * Recursively expand a cart line (single product or bundle) into flat paid units
 * with detected fragrance kind and volume in ml.
 */
function expandLineToUnits(line, productsMap, inventoryMap, multiplier = 1, depth = 0) {
  const units = [];
  if (!line || depth > 4) return units;
  const qty = Math.max(0, Number(line.quantity) || 0) * multiplier;
  if (qty <= 0) return units;

  const product = productsMap.get(line.productId);
  if (product && product.type === 'bundle' && Array.isArray(product.bundleItems) && product.bundleItems.length > 0) {
    for (const sub of product.bundleItems) {
      units.push(...expandLineToUnits(sub, productsMap, inventoryMap, qty, depth + 1));
    }
    return units;
  }

  // Use product record if found, else fallback to line snapshot (keeps historical orders accurate even if product deleted)
  const target = product || { name: line.productName || '', productKind: line.productKind, volumeMl: line.volumeMl, bom: [] };
  const spec = detectProductSpec(target, inventoryMap);
  // Respect custom ordered ml on the order line when specified (e.g., 15ml ordered from a 30ml perfume product)
  const finalVolumeMl = Number(line.volumeMl) > 0 ? Number(line.volumeMl) : spec.volumeMl;
  units.push({
    name: product?.name || line.productName || 'Product',
    kind: line.productKind && line.productKind !== 'bundle' ? line.productKind : spec.kind,
    volumeMl: finalVolumeMl,
    quantity: qty,
  });
  return units;
}

/**
 * Calculate qualifying Pioneer Loyalty stamps earned by a SINGLE order.
 *
 * Rules:
 * - Attar 6ml or larger -> 1 stamp per bottle
 * - Perfume 30ml or larger -> 1 stamp per bottle
 * - Smaller attars bought together in the SAME order combine (e.g. 3ml + 3ml = 6ml -> 1 stamp)
 * - Smaller perfumes bought together in the SAME order combine (e.g. 15ml + 15ml = 30ml -> 1 stamp)
 * - Standalone small sizes (<6ml attar alone, <30ml perfume alone) earn 0 stamps
 *   and DO NOT wipe previous consecutive progress.
 * - Free loyalty gift lines earn 0 stamps and count as redemptions.
 */
export function calculateOrderStamps(orderOrLines, productsMap = new Map(), inventoryMap = new Map()) {
  const items = Array.isArray(orderOrLines) ? orderOrLines : getOrderItems(orderOrLines);

  let directAttarStamps = 0;
  let directPerfumeStamps = 0;
  let smallAttarMl = 0;
  let smallPerfumeMl = 0;
  let freeGiftsRedeemed = 0;
  const smallAttarParts = [];
  const smallPerfumeParts = [];
  const qualifyingParts = [];
  const nonQualifyingParts = [];

  for (const line of items) {
    const lineQty = Math.max(0, Number(line.quantity) || 0);
    if (lineQty <= 0) continue;

    if (line.isLoyaltyFree) {
      freeGiftsRedeemed += lineQty;
      continue;
    }

    const expanded = expandLineToUnits(line, productsMap, inventoryMap, 1, 0);
    for (const u of expanded) {
      if (u.kind === 'attar') {
        if (u.volumeMl >= 6) {
          directAttarStamps += u.quantity;
          qualifyingParts.push(`${u.quantity}× ${u.volumeMl}ml Attar (+${u.quantity})`);
        } else if (u.volumeMl > 0) {
          smallAttarMl += u.volumeMl * u.quantity;
          smallAttarParts.push(`${u.quantity}× ${u.volumeMl}ml`);
        } else {
          nonQualifyingParts.push(`${u.name} (unknown ml)`);
        }
      } else if (u.kind === 'perfume') {
        if (u.volumeMl >= 30) {
          directPerfumeStamps += u.quantity;
          qualifyingParts.push(`${u.quantity}× ${u.volumeMl}ml Perfume (+${u.quantity})`);
        } else if (u.volumeMl > 0) {
          smallPerfumeMl += u.volumeMl * u.quantity;
          smallPerfumeParts.push(`${u.quantity}× ${u.volumeMl}ml`);
        } else {
          nonQualifyingParts.push(`${u.name} (unknown ml)`);
        }
      } else {
        nonQualifyingParts.push(`${u.name}`);
      }
    }
  }

  const combinedAttarStamps = Math.floor(smallAttarMl / 6);
  const combinedPerfumeStamps = Math.floor(smallPerfumeMl / 30);

  if (combinedAttarStamps > 0) {
    qualifyingParts.push(`${smallAttarMl}ml combined Attar (+${combinedAttarStamps})`);
    const rem = Math.round((smallAttarMl - combinedAttarStamps * 6) * 100) / 100;
    if (rem > 0) nonQualifyingParts.push(`${rem}ml extra attar (needs 6ml)`);
  } else if (smallAttarMl > 0) {
    nonQualifyingParts.push(`${smallAttarParts.join(' + ')} Attar = ${smallAttarMl}ml (needs 6ml)`);
  }

  if (combinedPerfumeStamps > 0) {
    qualifyingParts.push(`${smallPerfumeMl}ml combined Perfume (+${combinedPerfumeStamps})`);
    const rem = Math.round((smallPerfumeMl - combinedPerfumeStamps * 30) * 100) / 100;
    if (rem > 0) nonQualifyingParts.push(`${rem}ml extra perfume (needs 30ml)`);
  } else if (smallPerfumeMl > 0) {
    nonQualifyingParts.push(`${smallPerfumeParts.join(' + ')} Perfume = ${smallPerfumeMl}ml (needs 30ml)`);
  }

  const stamps = directAttarStamps + directPerfumeStamps + combinedAttarStamps + combinedPerfumeStamps;

  return {
    stamps,
    directAttarStamps,
    directPerfumeStamps,
    combinedAttarStamps,
    combinedPerfumeStamps,
    smallAttarMl,
    smallPerfumeMl,
    freeGiftsRedeemed,
    qualifyingParts,
    nonQualifyingParts,
  };
}

/**
 * Chronologically replay all active (non-cancelled/returned) orders for every customer.
 * Computing dynamically from orders guarantees 100% exact rollback whenever an order is
 * cancelled, returned, deleted, restored, or edited.
 */
export function buildCustomerDirectory({
  customers = [],
  orders = [],
  products = [],
  inventory = [],
  loyaltyOrdersRequired = 5,
}) {
  const req = Math.max(1, Number(loyaltyOrdersRequired) || 5);
  const productsMap = new Map(products.map((p) => [p.id, p]));
  const inventoryMap = new Map(inventory.map((i) => [i.id, i]));
  const map = new Map();

  const ensureEntry = (key, seed = {}) => {
    if (!map.has(key)) {
      map.set(key, {
        key,
        id: seed.id || null,
        name: seed.name || 'Customer',
        phone: seed.phone || '',
        hasLoyaltyCard: Boolean(seed.hasLoyaltyCard || seed.isPioneer),
        isPioneer: Boolean(seed.isPioneer || seed.hasLoyaltyCard),
        cardNumber: seed.cardNumber || '',
        startingStamps: Math.max(0, Math.round(Number(seed.startingStamps) || 0)),
        notes: seed.notes || '',
        isDemo: Boolean(seed.isDemo),
        joinedDate: seed.joinedDate || '',
        // Computed replay fields
        orderCount: 0,
        cancelledOrderCount: 0,
        totalUnits: 0,
        totalSpent: 0,
        firstOrderDate: '',
        lastOrderDate: '',
        productCounts: {},
        currentStamps: Math.max(0, Math.round(Number(seed.startingStamps) || 0)),
        earnedTotalStamps: Math.max(0, Math.round(Number(seed.startingStamps) || 0)),
        validRedemptions: 0,
        unauthorizedRedemptions: 0,
        freeGiftsGiven: 0,
        freeGiftsCost: 0,
        auditIssues: [],
        history: [],
      });
    }
    return map.get(key);
  };

  for (const c of customers) {
    const key = getCustomerKey(c.phone, c.name) || `id:${c.id}`;
    ensureEntry(key, c);
  }

  // Sort orders chronologically (oldest -> newest) so redemption & auto-reset replay accurately
  const sortedOrders = [...orders].sort((a, b) => {
    const dCmp = (a.orderDate || '').localeCompare(b.orderDate || '');
    if (dCmp !== 0) return dCmp;
    const cCmp = (a.createdAt || '').localeCompare(b.createdAt || '');
    if (cCmp !== 0) return cCmp;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });

  for (const o of sortedOrders) {
    const key = getCustomerKey(o.phone, o.customerName);
    if (!key) continue;

    const entry = ensureEntry(key, { name: o.customerName, phone: o.phone || '' });
    if (!entry.name && o.customerName) entry.name = o.customerName;
    if (!entry.phone && o.phone) entry.phone = o.phone;

    if (!isOrderActive(o)) {
      entry.cancelledOrderCount += 1;
      entry.history.push({
        orderId: o.id,
        date: o.orderDate || '',
        status: o.status || 'Cancelled',
        inactive: true,
        stampsAdded: 0,
        stampsAfter: entry.currentStamps,
        freeGiftsRedeemed: 0,
        wasValidRedemption: true,
        qualifyingParts: [],
        nonQualifyingParts: [`Order ${o.status || 'Cancelled'} — not counted`],
        totalRevenue: Number(o.totalRevenue) || 0,
      });
      continue;
    }

    entry.orderCount += 1;
    entry.totalUnits += Number(o.quantity) || 0;
    entry.totalSpent += Number(o.totalRevenue) || 0;
    if (!entry.firstOrderDate || (o.orderDate && o.orderDate < entry.firstOrderDate)) {
      entry.firstOrderDate = o.orderDate || '';
    }
    if (!entry.lastOrderDate || (o.orderDate && o.orderDate > entry.lastOrderDate)) {
      entry.lastOrderDate = o.orderDate || '';
    }

    for (const item of getOrderItems(o)) {
      const pname = item.productName || 'Product';
      entry.productCounts[pname] = (entry.productCounts[pname] || 0) + (Number(item.quantity) || 0);
    }

    const stampInfo = calculateOrderStamps(o, productsMap, inventoryMap);
    const stampsBefore = entry.currentStamps;

    // Add earned stamps first (so e.g. buying the 5th bottle + claiming gift on same order resets properly)
    entry.currentStamps += stampInfo.stamps;
    entry.earnedTotalStamps += stampInfo.stamps;

    let wasValidRedemption = true;
    if (stampInfo.freeGiftsRedeemed > 0) {
      entry.freeGiftsGiven += stampInfo.freeGiftsRedeemed;
      entry.freeGiftsCost += Number(o.loyaltyCost) || 0;

      for (let k = 0; k < stampInfo.freeGiftsRedeemed; k++) {
        if (entry.hasLoyaltyCard && entry.currentStamps >= req) {
          entry.validRedemptions += 1;
          entry.currentStamps -= req;
        } else {
          wasValidRedemption = false;
          entry.unauthorizedRedemptions += 1;
          entry.currentStamps = Math.max(0, entry.currentStamps - req);
          entry.auditIssues.push({
            orderId: o.id,
            date: o.orderDate || '',
            reason: !entry.hasLoyaltyCard
              ? 'Free gift given to non-Pioneer customer'
              : `Free gift redeemed with only ${stampsBefore + stampInfo.stamps} stamp(s) (needed ${req})`,
          });
        }
      }
    }

    entry.history.push({
      orderId: o.id,
      date: o.orderDate || '',
      status: o.status || 'Delivered',
      inactive: false,
      stampsBefore,
      stampsAdded: stampInfo.stamps,
      stampsAfter: entry.currentStamps,
      freeGiftsRedeemed: stampInfo.freeGiftsRedeemed,
      wasValidRedemption,
      qualifyingParts: stampInfo.qualifyingParts,
      nonQualifyingParts: stampInfo.nonQualifyingParts,
      loyaltyCost: Number(o.loyaltyCost) || 0,
      totalRevenue: Number(o.totalRevenue) || 0,
      itemsSummary: getOrderItems(o)
        .map((i) => `${i.quantity}× ${i.productName}${i.isLoyaltyFree ? ' (FREE)' : ''}`)
        .join(', '),
    });
  }

  return Array.from(map.values())
    .map((entry) => {
      const eligibleRewards = entry.hasLoyaltyCard ? Math.floor(entry.currentStamps / req) : 0;
      const isEligible = eligibleRewards > 0;
      const progress = entry.hasLoyaltyCard ? (isEligible ? req : entry.currentStamps % req) : 0;
      const neededForNext = entry.hasLoyaltyCard
        ? isEligible
          ? 0
          : Math.max(0, req - entry.currentStamps)
        : req;
      const extraStamps = entry.hasLoyaltyCard && isEligible ? entry.currentStamps - eligibleRewards * req : 0;
      const favoriteProducts = Object.entries(entry.productCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([name, qty]) => ({ name, qty }));

      return {
        ...entry,
        req,
        eligibleRewards,
        isEligible,
        progress,
        extraStamps,
        neededForNext,
        isRepeatCustomer: entry.orderCount >= 2,
        favoriteProducts,
        hasAuditIssue: entry.unauthorizedRedemptions > 0,
        history: [...entry.history].reverse(), // newest first for UI display
      };
    })
    .sort(
      (a, b) =>
        b.eligibleRewards - a.eligibleRewards ||
        Number(b.hasLoyaltyCard) - Number(a.hasLoyaltyCard) ||
        b.orderCount - a.orderCount ||
        b.totalSpent - a.totalSpent
    );
}

/**
 * Helper to look up a single customer's computed Pioneer loyalty state by phone or name.
 */
export function getCustomerLoyaltyState({
  phone,
  name,
  customers = [],
  orders = [],
  products = [],
  inventory = [],
  loyaltyOrdersRequired = 5,
  excludeOrderId = null,
}) {
  const key = getCustomerKey(phone, name);
  if (!key) return null;
  const filteredOrders = excludeOrderId ? orders.filter((o) => o.id !== excludeOrderId) : orders;
  const dir = buildCustomerDirectory({
    customers,
    orders: filteredOrders,
    products,
    inventory,
    loyaltyOrdersRequired,
  });
  return dir.find((c) => c.key === key) || null;
}
