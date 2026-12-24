import { useMemo, useState } from 'react';
import { AlertTriangle, Minus, Plus, CheckCircle2 } from 'lucide-react';
import { Modal } from './Modal';
import {
  formatBDT,
  formatQty,
  getEffectiveUnitCost,
  getTodayISO,
  round2,
} from '../utils/constants';

export function OrderModal({
  open,
  order,
  products,
  inventory,
  defaultProductId,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(order?.id);
  const [customerName, setCustomerName] = useState(order?.customerName || '');
  const [phone, setPhone] = useState(order?.phone || '');
  const [productId, setProductId] = useState(
    order?.productId || defaultProductId || products[0]?.id || ''
  );
  const [quantity, setQuantity] = useState(order ? String(order.quantity ?? 1) : '1');
  const [orderDate, setOrderDate] = useState(order?.orderDate || getTodayISO());
  const [allowShortageOverride, setAllowShortageOverride] = useState(false);
  const [error, setError] = useState('');

  const inventoryMap = useMemo(() => {
    const map = new Map();
    for (const item of inventory) map.set(item.id, item);
    return map;
  }, [inventory]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) || null,
    [products, productId]
  );

  const qtyNum = Math.max(0, Number(quantity) || 0);
  const unitPrice = selectedProduct
    ? Number(selectedProduct.sellingPrice) || 0
    : Number(order?.unitPrice) || 0;
  const unitCost = selectedProduct
    ? getEffectiveUnitCost(selectedProduct, inventoryMap)
    : Number(order?.unitCost) || 0;

  const totalRevenue = round2(unitPrice * qtyNum);
  const totalCost = round2(unitCost * qtyNum);
  const netProfit = round2(totalRevenue - totalCost);

  // Build available stock map after hypothetically restoring this order's previous deductions
  const restoredPreviewMap = useMemo(() => {
    const map = new Map();
    for (const it of inventory) {
      map.set(it.id, Number(it.stock) || 0);
    }
    if (isEditing && order?.stockApplied && Array.isArray(order.deductions)) {
      for (const d of order.deductions) {
        if (map.has(d.itemId)) {
          map.set(d.itemId, round2(map.get(d.itemId) + (Number(d.quantity) || 0)));
        }
      }
    }
    return map;
  }, [inventory, isEditing, order]);

  const deductionPreview = useMemo(() => {
    if (!selectedProduct?.bom?.length || qtyNum <= 0) return [];
    return selectedProduct.bom
      .map((line) => {
        const inv = inventoryMap.get(line.itemId);
        if (!inv) return null;
        const needed = round2((Number(line.quantity) || 0) * qtyNum);
        const available = restoredPreviewMap.get(inv.id) ?? 0;
        const remaining = round2(available - needed);
        return {
          itemId: inv.id,
          itemName: inv.name,
          unit: inv.unit,
          threshold: Number(inv.threshold) || 0,
          available,
          needed,
          remaining,
          insufficient: remaining < 0,
          willBeLow: remaining >= 0 && remaining <= (Number(inv.threshold) || 0),
        };
      })
      .filter(Boolean);
  }, [selectedProduct, qtyNum, inventoryMap, restoredPreviewMap]);

  const shortages = deductionPreview.filter((d) => d.insufficient);
  const newlyLow = deductionPreview.filter((d) => d.willBeLow);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setError('Please enter the customer name.');
      return;
    }
    if (!selectedProduct) {
      setError('Please select a product from your catalog.');
      return;
    }
    if (qtyNum <= 0) {
      setError('Quantity must be at least 1.');
      return;
    }
    if (shortages.length > 0 && !allowShortageOverride) {
      setError(
        `Insufficient stock for ${shortages.map((s) => s.itemName).join(', ')}. Reduce quantity or restock first.`
      );
      return;
    }

    const deductions = deductionPreview.map((d) => ({
      itemId: d.itemId,
      itemName: d.itemName,
      quantity: d.needed,
      unit: d.unit,
    }));

    onSave({
      id: order?.id,
      customerName: customerName.trim(),
      phone: phone.trim(),
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      quantity: qtyNum,
      orderDate: orderDate || getTodayISO(),
      unitPrice,
      unitCost,
      totalRevenue,
      totalCost,
      netProfit,
      deductions,
      stockApplied: true,
    });
  };

  const adjustQty = (delta) => {
    const next = Math.max(1, (Number(quantity) || 1) + delta);
    setQuantity(String(next));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Order' : 'Log New Order'}
      subtitle={
        isEditing
          ? 'Inventory will be recalculated automatically'
          : 'Auto-deducts linked oils, bottles, boxes & packets'
      }
      maxWidth={560}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="order-form"
            className="btn btn-primary"
            disabled={!selectedProduct || qtyNum <= 0 || (shortages.length > 0 && !allowShortageOverride)}
          >
            {isEditing ? 'Update Order' : `Confirm Order · ${formatBDT(totalRevenue)}`}
          </button>
        </>
      }
    >
      <form id="order-form" className="form-stack" onSubmit={handleSubmit}>
        {error && (
          <div className="callout callout-error">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        {products.length === 0 ? (
          <div className="callout callout-warn">
            No products in your catalog yet. Go to Inventory → Products & BOM to add a sellable fragrance first.
          </div>
        ) : (
          <>
            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="ord-customer">
                  Customer Name
                </label>
                <input
                  id="ord-customer"
                  className="input"
                  type="text"
                  placeholder="e.g. Tariq Hasan"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="ord-phone">
                  Phone Number
                </label>
                <input
                  id="ord-phone"
                  className="input"
                  type="tel"
                  placeholder="017XX-XXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="ord-product">
                Product / Size
              </label>
              <select
                id="ord-product"
                value={productId}
                onChange={(e) => {
                  setProductId(e.target.value);
                  setError('');
                }}
                required
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatBDT(p.sellingPrice)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="ord-qty">
                  Quantity
                </label>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => adjustQty(-1)}
                    aria-label="Decrease quantity"
                    style={{ height: 44, width: 42 }}
                  >
                    <Minus size={16} />
                  </button>
                  <input
                    id="ord-qty"
                    className="input num"
                    type="number"
                    min="1"
                    step="1"
                    value={quantity}
                    onChange={(e) => {
                      setQuantity(e.target.value);
                      setError('');
                    }}
                    style={{ textAlign: 'center', fontWeight: 700 }}
                    required
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => adjustQty(1)}
                    aria-label="Increase quantity"
                    style={{ height: 44, width: 42 }}
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <div className="quick-add-row" style={{ marginTop: 4 }}>
                  {[1, 2, 3, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`chip ${Number(quantity) === n ? 'active' : ''}`}
                      style={{ minHeight: 28, padding: '0 10px', fontSize: 11 }}
                      onClick={() => setQuantity(String(n))}
                    >
                      ×{n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="ord-date">
                  Order Date
                </label>
                <input
                  id="ord-date"
                  className="input"
                  type="date"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  required
                />
              </div>
            </div>

            {deductionPreview.length > 0 && (
              <div className="field">
                <span className="field-label">
                  Automatic Stock Deduction Preview
                  <span className="field-hint">after this order</span>
                </span>
                <div className="bom-lines">
                  {deductionPreview.map((d) => (
                    <div className="bom-line" key={d.itemId}>
                      <span className="bom-line-name">
                        {d.itemName}
                        <span style={{ color: 'var(--text-muted)', marginLeft: 6, fontSize: 11 }}>
                          (-{formatQty(d.needed, d.unit)})
                        </span>
                      </span>
                      <span
                        className="num"
                        style={{
                          fontWeight: 600,
                          color: d.insufficient
                            ? '#f08989'
                            : d.willBeLow
                            ? '#f0b865'
                            : '#79cc9d',
                        }}
                      >
                        {formatQty(d.available)} → {formatQty(d.remaining, d.unit)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {shortages.length > 0 && (
              <div className="callout callout-error" style={{ flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                  <AlertTriangle size={16} />
                  Insufficient stock — cannot prevent negative balance without restocking
                </div>
                <div style={{ fontSize: 12 }}>
                  Short on:{' '}
                  {shortages
                    .map(
                      (s) =>
                        `${s.itemName} (have ${formatQty(s.available, s.unit)}, need ${formatQty(s.needed, s.unit)})`
                    )
                    .join(' · ')}
                </div>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    marginTop: 4,
                    fontSize: 12,
                    cursor: 'pointer',
                    color: 'var(--text-primary)',
                  }}
                >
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

            {shortages.length === 0 && newlyLow.length > 0 && (
              <div className="callout callout-warn">
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Heads up: this order will push{' '}
                  <strong>{newlyLow.map((n) => n.itemName).join(', ')}</strong> below the low-stock alert threshold.
                </span>
              </div>
            )}

            <div className="summary-box">
              <div className="summary-row">
                <span>Total Revenue ({qtyNum} × {formatBDT(unitPrice)})</span>
                <strong className="num">{formatBDT(totalRevenue)}</strong>
              </div>
              <div className="summary-row">
                <span>Total Cost ({qtyNum} × {formatBDT(unitCost)})</span>
                <strong className="num">{formatBDT(totalCost)}</strong>
              </div>
              <div className={`summary-row total ${netProfit < 0 ? 'loss' : ''}`}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={15} style={{ color: netProfit >= 0 ? '#79cc9d' : '#f08989' }} />
                  Net Profit
                </span>
                <strong className="num">{formatBDT(netProfit)}</strong>
              </div>
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}
