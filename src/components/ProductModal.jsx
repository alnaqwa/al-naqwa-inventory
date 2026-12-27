import { useMemo, useState } from 'react';
import { Plus, Trash2, AlertTriangle, PackageCheck, FlaskConical } from 'lucide-react';
import { Modal } from './Modal';
import {
  FORMULA_PRESETS,
  FRAGRANCE_FAMILIES,
  computeFormulaBreakdown,
  expandProductBom,
  formatBDT,
  formatQty,
  isFragranceLiquidCategory,
  isOilCategory,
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
  const inventoryMap = useMemo(() => new Map(inventory.map((i) => [i.id, i])), [inventory]);
  const liquidItems = useMemo(
    () => inventory.filter((i) => i.unit === 'ml' || isFragranceLiquidCategory(i.category)),
    [inventory]
  );
  const oilOptions = useMemo(() => {
    const oils = liquidItems.filter((i) => isOilCategory(i.category));
    return oils.length > 0 ? oils : liquidItems;
  }, [liquidItems]);

  const [name, setName] = useState(product?.name || '');
  const [type, setType] = useState(product?.type || 'single'); // single | bundle
  const [sellingPrice, setSellingPrice] = useState(product ? String(product.sellingPrice ?? '') : '');
  const [readyStock, setReadyStock] = useState(product ? String(product.readyStock ?? 0) : '0');
  const [productKind, setProductKind] = useState(product?.productKind || '');
  const [volumeMl, setVolumeMl] = useState(product?.volumeMl ? String(product.volumeMl) : '');

  // Making Formula Mode (% Raw Oil / % Other Things) vs classic Fixed BOM
  const [useFormula, setUseFormula] = useState(Boolean(product?.formula?.enabled));
  const [oilItemId, setOilItemId] = useState(() => {
    if (product?.formula?.oilItemId) return product.formula.oilItemId;
    return oilOptions[0]?.id || inventory[0]?.id || '';
  });
  const [oilPct, setOilPct] = useState(() =>
    product?.formula?.oilPct != null ? String(product.formula.oilPct) : '50'
  );
  const [otherItems, setOtherItems] = useState(() => {
    if (Array.isArray(product?.formula?.otherItems) && product.formula.otherItems.length > 0) {
      return product.formula.otherItems.map((row) => ({
        itemId: row.itemId || '',
        pct: String(row.pct ?? ''),
        costPerMlOverride: row.costPerMlOverride != null ? String(row.costPerMlOverride) : '',
        label: row.label || '',
      }));
    }
    const defaultOther = inventory.find((i) => i.category === 'IPM') || inventory.find((i) => i.category === "Perfumer's Alcohol");
    return defaultOther ? [{ itemId: defaultOther.id, pct: '50', costPerMlOverride: '', label: '' }] : [];
  });
  const [customOtherCostPerMl, setCustomOtherCostPerMl] = useState(
    product?.formula?.customOtherCostPerMl ? String(product.formula.customOtherCostPerMl) : ''
  );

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
  const [error, setError] = useState('');

  const otherProducts = useMemo(
    () => products.filter((p) => p.id !== product?.id && p.type !== 'bundle'),
    [products, product]
  );
  const productsMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const activeFormulaObj = useMemo(
    () =>
      type === 'single' && useFormula
        ? {
            enabled: true,
            oilItemId,
            oilPct: Number(oilPct) || 0,
            otherItems: otherItems.map((o) => ({
              itemId: o.itemId,
              pct: Number(o.pct) || 0,
              costPerMlOverride: o.costPerMlOverride === '' ? null : Number(o.costPerMlOverride),
              label: o.label || '',
            })),
            customOtherCostPerMl: Number(customOtherCostPerMl) || 0,
          }
        : null,
    [type, useFormula, oilItemId, oilPct, otherItems, customOtherCostPerMl]
  );

  const defaultVolNum = Number(volumeMl) > 0 ? Number(volumeMl) : productKind === 'attar' ? 6 : 30;
  const formulaPreview = useMemo(
    () => (activeFormulaObj ? computeFormulaBreakdown(activeFormulaObj, defaultVolNum, inventoryMap) : null),
    [activeFormulaObj, defaultVolNum, inventoryMap]
  );
  const formula500Preview = useMemo(
    () => (activeFormulaObj ? computeFormulaBreakdown(activeFormulaObj, 500, inventoryMap) : null),
    [activeFormulaObj, inventoryMap]
  );

  const flatBom = useMemo(() => {
    const temp = {
      type,
      volumeMl: defaultVolNum,
      formula: activeFormulaObj,
      bom: bom.map((b) => ({ itemId: b.itemId, quantity: Number(b.quantity) || 0 })),
      bundleItems: bundleItems.map((b) => ({ productId: b.productId, quantity: Number(b.quantity) || 0 })),
    };
    return expandProductBom(temp, productsMap, 1, 0, { inventoryMap });
  }, [type, defaultVolNum, activeFormulaObj, bom, bundleItems, productsMap, inventoryMap]);

  const autoCost = useMemo(() => {
    let total = 0;
    for (const [itemId, qty] of flatBom.entries()) {
      const inv = inventoryMap.get(itemId);
      if (inv) total += (Number(inv.costPerUnit) || 0) * qty;
    }
    if (formulaPreview?.customOtherCost > 0) total += formulaPreview.customOtherCost;
    return round2(total);
  }, [flatBom, inventoryMap, formulaPreview]);

  const effectiveCost = activeFormulaObj || costMode === 'auto' ? autoCost : round2(Number(manualCost) || 0);
  const breakEvenWithAd = round2(effectiveCost + Number(estimatedAdCostPerOrder || 0));
  const priceNum = round2(Number(sellingPrice) || 0);
  const unitProfit = round2(priceNum - effectiveCost);
  const margin = priceNum > 0 ? Math.round((unitProfit / priceNum) * 100) : 0;

  const suggestPrice = (targetMargin) => {
    const base = breakEvenWithAd > 0 ? breakEvenWithAd : effectiveCost;
    if (base <= 0) return 0;
    return Math.ceil(base / (1 - targetMargin) / 10) * 10;
  };

  const applyFormulaPreset = (preset) => {
    setUseFormula(true);
    setOilPct(String(preset.oilPct));
    if (preset.kind) setProductKind(preset.kind);
    if (preset.otherPct === 0) {
      setOtherItems([]);
    } else {
      const preferred =
        preset.kind === 'attar'
          ? inventory.find((i) => i.category === 'IPM') || inventory.find((i) => i.category === "Perfumer's Alcohol")
          : inventory.find((i) => i.category === "Perfumer's Alcohol") || inventory.find((i) => i.category === 'IPM');
      if (preferred) {
        setOtherItems([{ itemId: preferred.id, pct: String(preset.otherPct), costPerMlOverride: '', label: '' }]);
      } else {
        setOtherItems([{ itemId: '', pct: String(preset.otherPct), costPerMlOverride: '', label: 'Other Mix' }]);
      }
    }
  };

  const addOtherItemRow = () => {
    const rem = Math.max(0, round2(100 - (Number(oilPct) || 0) - otherItems.reduce((s, r) => s + (Number(r.pct) || 0), 0)));
    const preferred =
      inventory.find((i) => i.category === 'IPM' || i.category === "Perfumer's Alcohol") || liquidItems[0] || null;
    setOtherItems((prev) => [
      ...prev,
      { itemId: preferred?.id || '', pct: String(rem || 10), costPerMlOverride: '', label: '' },
    ]);
  };

  const addBomRow = () => {
    if (inventory.length === 0) return;
    const used = new Set(bom.map((b) => b.itemId));
    const packagingFirst = useFormula ? inventory.find((it) => it.unit === 'pcs' && !used.has(it.id)) : null;
    const nextItem = packagingFirst || inventory.find((it) => !used.has(it.id)) || inventory[0];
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

    if (activeFormulaObj) {
      if (!activeFormulaObj.oilItemId) return setError('Select a raw oil item for the making formula.');
      if (activeFormulaObj.oilPct <= 0 || activeFormulaObj.oilPct > 100) {
        return setError('Raw oil percentage must be between 1% and 100%.');
      }
    }

    const cleanedBom = [];
    for (const line of bom) {
      if (!line.itemId) continue;
      const q = Number(line.quantity);
      if (Number.isNaN(q) || q <= 0) return setError('Quantity must be greater than 0.');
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
      readyStock: Math.max(0, Math.round(Number(readyStock) || 0)),
      costMode: activeFormulaObj ? 'auto' : costMode,
      manualCost: activeFormulaObj || costMode === 'auto' ? autoCost : round2(Number(manualCost) || 0),
      formula: activeFormulaObj,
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
      subtitle="Set making formula (% raw oil / % other things) & linked packaging"
      maxWidth={640}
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
            placeholder={type === 'bundle' ? 'e.g. Eid Duo Gift Set' : 'e.g. Baccarat Rouge 30ml Perfume'}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        {type === 'single' && (
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="prod-kind">
                Category / Stamp Rule <span className="field-hint">auto if blank</span>
              </label>
              <select id="prod-kind" value={productKind} onChange={(e) => setProductKind(e.target.value)}>
                <option value="">Auto-detect from name</option>
                <option value="attar">Attar Oil (6ml+ Pioneer stamp)</option>
                <option value="perfume">Perfume / Spray (30ml+ Pioneer stamp)</option>
                <option value="other">Other (doesn&apos;t count)</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="prod-vol">
                Default Size (ml) <span className="field-hint">customizable per order</span>
              </label>
              <input
                id="prod-vol"
                className="input num"
                type="number"
                step="any"
                min="0"
                placeholder="e.g. 6, 12, 30, 50, 100"
                value={volumeMl}
                onChange={(e) => setVolumeMl(e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="prod-price">Selling Price (৳)</label>
            <input id="prod-price" className="input num" type="number" step="any" min="1" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} required />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="prod-ready">Pre-Bottled Ready Stock</label>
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
                  <button key={m} type="button" className="chip active" style={{ minHeight: 28, fontSize: 11.5 }} onClick={() => setSellingPrice(String(sp))}>
                    {Math.round(m * 100)}% → {formatBDT(sp)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Making Formula Builder (% Raw Oil / % Other Things) */}
        {type === 'single' && (
          <div className="surface-card" style={{ padding: '14px 15px', background: 'var(--hover-tint)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, color: 'var(--gold-bright)' }}>
                <FlaskConical size={15} /> Making Formula
              </span>
              <div className="segmented" style={{ marginBottom: 0 }}>
                <button type="button" className={`segmented-btn ${useFormula ? 'active' : ''}`} style={{ minHeight: 28, padding: '0 10px', fontSize: 11.5 }} onClick={() => setUseFormula(true)}>
                  Formula (% / ml)
                </button>
                <button type="button" className={`segmented-btn ${!useFormula ? 'active' : ''}`} style={{ minHeight: 28, padding: '0 10px', fontSize: 11.5 }} onClick={() => setUseFormula(false)}>
                  Fixed BOM
                </button>
              </div>
            </div>

            {useFormula ? (
              <div className="form-stack" style={{ gap: 10 }}>
                <div className="quick-add-row">
                  {FORMULA_PRESETS.map((pr) => (
                    <button key={pr.key} type="button" className="chip" style={{ minHeight: 28, fontSize: 11 }} onClick={() => applyFormulaPreset(pr)}>
                      {pr.label}
                    </button>
                  ))}
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label className="field-label" htmlFor="form-oil">Raw Oil (from Inventory)</label>
                    <select id="form-oil" value={oilItemId} onChange={(e) => setOilItemId(e.target.value)}>
                      <option value="">Select raw oil...</option>
                      {liquidItems.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.name} ({formatBDT(it.costPerUnit, { decimals: 2 })}/ml)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="form-oil-pct">Raw Oil %</label>
                    <input id="form-oil-pct" className="input num" type="number" min="1" max="100" step="any" value={oilPct} onChange={(e) => setOilPct(e.target.value)} />
                  </div>
                </div>

                {/* Other Things directed from Inventory */}
                <div className="field">
                  <div className="field-label">
                    <span>Other Things (IPM, Alcohol, Mix)</span>
                    <button type="button" className="btn btn-gold-outline btn-xs" onClick={addOtherItemRow}>
                      <Plus size={12} /> Add Ingredient
                    </button>
                  </div>
                  <div className="bom-edit-list">
                    {otherItems.map((row, idx) => (
                      <div key={idx} className="formula-other-row">
                        <select
                          className="select-control"
                          value={row.itemId}
                          onChange={(e) => setOtherItems((prev) => prev.map((r, i) => (i === idx ? { ...r, itemId: e.target.value } : r)))}
                          style={{ minHeight: 38, width: '100%' }}
                        >
                          <option value="">Custom / Untracked mix</option>
                          {liquidItems.map((it) => (
                            <option key={it.id} value={it.id}>
                              {it.name} ({formatBDT(it.costPerUnit, { decimals: 2 })}/ml)
                            </option>
                          ))}
                        </select>
                        <input
                          className="input num"
                          type="number"
                          min="0"
                          max="100"
                          step="any"
                          placeholder="%"
                          title="Percentage (%)"
                          value={row.pct}
                          onChange={(e) => setOtherItems((prev) => prev.map((r, i) => (i === idx ? { ...r, pct: e.target.value } : r)))}
                          style={{ minHeight: 38 }}
                        />
                        <input
                          className="input num"
                          type="number"
                          min="0"
                          step="any"
                          placeholder="৳/ml"
                          title="Optional override cost per ml"
                          value={row.costPerMlOverride}
                          onChange={(e) => setOtherItems((prev) => prev.map((r, i) => (i === idx ? { ...r, costPerMlOverride: e.target.value } : r)))}
                          style={{ minHeight: 38 }}
                        />
                        <button type="button" className="icon-btn" style={{ width: 32, height: 38, color: '#ef8a8a' }} onClick={() => setOtherItems((prev) => prev.filter((_, i) => i !== idx))}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="form-extra-cost">
                    Extra Un-tracked Other Cost (৳/ml) <span className="field-hint">optional</span>
                  </label>
                  <input
                    id="form-extra-cost"
                    className="input num"
                    type="number"
                    min="0"
                    step="any"
                    placeholder="e.g. 2 (if extra additive isn't in inventory)"
                    value={customOtherCostPerMl}
                    onChange={(e) => setCustomOtherCostPerMl(e.target.value)}
                    style={{ minHeight: 38 }}
                  />
                </div>

                {formulaPreview && (
                  <div className={`callout ${Math.abs(formulaPreview.totalPct - 100) <= 0.1 || customOtherCostPerMl ? 'callout-ok' : 'callout-warn'}`} style={{ flexDirection: 'column', gap: 4, fontSize: 11.5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 6 }}>
                      <span>
                        Total: <strong className="num">{formulaPreview.totalPct}%</strong> ({formulaPreview.oilPct}% oil + {formulaPreview.otherTotalPct}% other)
                      </span>
                      <strong className="num">{formatBDT(formulaPreview.liquidCostPerMl, { decimals: 2 })} / ml</strong>
                    </div>
                    <div className="num">
                      Per <strong>{defaultVolNum} ml</strong>: {formulaPreview.oilMl} ml raw oil ({formatBDT(formulaPreview.oilCost)}) + {formulaPreview.otherTotalMl} ml other ({formatBDT(formulaPreview.otherTotalCost)})
                    </div>
                    {formula500Preview && (
                      <div className="num" style={{ opacity: 0.85 }}>
                        Per <strong>500 ml</strong> batch: {formula500Preview.oilMl} ml raw oil + {formula500Preview.otherTotalMl} ml other ({formatBDT(formula500Preview.liquidCost)})
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="form-grid-2">
                <div className="field">
                  <label className="field-label" htmlFor="prod-cost-mode">Cost Calculation</label>
                  <select id="prod-cost-mode" value={costMode} onChange={(e) => setCostMode(e.target.value)}>
                    <option value="auto">Auto from Linked BOM</option>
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
            )}
          </div>
        )}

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
            <span>
              {type === 'bundle'
                ? 'Extra Shared Packaging / Items (per bundle)'
                : useFormula
                ? 'Fixed Packaging (Bottle, Box, Packet — per unit)'
                : 'Linked Raw Components (per 1 unit)'}
            </span>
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
            <span>Unit Cost ({activeFormulaObj ? 'Formula + Packaging' : costMode === 'auto' ? 'Auto BOM' : 'Manual'})</span>
            <strong className="num">{formatBDT(effectiveCost)}</strong>
          </div>
          <div className="summary-row">
            <span>Selling Price</span>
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
  const flat = expandProductBom(product, productsMap, qtyNum, 0, { inventoryMap });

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
