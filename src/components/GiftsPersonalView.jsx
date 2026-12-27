import { useMemo, useState } from 'react';
import { Plus, Trash2, Download, Gift, User, Sparkles, AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import {
  expandProductBom,
  formatBDT,
  formatDateShort,
  formatMonthLabel,
  formatQty,
  getCurrentMonthKey,
  getEffectiveUnitCost,
  getMonthKey,
  getTodayISO,
  round2,
} from '../utils/constants';
import { exportPersonalUsesCSV } from '../utils/csv';

const PURPOSES = [
  'Personal Use',
  'Gift (Family / Friend)',
  'PR / Influencer Gift',
  'Complimentary Sample',
];

function PersonalUseModal({ open, products, inventory, onClose, onSave }) {
  const inventoryMap = useMemo(() => new Map(inventory.map((i) => [i.id, i])), [inventory]);
  const productsMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const [itemKind, setItemKind] = useState(products.length > 0 ? 'product' : 'raw'); // product | raw
  const [selectedId, setSelectedId] = useState(
    products.length > 0 ? products[0].id : inventory[0]?.id || ''
  );
  const [deductFrom, setDeductFrom] = useState('raw'); // raw | ready
  const [quantity, setQuantity] = useState('1');
  const [purpose, setPurpose] = useState(PURPOSES[0]);
  const [recipient, setRecipient] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const switchKind = (next) => {
    setItemKind(next);
    setSelectedId(next === 'product' ? products[0]?.id || '' : inventory[0]?.id || '');
    setDeductFrom('raw');
    setError('');
  };

  const selectedProduct = itemKind === 'product' ? productsMap.get(selectedId) : null;
  const selectedInv = itemKind === 'raw' ? inventoryMap.get(selectedId) : null;
  const qtyNum = Math.max(0, Number(quantity) || 0);

  const preview = useMemo(() => {
    if (qtyNum <= 0) return { costValue: 0, rawDeductions: [], readyDeductions: [], shortMsg: '' };
    if (itemKind === 'product' && selectedProduct) {
      const unitCost = getEffectiveUnitCost(selectedProduct, inventoryMap, productsMap);
      const costValue = round2(unitCost * qtyNum);
      if (deductFrom === 'ready') {
        const avail = Number(selectedProduct.readyStock) || 0;
        return {
          costValue,
          rawDeductions: [],
          readyDeductions: [{ productId: selectedProduct.id, productName: selectedProduct.name, quantity: qtyNum }],
          shortMsg: qtyNum > avail ? `Only ${avail} ready stock available (switch to Raw BOM or lower qty).` : '',
        };
      }
      const flat = expandProductBom(selectedProduct, productsMap, qtyNum);
      const rawDeductions = [];
      const shorts = [];
      for (const [id, q] of flat.entries()) {
        const inv = inventoryMap.get(id);
        if (!inv) continue;
        rawDeductions.push({ itemId: id, itemName: inv.name, quantity: q, unit: inv.unit });
        if (q > (Number(inv.stock) || 0)) shorts.push(`${inv.name} (have ${formatQty(inv.stock, inv.unit)})`);
      }
      return {
        costValue,
        rawDeductions,
        readyDeductions: [],
        shortMsg: shorts.length > 0 ? `Insufficient stock: ${shorts.join(', ')}` : '',
      };
    }

    if (itemKind === 'raw' && selectedInv) {
      const costValue = round2((Number(selectedInv.costPerUnit) || 0) * qtyNum);
      const avail = Number(selectedInv.stock) || 0;
      return {
        costValue,
        rawDeductions: [{ itemId: selectedInv.id, itemName: selectedInv.name, quantity: qtyNum, unit: selectedInv.unit }],
        readyDeductions: [],
        shortMsg: qtyNum > avail ? `Only ${formatQty(avail, selectedInv.unit)} available in stock.` : '',
      };
    }

    return { costValue: 0, rawDeductions: [], readyDeductions: [], shortMsg: '' };
  }, [itemKind, selectedProduct, selectedInv, qtyNum, deductFrom, inventoryMap, productsMap]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (qtyNum <= 0) return setError('Quantity must be greater than 0.');
    if (!selectedProduct && !selectedInv) return setError('Please select a perfume or inventory item.');
    if (preview.shortMsg) return setError(preview.shortMsg);

    onSave({
      date: date || getTodayISO(),
      itemKind,
      itemId: selectedId,
      itemName: selectedProduct ? selectedProduct.name : selectedInv.name,
      unit: selectedProduct ? 'pcs' : selectedInv.unit,
      quantity: qtyNum,
      deductFrom: itemKind === 'product' ? deductFrom : 'raw',
      purpose,
      recipient: recipient.trim(),
      note: note.trim(),
      costValue: preview.costValue,
      deductions: preview.rawDeductions,
      readyDeductions: preview.readyDeductions,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log Gift / Personal Use"
      subtitle="Deducts stock accurately & balances True Net Profit (৳0 revenue)"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="personal-form" className="btn btn-primary" disabled={qtyNum <= 0 || Boolean(preview.shortMsg)}>
            <Gift size={15} /> Log & Deduct
          </button>
        </>
      }
    >
      <form id="personal-form" className="form-stack" onSubmit={handleSubmit}>
        {error && (
          <div className="callout callout-error">
            <AlertTriangle size={15} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <div className="segmented" style={{ marginBottom: 0 }}>
          <button type="button" className={`segmented-btn ${itemKind === 'product' ? 'active' : ''}`} onClick={() => switchKind('product')}>
            Perfume / Attar Product
          </button>
          <button type="button" className={`segmented-btn ${itemKind === 'raw' ? 'active' : ''}`} onClick={() => switchKind('raw')}>
            Raw Oil / Item
          </button>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="pu-item">
            {itemKind === 'product' ? 'Select Perfume / Attar / Bundle' : 'Select Inventory Item'}
          </label>
          <select id="pu-item" value={selectedId} onChange={(e) => { setSelectedId(e.target.value); setError(''); }}>
            {itemKind === 'product'
              ? products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} (ready: {p.readyStock || 0})</option>
                ))
              : inventory.map((i) => (
                  <option key={i.id} value={i.id}>{i.name} ({formatQty(i.stock, i.unit)})</option>
                ))}
          </select>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="pu-qty">
              Quantity ({itemKind === 'product' ? 'pcs' : selectedInv?.unit || 'unit'})
            </label>
            <input id="pu-qty" className="input num" type="number" step="any" min="0.1" value={quantity} onChange={(e) => { setQuantity(e.target.value); setError(''); }} required />
          </div>
          {itemKind === 'product' ? (
            <div className="field">
              <label className="field-label" htmlFor="pu-src">Deduct From</label>
              <select id="pu-src" value={deductFrom} onChange={(e) => { setDeductFrom(e.target.value); setError(''); }}>
                <option value="raw">Raw BOM (oils & bottles)</option>
                <option value="ready">Ready Stock ({selectedProduct?.readyStock || 0})</option>
              </select>
            </div>
          ) : (
            <div className="field">
              <label className="field-label" htmlFor="pu-date-r">Date</label>
              <input id="pu-date-r" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
          )}
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="pu-purpose">Purpose</label>
            <select id="pu-purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)}>
              {PURPOSES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          {itemKind === 'product' && (
            <div className="field">
              <label className="field-label" htmlFor="pu-date">Date</label>
              <input id="pu-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
          )}
          <div className="field">
            <label className="field-label" htmlFor="pu-recip">For Whom / Recipient</label>
            <input id="pu-recip" className="input" placeholder="e.g. Myself, Brother, Friend..." value={recipient} onChange={(e) => setRecipient(e.target.value)} />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="pu-note">Note <span className="field-hint">optional</span></label>
          <input id="pu-note" className="input" placeholder="Wedding gift, personal rotation..." value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        {preview.rawDeductions.length > 0 && (
          <div className="bom-lines">
            {preview.rawDeductions.map((d) => (
              <div className="bom-line" key={d.itemId}>
                <span className="bom-line-name">{d.itemName}</span>
                <span className="bom-line-qty num">-{formatQty(d.quantity, d.unit)}</span>
              </div>
            ))}
          </div>
        )}

        {preview.shortMsg && (
          <div className="callout callout-warn">
            <AlertTriangle size={15} style={{ flexShrink: 0 }} />
            <span>{preview.shortMsg}</span>
          </div>
        )}

        <div className="summary-box">
          <div className="summary-row">
            <span>Revenue Recorded</span>
            <strong className="num">৳0 (not a sale)</strong>
          </div>
          <div className="summary-row total loss">
            <span>Cost Absorbed in True Net Profit</span>
            <strong className="num">-{formatBDT(preview.costValue)}</strong>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function GiftsPersonalView({ personalUses, products, inventory, onAddPersonalUse, onDeletePersonalUse }) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [purposeFilter, setPurposeFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);

  const months = useMemo(() => {
    const s = new Set([getCurrentMonthKey()]);
    for (const u of personalUses) s.add(getMonthKey(u.date));
    return Array.from(s).sort().reverse();
  }, [personalUses]);

  const filtered = useMemo(
    () =>
      personalUses
        .filter((u) => (selectedMonth === 'all' || getMonthKey(u.date) === selectedMonth))
        .filter((u) => purposeFilter === 'All' || u.purpose === purposeFilter)
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [personalUses, selectedMonth, purposeFilter]
  );

  const totalCost = filtered.reduce((s, u) => s + (Number(u.costValue) || 0), 0);
  const totalQty = filtered.reduce((s, u) => s + (Number(u.quantity) || 0), 0);

  return (
    <div>
      <div className="month-bar" style={{ justifyContent: 'space-between' }}>
        <select className="select-control" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)}>
          <option value="all">All Time ({personalUses.length})</option>
          {months.map((mk) => <option key={mk} value={mk}>{formatMonthLabel(mk)}</option>)}
        </select>
        <div style={{ display: 'flex', gap: 7 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportPersonalUsesCSV(filtered)}>
            <Download size={14} /> CSV
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
            <Plus size={15} /> Log Gift / Self
          </button>
        </div>
      </div>

      <div className="chip-strip">
        {['All', ...PURPOSES].map((p) => (
          <button key={p} type="button" className={`chip ${purposeFilter === p ? 'active' : ''}`} onClick={() => setPurposeFilter(p)}>
            {p}
          </button>
        ))}
      </div>

      <div className="surface-card" style={{ padding: '14px 16px', marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <span className="card-title"><Gift size={16} style={{ color: 'var(--gold)' }} /> Gifts & Personal Use Cost ({totalQty} units)</span>
        <strong className="num" style={{ fontSize: 18, color: 'var(--amber-text)' }}>-{formatBDT(totalCost)}</strong>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Sparkles size={22} /></div>
          <div className="empty-title">No gifts or personal bottles logged</div>
          <div className="empty-desc">
            Keep track of perfumes & attars kept for yourself or gifted to family/friends. Stock is deducted automatically and cost is shown cleanly on your monthly balance sheet.
          </div>
        </div>
      ) : (
        <div className="order-list">
          {filtered.map((u) => (
            <div className="order-row" key={u.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div style={{ minWidth: 180 }}>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {u.purpose === 'Personal Use' ? <User size={13} style={{ color: 'var(--gold)' }} /> : <Gift size={13} style={{ color: 'var(--gold)' }} />}
                  {u.itemName} <span className="badge badge-gold num">×{u.quantity} {u.unit === 'pcs' ? '' : u.unit}</span>
                </div>
                <div className="item-tags">
                  <span className="badge badge-neutral">{u.purpose}</span>
                  {u.recipient && <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>For: {u.recipient}</span>}
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{formatDateShort(u.date)}</span>
                </div>
                {u.note && <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>{u.note}</div>}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ textAlign: 'right' }}>
                  <strong className="num" style={{ fontSize: 15, color: 'var(--amber-text)' }}>-{formatBDT(u.costValue)}</strong>
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>cost absorbed</div>
                </div>
                <button type="button" className="icon-btn" style={{ width: 30, height: 30, color: 'var(--crimson-text)' }} onClick={() => onDeletePersonalUse(u)} aria-label="Delete and restore stock">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <PersonalUseModal
          open={modalOpen}
          products={products}
          inventory={inventory}
          onClose={() => setModalOpen(false)}
          onSave={(data) => {
            onAddPersonalUse(data);
            setModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
