import { useMemo, useState } from 'react';
import { Plus, Trash2, Download, Wallet } from 'lucide-react';
import { Modal } from './Modal';
import {
  EXPENSE_CATEGORIES,
  formatBDT,
  formatDateShort,
  formatMonthLabel,
  getCurrentMonthKey,
  getMonthKey,
  getTodayISO,
} from '../utils/constants';
import { exportExpensesCSV } from '../utils/csv';

function ExpenseModal({ open, onClose, onSave }) {
  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim() || Number.isNaN(num) || num <= 0) return;
    onSave({ date, category, title: title.trim(), amount: num });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log Operating Expense"
      subtitle="Meta ads, courier absorbed, stickers, tape or misc costs"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="exp-form" className="btn btn-primary">Save Expense</button>
        </>
      }
    >
      <form id="exp-form" className="form-stack" onSubmit={handleSubmit}>
        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="exp-date">Date</label>
            <input id="exp-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="exp-cat">Category</label>
            <select id="exp-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="exp-title">Description</label>
          <input id="exp-title" className="input" placeholder="e.g. Facebook boost for Irani Bakhur" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="exp-amt">Amount (৳)</label>
          <input id="exp-amt" className="input num" type="number" step="any" min="1" placeholder="e.g. 1500" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </div>
      </form>
    </Modal>
  );
}

export function ExpensesView({ expenses, onAddExpense, onDeleteExpense }) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [modalOpen, setModalOpen] = useState(false);

  const months = useMemo(() => {
    const s = new Set([getCurrentMonthKey()]);
    for (const e of expenses) s.add(getMonthKey(e.date));
    return Array.from(s).sort().reverse();
  }, [expenses]);

  const filtered = useMemo(
    () =>
      expenses
        .filter((e) => selectedMonth === 'all' || getMonthKey(e.date) === selectedMonth)
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [expenses, selectedMonth]
  );

  const total = filtered.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  return (
    <div>
      <div className="month-bar" style={{ justifyContent: 'space-between' }}>
        <select className="select-control" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)}>
          <option value="all">All Time ({expenses.length})</option>
          {months.map((mk) => <option key={mk} value={mk}>{formatMonthLabel(mk)}</option>)}
        </select>
        <div style={{ display: 'flex', gap: 7 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportExpensesCSV(filtered)}>
            <Download size={14} /> CSV
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
            <Plus size={15} /> Add Expense
          </button>
        </div>
      </div>

      <div className="surface-card" style={{ padding: '14px 16px', marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="card-title"><Wallet size={16} style={{ color: 'var(--gold)' }} /> Total Operating Expenses</span>
        <strong className="num" style={{ fontSize: 18, color: '#f0b865' }}>{formatBDT(total)}</strong>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Wallet size={22} /></div>
          <div className="empty-title">No expenses logged</div>
          <div className="empty-desc">Track Facebook ads, stickers, courier fees, and misc expenses to see your true take-home net profit.</div>
        </div>
      ) : (
        <div className="order-list">
          {filtered.map((exp) => (
            <div className="order-row" key={exp.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{exp.title}</div>
                <div className="item-tags">
                  <span className="badge badge-neutral">{exp.category}</span>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{formatDateShort(exp.date)}</span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <strong className="num" style={{ fontSize: 15, color: '#f0b865' }}>{formatBDT(exp.amount)}</strong>
                <button type="button" className="icon-btn" style={{ width: 30, height: 30, color: '#ef8a8a' }} onClick={() => onDeleteExpense(exp)} aria-label="Delete expense">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <ExpenseModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          onSave={(data) => {
            onAddExpense(data);
            setModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
