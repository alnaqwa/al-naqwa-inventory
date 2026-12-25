import { useMemo, useState } from 'react';
import { Gift, Phone, MessageCircle, Plus, Pencil, Award, Search } from 'lucide-react';
import { Modal } from './Modal';
import { formatBDT, isOrderActive, toWhatsAppUrl } from '../utils/constants';

const normPhone = (p) => String(p || '').replace(/\D/g, '');

function CustomerModal({ open, customer, onClose, onSave }) {
  const [name, setName] = useState(customer?.name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [hasLoyaltyCard, setHasLoyaltyCard] = useState(Boolean(customer?.hasLoyaltyCard));
  const [cardNumber, setCardNumber] = useState(customer?.cardNumber || '');
  const [rewardsRedeemed, setRewardsRedeemed] = useState(String(customer?.rewardsRedeemed ?? 0));
  const [notes, setNotes] = useState(customer?.notes || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: customer?.id,
      name: name.trim(),
      phone: phone.trim(),
      hasLoyaltyCard,
      cardNumber: cardNumber.trim(),
      rewardsRedeemed: Math.max(0, Math.round(Number(rewardsRedeemed) || 0)),
      notes: notes.trim(),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={customer?.id ? 'Edit Customer / Loyalty Card' : 'Add Loyalty Customer'}
      subtitle="Track repeat buyers & free perfume/attar rewards"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="cust-form" className="btn btn-primary">Save Customer</button>
        </>
      }
    >
      <form id="cust-form" className="form-stack" onSubmit={handleSubmit}>
        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="cust-name">Customer Name</label>
            <input id="cust-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="cust-phone">Phone Number</label>
            <input id="cust-phone" className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="017XX-XXXXXX" required />
          </div>
        </div>

        <label className="callout callout-gold" style={{ cursor: 'pointer', alignItems: 'center' }}>
          <input
            type="checkbox"
            checked={hasLoyaltyCard}
            onChange={(e) => setHasLoyaltyCard(e.target.checked)}
            style={{ appearance: 'auto', WebkitAppearance: 'auto', width: 17, height: 17 }}
          />
          <span><strong>Has Loyalty Card</strong> (eligible for a free perfume or attar!)</span>
        </label>

        {hasLoyaltyCard && (
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="cust-card">Card Number</label>
              <input id="cust-card" className="input" placeholder="e.g. ANQ-003" value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="cust-redeemed">Rewards Redeemed</label>
              <input id="cust-redeemed" className="input num" type="number" min="0" step="1" value={rewardsRedeemed} onChange={(e) => setRewardsRedeemed(e.target.value)} />
            </div>
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="cust-notes">Notes</label>
          <input id="cust-notes" className="input" placeholder="Preferred scent notes, VIP tier..." value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </form>
    </Modal>
  );
}

export function CustomersView({
  customers,
  orders,
  loyaltyOrdersRequired = 5,
  onSaveCustomer,
  onStartOrderForCustomer,
}) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // all | loyalty | eligible
  const [modal, setModal] = useState({ open: false, customer: null });

  const directory = useMemo(() => {
    const map = new Map();
    for (const c of customers) {
      const k = normPhone(c.phone) || c.id;
      map.set(k, {
        ...c,
        orderCount: 0,
        totalSpent: 0,
        lastOrderDate: '',
      });
    }
    for (const o of orders) {
      if (!isOrderActive(o)) continue;
      const k = normPhone(o.phone) || (o.customerName || '').toLowerCase();
      if (!k) continue;
      const cur = map.get(k) || {
        id: null,
        name: o.customerName,
        phone: o.phone || '',
        hasLoyaltyCard: false,
        cardNumber: '',
        rewardsRedeemed: 0,
        notes: '',
        orderCount: 0,
        totalSpent: 0,
        lastOrderDate: '',
      };
      cur.orderCount += 1;
      cur.totalSpent += Number(o.totalRevenue) || 0;
      if ((o.orderDate || '') > cur.lastOrderDate) cur.lastOrderDate = o.orderDate;
      map.set(k, cur);
    }

    const req = Math.max(1, Number(loyaltyOrdersRequired) || 5);
    return Array.from(map.values())
      .map((c) => {
        const earned = c.hasLoyaltyCard ? Math.floor(c.orderCount / req) : 0;
        const eligible = Math.max(0, earned - (Number(c.rewardsRedeemed) || 0));
        const progress = c.hasLoyaltyCard ? c.orderCount % req : 0;
        return { ...c, eligible, progress, req };
      })
      .sort((a, b) => b.eligible - a.eligible || b.orderCount - a.orderCount);
  }, [customers, orders, loyaltyOrdersRequired]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return directory.filter((c) => {
      if (filterMode === 'loyalty' && !c.hasLoyaltyCard) return false;
      if (filterMode === 'eligible' && c.eligible <= 0) return false;
      if (q) {
        const hay = `${c.name} ${c.phone} ${c.cardNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [directory, search, filterMode]);

  const eligibleCount = directory.filter((c) => c.eligible > 0).length;

  return (
    <div>
      <div className="toolbar">
        <div className="search-wrap">
          <Search size={16} className="search-icon" />
          <input className="search-input" placeholder="Search customer, phone, or card #..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ open: true, customer: null })}>
          <Plus size={15} /> Add Loyalty Card
        </button>
      </div>

      <div className="chip-strip">
        <button type="button" className={`chip ${filterMode === 'all' ? 'active' : ''}`} onClick={() => setFilterMode('all')}>
          All Customers <span className="chip-count num">{directory.length}</span>
        </button>
        <button type="button" className={`chip ${filterMode === 'loyalty' ? 'active' : ''}`} onClick={() => setFilterMode('loyalty')}>
          <Award size={12} /> Loyalty Cards <span className="chip-count num">{directory.filter((c) => c.hasLoyaltyCard).length}</span>
        </button>
        <button type="button" className={`chip ${filterMode === 'eligible' ? 'active' : ''}`} onClick={() => setFilterMode('eligible')}>
          <Gift size={12} /> Eligible Free Gift <span className="chip-count num">{eligibleCount}</span>
        </button>
      </div>

      <div className="item-grid">
        {filtered.map((c, idx) => {
          const wa = toWhatsAppUrl(
            c.phone,
            c.eligible > 0
              ? `Assalamu Alaikum ${c.name}! Congratulations — your Al Naqwa Loyalty Card (${c.cardNumber || 'VIP'}) qualifies for a FREE perfume or attar on your next order!`
              : `Assalamu Alaikum ${c.name}, thank you for being a valued Al Naqwa Fragrances customer!`
          );
          const pct = c.eligible > 0 ? 100 : Math.min(100, Math.round((c.progress / c.req) * 100));

          return (
            <article key={c.id || `${c.phone}-${idx}`} className={`item-card ${c.eligible > 0 ? 'is-low' : ''}`}>
              <div className="item-card-top">
                <div>
                  <h3 className="item-name">{c.name}</h3>
                  <div className="item-tags">
                    {c.orderCount >= 2 && <span className="badge badge-blue">Repeat Buyer</span>}
                    {c.hasLoyaltyCard && <span className="badge badge-gold">Card {c.cardNumber || 'VIP'}</span>}
                    {c.eligible > 0 && (
                      <span className="badge badge-ok">
                        <Gift size={11} /> Free Gift Eligible ×{c.eligible}
                      </span>
                    )}
                  </div>
                </div>
                <div className="stock-display">
                  <div className="stock-qty num">{c.orderCount}</div>
                  <div className="stock-thresh">orders</div>
                </div>
              </div>

              {c.hasLoyaltyCard && (
                <div>
                  <div className="item-meta-row" style={{ fontSize: 11.5, marginBottom: 4 }}>
                    <span>{c.eligible > 0 ? 'Ready to redeem free perfume/attar!' : `${c.progress} / ${c.req} orders to next free gift`}</span>
                    <span className="num">Redeemed: {c.rewardsRedeemed || 0}</span>
                  </div>
                  <div className="stock-meter">
                    <div className="stock-meter-fill" style={{ width: `${pct}%`, background: c.eligible > 0 ? '#C9A962' : '#52A678' }} />
                  </div>
                </div>
              )}

              <div className="item-meta-row">
                <span>Total Spent: <strong className="num">{formatBDT(c.totalSpent)}</strong></span>
                {c.lastOrderDate && <span>Last: {c.lastOrderDate}</span>}
              </div>

              {c.phone && (
                <div className="order-phone">
                  <a href={`tel:${c.phone}`} className="quick-contact"><Phone size={11} /> {c.phone}</a>
                  {wa && <a href={wa} target="_blank" rel="noreferrer" className="quick-contact wa"><MessageCircle size={11} /> WhatsApp</a>}
                </div>
              )}

              <div className="item-actions">
                <button type="button" className="btn btn-gold-outline btn-xs" onClick={() => onStartOrderForCustomer(c)}>
                  {c.eligible > 0 ? <><Gift size={12} /> Redeem Gift</> : '+ New Order'}
                </button>
                <span className="spacer" />
                <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => setModal({ open: true, customer: c })} aria-label="Edit customer">
                  <Pencil size={13} />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {modal.open && (
        <CustomerModal
          key={modal.customer?.id || modal.customer?.phone || 'new-cust'}
          open={modal.open}
          customer={modal.customer}
          onClose={() => setModal({ open: false, customer: null })}
          onSave={(data) => {
            onSaveCustomer(data);
            setModal({ open: false, customer: null });
          }}
        />
      )}
    </div>
  );
}
