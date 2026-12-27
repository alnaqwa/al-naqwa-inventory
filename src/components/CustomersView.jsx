import { useMemo, useState } from 'react';
import {
  Gift,
  Phone,
  MessageCircle,
  Plus,
  Pencil,
  Award,
  Search,
  Check,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Users,
  Sparkles,
} from 'lucide-react';
import { Modal } from './Modal';
import { formatBDT, formatDateShort, toWhatsAppUrl } from '../utils/constants';
import { buildCustomerDirectory } from '../utils/loyalty';

function CustomerModal({ open, customer, onClose, onSave }) {
  const [name, setName] = useState(customer?.name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [hasLoyaltyCard, setHasLoyaltyCard] = useState(
    customer ? Boolean(customer.hasLoyaltyCard || customer.issuePioneer) : true
  );
  const [cardNumber, setCardNumber] = useState(customer?.cardNumber || '');
  const [startingStamps, setStartingStamps] = useState(String(customer?.startingStamps ?? 0));
  const [notes, setNotes] = useState(customer?.notes || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: customer?.id,
      name: name.trim(),
      phone: phone.trim(),
      hasLoyaltyCard,
      isPioneer: hasLoyaltyCard,
      cardNumber: cardNumber.trim(),
      startingStamps: hasLoyaltyCard ? Math.max(0, Math.round(Number(startingStamps) || 0)) : 0,
      notes: notes.trim(),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={customer?.id ? 'Edit Member / Pioneer Card' : 'Add Pioneer Card Member'}
      subtitle="Save Pioneer card holders & track qualifying 6ml+/30ml+ purchases"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="cust-form" className="btn btn-primary">
            {hasLoyaltyCard ? 'Save Pioneer Member' : 'Save Customer'}
          </button>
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
          <span>
            <strong>Pioneer Loyalty Card Holder</strong> (every 5 qualifying stamps unlocks 1 FREE perfume/attar)
          </span>
        </label>

        {hasLoyaltyCard && (
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="cust-card">Pioneer Card #</label>
              <input id="cust-card" className="input" placeholder="e.g. PNR-003" value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="cust-start-stamps">
                Starting Stamps <span className="field-hint">paper card carry-over</span>
              </label>
              <input
                id="cust-start-stamps"
                className="input num"
                type="number"
                min="0"
                step="1"
                value={startingStamps}
                onChange={(e) => setStartingStamps(e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="cust-notes">Notes <span className="field-hint">optional</span></label>
          <input id="cust-notes" className="input" placeholder="Favorite scent notes, preferred bottle size..." value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </form>
    </Modal>
  );
}

export function CustomersView({
  customers,
  orders,
  products = [],
  inventory = [],
  loyaltyOrdersRequired = 5,
  onSaveCustomer,
  onStartOrderForCustomer,
}) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // all | pioneer | eligible | repeat | audit
  const [expandedKey, setExpandedKey] = useState(null);
  const [modal, setModal] = useState({ open: false, customer: null });

  const req = Math.max(1, Number(loyaltyOrdersRequired) || 5);

  const directory = useMemo(
    () =>
      buildCustomerDirectory({
        customers,
        orders,
        products,
        inventory,
        loyaltyOrdersRequired: req,
      }),
    [customers, orders, products, inventory, req]
  );

  const stats = useMemo(() => {
    const pioneerCount = directory.filter((c) => c.hasLoyaltyCard).length;
    const eligibleCount = directory.filter((c) => c.isEligible).length;
    const repeatCount = directory.filter((c) => c.isRepeatCustomer).length;
    const auditCount = directory.filter((c) => c.hasAuditIssue).length;
    const totalFreeGifts = directory.reduce((s, c) => s + (c.freeGiftsGiven || 0), 0);
    const totalFreeCost = directory.reduce((s, c) => s + (c.freeGiftsCost || 0), 0);
    return { pioneerCount, eligibleCount, repeatCount, auditCount, totalFreeGifts, totalFreeCost };
  }, [directory]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return directory.filter((c) => {
      if (filterMode === 'pioneer' && !c.hasLoyaltyCard) return false;
      if (filterMode === 'eligible' && !c.isEligible) return false;
      if (filterMode === 'repeat' && !c.isRepeatCustomer) return false;
      if (filterMode === 'audit' && !c.hasAuditIssue) return false;
      if (q) {
        const hay = `${c.name} ${c.phone} ${c.cardNumber || ''} ${c.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [directory, search, filterMode]);

  return (
    <div>
      {/* Clean Overview Strip */}
      <div className="surface-card pioneer-summary-strip">
        <div className="pioneer-stat">
          <span className="price-cell-label">Pioneer Cards</span>
          <span className="price-cell-val num">{stats.pioneerCount}</span>
        </div>
        <div className="pioneer-stat">
          <span className="price-cell-label">Eligible Free</span>
          <span className="price-cell-val gold num">{stats.eligibleCount}</span>
        </div>
        <div className="pioneer-stat">
          <span className="price-cell-label">Repeat Buyers</span>
          <span className="price-cell-val num">{stats.repeatCount}</span>
        </div>
        <div className="pioneer-stat">
          <span className="price-cell-label">Gifts Given</span>
          <span className="price-cell-val profit num">
            {stats.totalFreeGifts}
            {stats.totalFreeCost > 0 && (
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 500 }}> ({formatBDT(stats.totalFreeCost)})</span>
            )}
          </span>
        </div>
      </div>

      {/* Concise Rule Reminder */}
      <div className="pioneer-rule-note">
        <Sparkles size={13} style={{ color: 'var(--gold)', flexShrink: 0 }} />
        <span>
          <strong>Stamp Rules:</strong> 6ml+ Attar or 30ml+ Perfume = 1 stamp each · Same-order bundles combine (3+3ml, 15+15ml = 1) · Solo 3ml/15ml skipped without losing progress · {req} stamps = 1 FREE (auto-resets on redemption).
        </span>
      </div>

      <div className="toolbar">
        <div className="search-wrap">
          <Search size={16} className="search-icon" />
          <input
            className="search-input"
            placeholder="Search name, phone, or Pioneer card #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setModal({ open: true, customer: null })}>
          <Plus size={15} /> Add Pioneer Member
        </button>
      </div>

      <div className="chip-strip">
        <button type="button" className={`chip ${filterMode === 'all' ? 'active' : ''}`} onClick={() => setFilterMode('all')}>
          All <span className="chip-count num">{directory.length}</span>
        </button>
        <button type="button" className={`chip ${filterMode === 'pioneer' ? 'active' : ''}`} onClick={() => setFilterMode('pioneer')}>
          <Award size={12} /> Pioneer Cards <span className="chip-count num">{stats.pioneerCount}</span>
        </button>
        <button type="button" className={`chip ${filterMode === 'eligible' ? 'active' : ''}`} onClick={() => setFilterMode('eligible')}>
          <Gift size={12} /> Eligible Gift <span className="chip-count num">{stats.eligibleCount}</span>
        </button>
        <button type="button" className={`chip ${filterMode === 'repeat' ? 'active' : ''}`} onClick={() => setFilterMode('repeat')}>
          <Users size={12} /> Repeat Buyers <span className="chip-count num">{stats.repeatCount}</span>
        </button>
        {stats.auditCount > 0 && (
          <button type="button" className={`chip ${filterMode === 'audit' ? 'active' : ''}`} onClick={() => setFilterMode('audit')}>
            <AlertTriangle size={12} /> Review <span className="chip-count num">{stats.auditCount}</span>
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Users size={22} /></div>
          <div className="empty-title">No customers found</div>
          <div className="empty-desc">Add a Pioneer Card member or log orders to build your repeat customer list automatically.</div>
        </div>
      ) : (
        <div className="item-grid pioneer-grid">
          {filtered.map((c) => {
            const isExpanded = expandedKey === c.key;
            const slotCount = Math.min(c.req, 10);
            const filledSlots = c.isEligible ? slotCount : Math.min(slotCount, c.progress);
            const wa = toWhatsAppUrl(
              c.phone,
              c.isEligible
                ? `Assalamu Alaikum ${c.name}! Congratulations — your Arcanum of Al Naqwa Fragrances Pioneer Card (${c.cardNumber || 'Member'}) reached ${c.currentStamps} qualifying stamps and is eligible for ${c.eligibleRewards} FREE perfume or attar!`
                : `Assalamu Alaikum ${c.name}, thank you for being a valued Arcanum of Al Naqwa Fragrances customer!${c.hasLoyaltyCard ? ` Your Pioneer Card has ${c.currentStamps}/${c.req} stamps toward a free perfume or attar.` : ''}`
            );

            return (
              <article
                key={c.key}
                className={`item-card pioneer-card ${c.isEligible ? 'is-eligible' : c.hasAuditIssue ? 'is-low' : ''}`}
              >
                <div className="item-card-top">
                  <div style={{ minWidth: 0 }}>
                    <h3 className="item-name">{c.name}</h3>
                    <div className="item-tags">
                      {c.hasLoyaltyCard && (
                        <span className="badge badge-gold">
                          <Award size={10} /> {c.cardNumber || 'Pioneer'}
                        </span>
                      )}
                      {c.isEligible && (
                        <span className="badge badge-ok">
                          <Gift size={11} /> Eligible ×{c.eligibleRewards} FREE
                        </span>
                      )}
                      {c.isRepeatCustomer && (
                        <span className="badge badge-blue">Repeat · {c.orderCount}×</span>
                      )}
                      {c.hasAuditIssue && (
                        <span className="badge badge-critical">
                          <AlertTriangle size={10} /> Audit Flag
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="stock-display">
                    <div className="stock-qty num">{formatBDT(c.totalSpent)}</div>
                    <div className="stock-thresh num">{c.orderCount} order{c.orderCount === 1 ? '' : 's'}</div>
                  </div>
                </div>

                {/* Visual Pioneer Stamp Dots */}
                {c.hasLoyaltyCard && (
                  <div className="pioneer-stamp-box">
                    <div className="item-meta-row" style={{ fontSize: 12, marginBottom: 6 }}>
                      <strong style={{ color: c.isEligible ? 'var(--gold-bright)' : 'var(--text-primary)' }}>
                        {c.isEligible
                          ? `Ready for ${c.eligibleRewards} free gift${c.eligibleRewards > 1 ? 's' : ''}!${c.extraStamps > 0 ? ` (+${c.extraStamps} banked)` : ''}`
                          : `${c.currentStamps} / ${c.req} stamps · ${c.neededForNext} more needed`}
                      </strong>
                      <span className="num" style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                        Redeemed: {c.validRedemptions}
                      </span>
                    </div>
                    <div className="stamp-slots" aria-label={`${c.currentStamps} of ${c.req} qualifying stamps`}>
                      {Array.from({ length: slotCount }).map((_, i) => {
                        const filled = i < filledSlots;
                        return (
                          <span
                            key={i}
                            className={`stamp-slot ${filled ? 'filled' : ''} ${c.isEligible ? 'ready' : ''}`}
                          >
                            {filled ? <Check size={12} strokeWidth={2.8} /> : <span className="num">{i + 1}</span>}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Audit Warning if unearned gift was given */}
                {c.hasAuditIssue && (
                  <div className="callout callout-error" style={{ padding: '7px 10px', fontSize: 11.5 }}>
                    <AlertTriangle size={13} style={{ flexShrink: 0 }} />
                    <span>{c.auditIssues[0]?.reason}</span>
                  </div>
                )}

                <div className="item-meta-row" style={{ fontSize: 12 }}>
                  <span>
                    {c.favoriteProducts.length > 0
                      ? `Fav: ${c.favoriteProducts.slice(0, 2).map((f) => `${f.name} (${f.qty})`).join(', ')}`
                      : c.notes || 'No orders yet'}
                  </span>
                  {c.lastOrderDate && <span style={{ flexShrink: 0 }}>Last: {formatDateShort(c.lastOrderDate)}</span>}
                </div>

                {c.phone && (
                  <div className="order-phone">
                    <a href={`tel:${c.phone}`} className="quick-contact num"><Phone size={11} /> {c.phone}</a>
                    {wa && (
                      <a href={wa} target="_blank" rel="noreferrer" className="quick-contact wa">
                        <MessageCircle size={11} /> WhatsApp
                      </a>
                    )}
                    {c.freeGiftsCost > 0 && (
                      <span className="badge badge-neutral num" style={{ fontSize: 10 }}>
                        Free Cost: {formatBDT(c.freeGiftsCost)}
                      </span>
                    )}
                  </div>
                )}

                <div className="item-actions">
                  <button type="button" className="btn btn-gold-outline btn-xs" onClick={() => onStartOrderForCustomer(c)}>
                    {c.isEligible ? <><Gift size={12} /> Redeem Gift</> : '+ New Order'}
                  </button>
                  {!c.hasLoyaltyCard && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() => setModal({ open: true, customer: { ...c, issuePioneer: true } })}
                    >
                      <Award size={12} /> Issue Card
                    </button>
                  )}
                  {c.history.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => setExpandedKey(isExpanded ? null : c.key)}
                    >
                      {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />} History ({c.history.length})
                    </button>
                  )}
                  <span className="spacer" />
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 30, height: 30 }}
                    onClick={() => setModal({ open: true, customer: c })}
                    aria-label="Edit customer"
                  >
                    <Pencil size={13} />
                  </button>
                </div>

                {/* Expandable Chronological Stamp & Order Ledger */}
                {isExpanded && (
                  <div className="stamp-ledger">
                    {c.startingStamps > 0 && (
                      <div className="stamp-ledger-row">
                        <span style={{ color: 'var(--text-secondary)' }}>Paper card starting stamps</span>
                        <span className="badge badge-gold num">+{c.startingStamps}</span>
                      </div>
                    )}
                    {c.history.map((h) => (
                      <div className={`stamp-ledger-row ${h.inactive ? 'inactive' : ''}`} key={h.orderId}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 12, color: 'var(--text-primary)' }}>
                            {formatDateShort(h.date)} · {h.itemsSummary || h.status}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {h.inactive
                              ? `${h.status} — reverted / not counted`
                              : [
                                  ...h.qualifyingParts,
                                  ...h.nonQualifyingParts.map((n) => `Skipped: ${n}`),
                                  h.freeGiftsRedeemed > 0
                                    ? h.wasValidRedemption
                                      ? `Redeemed FREE ×${h.freeGiftsRedeemed} (auto-reset)`
                                      : `Uneligible FREE ×${h.freeGiftsRedeemed} (flagged)`
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ') || 'No qualifying stamps'}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          {h.inactive ? (
                            <span className="badge badge-critical" style={{ fontSize: 10 }}>Reverted</span>
                          ) : h.freeGiftsRedeemed > 0 ? (
                            <span className={`badge ${h.wasValidRedemption ? 'badge-gold' : 'badge-critical'} num`} style={{ fontSize: 10 }}>
                              Reset → {h.stampsAfter}
                            </span>
                          ) : h.stampsAdded > 0 ? (
                            <span className="badge badge-ok num" style={{ fontSize: 10 }}>
                              +{h.stampsAdded} ({h.stampsAfter}/{c.req})
                            </span>
                          ) : (
                            <span className="badge badge-neutral num" style={{ fontSize: 10 }}>
                              0 ({h.stampsAfter}/{c.req})
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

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
