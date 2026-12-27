import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Gift,
  Minus,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { Modal } from './Modal';
import {
  COURIERS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  STOCK_INACTIVE_STATUSES,
  computeFormulaBreakdown,
  expandProductBom,
  formatBDT,
  formatQty,
  getEffectiveUnitCost,
  getOrderItems,
  getProductBaseVolumeMl,
  getTodayISO,
  round2,
} from '../utils/constants';
import {
  buildCustomerDirectory,
  calculateOrderStamps,
  detectProductSpec,
  normPhone,
} from '../utils/loyalty';

const ATTAR_ML_PRESETS = [3, 6];
const PERFUME_ML_PRESETS = [15, 30];

export function OrderModal({
  open,
  order,
  prefillCustomer,
  products,
  inventory,
  orders = [],
  customers = [],
  defaultProductId,
  defaultDeliveryCharge = 100,
  loyaltyOrdersRequired = 5,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(order?.id);
  const inventoryMap = useMemo(() => new Map(inventory.map((i) => [i.id, i])), [inventory]);
  const productsMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const makeDefaultLine = (pid) => {
    const p = productsMap.get(pid) || products[0];
    if (!p) return { productId: '', orderType: 'attar', quantity: 1, volumeMl: '', unitPrice: 0, deductFrom: 'raw', isLoyaltyFree: false };
    const spec = detectProductSpec(p, inventoryMap);
    const kind = spec.kind === 'perfume' ? 'perfume' : 'attar';
    const baseMl = p.type === 'single' ? getProductBaseVolumeMl(p, inventoryMap) || (kind === 'perfume' ? 30 : 6) : 0;
    return {
      productId: p.id,
      orderType: kind,
      quantity: 1,
      volumeMl: baseMl > 0 ? String(baseMl) : '',
      unitPrice: Number(p.sellingPrice) || 0,
      deductFrom: 'raw',
      isLoyaltyFree: false,
    };
  };

  const [customerName, setCustomerName] = useState(order?.customerName || prefillCustomer?.name || '');
  const [phone, setPhone] = useState(order?.phone || prefillCustomer?.phone || '');
  const [orderDate, setOrderDate] = useState(order?.orderDate || getTodayISO());
  const [lines, setLines] = useState(() => {
    if (order) {
      return getOrderItems(order).map((it) => {
        const prod = productsMap.get(it.productId);
        const spec = prod ? detectProductSpec(prod, inventoryMap) : { kind: it.productKind || 'attar', volumeMl: 0 };
        const kind = it.productKind === 'perfume' ? 'perfume' : it.productKind === 'attar' ? 'attar' : spec.kind === 'perfume' ? 'perfume' : 'attar';
        const fallbackMl = prod?.type === 'single' ? getProductBaseVolumeMl(prod, inventoryMap) || (kind === 'perfume' ? 30 : 6) : 0;
        const mlVal = Number(it.volumeMl) > 0 ? Number(it.volumeMl) : fallbackMl;
        return {
          productId: it.productId,
          orderType: kind,
          quantity: Number(it.quantity) || 1,
          volumeMl: mlVal > 0 ? String(mlVal) : '',
          unitPrice: Number(it.unitPrice) || 0,
          deductFrom: it.deductFrom || 'raw',
          isLoyaltyFree: Boolean(it.isLoyaltyFree),
        };
      });
    }
    return [makeDefaultLine(defaultProductId || products[0]?.id)];
  });
  const [discount, setDiscount] = useState(order ? String(order.discount ?? 0) : '0');
  const [deliveryCharge, setDeliveryCharge] = useState(
    order ? String(order.deliveryCharge ?? 0) : String(defaultDeliveryCharge ?? 0)
  );
  const [status, setStatus] = useState(order?.status || 'Confirmed');
  const [paymentMethod, setPaymentMethod] = useState(order?.paymentMethod || 'COD');
  const [advancePaid, setAdvancePaid] = useState(order ? String(order.advancePaid ?? '') : '');
  const [courier, setCourier] = useState(order?.courier || 'Steadfast');
  const [trackingId, setTrackingId] = useState(order?.trackingId || '');
  const [campaign, setCampaign] = useState(order?.campaign || '');
  const [allowShortageOverride, setAllowShortageOverride] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [error, setError] = useState('');

  // Build searchable directory of past repeat customers + Pioneer card members
  const customerDirectory = useMemo(() => {
    const baseOrders = isEditing ? orders.filter((o) => o.id !== order.id) : orders;
    return buildCustomerDirectory({
      customers,
      orders: baseOrders,
      products,
      inventory,
      loyaltyOrdersRequired,
    });
  }, [customers, orders, products, inventory, loyaltyOrdersRequired, isEditing, order]);

  const matchingCustomers = useMemo(() => {
    if (!showSuggestions) return [];
    const q = (phone || customerName).trim().toLowerCase();
    const qd = normPhone(phone);
    if (!q && !qd) return [];
    return customerDirectory
      .filter((c) => {
        if (qd && normPhone(c.phone).includes(qd)) return true;
        if (q && (c.name || '').toLowerCase().includes(q)) return true;
        return false;
      })
      .slice(0, 4);
  }, [customerDirectory, phone, customerName, showSuggestions]);

  const matchedCustomer = useMemo(() => {
    const qd = normPhone(phone);
    if (!qd) return null;
    return customerDirectory.find((c) => normPhone(c.phone) === qd) || null;
  }, [customerDirectory, phone]);

  const updateLine = (idx, patch) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
    setError('');
  };

  const selectLineProduct = (idx, pid) => {
    const p = productsMap.get(pid);
    if (!p) return;
    const spec = detectProductSpec(p, inventoryMap);
    const kind = spec.kind === 'perfume' ? 'perfume' : 'attar';
    const baseMl = p.type === 'single' ? getProductBaseVolumeMl(p, inventoryMap) || (kind === 'perfume' ? 30 : 6) : 0;
    updateLine(idx, {
      productId: pid,
      orderType: kind,
      volumeMl: baseMl > 0 ? String(baseMl) : '',
      unitPrice: Number(p.sellingPrice) || 0,
      isLoyaltyFree: false,
      deductFrom: 'raw',
    });
  };

  // Helper: auto-adjust selling price proportionally whenever user switches Attar/Perfume or ml size
  const computeScaledPrice = (product, nextMl) => {
    if (!product) return 0;
    const baseMl = getProductBaseVolumeMl(product, inventoryMap);
    const basePrice = Number(product.sellingPrice) || 0;
    if (baseMl > 0 && nextMl > 0) {
      return Math.round(basePrice * (nextMl / baseMl));
    }
    return basePrice;
  };

  const getCleanFragranceBase = (name) =>
    String(name || '')
      .replace(/\s*\d+(\.\d+)?\s*ml\b/i, '')
      .replace(/\s*(attar|perfume|edp|edt|extrait|roll[\s-]?on)\b/gi, '')
      .trim()
      .toLowerCase();

  const selectLineOrderType = (idx, nextType) => {
    const line = lines[idx];
    const p = productsMap.get(line?.productId);
    const nextMl = nextType === 'perfume' ? 30 : 6;

    // Auto-switch to matching sibling product (e.g. Baccarat Rouge 6ml Attar <-> Baccarat Rouge 30ml Perfume)
    if (p) {
      const base = getCleanFragranceBase(p.name);
      const sibling = products.find((cand) => {
        if (cand.type !== 'single' || cand.id === p.id) return false;
        const candSpec = detectProductSpec(cand, inventoryMap);
        return candSpec.kind === nextType && getCleanFragranceBase(cand.name) === base;
      });
      if (sibling) {
        const sibMl = getProductBaseVolumeMl(sibling, inventoryMap) || nextMl;
        updateLine(idx, {
          productId: sibling.id,
          orderType: nextType,
          volumeMl: String(sibMl),
          unitPrice: line.isLoyaltyFree ? 0 : Number(sibling.sellingPrice) || 0,
          deductFrom: 'raw',
        });
        return;
      }
    }

    const patch = { orderType: nextType, volumeMl: String(nextMl) };
    if (p && !line.isLoyaltyFree) {
      patch.unitPrice = computeScaledPrice(p, nextMl);
    }
    updateLine(idx, patch);
  };

  const selectLineMl = (idx, nextMlStr) => {
    const line = lines[idx];
    const p = productsMap.get(line?.productId);
    const nextMl = Math.max(0, Number(nextMlStr) || 0);
    const patch = { volumeMl: nextMlStr };
    if (p && !line.isLoyaltyFree && nextMl > 0) {
      patch.unitPrice = computeScaledPrice(p, nextMl);
    }
    updateLine(idx, patch);
  };

  // Compute financials (respecting Attar/Perfume type, custom ordered ml & product making formula/mix!)
  const enrichedLines = useMemo(() => {
    return lines
      .map((l) => {
        const p = productsMap.get(l.productId);
        if (!p) return null;
        const qty = Math.max(0, Number(l.quantity) || 0);
        const baseMl = p.type === 'single' ? getProductBaseVolumeMl(p, inventoryMap) : 0;
        const orderedMl = p.type === 'single' ? Math.max(0, Number(l.volumeMl) || baseMl) : 0;
        const unitCost = getEffectiveUnitCost(p, inventoryMap, productsMap, { customVolumeMl: orderedMl });
        const unitPrice = l.isLoyaltyFree ? 0 : Math.max(0, Number(l.unitPrice) || 0);
        const lineType = p.type === 'bundle' ? 'bundle' : (l.orderType || detectProductSpec(p, inventoryMap).kind || 'attar');
        const isCustomMl = p.type === 'single' && orderedMl > 0 && baseMl > 0 && orderedMl !== baseMl;
        const cleanBaseName = p.name.replace(/\s*\d+(\.\d+)?\s*ml\b/i, '').replace(/\s*(attar|perfume)\b/gi, '').trim() || p.name;
        const displayName =
          p.type === 'single' && orderedMl > 0
            ? `${cleanBaseName} — ${orderedMl}ml ${lineType === 'perfume' ? 'Perfume' : 'Attar'}`
            : p.name;
        const formulaBreakdown =
          p.type === 'single' && p.formula?.enabled && orderedMl > 0
            ? computeFormulaBreakdown(p.formula, orderedMl, inventoryMap)
            : null;
        // Also inspect liquid mix stock cost per ml if deducting directly from a Mix item in BOM
        let mixInfo = null;
        if (!formulaBreakdown && p.type === 'single' && orderedMl > 0 && Array.isArray(p.bom)) {
          const liqLine = p.bom.find((bl) => {
            const inv = inventoryMap.get(bl.itemId);
            return inv && inv.unit === 'ml';
          });
          if (liqLine) {
            const inv = inventoryMap.get(liqLine.itemId);
            const cpm = Number(inv?.costPerUnit) || 0;
            mixInfo = {
              name: inv?.name || 'Mix',
              volumeMl: orderedMl,
              costPerMl: cpm,
              liquidCost: round2(cpm * orderedMl),
            };
          }
        }
        return {
          productId: p.id,
          productName: displayName,
          productKind: lineType,
          volumeMl: p.type === 'bundle' ? 0 : orderedMl,
          baseVolumeMl: baseMl,
          isCustomMl,
          quantity: qty,
          unitPrice,
          unitCost,
          deductFrom: l.deductFrom || 'raw',
          isLoyaltyFree: Boolean(l.isLoyaltyFree),
          readyAvailable: Number(p.readyStock) || 0,
          formulaBreakdown,
          mixInfo,
        };
      })
      .filter(Boolean);
  }, [lines, productsMap, inventoryMap]);

  const orderStampInfo = useMemo(
    () => calculateOrderStamps(enrichedLines, productsMap, inventoryMap),
    [enrichedLines, productsMap, inventoryMap]
  );

  const reqStamps = Math.max(1, Number(loyaltyOrdersRequired) || 5);
  const stampsBefore = matchedCustomer?.hasLoyaltyCard ? matchedCustomer.currentStamps : 0;
  const stampsWithOrder = stampsBefore + (STOCK_INACTIVE_STATUSES.includes(status) ? 0 : orderStampInfo.stamps);
  const freeQtyInCart = orderStampInfo.freeGiftsRedeemed;
  const isRedemptionValid =
    matchedCustomer?.hasLoyaltyCard && stampsWithOrder >= freeQtyInCart * reqStamps;
  const stampsAfterOrder = Math.max(0, stampsWithOrder - freeQtyInCart * reqStamps);
  const willBecomeEligible =
    matchedCustomer?.hasLoyaltyCard &&
    !STOCK_INACTIVE_STATUSES.includes(status) &&
    Math.floor(stampsAfterOrder / reqStamps) > Math.floor(stampsBefore / reqStamps);

  const subtotal = round2(enrichedLines.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
  const totalQty = enrichedLines.reduce((s, l) => s + l.quantity, 0);
  const discountNum = Math.max(0, Number(discount) || 0);
  const deliveryNum = Math.max(0, Number(deliveryCharge) || 0);
  const totalRevenue = round2(Math.max(0, subtotal - discountNum + deliveryNum));
  const totalCost = round2(enrichedLines.reduce((s, l) => s + l.unitCost * l.quantity, 0));
  const loyaltyCost = round2(
    enrichedLines.filter((l) => l.isLoyaltyFree).reduce((s, l) => s + l.unitCost * l.quantity, 0)
  );
  const netProfit = round2(totalRevenue - totalCost);
  const advanceNum =
    advancePaid === ''
      ? paymentMethod === 'COD'
        ? 0
        : totalRevenue
      : Math.max(0, Number(advancePaid) || 0);
  const dueAmount = round2(Math.max(0, totalRevenue - advanceNum));

  // Restore preview map if editing an active order that applied stock
  const restoredInvMap = useMemo(() => {
    const map = new Map(inventory.map((i) => [i.id, Number(i.stock) || 0]));
    if (isEditing && order?.stockApplied && Array.isArray(order.deductions)) {
      for (const d of order.deductions) {
        if (map.has(d.itemId)) map.set(d.itemId, round2(map.get(d.itemId) + (Number(d.quantity) || 0)));
      }
    }
    return map;
  }, [inventory, isEditing, order]);

  const restoredReadyMap = useMemo(() => {
    const map = new Map(products.map((p) => [p.id, Number(p.readyStock) || 0]));
    if (isEditing && order?.stockApplied && Array.isArray(order.readyDeductions)) {
      for (const rd of order.readyDeductions) {
        if (map.has(rd.productId)) map.set(rd.productId, map.get(rd.productId) + (Number(rd.quantity) || 0));
      }
    }
    return map;
  }, [products, isEditing, order]);

  const willDeductStock = !STOCK_INACTIVE_STATUSES.includes(status);

  const { rawPreview, readyShortages } = useMemo(() => {
    const neededRaw = new Map();
    const neededReady = new Map();

    if (willDeductStock) {
      for (const line of enrichedLines) {
        if (line.quantity <= 0) continue;
        if (line.deductFrom === 'ready') {
          neededReady.set(line.productId, (neededReady.get(line.productId) || 0) + line.quantity);
        } else {
          const p = productsMap.get(line.productId);
          const flat = expandProductBom(p, productsMap, line.quantity, 0, {
            inventoryMap,
            customVolumeMl: line.volumeMl,
          });
          for (const [itemId, qty] of flat.entries()) {
            neededRaw.set(itemId, round2((neededRaw.get(itemId) || 0) + qty));
          }
        }
      }
    }

    const rPreview = Array.from(neededRaw.entries())
      .map(([itemId, needed]) => {
        const inv = inventoryMap.get(itemId);
        if (!inv) return null;
        const available = restoredInvMap.get(itemId) ?? 0;
        const remaining = round2(available - needed);
        return {
          itemId,
          itemName: inv.name,
          unit: inv.unit,
          available,
          needed,
          remaining,
          insufficient: remaining < 0,
          willBeLow: remaining >= 0 && remaining <= (Number(inv.threshold) || 0),
        };
      })
      .filter(Boolean);

    const rdShort = Array.from(neededReady.entries())
      .map(([pid, qty]) => {
        const p = productsMap.get(pid);
        const avail = restoredReadyMap.get(pid) ?? 0;
        return qty > avail ? { productId: pid, name: p?.name || 'Product', avail, qty } : null;
      })
      .filter(Boolean);

    return { rawPreview: rPreview, readyShortages: rdShort };
  }, [willDeductStock, enrichedLines, productsMap, inventoryMap, restoredInvMap, restoredReadyMap]);

  const rawShortages = rawPreview.filter((d) => d.insufficient);
  const hasShortage = rawShortages.length > 0 || readyShortages.length > 0;
  const newlyLow = rawPreview.filter((d) => d.willBeLow);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!customerName.trim()) return setError('Please enter the customer name.');
    if (enrichedLines.length === 0 || totalQty <= 0) return setError('Add at least 1 product with quantity ≥ 1.');
    if (hasShortage && !allowShortageOverride) {
      return setError('Insufficient stock for one or more items. Reduce quantity, restock, or switch deduction source.');
    }

    const readyDeductions = willDeductStock
      ? enrichedLines
          .filter((l) => l.deductFrom === 'ready' && l.quantity > 0)
          .map((l) => ({ productId: l.productId, productName: l.productName, quantity: l.quantity }))
      : [];

    const deductions = willDeductStock
      ? rawPreview.map((d) => ({ itemId: d.itemId, itemName: d.itemName, quantity: d.needed, unit: d.unit }))
      : [];

    const primary = enrichedLines[0];
    const summaryName =
      enrichedLines.length === 1 ? primary.productName : `${primary.productName} +${enrichedLines.length - 1} more`;

    onSave({
      id: order?.id,
      customerName: customerName.trim(),
      phone: phone.trim(),
      orderDate: orderDate || getTodayISO(),
      items: enrichedLines.map(({ formulaBreakdown: _fb, mixInfo: _mi, readyAvailable: _ra, ...rest }) => rest),
      productId: primary.productId,
      productName: summaryName,
      quantity: totalQty,
      unitPrice: primary.unitPrice,
      unitCost: totalQty > 0 ? round2(totalCost / totalQty) : 0,
      subtotal,
      discount: discountNum,
      deliveryCharge: deliveryNum,
      totalRevenue,
      totalCost,
      loyaltyCost,
      netProfit,
      status,
      paymentMethod,
      advancePaid: advanceNum,
      dueAmount,
      courier,
      trackingId: trackingId.trim(),
      campaign: campaign.trim(),
      deductions,
      readyDeductions,
      stockApplied: willDeductStock,
      redeemedRewardsCount: enrichedLines.filter((l) => l.isLoyaltyFree).reduce((s, l) => s + l.quantity, 0),
      loyaltyStampsEarned: willDeductStock ? orderStampInfo.stamps : 0,
      loyaltyRedemptionValid: freeQtyInCart > 0 ? Boolean(isRedemptionValid) : null,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Order' : 'Log New Order'}
      subtitle="Multi-item cart · Auto-deducts oils/bundles & tracks COD/loyalty"
      maxWidth={640}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button
            type="submit"
            form="order-form"
            className="btn btn-primary"
            disabled={enrichedLines.length === 0 || totalQty <= 0 || (hasShortage && !allowShortageOverride)}
          >
            {isEditing ? 'Update Order' : `Confirm · ${formatBDT(totalRevenue)}`}
          </button>
        </>
      }
    >
      <form id="order-form" className="form-stack" onSubmit={handleSubmit}>
        {error && (
          <div className="callout callout-error">
            <AlertTriangle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {/* Customer with repeat buyer autocomplete */}
        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="ord-phone">
              Phone Number
              {matchedCustomer && (
                <span className="badge badge-gold" style={{ fontSize: 10, padding: '1px 6px' }}>
                  <UserCheck size={10} /> {matchedCustomer.orderCount} past
                </span>
              )}
            </label>
            <input
              id="ord-phone"
              className="input"
              type="tel"
              placeholder="017XX-XXXXXX"
              value={phone}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => { setPhone(e.target.value); setShowSuggestions(true); }}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ord-customer">Customer Name</label>
            <input
              id="ord-customer"
              className="input"
              type="text"
              placeholder="e.g. Tariq Hasan"
              value={customerName}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => { setCustomerName(e.target.value); setShowSuggestions(true); }}
              required
            />
          </div>
        </div>

        {matchingCustomers.length > 0 && !matchedCustomer && (
          <div className="suggest-list">
            {matchingCustomers.map((c, idx) => (
              <button
                key={idx}
                type="button"
                className="suggest-item"
                onClick={() => {
                  setCustomerName(c.name);
                  setPhone(c.phone);
                  setShowSuggestions(false);
                }}
              >
                <span>
                  <strong>{c.name}</strong> · <span className="num" style={{ color: 'var(--text-secondary)' }}>{c.phone}</span>
                </span>
                <span className="badge badge-neutral">
                  {c.hasLoyaltyCard ? `Card ${c.cardNumber || ''}` : `${c.orderCount} orders`}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Pioneer Loyalty Live Preview Banner */}
        {matchedCustomer?.hasLoyaltyCard && (
          <div className={`callout ${freeQtyInCart > 0 && !isRedemptionValid ? 'callout-warn' : matchedCustomer.isEligible || willBecomeEligible ? 'callout-gold' : 'callout-ok'}`} style={{ flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, width: '100%' }}>
              <Gift size={16} style={{ flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <strong>Pioneer Card {matchedCustomer.cardNumber || 'Member'}</strong>
                {matchedCustomer.isEligible && freeQtyInCart === 0 ? (
                  <> — <strong>Eligible ×{matchedCustomer.eligibleRewards} FREE gift!</strong> Check “Free Loyalty Gift” on any item below.</>
                ) : freeQtyInCart > 0 && !isRedemptionValid ? (
                  <> — <strong>Not eligible yet!</strong> Only {stampsWithOrder}/{reqStamps} stamps (needs {Math.max(0, freeQtyInCart * reqStamps - stampsWithOrder)} more). Free gift will be flagged for review.</>
                ) : freeQtyInCart > 0 && isRedemptionValid ? (
                  <> — <strong>Valid free gift!</strong> Card goal auto-resets: {stampsBefore} → <strong>{stampsAfterOrder}/{reqStamps}</strong> stamps.</>
                ) : willBecomeEligible ? (
                  <> — This order unlocks a <strong>FREE perfume/attar</strong>! ({stampsBefore} → <strong>{stampsAfterOrder}/{reqStamps}</strong> stamps)</>
                ) : (
                  <> — <span className="num">{stampsBefore}/{reqStamps}</span> stamps now · after this order: <strong className="num">{stampsAfterOrder}/{reqStamps}</strong> ({Math.max(0, reqStamps - stampsAfterOrder)} more needed)</>
                )}
              </div>
            </div>
            {!STOCK_INACTIVE_STATUSES.includes(status) && (orderStampInfo.qualifyingParts.length > 0 || orderStampInfo.nonQualifyingParts.length > 0) && (
              <div style={{ fontSize: 11.5, opacity: 0.9, paddingLeft: 23 }}>
                {orderStampInfo.qualifyingParts.length > 0 && (
                  <span>Counts: <strong>{orderStampInfo.qualifyingParts.join(', ')}</strong>. </span>
                )}
                {orderStampInfo.nonQualifyingParts.length > 0 && (
                  <span>Not counted (progress kept): {orderStampInfo.nonQualifyingParts.join(', ')}.</span>
                )}
              </div>
            )}
          </div>
        )}

        {!matchedCustomer?.hasLoyaltyCard && freeQtyInCart > 0 && (
          <div className="callout callout-warn">
            <AlertTriangle size={15} style={{ flexShrink: 0 }} />
            <span>
              <strong>Not a Pioneer Member:</strong> “Free Loyalty Gift” is checked, but this customer has no saved Pioneer Card. The cost will still balance in P&amp;L and be flagged for review.
            </span>
          </div>
        )}

        {/* Order Date (wholesale removed) */}
        <div className="field">
          <label className="field-label" htmlFor="ord-date">Order Date</label>
          <input id="ord-date" className="input" type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} required />
        </div>

        {/* Multi-Item Cart with Customizable ml */}
        <div className="field">
          <div className="field-label">
            <span>Order Items (Cart)</span>
            <button
              type="button"
              className="btn btn-gold-outline btn-xs"
              onClick={() => setLines((prev) => [...prev, makeDefaultLine(products[0]?.id)])}
              disabled={products.length === 0}
            >
              <Plus size={13} /> Add Item
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {lines.map((line, idx) => {
              const p = productsMap.get(line.productId);
              const readyAvail = p ? restoredReadyMap.get(p.id) ?? 0 : 0;
              const enr = enrichedLines[idx];
              const baseMl = p?.type === 'single' ? getProductBaseVolumeMl(p, inventoryMap) : 0;
              const lineOrderType = line.orderType || (enr?.productKind === 'perfume' ? 'perfume' : 'attar');
              const sizePresets = lineOrderType === 'perfume' ? PERFUME_ML_PRESETS : ATTAR_ML_PRESETS;
              return (
                <div className="cart-item-card" key={idx}>
                  <div className="cart-item-top">
                    <select
                      className="select-control"
                      value={line.productId}
                      onChange={(e) => selectLineProduct(idx, e.target.value)}
                      style={{ minHeight: 40, width: '100%' }}
                    >
                      {products.map((prod) => (
                        <option key={prod.id} value={prod.id}>
                          {prod.name} ({formatBDT(prod.sellingPrice)})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 34, height: 40, color: '#ef8a8a' }}
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      disabled={lines.length === 1}
                      aria-label="Remove item"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {/* Attar / Perfume Toggle + Strict Size Chips (3ml/6ml or 15ml/30ml) */}
                  {p?.type === 'single' && (
                    <div className="order-ml-box">
                      <div className="order-ml-head">
                        <div className="segmented" style={{ marginBottom: 0 }}>
                          <button
                            type="button"
                            className={`segmented-btn ${lineOrderType === 'attar' ? 'active' : ''}`}
                            style={{ minHeight: 28, padding: '0 12px', fontSize: 12 }}
                            onClick={() => selectLineOrderType(idx, 'attar')}
                          >
                            Attar
                          </button>
                          <button
                            type="button"
                            className={`segmented-btn ${lineOrderType === 'perfume' ? 'active' : ''}`}
                            style={{ minHeight: 28, padding: '0 12px', fontSize: 12 }}
                            onClick={() => selectLineOrderType(idx, 'perfume')}
                          >
                            Perfume
                          </button>
                        </div>
                        <span className="num" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--gold-bright)' }}>
                          {enr?.productName}
                        </span>
                      </div>

                      <div className="order-ml-row">
                        <div className="ml-pill-row">
                          {sizePresets.map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              className={`chip ${Number(line.volumeMl) === sz ? 'active' : ''}`}
                              style={{ minHeight: 32, padding: '0 14px', fontSize: 12.5, fontWeight: 700 }}
                              onClick={() => selectLineMl(idx, String(sz))}
                            >
                              {sz} ml
                            </button>
                          ))}
                        </div>
                        <input
                          className="input num"
                          type="number"
                          min="0.5"
                          step="any"
                          value={line.volumeMl}
                          placeholder={baseMl ? `${baseMl}` : 'ml'}
                          aria-label="Custom ml"
                          onChange={(e) => selectLineMl(idx, e.target.value)}
                          style={{ width: 74, minHeight: 32, textAlign: 'center', fontWeight: 700, padding: '0 6px' }}
                        />
                        <span className="field-hint">ml</span>
                      </div>

                      {enr?.formulaBreakdown && (
                        <div className="formula-mini-pill" style={{ marginTop: 7 }}>
                          <span className="num">
                            {formatBDT(enr.formulaBreakdown.liquidCostPerMl, { decimals: 2 })}/ml × {enr.formulaBreakdown.volumeMl}ml ={' '}
                            <strong>{formatBDT(enr.formulaBreakdown.liquidCost, { decimals: 2 })}</strong>
                            {' '}({enr.formulaBreakdown.oilMl}ml oil + {enr.formulaBreakdown.otherTotalMl}ml other)
                          </span>
                          <strong className="num" style={{ color: 'var(--gold-bright)' }}>
                            Total Cost {formatBDT(enr.unitCost, { decimals: 2 })}
                          </strong>
                        </div>
                      )}

                      {!enr?.formulaBreakdown && enr?.mixInfo && (
                        <div className="formula-mini-pill" style={{ marginTop: 7 }}>
                          <span className="num">
                            {formatBDT(enr.mixInfo.costPerMl, { decimals: 2 })}/ml × {enr.mixInfo.volumeMl}ml ={' '}
                            <strong>{formatBDT(enr.mixInfo.liquidCost, { decimals: 2 })}</strong> ({enr.mixInfo.name})
                          </span>
                          <strong className="num" style={{ color: 'var(--gold-bright)' }}>
                            Total Cost {formatBDT(enr.unitCost, { decimals: 2 })}
                          </strong>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="cart-item-bottom">
                    <div>
                      <span className="field-hint">Quantity</span>
                      <div style={{ display: 'flex', gap: 4, alignItems: 'center', marginTop: 2 }}>
                        <button type="button" className="icon-btn" style={{ width: 34, height: 38 }} onClick={() => updateLine(idx, { quantity: Math.max(1, (Number(line.quantity) || 1) - 1) })}>
                          <Minus size={14} />
                        </button>
                        <input
                          className="input num"
                          type="number"
                          min="1"
                          step="1"
                          value={line.quantity}
                          onChange={(e) => updateLine(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                          style={{ minHeight: 38, textAlign: 'center', fontWeight: 700, padding: '0 6px' }}
                        />
                        <button type="button" className="icon-btn" style={{ width: 34, height: 38 }} onClick={() => updateLine(idx, { quantity: (Number(line.quantity) || 1) + 1 })}>
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>

                    <div>
                      <span className="field-hint">Unit Price (৳)</span>
                      <input
                        className="input num"
                        type="number"
                        min="0"
                        step="any"
                        disabled={line.isLoyaltyFree}
                        value={line.isLoyaltyFree ? '0' : line.unitPrice}
                        onChange={(e) => updateLine(idx, { unitPrice: e.target.value })}
                        style={{ minHeight: 38, marginTop: 2 }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 11.5 }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                      <select
                        className="status-select"
                        value={line.deductFrom}
                        onChange={(e) => updateLine(idx, { deductFrom: e.target.value })}
                      >
                        <option value="raw">Deduct: Raw Formula / BOM</option>
                        <option value="ready">Deduct: Ready Stock ({readyAvail})</option>
                      </select>

                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', color: line.isLoyaltyFree ? 'var(--gold-bright)' : 'var(--text-secondary)' }}>
                        <input
                          type="checkbox"
                          checked={line.isLoyaltyFree}
                          onChange={(e) => {
                            const free = e.target.checked;
                            const origPrice = p ? Number(p.sellingPrice) || 0 : 0;
                            updateLine(idx, { isLoyaltyFree: free, unitPrice: free ? 0 : origPrice });
                          }}
                          style={{ appearance: 'auto', WebkitAppearance: 'auto', width: 14, height: 14 }}
                        />
                        <Gift size={12} /> Free Loyalty Gift
                      </label>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Discount, Delivery, Payment, Advance */}
        <div className="form-section-title">Pricing, Payment & Delivery</div>
        <div className="form-grid-3">
          <div className="field">
            <label className="field-label" htmlFor="ord-disc">Discount (৳)</label>
            <input id="ord-disc" className="input num" type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ord-deliv">Delivery Fee (৳)</label>
            <input id="ord-deliv" className="input num" type="number" min="0" value={deliveryCharge} onChange={(e) => setDeliveryCharge(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ord-pay">Payment</label>
            <select id="ord-pay" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              {PAYMENT_METHODS.map((pm) => <option key={pm} value={pm}>{pm}</option>)}
            </select>
          </div>
        </div>

        <div className="form-grid-3">
          <div className="field">
            <label className="field-label" htmlFor="ord-adv">Advance Paid (৳)</label>
            <input
              id="ord-adv"
              className="input num"
              type="number"
              min="0"
              placeholder={paymentMethod === 'COD' ? '0' : String(totalRevenue)}
              value={advancePaid}
              onChange={(e) => setAdvancePaid(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ord-status">Order Status</label>
            <select id="ord-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ord-courier">Courier</label>
            <select id="ord-courier" value={courier} onChange={(e) => setCourier(e.target.value)}>
              {COURIERS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="ord-track">Tracking ID</label>
            <input id="ord-track" className="input" placeholder="e.g. SF-12345" value={trackingId} onChange={(e) => setTrackingId(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ord-camp">Campaign Tag <span className="field-hint">optional</span></label>
            <input id="ord-camp" className="input" placeholder="Eid, Winter..." value={campaign} onChange={(e) => setCampaign(e.target.value)} />
          </div>
        </div>

        {/* Live Deduction Preview */}
        {willDeductStock && (rawPreview.length > 0 || readyShortages.length > 0) && (
          <div className="field">
            <span className="field-label">Automatic Stock Deduction Preview</span>
            <div className="bom-lines">
              {rawPreview.map((d) => (
                <div className="bom-line" key={d.itemId}>
                  <span className="bom-line-name">
                    {d.itemName} <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>(-{formatQty(d.needed, d.unit)})</span>
                  </span>
                  <span className="num" style={{ fontWeight: 600, color: d.insufficient ? '#f08989' : d.willBeLow ? '#f0b865' : '#79cc9d' }}>
                    {formatQty(d.available)} → {formatQty(d.remaining, d.unit)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {hasShortage && (
          <div className="callout callout-error" style={{ flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 600 }}>
              <AlertTriangle size={15} /> Insufficient stock warning
            </div>
            <div style={{ fontSize: 12 }}>
              {rawShortages.map((s) => `${s.itemName} (have ${formatQty(s.available, s.unit)}, need ${formatQty(s.needed, s.unit)})`).join(' · ')}
              {readyShortages.map((r) => ` ${r.name} ready stock (have ${r.avail}, need ${r.qty})`).join(' · ')}
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer', color: 'var(--text-primary)' }}>
              <input
                type="checkbox"
                checked={allowShortageOverride}
                onChange={(e) => setAllowShortageOverride(e.target.checked)}
                style={{ appearance: 'auto', WebkitAppearance: 'auto', width: 15, height: 15 }}
              />
              Allow order anyway (clamp stock at 0)
            </label>
          </div>
        )}

        {!hasShortage && newlyLow.length > 0 && (
          <div className="callout callout-warn">
            <AlertTriangle size={15} style={{ flexShrink: 0 }} />
            <span>Will trigger low-stock alert for: <strong>{newlyLow.map((n) => n.itemName).join(', ')}</strong></span>
          </div>
        )}

        <div className="summary-box">
          <div className="summary-row">
            <span>Subtotal ({totalQty} pcs){discountNum > 0 ? ` − ${formatBDT(discountNum)} disc` : ''}{deliveryNum > 0 ? ` + ${formatBDT(deliveryNum)} deliv` : ''}</span>
            <strong className="num">{formatBDT(totalRevenue)}</strong>
          </div>
          <div className="summary-row">
            <span>Product Cost {loyaltyCost > 0 ? `(incl. ${formatBDT(loyaltyCost)} free gift)` : ''}</span>
            <strong className="num">{formatBDT(totalCost)}</strong>
          </div>
          {dueAmount > 0 && (
            <div className="summary-row">
              <span>Due / Cash on Delivery</span>
              <strong className="num" style={{ color: '#f0b865' }}>{formatBDT(dueAmount)}</strong>
            </div>
          )}
          <div className={`summary-row total ${netProfit < 0 ? 'loss' : ''}`}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 size={15} style={{ color: netProfit >= 0 ? '#79cc9d' : '#f08989' }} />
              Order Profit
            </span>
            <strong className="num">{formatBDT(netProfit)}</strong>
          </div>
        </div>
      </form>
    </Modal>
  );
}
