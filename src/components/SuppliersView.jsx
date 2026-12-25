import { useState } from 'react';
import { Plus, Phone, MessageCircle, MapPin, Pencil, Trash2, Users } from 'lucide-react';
import { Modal } from './Modal';
import { toWhatsAppUrl } from '../utils/constants';

function SupplierModal({ open, supplier, onClose, onSave }) {
  const [name, setName] = useState(supplier?.name || '');
  const [phone, setPhone] = useState(supplier?.phone || '');
  const [location, setLocation] = useState(supplier?.location || '');
  const [notes, setNotes] = useState(supplier?.notes || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({ id: supplier?.id, name: name.trim(), phone: phone.trim(), location: location.trim(), notes: notes.trim() });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={supplier?.id ? 'Edit Supplier' : 'Add Supplier'}
      subtitle="Save oil, bottle, and packaging contacts"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="sup-form" className="btn btn-primary">Save Supplier</button>
        </>
      }
    >
      <form id="sup-form" className="form-stack" onSubmit={handleSubmit}>
        <div className="field">
          <label className="field-label" htmlFor="sup-name">Supplier Name</label>
          <input id="sup-name" className="input" placeholder="e.g. Al-Haramain Essence Traders" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="sup-phone">Phone / WhatsApp</label>
            <input id="sup-phone" className="input" type="tel" placeholder="017XX-XXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="sup-loc">Market / Location</label>
            <input id="sup-loc" className="input" placeholder="Chawkbazar, Mitford, Dubai..." value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="sup-notes">Items Supplied / Notes</label>
          <textarea id="sup-notes" className="textarea" placeholder="Oils, caps, spray pumps, MOQ..." value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </form>
    </Modal>
  );
}

export function SuppliersView({ suppliers, inventory, onSaveSupplier, onDeleteSupplier }) {
  const [modal, setModal] = useState({ open: false, supplier: null });

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10 }}>
        <span className="card-meta">{suppliers.length} saved suppliers</span>
        <button type="button" className="btn btn-primary btn-xs" onClick={() => setModal({ open: true, supplier: null })}>
          <Plus size={14} /> Add Supplier
        </button>
      </div>

      {suppliers.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Users size={22} /></div>
          <div className="empty-title">No suppliers saved yet</div>
          <div className="empty-desc">Store your Chawkbazar, Mitford, or international oil & bottle suppliers with quick WhatsApp/Call buttons.</div>
        </div>
      ) : (
        <div className="item-grid">
          {suppliers.map((s) => {
            const linked = inventory.filter((it) => it.supplierId === s.id);
            const waUrl = toWhatsAppUrl(s.phone, `Assalamu Alaikum ${s.name}, I would like to inquire about restocking for Al Naqwa Fragrances.`);
            return (
              <article key={s.id} className="item-card">
                <div className="item-card-top">
                  <div>
                    <h3 className="item-name">{s.name}</h3>
                    {s.location && (
                      <div className="shortage-detail" style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 4 }}>
                        <MapPin size={12} /> {s.location}
                      </div>
                    )}
                  </div>
                  <span className="badge badge-gold">{linked.length} items</span>
                </div>

                {s.phone && (
                  <div className="order-phone">
                    <a href={`tel:${s.phone}`} className="quick-contact"><Phone size={11} /> {s.phone}</a>
                    {waUrl && (
                      <a href={waUrl} target="_blank" rel="noreferrer" className="quick-contact wa">
                        <MessageCircle size={11} /> WhatsApp
                      </a>
                    )}
                  </div>
                )}

                {linked.length > 0 && (
                  <div className="deduction-chips">
                    {linked.slice(0, 4).map((it) => (
                      <span className="deduction-chip" key={it.id}>{it.name}</span>
                    ))}
                    {linked.length > 4 && <span className="deduction-chip">+{linked.length - 4}</span>}
                  </div>
                )}

                {s.notes && <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{s.notes}</p>}

                <div className="item-actions">
                  <span className="spacer" />
                  <button type="button" className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => setModal({ open: true, supplier: s })} aria-label="Edit supplier">
                    <Pencil size={14} />
                  </button>
                  <button type="button" className="icon-btn" style={{ width: 32, height: 32, color: '#ef8a8a' }} onClick={() => onDeleteSupplier(s)} aria-label="Delete supplier">
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modal.open && (
        <SupplierModal
          key={modal.supplier?.id || 'new-sup'}
          open={modal.open}
          supplier={modal.supplier}
          onClose={() => setModal({ open: false, supplier: null })}
          onSave={(data) => {
            onSaveSupplier(data);
            setModal({ open: false, supplier: null });
          }}
        />
      )}
    </div>
  );
}
