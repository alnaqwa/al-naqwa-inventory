import { useState } from 'react';
import { Plus, AlertTriangle, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Modal } from './Modal';
import {
  ADJUSTMENT_REASONS,
  CATEGORIES,
  FRAGRANCE_FAMILIES,
  GRADES,
  getDefaultThreshold,
  getDefaultUnit,
  getTodayISO,
  isFragranceLiquidCategory,
  formatQty,
  formatBDT,
} from '../utils/constants';

export function InventoryItemModal({ open, item, suppliers = [], onClose, onSave }) {
  const isEditing = Boolean(item?.id);
  const [name, setName] = useState(item?.name || '');
  const [category, setCategory] = useState(item?.category || 'Attar Oils');
  const [unit, setUnit] = useState(
    item?.unit || getDefaultUnit(item?.category || 'Attar Oils')
  );
  const [stock, setStock] = useState(item ? String(item.stock ?? '') : '');
  const [grade, setGrade] = useState(item ? item.grade || '' : 'Grade A');
  const [costPerUnit, setCostPerUnit] = useState(item ? String(item.costPerUnit ?? '') : '');
  const [threshold, setThreshold] = useState(
    item ? String(item.threshold ?? getDefaultThreshold(item.category)) : '150'
  );
  const [formulaOilPct, setFormulaOilPct] = useState(
    item?.formula?.oilPct ? String(item.formula.oilPct) : ''
  );
  const [supplierId, setSupplierId] = useState(item?.supplierId || '');
  const [family, setFamily] = useState(item?.family || '');
  const [notes, setNotes] = useState(item?.notes || '');
  const [error, setError] = useState('');

  const handleCategoryChange = (nextCategory) => {
    setCategory(nextCategory);
    if (!isEditing) {
      setUnit(getDefaultUnit(nextCategory));
      setThreshold(String(getDefaultThreshold(nextCategory)));
      if (!isFragranceLiquidCategory(nextCategory) && grade === 'Grade A') setGrade('');
      else if (isFragranceLiquidCategory(nextCategory) && !grade) setGrade('Grade A');
      if (nextCategory === 'Perfumes' && !formulaOilPct) setFormulaOilPct('25');
      else if ((nextCategory === 'Attar Oils' || nextCategory === 'Perfume Oils') && !formulaOilPct) setFormulaOilPct('50');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter an item name.');
      return;
    }
    const parsedStock = Number(stock);
    const parsedCost = Number(costPerUnit);
    const parsedThreshold = Number(threshold);
    if (Number.isNaN(parsedStock) || parsedStock < 0) {
      setError('Stock quantity must be 0 or higher.');
      return;
    }
    if (Number.isNaN(parsedCost) || parsedCost < 0) {
      setError('Cost per unit must be 0 or higher.');
      return;
    }
    if (Number.isNaN(parsedThreshold) || parsedThreshold < 0) {
      setError('Low-stock alert threshold must be 0 or higher.');
      return;
    }
    const pctNum = Number(formulaOilPct);
    const formula =
      isFragranceLiquidCategory(category) && pctNum > 0 && pctNum <= 100
        ? { ...(item?.formula || {}), oilPct: pctNum }
        : null;
    onSave({
      id: item?.id,
      name: trimmed,
      category,
      unit,
      stock: parsedStock,
      grade: grade.trim(),
      costPerUnit: parsedCost,
      threshold: parsedThreshold,
      supplierId,
      family,
      formula,
      notes: notes.trim(),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Inventory Item' : 'Add Inventory Item'}
      subtitle={isEditing ? `Updating ${item.name}` : 'Smart defaults set unit & low-stock alert by category'}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="inventory-item-form" className="btn btn-primary">
            {isEditing ? 'Save Changes' : 'Add Item'}
          </button>
        </>
      }
    >
      <form id="inventory-item-form" className="form-stack" onSubmit={handleSubmit}>
        {error && (
          <div className="callout callout-error">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="inv-name">Item Name</label>
          <input
            id="inv-name"
            className="input"
            type="text"
            placeholder='e.g. "Irani Bakhur", "30ml Spray Bottle"'
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="inv-category">Category</label>
            <select id="inv-category" value={category} onChange={(e) => handleCategoryChange(e.target.value)}>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="inv-unit">Unit</label>
            <select id="inv-unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option value="ml">ml (milliliters)</option>
              <option value="pcs">pcs (pieces)</option>
              <option value="g">g (grams)</option>
            </select>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="inv-stock">Current Stock ({unit})</label>
            <input
              id="inv-stock"
              className="input num"
              type="number"
              step="any"
              min="0"
              placeholder="e.g. 500"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="inv-cost">Cost per {unit} (৳)</label>
            <input
              id="inv-cost"
              className="input num"
              type="number"
              step="any"
              min="0"
              placeholder="e.g. 28"
              value={costPerUnit}
              onChange={(e) => setCostPerUnit(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="inv-threshold">
              Low-Stock Alert ({unit})
              <span className="field-hint">default: {getDefaultThreshold(category)}</span>
            </label>
            <input
              id="inv-threshold"
              className="input num"
              type="number"
              step="any"
              min="0"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="inv-grade">
              Grade <span className="field-hint">optional</span>
            </label>
            <input
              id="inv-grade"
              className="input"
              list="grade-suggestions"
              placeholder="Grade A, Premium..."
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
            />
            <datalist id="grade-suggestions">
              {GRADES.map((g) => <option key={g} value={g} />)}
            </datalist>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="inv-supplier">
              Supplier <span className="field-hint">optional</span>
            </label>
            <select id="inv-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">None selected</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="inv-family">
              Scent Family <span className="field-hint">optional</span>
            </label>
            <select id="inv-family" value={family} onChange={(e) => setFamily(e.target.value)}>
              <option value="">Not applicable</option>
              {FRAGRANCE_FAMILIES.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
        </div>

        {isFragranceLiquidCategory(category) && (
          <div className="surface-card" style={{ padding: '12px 14px', background: 'var(--hover-tint)' }}>
            <div className="field-label" style={{ marginBottom: 6 }}>
              <span>Default Making Ratio (% Raw Oil vs Other)</span>
              <span className="field-hint">optional</span>
            </div>
            <div className="quick-add-row" style={{ marginBottom: 8 }}>
              <button type="button" className={`chip ${formulaOilPct === '50' ? 'active' : ''}`} style={{ minHeight: 28, fontSize: 11 }} onClick={() => setFormulaOilPct('50')}>
                Attar 50% / 50%
              </button>
              <button type="button" className={`chip ${formulaOilPct === '25' ? 'active' : ''}`} style={{ minHeight: 28, fontSize: 11 }} onClick={() => setFormulaOilPct('25')}>
                Perfume 25% / 75%
              </button>
              <button type="button" className={`chip ${formulaOilPct === '30' ? 'active' : ''}`} style={{ minHeight: 28, fontSize: 11 }} onClick={() => setFormulaOilPct('30')}>
                Extrait 30% / 70%
              </button>
              <button type="button" className={`chip ${formulaOilPct === '' || formulaOilPct === '100' ? 'active' : ''}`} style={{ minHeight: 28, fontSize: 11 }} onClick={() => setFormulaOilPct('100')}>
                Pure 100%
              </button>
            </div>
            <div className="form-grid-2" style={{ alignItems: 'center' }}>
              <div className="field">
                <label className="field-label" htmlFor="inv-oil-pct">Raw Oil %</label>
                <input id="inv-oil-pct" className="input num" type="number" min="1" max="100" step="any" placeholder="e.g. 50 or 25" value={formulaOilPct} onChange={(e) => setFormulaOilPct(e.target.value)} style={{ minHeight: 38 }} />
              </div>
              {Number(stock) > 0 && Number(formulaOilPct) > 0 && Number(formulaOilPct) < 100 && (
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  In <strong>{stock} {unit}</strong>:<br />
                  <strong className="num" style={{ color: 'var(--gold-bright)' }}>{Math.round(Number(stock) * Number(formulaOilPct) / 100 * 100) / 100} {unit}</strong> raw oil +{' '}
                  <strong className="num">{Math.round(Number(stock) * (100 - Number(formulaOilPct)) / 100 * 100) / 100} {unit}</strong> other
                </div>
              )}
            </div>
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="inv-notes">
            Notes <span className="field-hint">optional</span>
          </label>
          <input
            id="inv-notes"
            className="input"
            type="text"
            placeholder="Batch, bottle finish, scent vibe..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {isEditing && Array.isArray(item.priceHistory) && item.priceHistory.length > 0 && (
          <div className="summary-box">
            <div className="settings-title" style={{ marginBottom: 2 }}>Cost Price History</div>
            {[...item.priceHistory].reverse().slice(0, 5).map((ph, idx) => (
              <div className="summary-row" key={idx}>
                <span>{ph.date}</span>
                <strong className="num">{formatBDT(ph.costPerUnit, { decimals: Number.isInteger(Number(ph.costPerUnit)) ? 0 : 2 })} / {unit}</strong>
              </div>
            ))}
          </div>
        )}
      </form>
    </Modal>
  );
}

export function RestockModal({ open, item, suppliers = [], onClose, onRestock }) {
  const [amount, setAmount] = useState('');
  const [newCost, setNewCost] = useState(item ? String(item.costPerUnit ?? '') : '');
  const [supplierId, setSupplierId] = useState(item?.supplierId || '');
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');

  if (!item) return null;

  const presets = item.unit === 'ml' ? [50, 100, 250, 500, 1000] : [25, 50, 100, 200];
  const parsedAmt = Number(amount) || 0;
  const projected = (Number(item.stock) || 0) + parsedAmt;
  const costVal = Number(newCost);
  const oldCost = Number(item.costPerUnit) || 0;
  const priceDiff = !Number.isNaN(costVal) ? costVal - oldCost : 0;
  const purchaseTotal = parsedAmt > 0 && costVal >= 0 ? parsedAmt * costVal : 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (parsedAmt <= 0) return;
    onRestock(item.id, parsedAmt, Number.isNaN(costVal) ? oldCost : costVal, {
      supplierId,
      date,
      note: note.trim(),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Restock Item"
      subtitle={item.name}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="restock-form" className="btn btn-primary" disabled={parsedAmt <= 0}>
            <Plus size={16} /> Add {parsedAmt > 0 ? formatQty(parsedAmt, item.unit) : 'Stock'}
          </button>
        </>
      }
    >
      <form id="restock-form" className="form-stack" onSubmit={handleSubmit}>
        <div className="summary-box">
          <div className="summary-row">
            <span>Current Stock</span>
            <strong className="num">{formatQty(item.stock, item.unit)}</strong>
          </div>
          <div className="summary-row">
            <span>Previous Cost</span>
            <strong className="num">{formatBDT(oldCost, { decimals: Number.isInteger(oldCost) ? 0 : 2 })} / {item.unit}</strong>
          </div>
          {parsedAmt > 0 && (
            <div className="summary-row total">
              <span>After Restock</span>
              <strong className="num">{formatQty(projected, item.unit)}</strong>
            </div>
          )}
        </div>

        <div className="field">
          <span className="field-label">Quick Add Presets</span>
          <div className="quick-add-row">
            {presets.map((p) => (
              <button key={p} type="button" className="chip" onClick={() => setAmount(String(p))}>
                +{p} {item.unit}
              </button>
            ))}
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="restock-qty">Quantity to Add ({item.unit})</label>
            <input
              id="restock-qty"
              className="input num"
              type="number"
              step="any"
              min="0.01"
              placeholder="e.g. 100"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="restock-cost">Unit Cost (৳/{item.unit})</label>
            <input
              id="restock-cost"
              className="input num"
              type="number"
              step="any"
              min="0"
              value={newCost}
              onChange={(e) => setNewCost(e.target.value)}
            />
          </div>
        </div>

        {Math.abs(priceDiff) > 0.001 && (
          <div className={`callout ${priceDiff > 0 ? 'callout-warn' : 'callout-ok'}`}>
            {priceDiff > 0 ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
            <span>
              Supplier price {priceDiff > 0 ? 'increased' : 'dropped'} by{' '}
              <strong className="num">{formatBDT(Math.abs(priceDiff), { decimals: 2 })}/{item.unit}</strong> vs last batch.
            </span>
          </div>
        )}

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="restock-supplier">Supplier</label>
            <select id="restock-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">Unspecified</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="restock-date">Purchase Date</label>
            <input id="restock-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="restock-note">Batch / Invoice Note <span className="field-hint">optional</span></label>
          <input id="restock-note" className="input" type="text" placeholder="e.g. Chawkbazar memo #42" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        {purchaseTotal > 0 && (
          <div className="callout callout-gold">
            Restock purchase total: <strong className="num">{formatBDT(purchaseTotal)}</strong>
          </div>
        )}
      </form>
    </Modal>
  );
}

export function StockAdjustModal({ open, item, onClose, onAdjust }) {
  const [reason, setReason] = useState(ADJUSTMENT_REASONS[0]);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('deduct'); // deduct | add
  const [note, setNote] = useState('');

  if (!item) return null;

  const qty = Math.max(0, Number(amount) || 0);
  const delta = mode === 'deduct' ? -qty : qty;
  const nextStock = Math.max(0, (Number(item.stock) || 0) + delta);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (qty <= 0) return;
    onAdjust(item.id, delta, reason, note.trim());
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Stock Adjustment"
      subtitle={`${item.name} · Samples, testers, spillage or corrections`}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="adjust-form" className="btn btn-primary" disabled={qty <= 0}>
            <Minus size={15} /> Apply Adjustment
          </button>
        </>
      }
    >
      <form id="adjust-form" className="form-stack" onSubmit={handleSubmit}>
        <div className="segmented" style={{ marginBottom: 0 }}>
          <button type="button" className={`segmented-btn ${mode === 'deduct' ? 'active' : ''}`} onClick={() => setMode('deduct')}>
            Deduct Stock (-)
          </button>
          <button type="button" className={`segmented-btn ${mode === 'add' ? 'active' : ''}`} onClick={() => setMode('add')}>
            Add Correction (+)
          </button>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="adj-reason">Reason</label>
            <select id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
              {ADJUSTMENT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="adj-qty">Quantity ({item.unit})</label>
            <input
              id="adj-qty"
              className="input num"
              type="number"
              step="any"
              min="0.01"
              placeholder="e.g. 5"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="adj-note">Note <span className="field-hint">optional</span></label>
          <input id="adj-note" className="input" type="text" placeholder="e.g. Given to influencer as tester" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        <div className="summary-box">
          <div className="summary-row">
            <span>Current Stock</span>
            <strong className="num">{formatQty(item.stock, item.unit)}</strong>
          </div>
          <div className="summary-row total">
            <span>New Stock</span>
            <strong className="num">{formatQty(nextStock, item.unit)}</strong>
          </div>
        </div>
      </form>
    </Modal>
  );
}
