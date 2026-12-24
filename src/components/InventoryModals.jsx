import { useState } from 'react';
import { Plus, AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import {
  CATEGORIES,
  GRADES,
  getDefaultThreshold,
  getDefaultUnit,
  formatQty,
  formatBDT,
} from '../utils/constants';

export function InventoryItemModal({ open, item, onClose, onSave }) {
  const isEditing = Boolean(item?.id);
  const [name, setName] = useState(item?.name || '');
  const [category, setCategory] = useState(item?.category || 'Fragrance Oils');
  const [unit, setUnit] = useState(
    item?.unit || getDefaultUnit(item?.category || 'Fragrance Oils')
  );
  const [stock, setStock] = useState(item ? String(item.stock ?? '') : '');
  const [grade, setGrade] = useState(item ? item.grade || '' : 'Grade A');
  const [costPerUnit, setCostPerUnit] = useState(item ? String(item.costPerUnit ?? '') : '');
  const [threshold, setThreshold] = useState(
    item ? String(item.threshold ?? getDefaultThreshold(item.category)) : '150'
  );
  const [notes, setNotes] = useState(item?.notes || '');
  const [error, setError] = useState('');

  const handleCategoryChange = (nextCategory) => {
    setCategory(nextCategory);
    if (!isEditing) {
      setUnit(getDefaultUnit(nextCategory));
      setThreshold(String(getDefaultThreshold(nextCategory)));
      if (nextCategory !== 'Fragrance Oils' && grade === 'Grade A') {
        setGrade('');
      } else if (nextCategory === 'Fragrance Oils' && !grade) {
        setGrade('Grade A');
      }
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

    onSave({
      id: item?.id,
      name: trimmed,
      category,
      unit,
      stock: parsedStock,
      grade: grade.trim(),
      costPerUnit: parsedCost,
      threshold: parsedThreshold,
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
          <label className="field-label" htmlFor="inv-name">
            Item Name
          </label>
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
            <label className="field-label" htmlFor="inv-category">
              Category
            </label>
            <select
              id="inv-category"
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="inv-unit">
              Unit
            </label>
            <select id="inv-unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option value="ml">ml (milliliters)</option>
              <option value="pcs">pcs (pieces)</option>
              <option value="g">g (grams)</option>
            </select>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="inv-stock">
              Current Stock ({unit})
            </label>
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
            <label className="field-label" htmlFor="inv-cost">
              Cost per {unit} (৳)
            </label>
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
              {GRADES.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="inv-notes">
            Notes <span className="field-hint">optional</span>
          </label>
          <input
            id="inv-notes"
            className="input"
            type="text"
            placeholder="Supplier, batch, or bottle finish..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}

export function RestockModal({ open, item, onClose, onRestock }) {
  const [amount, setAmount] = useState('');
  const [newCost, setNewCost] = useState(item ? String(item.costPerUnit ?? '') : '');

  if (!item) return null;

  const presets = item.unit === 'ml' ? [50, 100, 250, 500, 1000] : [25, 50, 100, 200];
  const parsedAmt = Number(amount) || 0;
  const projected = (Number(item.stock) || 0) + parsedAmt;
  const costVal = Number(newCost);
  const purchaseTotal = parsedAmt > 0 && costVal >= 0 ? parsedAmt * costVal : 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (parsedAmt <= 0) return;
    onRestock(item.id, parsedAmt, Number.isNaN(costVal) ? item.costPerUnit : costVal);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Restock Item"
      subtitle={item.name}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="restock-form"
            className="btn btn-primary"
            disabled={parsedAmt <= 0}
          >
            <Plus size={16} />
            Add {parsedAmt > 0 ? formatQty(parsedAmt, item.unit) : 'Stock'}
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
            <span>Low-Stock Threshold</span>
            <strong className="num">{formatQty(item.threshold, item.unit)}</strong>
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
              <button
                key={p}
                type="button"
                className="chip"
                onClick={() => setAmount(String(p))}
              >
                +{p} {item.unit}
              </button>
            ))}
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="restock-qty">
              Quantity to Add ({item.unit})
            </label>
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
            <label className="field-label" htmlFor="restock-cost">
              Unit Cost (৳/{item.unit})
            </label>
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

        {purchaseTotal > 0 && (
          <div className="callout callout-gold">
            Estimated restock purchase value: <strong className="num">{formatBDT(purchaseTotal)}</strong>
          </div>
        )}
      </form>
    </Modal>
  );
}
