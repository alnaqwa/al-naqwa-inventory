import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Download,
  Upload,
  Trash2,
  RotateCcw,
  Smartphone,
  PackagePlus,
  CheckCircle2,
  Database,
  Lock,
  Globe,
  FileDown,
} from 'lucide-react';
import { Modal } from './Modal';
import { formatQty, hashPIN, isItemOutOfStock } from '../utils/constants';
import { getStorageMode } from '../db/storage';
import { getNotificationPermission, isNotificationSupported } from '../utils/notifications';

export function AlertsModal({ open, lowStockItems, onClose, onRestockItem }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Shortage Alerts"
      subtitle={lowStockItems.length > 0 ? `${lowStockItems.length} item${lowStockItems.length === 1 ? '' : 's'} at or below threshold` : 'All inventory levels look healthy'}
      footer={<button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>}
    >
      {lowStockItems.length === 0 ? (
        <div className="callout callout-ok">
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <span>Every oil, bottle, box, and packet is currently above its alert threshold.</span>
        </div>
      ) : (
        <div className="shortage-list">
          {lowStockItems.map((item) => {
            const out = isItemOutOfStock(item);
            return (
              <div className="shortage-row" key={item.id}>
                <div className="shortage-info">
                  <div className="shortage-name">
                    <span>{item.name}</span>
                    <span className={`badge ${out ? 'badge-critical' : 'badge-low'}`}>{out ? 'Out of Stock' : 'Low Stock'}</span>
                  </div>
                  <div className="shortage-detail num">
                    {item.category} · <strong>{formatQty(item.stock, item.unit)}</strong> left (alert &le; {formatQty(item.threshold, item.unit)})
                  </div>
                </div>
                <button type="button" className="btn btn-gold-outline btn-xs" onClick={() => { onClose(); onRestockItem(item); }}>
                  <PackagePlus size={13} /> Restock
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

export function SettingsModal({
  open,
  onClose,
  meta,
  onUpdateMeta,
  hasDemoData,
  canInstallPWA,
  onInstallPWA,
  onEnableNotifications,
  onTestNotification,
  onExportBackup,
  onImportBackupFile,
  onExportCurrentPDF,
  onExportOrdersCSV,
  onExportInventoryCSV,
  onExportExpensesCSV,
  onClearDemoData,
  onRestoreDemoData,
  onClearAllData,
  stats,
}) {
  const fileInputRef = useRef(null);
  const [pinDraft, setPinDraft] = useState('');
  const [goalDraft, setGoalDraft] = useState(String(meta.monthlyProfitGoal ?? 50000));
  const [delivDraft, setDelivDraft] = useState(String(meta.defaultDeliveryCharge ?? 100));
  const [adCostDraft, setAdCostDraft] = useState(String(meta.estimatedAdCostPerOrder ?? 120));
  const [loyaltyReqDraft, setLoyaltyReqDraft] = useState(String(meta.loyaltyOrdersRequired ?? 5));

  const perm = getNotificationPermission();
  const notifSupported = isNotificationSupported();

  const handleSavePrefs = () => {
    onUpdateMeta({
      monthlyProfitGoal: Math.max(0, Number(goalDraft) || 50000),
      defaultDeliveryCharge: Math.max(0, Number(delivDraft) || 0),
      estimatedAdCostPerOrder: Math.max(0, Number(adCostDraft) || 0),
      loyaltyOrdersRequired: Math.max(1, Math.round(Number(loyaltyReqDraft) || 5)),
    });
  };

  const handleSetPin = async () => {
    if (!/^\d{4}$/.test(pinDraft)) return;
    const h = await hashPIN(pinDraft);
    onUpdateMeta({ pinHash: h });
    setPinDraft('');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings & Backup"
      subtitle="On-device IndexedDB v3 · 100% free & private"
      maxWidth={560}
      footer={<button type="button" className="btn btn-secondary" onClick={onClose}>Done</button>}
    >
      {/* Appearance / Theme Picker */}
      <div className="settings-group">
        <div className="settings-title">Appearance & Theme</div>
        <div className="theme-grid">
          {[
            { id: 'slate', name: 'Al Naqwa Slate', tag: 'Logo-matched', bg: 'linear-gradient(135deg, #0F1D24 55%, #D6B37E 100%)' },
            { id: 'obsidian', name: 'Obsidian Gold', tag: 'Deep dark', bg: 'linear-gradient(135deg, #111216 55%, #C9A962 100%)' },
            { id: 'ivory', name: 'Ivory Atelier', tag: 'Clean light', bg: 'linear-gradient(135deg, #FFFFFF 55%, #9A732B 100%)' },
            { id: 'sand', name: 'Warm Sand', tag: 'Soft light', bg: 'linear-gradient(135deg, #EFE9DE 55%, #8C6623 100%)' },
          ].map((th) => (
            <button
              key={th.id}
              type="button"
              className={`theme-card ${(meta.theme || 'slate') === th.id ? 'active' : ''}`}
              onClick={() => onUpdateMeta({ theme: th.id })}
            >
              <span className="theme-swatch" style={{ background: th.bg }} />
              <span className="theme-meta">
                <span className="theme-name">{th.name}</span>
                <span className="theme-tag">{th.tag}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Business Goals & Loyalty Rule */}
      <div className="settings-group">
        <div className="settings-title">Business Targets & Loyalty Rule</div>
        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="set-goal">Monthly Profit Goal (৳)</label>
            <input id="set-goal" className="input num" type="number" value={goalDraft} onChange={(e) => setGoalDraft(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="set-deliv">Default Delivery Fee (৳)</label>
            <input id="set-deliv" className="input num" type="number" value={delivDraft} onChange={(e) => setDelivDraft(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="set-ad">Est. Ad Cost / Order (৳)</label>
            <input id="set-ad" className="input num" type="number" value={adCostDraft} onChange={(e) => setAdCostDraft(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="set-loy">Orders for Free Gift</label>
            <input id="set-loy" className="input num" type="number" min="1" value={loyaltyReqDraft} onChange={(e) => setLoyaltyReqDraft(e.target.value)} />
          </div>
        </div>
        <button type="button" className="btn btn-gold-outline btn-sm" onClick={handleSavePrefs}>Save Targets</button>
      </div>

      {/* Language & PIN Security */}
      <div className="settings-group">
        <div className="settings-title">Language & App PIN Lock</div>
        <div className="settings-btn-row">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onUpdateMeta({ lang: meta.lang === 'bn' ? 'en' : 'bn' })}
          >
            <Globe size={15} /> {meta.lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন (Bangla)'}
          </button>
          {meta.pinHash ? (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => onUpdateMeta({ pinHash: null })}>
              <Lock size={15} /> Disable PIN Lock
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input num"
                style={{ minHeight: 35, padding: '0 10px' }}
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="4-digit PIN"
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
              <button type="button" className="btn btn-gold-outline btn-sm" disabled={pinDraft.length !== 4} onClick={handleSetPin}>
                Set
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Storage, JSON Backup, PDF & CSV */}
      <div className="settings-group">
        <div className="settings-title">Persistent Storage & Exports</div>
        <div className="callout callout-gold" style={{ alignItems: 'center' }}>
          <Database size={16} style={{ flexShrink: 0 }} />
          <span>
            {getStorageMode()} · {stats.inventoryCount} items, {stats.productCount} products, {stats.orderCount} orders.
            {meta.lastBackupAt ? ` Last backup: ${meta.lastBackupAt.slice(0, 10)}.` : ' No backup yet.'}
          </span>
        </div>
        <div className="settings-btn-row">
          <button type="button" className="btn btn-primary btn-sm" onClick={onExportBackup}>
            <Download size={15} /> Export Backup (JSON)
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileInputRef.current?.click()}>
            <Upload size={15} /> Import Backup
          </button>
          <input ref={fileInputRef} type="file" accept="application/json,.json" onChange={(e) => { const f = e.target.files?.[0]; if (f) onImportBackupFile(f); e.target.value = ''; }} style={{ display: 'none' }} />
        </div>
        <button type="button" className="btn btn-gold-outline btn-sm" onClick={onExportCurrentPDF}>
          <FileDown size={15} /> Download This Month Balance Sheet (PDF)
        </button>
        <div className="settings-btn-row-3">
          <button type="button" className="btn btn-secondary btn-xs" onClick={onExportOrdersCSV}>Orders CSV</button>
          <button type="button" className="btn btn-secondary btn-xs" onClick={onExportInventoryCSV}>Stock CSV</button>
          <button type="button" className="btn btn-secondary btn-xs" onClick={onExportExpensesCSV}>Expenses CSV</button>
        </div>
      </div>

      {/* Push Notifications */}
      <div className="settings-group">
        <div className="settings-title">Shortage Push Notifications</div>
        <p className="settings-desc">
          {!notifSupported
            ? 'Browser notifications are unavailable here. In-app Shortage Alerts remain active.'
            : perm === 'granted'
            ? 'Push alerts are active for low-stock oils, bottles, and boxes.'
            : perm === 'denied'
            ? 'Notifications are blocked in browser settings.'
            : 'Enable alerts to be notified whenever stock falls below threshold.'}
        </p>
        {notifSupported && (
          <div className="settings-btn-row">
            {perm !== 'granted' ? (
              <button type="button" className="btn btn-gold-outline btn-sm" onClick={onEnableNotifications} disabled={perm === 'denied'}>
                <Bell size={15} /> Enable Alerts
              </button>
            ) : (
              <span className="badge badge-ok" style={{ justifyContent: 'center', minHeight: 34 }}><CheckCircle2 size={14} /> Active</span>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={onTestNotification} disabled={perm !== 'granted'}>Send Test Alert</button>
          </div>
        )}
      </div>

      {canInstallPWA && (
        <div className="settings-group">
          <div className="settings-title">Install App</div>
          <button type="button" className="btn btn-gold-outline btn-sm" onClick={onInstallPWA}>
            <Smartphone size={15} /> Install on Home Screen
          </button>
        </div>
      )}

      <div className="settings-group">
        <div className="settings-title">Demo & Data Controls</div>
        <div className="settings-btn-row">
          {hasDemoData ? (
            <button type="button" className="btn btn-danger btn-sm" onClick={onClearDemoData}><Trash2 size={15} /> Clear Demo Data</button>
          ) : (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onRestoreDemoData}><RotateCcw size={15} /> Load Demo Data</button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClearAllData} style={{ color: '#ef8a8a' }}>
            <AlertTriangle size={15} /> Reset All Data
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function ConfirmModal({ open, title, message, confirmLabel = 'Confirm', danger = true, onConfirm, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidth={430}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className={`btn ${danger ? 'btn-danger-solid' : 'btn-primary'}`} onClick={() => { onConfirm?.(); onClose?.(); }}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{message}</p>
    </Modal>
  );
}
