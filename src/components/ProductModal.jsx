import { useMemo, useState } from 'react';
import { Plus, Trash2, AlertTriangle, PackageCheck } from 'lucide-react';
import { Modal } from './Modal';
import {
  FRAGRANCE_FAMILIES,
  expandProductBom,
  formatBDT,
  formatQty,
  round2,
} from '../utils/constants';

export function ProductModal({
  open,
  product,
  inventory,
  products = [],
  estimatedAdCostPerOrder = 120,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(product?.id);
  const [name, setName] = useState(product?.name || '');
  const [type, setType] = useState(product?.type || 'single'); // single | bundle
  const [sellingPrice, setSellingPrice] = useState(product ? String(product.sellingPrice ?? '') : '');
  const [wholesalePrice, setWholesalePrice] = useState(product ? String(product.wholesalePrice ?? '') : '');
  const [readyStock, setReadyStock] = useState(product ? String(product.readyStock ?? 0) : '0');
  const [costMode, setCostMode] = useState(product?.costMode || 'auto');
  const [manualCost, setManualCost] = useState(product ? String(product.manualCost ?? '') : '');
  const [bom, setBom] = useState(() => {
    if (product) return (product.bom || []).map((l) => ({ itemId: l.itemId, quantity: String(l.quantity) }));
    return inventory.length > 0
      ? [{ itemId: inventory[0].id, quantity: inventory[0].unit === 'ml' ? '30' : '1' }]
      : [];
  });
  const [bundleItems, setBundleItems] = useState(() => {
    if (product && Array.isArray(product.bundleItems)) {
      return product.bundleItems.map((b) => ({ productId: b.productId, quantity: String(b.quantity) }));
    }
    return [];
  });
  // Fragrance notes cheat sheet
  const [family, setFamily] = useState(product?.family || '');
  const [gender, setGender] = useState(product?.gender || 'Unisex');
  const [longevity, setLongevity] = useState(product?.longevity || '');
  const [topNotes, setTopNotes] = useState(product?.topNotes || '');
  const [middleNotes, setMiddleNotes] = useState(product?.middleNotes || '');
  const [baseNotes, setBaseNotes] = useState(product?.baseNotes || '');
  const [productKind, setProductKind] = useState(product?.productKind || '');
  const [volumeMl, setVolumeMl] = useState(product?.volumeMl ? String(product.volumeMl) : '');
  const [error, setError] = useState('');

  const inventoryMap = useMemo(() => new Map(inventory.map((i) => [i.id, i])), [inventory]);
  const otherProducts = useMemo(
    () => products.filter((p) => p.id !== product?.id && p.type !== 'bundle'),
    [products, product]
  );
  const productsMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const flatBom = useMemo(() => {
    const temp = {
      type,
      bom: bom.map((b) => ({ itemId: b.itemId, quantity: Number(b.quantity) || 0 })),
      bundleItems: bundleItems.map((b) => ({ productId: b.productId, quantity: Number(b.quantity) || 0 })),
    };
    return expandProductBom(temp, productsMap, 1);
  }, [type, bom, bundleItems, productsMap]);

  const autoCost = useMemo(() => {
    let total = 0;
    for (const [itemId, qty] of flatBom.entries()) {
      const inv = inventoryMap.get(itemId);
      if (inv) total += (Number(inv.costPerUnit) || 0) * qty;
    }
    return round2(total);
  }, [flatBom, inventoryMap]);

  const effectiveCost = costMode === 'auto' ? autoCost : round2(Number(manualCost) || 0);
  const breakEvenWithAd = round2(effectiveCost + Number(estimatedAdCostPerOrder || 0));
  const priceNum = round2(Number(sellingPrice) || 0);
  const unitProfit = round2(priceNum - effectiveCost);
  const margin = priceNum > 0 ? Math.round((unitProfit / priceNum) * 100) : 0;

  const suggestPrice = (targetMargin) => {
    const base = breakEvenWithAd > 0 ? breakEvenWithAd : effectiveCost;
    if (base <= 0) return 0;
    return Math.ceil(base / (1 - targetMargin) / 10) * 10;
  };

  const addBomRow = () => {
    if (inventory.length === 0) return;
    const used = new Set(bom.map((b) => b.itemId));
    const nextItem = inventory.find((it) => !used.has(it.id)) || inventory[0];
    setBom((prev) => [...prev, { itemId: nextItem.id, quantity: nextItem.unit === 'ml' ? '10' : '1' }]);
  };

  const addBundleRow = () => {
    if (otherProducts.length === 0) return;
    setBundleItems((prev) => [...prev, { productId: otherProducts[0].id, quantity: '1' }]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('Please enter a product name.');
    if (Number.isNaN(priceNum) || priceNum <= 0) return setError('Enter a valid selling price.');

    const cleanedBom = [];
    for (const line of bom) {
      if (!line.itemId) continue;
      const q = Number(line.quantity);
      if (Number.isNaN(q) || q <= 0) return setError('BOM quantities must be greater than 0.');
      cleanedBom.push({ itemId: line.itemId, quantity: q });
    }
    const cleanedBundle =
      type === 'bundle'
        ? bundleItems
            .filter((b) => b.productId && Number(b.quantity) > 0)
            .map((b) => ({ productId: b.productId, quantity: Number(b.quantity) }))
        : [];

    onSave({
      id: product?.id,
      name: name.trim(),
      type,
      sellingPrice: priceNum,
      wholesalePrice: round2(Number(wholesalePrice) || 0),
      readyStock: Math.max(0, Math.round(Number(readyStock) || 0)),
      costMode,
      manualCost: costMode === 'auto' ? autoCost : round2(Number(manualCost) || 0),
      bom: cleanedBom,
      bundleItems: cleanedBundle,
      family,
      gender,
      longevity: longevity.trim(),
      topNotes: topNotes.trim(),
      middleNotes: middleNotes.trim(),
      baseNotes: baseNotes.trim(),
      productKind: type === 'single' ? productKind : '',
      volumeMl: type === 'single' ? Math.max(0, Number(volumeMl) || 0) : 0,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Product / Bundle' : 'Create Product / Bundle'}
      subtitle="Link oils, packaging, or nested products for gift sets"
      maxWidth={620}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="product-form" className="btn btn-primary">
            {isEditing ? 'Save Changes' : 'Create Product'}
          </button>
        </>
      }
    >
      <form id="product-form" className="form-stack" onSubmit={handleSubmit}>
        {error && (
          <div className="callout callout-error">
            <AlertTriangle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <div className="segmented" style={{ marginBottom: 0 }}>
          <button type="button" className={`segmented-btn ${type === 'single' ? 'active' : ''}`} onClick={() => setType('single')}>
            Single Product
          </button>
          <button type="button" className={`segmented-btn ${type === 'bundle' ? 'active' : ''}`} onClick={() => setType('bundle')}>
            Gift Set / Bundle
          </button>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="prod-name">Product Name</label>
          <input
            id="prod-name"
            className="input"
            type="text"
            placeholder={type === 'bundle' ? 'e.g. Eid Duo Gift Set' : 'e.g. Irani Bakhur 30ml'}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        {type === 'single' && (
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="prod-kind">
                Pioneer Category <span className="field-hint">auto if blank</span>
              </label>
              <select id="prod-kind" value={productKind} onChange={(e) => setProductKind(e.target.value)}>
                <option value="">Auto-detect from name</option>
                <option value="attar">Attar / Roll-On (6ml+ counts)</option>
                <option value="perfume">Perfume / Spray (30ml+ counts)</option>
                <option value="other">Other (doesn&apos;t count)</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="prod-vol">
                Size (ml) <span className="field-hint">for stamp rule</span>
              </label>
              <input
                id="prod-vol"
                className="input num"
                type="number"
                step="any"
                min="0"
                placeholder="e.g. 3, 6, 15, 30, 50"
                value={volumeMl}
                onChange={(e) => setVolumeMl(e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="form-grid-3">
          <div className="field">
            <label className="field-label" htmlFor="prod-price">Retail Price (৳)</label>
            <input id="prod-price" className="input num" type="number" step="any" min="1" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} required />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="prod-wholesale">Wholesale (৳)</label>
            <input id="prod-wholesale" className="input num" type="number" step="any" min="0" placeholder="optional" value={wholesalePrice} onChange={(e) => setWholesalePrice(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="prod-ready">Ready Stock</label>
            <input id="prod-ready" className="input num" type="number" min="0" step="1" value={readyStock} onChange={(e) => setReadyStock(e.target.value)} />
          </div>
        </div>

        {/* Smart Margin Pricing Helper */}
        {effectiveCost > 0 && (
          <div className="callout callout-gold" style={{ flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12 }}>
              Break-even incl. est. ৳{estimatedAdCostPerOrder} ad cost: <strong className="num">{formatBDT(breakEvenWithAd)}</strong>. Tap to set target margin:
            </div>
            <div className="quick-add-row">
              {[0.4, 0.5, 0.6].map((m) => {
                const sp = suggestPrice(m);
                return (
                  <button
                    key={m}
                    type="button"
                    className="chip active"
                    style={{ minHeight: 28, fontSize: 11.5 }}
                    onClick={() => setSellingPrice(String(sp))}
                  >
                    {Math.round(m * 100)}% → {formatBDT(sp)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="prod-cost-mode">Cost Calculation</label>
            <select id="prod-cost-mode" value={costMode} onChange={(e) => setCostMode(e.target.value)}>
              <option value="auto">Auto from BOM / Bundle</option>
              <option value="manual">Manual cost (৳)</option>
            </select>
          </div>
          {costMode === 'manual' && (
            <div className="field">
              <label className="field-label" htmlFor="prod-manual-cost">
                Manual Cost (৳)
                {autoCost > 0 && <span className="field-hint">est: {formatBDT(autoCost)}</span>}
              </label>
              <input id="prod-manual-cost" className="input num" type="number" step="any" min="0" value={manualCost} onChange={(e) => setManualCost(e.target.value)} />
            </div>
          )}
        </div>

        {type === 'bundle' && (
          <div className="field">
            <div className="field-label">
              <span>Included Products in Gift Set</span>
              <button type="button" className="btn btn-gold-outline btn-xs" onClick={addBundleRow} disabled={otherProducts.length === 0}>
                <Plus size={13} /> Add Product
              </button>
            </div>
            {bundleItems.length === 0 ? (
              <p className="field-hint">Add products included in this bundle (e.g. 1× Irani Bakhur 30ml + 1× Oud Malaki 6ml).</p>
            ) : (
              <div className="bom-edit-list">
                {bundleItems.map((row, idx) => (
                  <div className="bom-edit-row" key={idx}>
                    <select
                      className="select-control"
                      value={row.productId}
                      onChange={(e) => setBundleItems((p) => p.map((r, i) => (i === idx ? { ...r, productId: e.target.value } : r)))}
                      style={{ minHeight: 40, width: '100%' }}
                    >
                      {otherProducts.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                    <input
                      className="input num"
                      type="number"
                      min="1"
                      step="1"
                      value={row.quantity}
                      onChange={(e) => setBundleItems((p) => p.map((r, i) => (i === idx ? { ...r, quantity: e.target.value } : r)))}
                      style={{ minHeight: 40 }}
                    />
                    <button type="button" className="icon-btn" style={{ width: 34, height: 40, color: '#ef8a8a' }} onClick={() => setBundleItems((p) => p.filter((_, i) => i !== idx))}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="field">
          <div className="field-label">
            <span>{type === 'bundle' ? 'Extra Shared Packaging / Items (per bundle)' : 'Linked Raw Components (per 1 unit)'}</span>
            <button type="button" className="btn btn-gold-outline btn-xs" onClick={addBomRow} disabled={inventory.length === 0}>
              <Plus size={13} /> Add Item
            </button>
          </div>
          <div className="bom-edit-list">
            {bom.map((row, idx) => {
              const inv = inventoryMap.get(row.itemId);
              return (
                <div className="bom-edit-row" key={idx}>
                  <select
                    className="select-control"
                    value={row.itemId}
                    onChange={(e) => setBom((prev) => prev.map((r, i) => (i === idx ? { ...r, itemId: e.target.value } : r)))}
                    style={{ minHeight: 40, width: '100%' }}
                  >
                    {inventory.map((it) => (
                      <option key={it.id} value={it.id}>{it.name} ({it.unit})</option>
                    ))}
                  </select>
                  <input
                    className="input num"
                    type="number"
                    step="any"
                    min="0.01"
                    value={row.quantity}
                    onChange={(e) => setBom((prev) => prev.map((r, i) => (i === idx ? { ...r, quantity: e.target.value } : r)))}
                    placeholder={inv?.unit || 'qty'}
                    style={{ minHeight: 40 }}
                  />
                  <button type="button" className="icon-btn" style={{ width: 34, height: 40, color: '#ef8a8a' }} onClick={() => setBom((prev) => prev.filter((_, i) => i !== idx))}>
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="form-section-title">Fragrance Notes Cheat Sheet (Optional)</div>
        <div className="form-grid-3">
          <div className="field">
            <label className="field-label" htmlFor="prod-family">Family</label>
            <select id="prod-family" value={family} onChange={(e) => setFamily(e.target.value)}>
              <option value="">None</option>
              {FRAGRANCE_FAMILIES.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="prod-gender">Vibe</label>
            <select id="prod-gender" value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="Unisex">Unisex</option>
              <option value="Men">Men</option>
              <option value="Women">Women</option>
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="prod-long">Longevity</label>
            <input id="prod-long" className="input" placeholder="12+ hrs" value={longevity} onChange={(e) => setLongevity(e.target.value)} />
          </div>
        </div>

        <div className="form-grid-3">
          <div className="field">
            <label className="field-label" htmlFor="prod-top">Top Notes</label>
            <input id="prod-top" className="input" placeholder="Saffron..." value={topNotes} onChange={(e) => setTopNotes(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="prod-mid">Middle Notes</label>
            <input id="prod-mid" className="input" placeholder="Bakhur, Rose..." value={middleNotes} onChange={(e) => setMiddleNotes(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="prod-base">Base Notes</label>
            <input id="prod-base" className="input" placeholder="Oud, Amber..." value={baseNotes} onChange={(e) => setBaseNotes(e.target.value)} />
          </div>
        </div>

        <div className="summary-box">
          <div className="summary-row">
            <span>Unit Cost ({costMode === 'auto' ? 'Auto BOM' : 'Manual'})</span>
            <strong className="num">{formatBDT(effectiveCost)}</strong>
          </div>
          <div className="summary-row">
            <span>Retail Price</span>
            <strong className="num">{formatBDT(priceNum)}</strong>
          </div>
          <div className={`summary-row total ${unitProfit < 0 ? 'loss' : ''}`}>
            <span>Profit / Unit ({margin}% gross margin)</span>
            <strong className="num">{formatBDT(unitProfit)}</strong>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function BottleBatchModal({ open, product, inventory, products, onClose, onBottle }) {
  const [count, setCount] = useState('5');
  if (!product) return null;

  const inventoryMap = new Map(inventory.map((i) => [i.id, i]));
  const productsMap = new Map(products.map((p) => [p.id, p]));
  const qtyNum = Math.max(0, Math.round(Number(count) || 0));
  const flat = expandProductBom(product, productsMap, qtyNum);

  const lines = Array.from(flat.entries())
    .map(([itemId, needed]) => {
      const inv = inventoryMap.get(itemId);
      if (!inv) return null;
      const available = Number(inv.stock) || 0;
      return { itemId, name: inv.name, unit: inv.unit, available, needed, remaining: round2(available - needed), short: needed > available };
    })
    .filter(Boolean);

  const hasShortage = lines.some((l) => l.short);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (qtyNum <= 0 || hasShortage) return;
    onBottle(product.id, qtyNum, lines);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Bottle a Ready-Stock Batch"
      subtitle={`${product.name} · Deducts raw stock now & adds Ready Stock`}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="bottle-form" className="btn btn-primary" disabled={qtyNum <= 0 || hasShortage}>
            <PackageCheck size={16} /> Bottle {qtyNum} pcs
          </button>
        </>
      }
    >
      <form id="bottle-form" className="form-stack" onSubmit={handleSubmit}>
        <div className="field">
          <label className="field-label" htmlFor="bottle-qty">Units to Pre-Bottle</label>
          <input id="bottle-qty" className="input num" type="number" min="1" step="1" value={count} onChange={(e) => setCount(e.target.value)} required />
          <div className="quick-add-row" style={{ marginTop: 4 }}>
            {[5, 10, 20, 50].map((n) => (
              <button key={n} type="button" className="chip" onClick={() => setCount(String(n))}>{n} pcs</button>
            ))}
          </div>
        </div>

        <div className="bom-lines">
          {lines.map((l) => (
            <div className="bom-line" key={l.itemId}>
              <span className="bom-line-name">{l.name} (-{formatQty(l.needed, l.unit)})</span>
              <span className="num" style={{ color: l.short ? '#f08989' : '#79cc9d', fontWeight: 600 }}>
                {formatQty(l.available)} → {formatQty(l.remaining, l.unit)}
              </span>
            </div>
          ))}
        </div>

        {hasShortage && (
          <div className="callout callout-error">
            <AlertTriangle size={15} />
            <span>Not enough raw stock to bottle {qtyNum} units. Reduce quantity or restock first.</span>
          </div>
        )}
      </form>
    </Modal>
  );
}
