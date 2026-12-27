import { useMemo, useState } from 'react';
import {
  FlaskConical,
  Clock,
  CheckCircle2,
  AlertTriangle,
  History,
  Trash2,
  Plus,
  BookmarkPlus,
  Scale,
  Package,
} from 'lucide-react';
import {
  addDaysISO,
  daysBetweenISO,
  formatBDT,
  formatDateShort,
  formatQty,
  generateId,
  getTodayISO,
  isOilCategory,
  round2,
} from '../utils/constants';

export function LabView({
  inventory,
  batches,
  adjustments,
  meta,
  prefillOilId,
  onUpdateMeta,
  onCreateBatch,
  onUpdateBatchStatus,
  onDeleteBatch,
  onCreateProductFromLab,
}) {
  const bottleSizes = useMemo(() => {
    const base = Array.isArray(meta?.customBottleSizes) && meta.customBottleSizes.length > 0
      ? meta.customBottleSizes
      : [3, 6, 10, 12, 15, 30, 50, 100];
    return [...new Set(base.map(Number).filter((n) => n > 0))].sort((a, b) => a - b);
  }, [meta]);

  const savedRecipes = useMemo(
    () => (Array.isArray(meta?.customRecipes) ? meta.customRecipes : []),
    [meta]
  );

  const inventoryMap = useMemo(() => new Map(inventory.map((i) => [i.id, i])), [inventory]);
  const liquidItems = useMemo(
    () => inventory.filter((i) => i.unit === 'ml' || i.unit === 'g'),
    [inventory]
  );
  const packagingItems = useMemo(
    () => inventory.filter((i) => i.unit === 'pcs'),
    [inventory]
  );

  // Initial customizable formula rows (pre-select oil when launched from Low Stock alert)
  const makeInitialRows = () => {
    const rows = [];
    const targetOil =
      (prefillOilId && inventoryMap.get(prefillOilId)) ||
      inventory.find((i) => isOilCategory(i.category)) ||
      liquidItems[0];
    const ipm = inventory.find((i) => i.category === 'IPM');
    const alc = inventory.find((i) => i.category === "Perfumer's Alcohol");
    if (targetOil) rows.push({ itemId: targetOil.id, value: '30' });
    if (ipm && ipm.id !== targetOil?.id) rows.push({ itemId: ipm.id, value: '10' });
    if (alc && alc.id !== targetOil?.id) rows.push({ itemId: alc.id, value: '60' });
    if (rows.length === 0 && inventory[0]) rows.push({ itemId: inventory[0].id, value: '100' });
    return rows;
  };

  const [batchName, setBatchName] = useState('');
  const [purpose, setPurpose] = useState('Restock / Maceration'); // 'Restock / Maceration' | 'Experimental / R&D' | 'Personal / Gift'
  const [countInPL, setCountInPL] = useState(false);
  const [targetSellPrice, setTargetSellPrice] = useState('');
  const [mixMode, setMixMode] = useState('percent'); // 'percent' | 'direct'
  const [bottleSize, setBottleSize] = useState('30');
  const [newSizeDraft, setNewSizeDraft] = useState('');
  const [bottleCount, setBottleCount] = useState('10');
  const [restDays, setRestDays] = useState('21');
  const [rows, setRows] = useState(makeInitialRows);
  const [packagingRows, setPackagingRows] = useState([]); // optional bottles/boxes/caps per batch
  const [deductNow, setDeductNow] = useState(true);
  const [saveMixToStock, setSaveMixToStock] = useState(true);
  const [mixOutputCategory, setMixOutputCategory] = useState('Attar Oils'); // 'Attar Oils' | 'Perfumes'
  const [mixOutputName, setMixOutputName] = useState('');
  const [recipeNameDraft, setRecipeNameDraft] = useState('');
  const [showSaveRecipe, setShowSaveRecipe] = useState(false);

  const countNum = Math.max(1, Math.round(Number(bottleCount) || 1));
  const sizeNum = Math.max(0.1, Number(bottleSize) || 30);
  const targetTotalVol = round2(sizeNum * countNum);

  const totalPct = useMemo(() => {
    if (mixMode !== 'percent') return 100;
    return round2(rows.reduce((s, r) => s + (Number(r.value) || 0), 0));
  }, [rows, mixMode]);

  const computedIngredients = useMemo(() => {
    return rows
      .map((r) => {
        const inv = inventoryMap.get(r.itemId);
        if (!inv) return null;
        const val = Math.max(0, Number(r.value) || 0);
        const qtyNeeded =
          mixMode === 'percent' ? round2((targetTotalVol * val) / 100) : round2(val);
        const pct =
          mixMode === 'percent'
            ? val
            : targetTotalVol > 0
            ? round2((val / targetTotalVol) * 100)
            : 0;
        const cost = round2(qtyNeeded * (Number(inv.costPerUnit) || 0));
        const available = Number(inv.stock) || 0;
        return {
          itemId: inv.id,
          name: inv.name,
          unit: inv.unit,
          pct,
          qtyNeeded,
          available,
          cost,
          short: qtyNeeded > available,
        };
      })
      .filter(Boolean);
  }, [rows, inventoryMap, mixMode, targetTotalVol]);

  const computedPackaging = useMemo(() => {
    return packagingRows
      .map((r) => {
        const inv = inventoryMap.get(r.itemId);
        if (!inv) return null;
        const qtyNeeded = round2(Math.max(0, Number(r.qtyPerBatch) || 0));
        const cost = round2(qtyNeeded * (Number(inv.costPerUnit) || 0));
        const available = Number(inv.stock) || 0;
        return {
          itemId: inv.id,
          name: inv.name,
          unit: inv.unit,
          qtyNeeded,
          available,
          cost,
          short: qtyNeeded > available,
        };
      })
      .filter(Boolean);
  }, [packagingRows, inventoryMap]);

  const actualTotalVol = useMemo(() => {
    if (mixMode === 'percent') return targetTotalVol;
    return round2(computedIngredients.reduce((s, i) => s + i.qtyNeeded, 0));
  }, [mixMode, targetTotalVol, computedIngredients]);

  const totalCost = useMemo(() => {
    const liq = computedIngredients.reduce((s, i) => s + i.cost, 0);
    const pkg = computedPackaging.reduce((s, i) => s + i.cost, 0);
    return round2(liq + pkg);
  }, [computedIngredients, computedPackaging]);

  const costPerBottle = countNum > 0 ? round2(totalCost / countNum) : 0;
  const costPerMl = actualTotalVol > 0 ? round2(totalCost / actualTotalVol) : 0;

  const hasShortage =
    deductNow &&
    (computedIngredients.some((i) => i.short) || computedPackaging.some((p) => p.short));
  const pctWarning = mixMode === 'percent' && Math.abs(totalPct - 100) > 0.05;

  const addIngredientRow = () => {
    if (inventory.length === 0) return;
    const used = new Set(rows.map((r) => r.itemId));
    const candidate =
      liquidItems.find((i) => !used.has(i.id)) ||
      inventory.find((i) => !used.has(i.id)) ||
      inventory[0];
    setRows((prev) => [...prev, { itemId: candidate.id, value: mixMode === 'percent' ? '0' : '10' }]);
  };

  const addPackagingRow = () => {
    if (packagingItems.length === 0) return;
    const used = new Set(packagingRows.map((p) => p.itemId));
    const candidate = packagingItems.find((i) => !used.has(i.id)) || packagingItems[0];
    setPackagingRows((prev) => [...prev, { itemId: candidate.id, qtyPerBatch: String(countNum) }]);
  };

  const autoBalanceLast = () => {
    if (rows.length === 0) return;
    const othersSum = rows.slice(0, -1).reduce((s, r) => s + (Number(r.value) || 0), 0);
    const rem = round2(Math.max(0, 100 - othersSum));
    setRows((prev) => prev.map((r, i) => (i === prev.length - 1 ? { ...r, value: String(rem) } : r)));
  };

  const handleAddCustomSize = () => {
    const val = round2(Number(newSizeDraft));
    if (Number.isNaN(val) || val <= 0) return;
    if (!bottleSizes.includes(val)) {
      onUpdateMeta?.({ customBottleSizes: [...bottleSizes, val].sort((a, b) => a - b) });
    }
    setBottleSize(String(val));
    setNewSizeDraft('');
  };

  const handleSaveRecipe = () => {
    const name = recipeNameDraft.trim();
    if (!name || rows.length === 0) return;
    const next = [
      ...savedRecipes,
      {
        id: generateId('rcp'),
        name,
        mixMode,
        bottleSize: sizeNum,
        restDays: Math.max(0, Math.round(Number(restDays) || 0)),
        rows: rows.map((r) => ({ itemId: r.itemId, value: r.value })),
      },
    ];
    onUpdateMeta?.({ customRecipes: next });
    setRecipeNameDraft('');
    setShowSaveRecipe(false);
  };

  const applyRecipe = (rcp) => {
    setMixMode(rcp.mixMode || 'percent');
    setBottleSize(String(rcp.bottleSize || 30));
    setRestDays(String(rcp.restDays ?? 21));
    setRows(rcp.rows.map((r) => ({ itemId: r.itemId, value: String(r.value) })));
    setBatchName(`${rcp.name} (${countNum}×${rcp.bottleSize || sizeNum}ml)`);
  };

  const deleteRecipe = (id) => {
    onUpdateMeta?.({ customRecipes: savedRecipes.filter((r) => r.id !== id) });
  };

  const applyPreset = (oilP, ipmP, alcP) => {
    setMixMode('percent');
    const firstOil = inventory.find((i) => isOilCategory(i.category)) || liquidItems[0];
    const ipm = inventory.find((i) => i.category === 'IPM');
    const alc = inventory.find((i) => i.category === "Perfumer's Alcohol");
    const next = [];
    if (firstOil && oilP > 0) next.push({ itemId: firstOil.id, value: String(oilP) });
    if (ipm && ipmP > 0) next.push({ itemId: ipm.id, value: String(ipmP) });
    if (alc && alcP > 0) next.push({ itemId: alc.id, value: String(alcP) });
    if (next.length > 0) setRows(next);
  };

  const handleMix = (e) => {
    e.preventDefault();
    if (computedIngredients.length === 0 || actualTotalVol <= 0 || hasShortage) return;
    const today = getTodayISO();
    const rd = Math.max(0, Math.round(Number(restDays) || 0));
    const allDeductions = [
      ...computedIngredients.filter((i) => i.qtyNeeded > 0).map((i) => ({ itemId: i.itemId, quantity: i.qtyNeeded })),
      ...computedPackaging.filter((p) => p.qtyNeeded > 0).map((p) => ({ itemId: p.itemId, quantity: p.qtyNeeded })),
    ];
    const firstIng = computedIngredients[0];
    const defaultLabel = `${firstIng?.name || 'Custom Blend'} (${sizeNum}ml ×${countNum})`;

    const sellNum = round2(Number(targetSellPrice) || 0);
    const liquidCostOnly = round2(computedIngredients.reduce((s, i) => s + i.cost, 0));
    const exactCostPerMl = actualTotalVol > 0 ? round2(liquidCostOnly / actualTotalVol) : 0;
    const oilIng = computedIngredients[0];
    const mixNameFinal =
      mixOutputName.trim() ||
      batchName.trim() ||
      `${oilIng?.name || 'Custom'} ${mixOutputCategory === 'Perfumes' ? 'Perfume Mix' : 'Attar Mix'}`;
    const mixStockOutput =
      saveMixToStock && purpose === 'Restock / Maceration'
        ? {
            name: mixNameFinal,
            category: mixOutputCategory,
            volumeMl: actualTotalVol,
            costPerMl: exactCostPerMl,
            formula: {
              oilPct: oilIng?.pct || 0,
              ingredients: computedIngredients.map((i) => ({ name: i.name, pct: i.pct, qty: i.qtyNeeded })),
            },
            notes: `Mixed from ${computedIngredients.map((i) => `${i.name} ${i.pct}%`).join(' + ')}`,
          }
        : null;

    onCreateBatch(
      {
        name: batchName.trim() || defaultLabel,
        purpose,
        countInPL: Boolean(countInPL),
        targetSellPrice: sellNum,
        oilId: firstIng?.itemId || '',
        oilName: firstIng?.name || 'Custom Blend',
        bottleSize: sizeNum,
        bottleCount: countNum,
        totalVolume: actualTotalVol,
        totalCost,
        costPerBottle,
        costPerMl: exactCostPerMl,
        ingredients: computedIngredients.map((i) => ({
          itemId: i.itemId,
          name: i.name,
          unit: i.unit,
          pct: i.pct,
          qty: i.qtyNeeded,
        })),
        packaging: computedPackaging.map((p) => ({
          itemId: p.itemId,
          name: p.name,
          qty: p.qtyNeeded,
        })),
        mixDate: today,
        restDays: rd,
        readyDate: addDaysISO(today, rd),
        status: rd === 0 ? 'Ready' : 'Macerating',
        savedToStockName: mixStockOutput?.name || '',
      },
      deductNow ? allDeductions : [],
      mixStockOutput
    );
    setBatchName('');
    setMixOutputName('');
    setTargetSellPrice('');
  };

  const handleSaveAsProduct = () => {
    if (!onCreateProductFromLab || computedIngredients.length === 0) return;
    const perBottleBom = [
      ...computedIngredients
        .filter((i) => i.qtyNeeded > 0)
        .map((i) => ({ itemId: i.itemId, quantity: round2(i.qtyNeeded / countNum) })),
      ...computedPackaging
        .filter((p) => p.qtyNeeded > 0)
        .map((p) => ({ itemId: p.itemId, quantity: round2(p.qtyNeeded / countNum) })),
    ];
    const suggestedPrice =
      Number(targetSellPrice) > 0
        ? round2(Number(targetSellPrice))
        : Math.ceil((costPerBottle / 0.5) / 10) * 10;
    onCreateProductFromLab({
      name: batchName.trim() || `${computedIngredients[0].name} Custom ${sizeNum}ml`,
      type: 'single',
      sellingPrice: suggestedPrice,
      readyStock: 0,
      costMode: 'auto',
      manualCost: costPerBottle,
      bom: perBottleBom,
      bundleItems: [],
    });
  };

  const targetPriceNum = round2(Number(targetSellPrice) || 0);
  const estProfitPerBottle = round2(targetPriceNum - costPerBottle);
  const estMarginPct = targetPriceNum > 0 ? Math.round((estProfitPerBottle / targetPriceNum) * 100) : 0;

  const today = getTodayISO();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Custom Fragrance Lab Calculator */}
      <div className="surface-card">
        <div className="card-header">
          <h2 className="card-title">
            <FlaskConical size={16} style={{ color: 'var(--gold)' }} />
            Custom Lab & Mixture Builder
          </h2>
          <div className="segmented" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`segmented-btn ${mixMode === 'percent' ? 'active' : ''}`}
              style={{ minHeight: 30, padding: '0 11px', fontSize: 11.5 }}
              onClick={() => setMixMode('percent')}
            >
              % Ratio
            </button>
            <button
              type="button"
              className={`segmented-btn ${mixMode === 'direct' ? 'active' : ''}`}
              style={{ minHeight: 30, padding: '0 11px', fontSize: 11.5 }}
              onClick={() => setMixMode('direct')}
            >
              Direct ml/g
            </button>
          </div>
        </div>

        <form className="form-stack" onSubmit={handleMix}>
          {/* Saved Recipes & Quick Formula Presets */}
          <div className="field">
            <div className="field-label">
              <span>Quick Formulas & Saved Recipes</span>
              <button
                type="button"
                className="btn btn-gold-outline btn-xs"
                onClick={() => setShowSaveRecipe((v) => !v)}
              >
                <BookmarkPlus size={12} /> Save Formula
              </button>
            </div>
            <div className="lab-recipe-bar">
              <button type="button" className="chip" onClick={() => applyPreset(30, 10, 60)}>Extrait 30/10/60</button>
              <button type="button" className="chip" onClick={() => applyPreset(25, 5, 70)}>EDP 25/5/70</button>
              <button type="button" className="chip" onClick={() => applyPreset(20, 5, 75)}>EDT 20/5/75</button>
              <button type="button" className="chip" onClick={() => applyPreset(100, 0, 0)}>Pure 100%</button>
              {savedRecipes.map((rcp) => (
                <span key={rcp.id} className="chip active" style={{ gap: 6, paddingRight: 8 }}>
                  <button type="button" onClick={() => applyRecipe(rcp)} style={{ fontWeight: 600 }}>
                    {rcp.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteRecipe(rcp.id)}
                    aria-label={`Delete recipe ${rcp.name}`}
                    style={{ opacity: 0.7, fontSize: 12, lineHeight: 1 }}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>

            {showSaveRecipe && (
              <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                <input
                  className="input"
                  style={{ minHeight: 38 }}
                  placeholder="Recipe name (e.g. My Signature Bakhur 30%)"
                  value={recipeNameDraft}
                  onChange={(e) => setRecipeNameDraft(e.target.value)}
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveRecipe} disabled={!recipeNameDraft.trim()}>
                  Save
                </button>
              </div>
            )}
          </div>

          {/* Bottle Size Picker + Custom Size */}
          <div className="field">
            <span className="field-label">Bottle Size (ml)</span>
            <div className="quick-add-row">
              {bottleSizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`chip num ${Number(bottleSize) === sz ? 'active' : ''}`}
                  onClick={() => setBottleSize(String(sz))}
                >
                  {sz} ml
                </button>
              ))}
              <div style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                <input
                  className="input num"
                  type="number"
                  step="any"
                  min="0.5"
                  placeholder="Custom"
                  value={newSizeDraft}
                  onChange={(e) => setNewSizeDraft(e.target.value)}
                  style={{ width: 82, minHeight: 33, padding: '0 8px', fontSize: 12, borderRadius: 999 }}
                />
                <button type="button" className="btn btn-secondary btn-xs" onClick={handleAddCustomSize} disabled={!newSizeDraft}>
                  + Add
                </button>
              </div>
            </div>
          </div>

          <div className="form-grid-3">
            <div className="field">
              <label className="field-label" htmlFor="lab-name">Batch Name</label>
              <input id="lab-name" className="input" placeholder="e.g. Eid Batch #14" value={batchName} onChange={(e) => setBatchName(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="lab-purpose">Purpose</label>
              <select
                id="lab-purpose"
                value={purpose}
                onChange={(e) => {
                  const val = e.target.value;
                  setPurpose(val);
                  setCountInPL(val === 'Experimental / R&D' || val === 'Personal / Gift');
                }}
              >
                <option value="Restock / Maceration">Restock / Maceration</option>
                <option value="Experimental / R&D">Experimental / Custom Trial</option>
                <option value="Personal / Gift">Personal / Gift Blend</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="lab-sell">Target Sell / Bottle (৳)</label>
              <input
                id="lab-sell"
                className="input num"
                type="number"
                min="0"
                placeholder="optional"
                value={targetSellPrice}
                onChange={(e) => setTargetSellPrice(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="lab-count">Bottles</label>
              <input id="lab-count" className="input num" type="number" min="1" step="1" value={bottleCount} onChange={(e) => setBottleCount(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="lab-rest">Macerate (days)</label>
              <input id="lab-rest" className="input num" type="number" min="0" step="1" value={restDays} onChange={(e) => setRestDays(e.target.value)} />
            </div>
          </div>

          {/* Dynamic Liquid Ingredients List */}
          <div className="field">
            <div className="field-label">
              <span>
                Ingredients ({mixMode === 'percent' ? `Total: ${totalPct}%` : `Total: ${formatQty(actualTotalVol, 'ml')}`})
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                {mixMode === 'percent' && pctWarning && rows.length > 0 && (
                  <button type="button" className="btn btn-secondary btn-xs" onClick={autoBalanceLast}>
                    <Scale size={12} /> Balance to 100%
                  </button>
                )}
                <button type="button" className="btn btn-gold-outline btn-xs" onClick={addIngredientRow}>
                  <Plus size={12} /> Add Ingredient
                </button>
              </div>
            </div>

            <div className="bom-edit-list">
              {rows.map((row, idx) => {
                const inv = inventoryMap.get(row.itemId);
                return (
                  <div className="lab-row" key={idx}>
                    <select
                      className="select-control"
                      value={row.itemId}
                      onChange={(e) => setRows((p) => p.map((r, i) => (i === idx ? { ...r, itemId: e.target.value } : r)))}
                      style={{ minHeight: 40, width: '100%' }}
                    >
                      {inventory.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.name} ({formatQty(it.stock, it.unit)})
                        </option>
                      ))}
                    </select>
                    <input
                      className="input num"
                      type="number"
                      step="any"
                      min="0"
                      value={row.value}
                      onChange={(e) => setRows((p) => p.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)))}
                      placeholder={mixMode === 'percent' ? '%' : inv?.unit || 'ml'}
                      style={{ minHeight: 40, textAlign: 'center', padding: '0 8px' }}
                      aria-label={mixMode === 'percent' ? 'Percentage' : 'Quantity'}
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 34, height: 40, color: 'var(--crimson-text)' }}
                      onClick={() => setRows((p) => p.filter((_, i) => i !== idx))}
                      disabled={rows.length === 1}
                      aria-label="Remove ingredient"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
            {pctWarning && (
              <span style={{ fontSize: 11.5, color: 'var(--amber-text)' }}>
                Formula currently sums to {totalPct}% (recommended: 100%).
              </span>
            )}
          </div>

          {/* Optional Packaging Items */}
          <div className="field">
            <div className="field-label">
              <span>Optional Packaging (Bottles, Caps, Boxes)</span>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={addPackagingRow}
                disabled={packagingItems.length === 0}
              >
                <Package size={12} /> Add Packaging
              </button>
            </div>
            {packagingRows.length > 0 && (
              <div className="bom-edit-list">
                {packagingRows.map((row, idx) => (
                  <div className="lab-row" key={idx}>
                    <select
                      className="select-control"
                      value={row.itemId}
                      onChange={(e) => setPackagingRows((p) => p.map((r, i) => (i === idx ? { ...r, itemId: e.target.value } : r)))}
                      style={{ minHeight: 40, width: '100%' }}
                    >
                      {packagingItems.map((it) => (
                        <option key={it.id} value={it.id}>{it.name} ({formatQty(it.stock, it.unit)})</option>
                      ))}
                    </select>
                    <input
                      className="input num"
                      type="number"
                      min="1"
                      step="1"
                      value={row.qtyPerBatch}
                      onChange={(e) => setPackagingRows((p) => p.map((r, i) => (i === idx ? { ...r, qtyPerBatch: e.target.value } : r)))}
                      style={{ minHeight: 40, textAlign: 'center', padding: '0 8px' }}
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 34, height: 40, color: 'var(--crimson-text)' }}
                      onClick={() => setPackagingRows((p) => p.filter((_, i) => i !== idx))}
                      aria-label="Remove packaging"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Batch Breakdown & Costing */}
          <div className="summary-box">
            {computedIngredients.map((i) => (
              <div className="summary-row" key={i.itemId}>
                <span>{i.name} ({i.pct}%)</span>
                <strong className="num" style={{ color: i.short ? 'var(--crimson-text)' : 'var(--text-primary)' }}>
                  {formatQty(i.qtyNeeded, i.unit)} / {formatQty(i.available, i.unit)} · {formatBDT(i.cost)}
                </strong>
              </div>
            ))}
            {computedPackaging.map((p) => (
              <div className="summary-row" key={`pkg-${p.itemId}`}>
                <span>{p.name}</span>
                <strong className="num" style={{ color: p.short ? 'var(--crimson-text)' : 'var(--text-primary)' }}>
                  {formatQty(p.qtyNeeded, p.unit)} / {formatQty(p.available, p.unit)} · {formatBDT(p.cost)}
                </strong>
              </div>
            ))}
            <div className="summary-row total">
              <span>Total ({formatQty(actualTotalVol, 'ml')} · <strong className="num">{formatBDT(costPerMl, { decimals: 2 })}/ml</strong>)</span>
              <strong className="num">{formatBDT(totalCost)} ({formatBDT(costPerBottle)}/bottle)</strong>
            </div>
            {costPerMl > 0 && (
              <div className="summary-row" style={{ fontSize: 12 }}>
                <span>Auto Mix Cost ({mixOutputCategory === 'Perfumes' ? 'Perfume' : 'Attar'} sizes)</span>
                <strong className="num" style={{ color: 'var(--gold-bright)' }}>
                  {mixOutputCategory === 'Perfumes'
                    ? `15ml: ${formatBDT(costPerMl * 15, { decimals: 2 })} · 30ml: ${formatBDT(costPerMl * 30, { decimals: 2 })}`
                    : `3ml: ${formatBDT(costPerMl * 3, { decimals: 2 })} · 6ml: ${formatBDT(costPerMl * 6, { decimals: 2 })}`}
                </strong>
              </div>
            )}
            {targetPriceNum > 0 && (
              <div className={`summary-row ${estProfitPerBottle < 0 ? 'loss' : ''}`}>
                <span>Est. Profit @ {formatBDT(targetPriceNum)}/bottle ({estMarginPct}% margin)</span>
                <strong className="num" style={{ color: estProfitPerBottle >= 0 ? 'var(--emerald-text)' : 'var(--crimson-text)' }}>
                  {formatBDT(estProfitPerBottle)}/bottle · {formatBDT(estProfitPerBottle * countNum)} batch
                </strong>
              </div>
            )}
          </div>

          {hasShortage && (
            <div className="callout callout-error">
              <AlertTriangle size={15} style={{ flexShrink: 0 }} />
              <span>Insufficient stock for one or more selected ingredients or packaging items.</span>
            </div>
          )}

          {/* Save Full Mix straight into Inventory (so customer orders deduct from Mix Stock!) */}
          {purpose === 'Restock / Maceration' && (
            <div className="surface-card" style={{ padding: '12px 14px', background: 'var(--gold-soft)', borderColor: 'var(--border-gold)' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: 'var(--text-primary)' }}>
                <input
                  type="checkbox"
                  checked={saveMixToStock}
                  onChange={(e) => setSaveMixToStock(e.target.checked)}
                  style={{ appearance: 'auto', WebkitAppearance: 'auto', width: 16, height: 16 }}
                />
                Save finished {formatQty(actualTotalVol, 'ml')} Mix to Inventory Stock ({formatBDT(costPerMl, { decimals: 2 })}/ml)
              </label>
              {saveMixToStock && (
                <div className="form-grid-2" style={{ marginTop: 10 }}>
                  <div className="field">
                    <label className="field-label" htmlFor="lab-mix-cat">Mix Type</label>
                    <select id="lab-mix-cat" value={mixOutputCategory} onChange={(e) => setMixOutputCategory(e.target.value)}>
                      <option value="Attar Oils">Attar Oil Mix (3ml / 6ml)</option>
                      <option value="Perfumes">Perfume Mix (15ml / 30ml)</option>
                    </select>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="lab-mix-name">Mix Stock Name</label>
                    <input
                      id="lab-mix-name"
                      className="input"
                      placeholder={`${computedIngredients[0]?.name || 'Custom'} ${mixOutputCategory === 'Perfumes' ? 'Perfume Mix' : 'Attar Mix'}`}
                      value={mixOutputName}
                      onChange={(e) => setMixOutputName(e.target.value)}
                      style={{ minHeight: 38 }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={deductNow}
                  onChange={(e) => setDeductNow(e.target.checked)}
                  style={{ appearance: 'auto', WebkitAppearance: 'auto', width: 16, height: 16 }}
                />
                Auto-deduct raw oils, IPM, DPG, booster &amp; alcohol
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer', color: countInPL ? 'var(--amber-text)' : 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={countInPL}
                  onChange={(e) => setCountInPL(e.target.checked)}
                  style={{ appearance: 'auto', WebkitAppearance: 'auto', width: 16, height: 16 }}
                />
                Count batch cost in monthly P&amp;L (R&amp;D / Personal)
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
              {onCreateProductFromLab && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={computedIngredients.length === 0 || actualTotalVol <= 0}
                  onClick={handleSaveAsProduct}
                >
                  <BookmarkPlus size={14} /> Save as Product
                </button>
              )}
              <button type="submit" className="btn btn-primary btn-sm" disabled={computedIngredients.length === 0 || actualTotalVol <= 0 || hasShortage}>
                <FlaskConical size={15} /> {purpose === 'Restock / Maceration' && saveMixToStock ? 'Make Mix & Add to Stock' : purpose === 'Restock / Maceration' ? 'Start Maceration Batch' : 'Mix, Deduct & Log'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Maceration Tracker */}
      <div className="surface-card" style={{ marginTop: 0 }}>
        <div className="card-header">
          <h2 className="card-title"><Clock size={16} style={{ color: 'var(--gold)' }} /> Maceration & Lab Batches ({batches.length})</h2>
        </div>
        {batches.length === 0 ? (
          <p className="card-meta">No batches logged yet.</p>
        ) : (
          <div className="shortage-list">
            {[...batches].sort((a, b) => (b.mixDate || '').localeCompare(a.mixDate || '')).map((b) => {
              const daysLeft = daysBetweenISO(today, b.readyDate);
              const isReady = b.status === 'Ready' || (b.status === 'Macerating' && daysLeft <= 0);
              const ingSummary = Array.isArray(b.ingredients) && b.ingredients.length > 0
                ? b.ingredients.map((x) => `${x.name} ${x.qty}${x.unit}`).join(' · ')
                : `${b.oilPct}% oil · ${b.oilUsed}ml ${b.oilName}`;
              return (
                <div className="shortage-row" key={b.id} style={{ flexWrap: 'wrap' }}>
                  <div className="shortage-info" style={{ minWidth: 180 }}>
                    <div className="shortage-name">
                      <span>{b.name}</span>
                      {b.purpose && b.purpose !== 'Restock / Maceration' && (
                        <span className="badge badge-blue">{b.purpose === 'Experimental / R&D' ? 'R&D Trial' : b.purpose}</span>
                      )}
                      {b.countInPL && (
                        <span className="badge badge-low num">P&L: -{formatBDT(b.totalCost)}</span>
                      )}
                      {b.status === 'Bottled' ? (
                        <span className="badge badge-neutral">Bottled</span>
                      ) : isReady ? (
                        <span className="badge badge-ok"><CheckCircle2 size={11} /> Ready to Bottle!</span>
                      ) : (
                        <span className="badge badge-low num">{daysLeft}d left</span>
                      )}
                      {b.costPerBottle > 0 && <span className="badge badge-gold num">{formatBDT(b.costPerBottle)}/bottle</span>}
                    </div>
                    <div className="shortage-detail num">
                      {ingSummary} · Ready {formatDateShort(b.readyDate)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {b.status !== 'Bottled' && (
                      <button type="button" className="btn btn-emerald btn-xs" onClick={() => onUpdateBatchStatus(b.id, 'Bottled')}>
                        Mark Bottled
                      </button>
                    )}
                    <button type="button" className="icon-btn" style={{ width: 30, height: 30, color: 'var(--crimson-text)' }} onClick={() => onDeleteBatch(b.id)} aria-label="Delete batch">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Stock Adjustment Log */}
      <div className="surface-card" style={{ marginTop: 0 }}>
        <div className="card-header">
          <h2 className="card-title"><History size={16} style={{ color: 'var(--gold)' }} /> Sample / Waste / Adjustment Log ({adjustments.length})</h2>
        </div>
        {adjustments.length === 0 ? (
          <p className="card-meta">Use “Adjust” on any stock card to record testers, spillage, or damaged items.</p>
        ) : (
          <div className="shortage-list">
            {[...adjustments].reverse().slice(0, 15).map((adj) => (
              <div className="shortage-row" key={adj.id}>
                <div className="shortage-info">
                  <div className="shortage-name"><span>{adj.itemName}</span> <span className="badge badge-neutral">{adj.reason}</span></div>
                  <div className="shortage-detail">{formatDateShort(adj.date)}{adj.note ? ` · ${adj.note}` : ''}</div>
                </div>
                <span className="num" style={{ fontWeight: 700, color: adj.delta < 0 ? 'var(--crimson-text)' : 'var(--emerald-text)' }}>
                  {adj.delta > 0 ? '+' : ''}{formatQty(adj.delta, adj.unit)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
