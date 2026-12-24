import { useMemo, useState } from 'react';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { formatBDT, formatQty, round2 } from '../utils/constants';

export function ProductModal({ open, product, inventory, onClose, onSave }) {
  const isEditing = Boolean(product?.id);
  const [name, setName] = useState(product?.name || '');
  const [sellingPrice, setSellingPrice] = useState(
    product ? String(product.sellingPrice ?? '') : ''
  );
  const [costMode, setCostMode] = useState(product?.costMode || 'auto');
  const [manualCost, setManualCost] = useState(
    product ? String(product.manualCost ?? '') : ''
  );
  const [bom, setBom] = useState(() => {
    if (product) {
      return (product.bom || []).map((line) => ({
        itemId: line.itemId,
        quantity: String(line.quantity),
      }));
    }
    return inventory.length > 0
      ? [{ itemId: inventory[0].id, quantity: inventory[0].unit === 'ml' ? '30' : '1' }]
      : [];
  });
  const [error, setError] = useState('');

  const inventoryMap = useMemo(() => {
    const map = new Map();
    for (const item of inventory) map.set(item.id, item);
    return map;
  }, [inventory]);

  const autoCost = useMemo(() => {
    let total = 0;
    for (const line of bom) {
      const inv = inventoryMap.get(line.itemId);
      const q = Number(line.quantity) || 0;
      if (inv && q > 0) {
        total += (Number(inv.costPerUnit) || 0) * q;
      }
    }
    return round2(total);
  }, [bom, inventoryMap]);

  const effectiveCost = costMode === 'auto' ? autoCost : round2(Number(manualCost) || 0);
  const priceNum = round2(Number(sellingPrice) || 0);
  const unitProfit = round2(priceNum - effectiveCost);
  const margin = priceNum > 0 ? Math.round((unitProfit / priceNum) * 100) : 0;

  const addBomRow = () => {
    if (inventory.length === 0) return;
    const used = new Set(bom.map((b) => b.itemId));
    const nextItem = inventory.find((it) => !used.has(it.id)) || inventory[0];
    setBom((prev) => [
      ...prev,
      { itemId: nextItem.id, quantity: nextItem.unit === 'ml' ? '10' : '1' },
    ]);
  };

  const updateBomRow = (index, field, value) => {
    setBom((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const removeBomRow = (index) => {
    setBom((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a product name.');
      return;
    }
    if (Number.isNaN(priceNum) || priceNum <= 0) {
      setError('Please enter a valid selling price greater than 0.');
      return;
    }

    const cleanedBom = [];
    for (const line of bom) {
      if (!line.itemId) continue;
      const q = Number(line.quantity);
      if (Number.isNaN(q) || q <= 0) {
        setError('Each linked component must have a quantity greater than 0.');
        return;
      }
      cleanedBom.push({ itemId: line.itemId, quantity: q });
    }

    onSave({
      id: product?.id,
      name: trimmed,
      sellingPrice: priceNum,
      costMode,
      manualCost: costMode === 'auto' ? autoCost : round2(Number(manualCost) || 0),
      bom: cleanedBom,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Product & BOM' : 'Create Product'}
      subtitle="Link inventory items to auto-deduct on every order"
      maxWidth={600}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="product-form" className="btn btn-primary">
            {isEditing ? 'Save Product' : 'Create Product'}
          </button>
        </>
      }
    >
      <form id="product-form" className="form-stack" onSubmit={handleSubmit}>
        {error && (
          <div className="callout callout-error">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="prod-name">
            Product Name
          </label>
          <input
            id="prod-name"
            className="input"
            type="text"
            placeholder='e.g. "Irani Bakhur 30ml" or "6ml Roll-On Attar"'
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="prod-price">
              Selling Price (৳)
            </label>
            <input
              id="prod-price"
              className="input num"
              type="number"
              step="any"
              min="1"
              placeholder="e.g. 1650"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="prod-cost-mode">
              Cost Price Method
            </label>
            <select
              id="prod-cost-mode"
              value={costMode}
              onChange={(e) => setCostMode(e.target.value)}
            >
              <option value="auto">Auto-calculate from BOM</option>
              <option value="manual">Enter manually (৳)</option>
            </select>
          </div>
        </div>

        {costMode === 'manual' && (
          <div className="field">
            <label className="field-label" htmlFor="prod-manual-cost">
              Manual Cost Price (৳)
              {autoCost > 0 && <span className="field-hint">BOM est: {formatBDT(autoCost)}</span>}
            </label>
            <input
              id="prod-manual-cost"
              className="input num"
              type="number"
              step="any"
              min="0"
              placeholder="e.g. 900"
              value={manualCost}
              onChange={(e) => setManualCost(e.target.value)}
            />
          </div>
        )}

        <div className="field">
          <div className="field-label">
            <span>Linked Inventory Components (per 1 unit sold)</span>
            <button
              type="button"
              className="btn btn-gold-outline btn-xs"
              onClick={addBomRow}
              disabled={inventory.length === 0}
            >
              <Plus size={13} /> Add Component
            </button>
          </div>

          {inventory.length === 0 ? (
            <div className="callout callout-warn">
              Add raw stock items in Inventory first to link a Bill of Materials.
            </div>
          ) : bom.length === 0 ? (
            <p className="field-hint" style={{ padding: '6px 0' }}>
              No components linked. Orders for this product will not auto-deduct stock.
            </p>
          ) : (
            <div className="bom-edit-list">
              {bom.map((row, idx) => {
                const inv = inventoryMap.get(row.itemId);
                return (
                  <div className="bom-edit-row" key={idx}>
                    <select
                      className="select-control"
                      value={row.itemId}
                      onChange={(e) => updateBomRow(idx, 'itemId', e.target.value)}
                      style={{ minHeight: 42, width: '100%' }}
                      aria-label="Inventory component"
                    >
                      {inventory.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.name} ({it.unit})
                        </option>
                      ))}
                    </select>
                    <input
                      className="input num"
                      type="number"
                      step="any"
                      min="0.01"
                      value={row.quantity}
                      onChange={(e) => updateBomRow(idx, 'quantity', e.target.value)}
                      placeholder={inv ? inv.unit : 'qty'}
                      title={inv ? `Deduct per 1 unit (${inv.unit})` : 'Quantity'}
                      style={{ minHeight: 42, padding: '0 10px' }}
                      aria-label="Quantity per unit"
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => removeBomRow(idx)}
                      style={{ width: 36, height: 42, color: '#ef8a8a' }}
                      aria-label="Remove component"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}
              <p className="field-hint">
                Example: 30 ml oil + 1 bottle + 1 box + 1 packet per 1 sold unit.
              </p>
            </div>
          )}
        </div>

        <div className="summary-box">
          <div className="summary-row">
            <span>Unit Cost ({costMode === 'auto' ? 'Auto BOM' : 'Manual'})</span>
            <strong className="num">{formatBDT(effectiveCost)}</strong>
          </div>
          <div className="summary-row">
            <span>Selling Price</span>
            <strong className="num">{formatBDT(priceNum)}</strong>
          </div>
          <div className={`summary-row total ${unitProfit < 0 ? 'loss' : ''}`}>
            <span>Profit per Unit ({margin}% margin)</span>
            <strong className="num">{formatBDT(unitProfit)}</strong>
          </div>
          {bom.length > 0 && (
            <div className="summary-row" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              <span>Deducts per sale:</span>
              <span>
                {bom
                  .map((b) => {
                    const it = inventoryMap.get(b.itemId);
                    return it ? `${formatQty(b.quantity, it.unit)} ${it.name}` : null;
                  })
                  .filter(Boolean)
                  .slice(0, 2)
                  .join(' · ')}
                {bom.length > 2 ? ` +${bom.length - 2}` : ''}
              </span>
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}
