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
  SALES_CHANNELS,
  STOCK_INACTIVE_STATUSES,
  expandProductBom,
  formatBDT,
  formatQty,
  getEffectiveUnitCost,
  getOrderItems,
  getTodayISO,
  isOrderActive,
  round2,
} from '../utils/constants';

const normPhone = (p) => String(p || '').replace(/\D/g, '');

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

  const makeDefaultLine = (pid, tier = 'retail') => {
    const p = productsMap.get(pid) || products[0];
    if (!p) return { productId: '', quantity: 1, unitPrice: 0, deductFrom: 'raw', isLoyaltyFree: false };
    const price = tier === 'wholesale' && p.wholesalePrice > 0 ? p.wholesalePrice : p.sellingPrice;
    return {
      productId: p.id,
      quantity: 1,
      unitPrice: Number(price) || 0,
      deductFrom: 'raw',
      isLoyaltyFree: false,
    };
  };

  const [customerName, setCustomerName] = useState(order?.customerName || prefillCustomer?.name || '');
  const [phone, setPhone] = useState(order?.phone || prefillCustomer?.phone || '');
  const [orderDate, setOrderDate] = useState(order?.orderDate || getTodayISO());
  const [priceTier, setPriceTier] = useState(order?.priceTier || 'retail');
  const [lines, setLines] = useState(() => {
    if (order) {
      return getOrderItems(order).map((it) => ({
        productId: it.productId,
        quantity: Number(it.quantity) || 1,
        unitPrice: Number(it.unitPrice) || 0,
        deductFrom: it.deductFrom || 'raw',
        isLoyaltyFree: Boolean(it.isLoyaltyFree),
      }));
    }
    return [makeDefaultLine(defaultProductId || products[0]?.id, 'retail')];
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
  const [channel, setChannel] = useState(order?.channel || 'Facebook Ad');
  const [campaign, setCampaign] = useState(order?.campaign || '');
  const [allowShortageOverride, setAllowShortageOverride] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [error, setError] = useState('');

  // Build searchable directory of past customers + saved loyalty card customers
  const customerDirectory = useMemo(() => {
    const map = new Map();
    for (const c of customers) {
      const k = normPhone(c.phone) || c.name.toLowerCase();
      map.set(k, {
        name: c.name,
        phone: c.phone,
        hasLoyaltyCard: Boolean(c.hasLoyaltyCard),
        cardNumber: c.cardNumber || '',
        rewardsRedeemed: Number(c.rewardsRedeemed) || 0,
        orderCount: 0,
      });
    }
    for (const o of orders) {
      if (!isOrderActive(o)) continue;
      if (isEditing && o.id === order.id) continue;
      const k = normPhone(o.phone) || (o.customerName || '').toLowerCase();
      if (!k) continue;
      const existing = map.get(k) || {
        name: o.customerName,
        phone: o.phone || '',
        hasLoyaltyCard: false,
        cardNumber: '',
        rewardsRedeemed: 0,
        orderCount: 0,
      };
      existing.orderCount += 1;
      if (!existing.name && o.customerName) existing.name = o.customerName;
      if (!existing.phone && o.phone) existing.phone = o.phone;
      map.set(k, existing);
    }
    return Array.from(map.values());
  }, [customers, orders, isEditing, order]);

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

  const loyaltyEligibleCount = useMemo(() => {
    if (!matchedCustomer?.hasLoyaltyCard) return 0;
    const req = Math.max(1, Number(loyaltyOrdersRequired) || 5);
    const earned = Math.floor(matchedCustomer.orderCount / req);
    return Math.max(0, earned - matchedCustomer.rewardsRedeemed);
  }, [matchedCustomer, loyaltyOrdersRequired]);

  const handleTierSwitch = (nextTier) => {
    setPriceTier(nextTier);
    setLines((prev) =>
      prev.map((l) => {
        if (l.isLoyaltyFree) return l;
        const p = productsMap.get(l.productId);
        if (!p) return l;
        const nextPrice = nextTier === 'wholesale' && p.wholesalePrice > 0 ? p.wholesalePrice : p.sellingPrice;
        return { ...l, unitPrice: Number(nextPrice) || 0 };
      })
    );
  };

  const updateLine = (idx, patch) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
    setError('');
  };

  const selectLineProduct = (idx, pid) => {
    const p = productsMap.get(pid);
    if (!p) return;
    const price = priceTier === 'wholesale' && p.wholesalePrice > 0 ? p.wholesalePrice : p.sellingPrice;
    updateLine(idx, {
      productId: pid,
      unitPrice: Number(price) || 0,
      isLoyaltyFree: false,
      deductFrom: 'raw',
    });
  };

  // Compute financials
  const enrichedLines = useMemo(() => {
    return lines
      .map((l) => {
        const p = productsMap.get(l.productId);
        if (!p) return null;
        const qty = Math.max(0, Number(l.quantity) || 0);
        const unitCost = getEffectiveUnitCost(p, inventoryMap, productsMap);
        const unitPrice = l.isLoyaltyFree ? 0 : Math.max(0, Number(l.unitPrice) || 0);
        return {
          productId: p.id,
          productName: p.name,
          quantity: qty,
          unitPrice,
          unitCost,
          deductFrom: l.deductFrom || 'raw',
          isLoyaltyFree: Boolean(l.isLoyaltyFree),
          readyAvailable: Number(p.readyStock) || 0,
        };
      })
      .filter(Boolean);
  }, [lines, productsMap, inventoryMap]);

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
          const flat = expandProductBom(p, productsMap, line.quantity);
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
      priceTier,
      items: enrichedLines,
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
      channel,
      campaign: campaign.trim(),
      deductions,
      readyDeductions,
      stockApplied: willDeductStock,
      redeemedRewardsCount: enrichedLines.filter((l) => l.isLoyaltyFree).reduce((s, l) => s + l.quantity, 0),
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

        {/* Loyalty Eligibility Banner */}
        {matchedCustomer?.hasLoyaltyCard && (
          <div className={`callout ${loyaltyEligibleCount > 0 ? 'callout-gold' : 'callout-ok'}`}>
            <Gift size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              {loyaltyEligibleCount > 0 ? (
                <>
                  <strong>Loyalty Card Eligible ({matchedCustomer.cardNumber || 'VIP'})!</strong>{' '}
                  {matchedCustomer.name} has <strong>{loyaltyEligibleCount} free perfume/attar reward{loyaltyEligibleCount > 1 ? 's' : ''}</strong> available. Check “Free Loyalty Gift” on any item below to balance profit automatically!
                </>
              ) : (
                <>
                  Loyalty Card {matchedCustomer.cardNumber || 'Active'}: {matchedCustomer.orderCount % loyaltyOrdersRequired}/{loyaltyOrdersRequired} orders toward next free gift.
                </>
              )}
            </span>
          </div>
        )}

        {/* Date & Retail/Wholesale Toggle */}
        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="ord-date">Order Date</label>
            <input id="ord-date" className="input" type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} required />
          </div>
          <div className="field">
            <span className="field-label">Pricing Tier</span>
            <div className="segmented" style={{ marginBottom: 0, width: '100%' }}>
              <button type="button" className={`segmented-btn ${priceTier === 'retail' ? 'active' : ''}`} style={{ flex: 1, justifyContent: 'center' }} onClick={() => handleTierSwitch('retail')}>
                Retail
              </button>
              <button type="button" className={`segmented-btn ${priceTier === 'wholesale' ? 'active' : ''}`} style={{ flex: 1, justifyContent: 'center' }} onClick={() => handleTierSwitch('wholesale')}>
                Wholesale
              </button>
            </div>
          </div>
        </div>

        {/* Multi-Item Cart */}
        <div className="field">
          <div className="field-label">
            <span>Order Items (Cart)</span>
            <button
              type="button"
              className="btn btn-gold-outline btn-xs"
              onClick={() => setLines((prev) => [...prev, makeDefaultLine(products[0]?.id, priceTier)])}
              disabled={products.length === 0}
            >
              <Plus size={13} /> Add Item
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {lines.map((line, idx) => {
              const p = productsMap.get(line.productId);
              const readyAvail = p ? restoredReadyMap.get(p.id) ?? 0 : 0;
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
                          {prod.name} ({formatBDT(priceTier === 'wholesale' && prod.wholesalePrice > 0 ? prod.wholesalePrice : prod.sellingPrice)})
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
                        <option value="raw">Deduct: Raw BOM</option>
                        <option value="ready">Deduct: Ready Stock ({readyAvail})</option>
                      </select>

                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', color: line.isLoyaltyFree ? 'var(--gold-bright)' : 'var(--text-secondary)' }}>
                        <input
                          type="checkbox"
                          checked={line.isLoyaltyFree}
                          onChange={(e) => {
                            const free = e.target.checked;
                            const origPrice = p ? (priceTier === 'wholesale' && p.wholesalePrice > 0 ? p.wholesalePrice : p.sellingPrice) : 0;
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

        <div className="form-grid-3">
          <div className="field">
            <label className="field-label" htmlFor="ord-track">Tracking ID</label>
            <input id="ord-track" className="input" placeholder="e.g. SF-12345" value={trackingId} onChange={(e) => setTrackingId(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ord-channel">Channel</label>
            <select id="ord-channel" value={channel} onChange={(e) => setChannel(e.target.value)}>
              {SALES_CHANNELS.map((ch) => <option key={ch} value={ch}>{ch}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ord-camp">Campaign Tag</label>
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
