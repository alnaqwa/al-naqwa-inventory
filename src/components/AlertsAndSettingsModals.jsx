import { useRef } from 'react';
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
} from 'lucide-react';
import { Modal } from './Modal';
import { formatQty, isItemOutOfStock } from '../utils/constants';
import { getStorageMode } from '../db/storage';
import { getNotificationPermission, isNotificationSupported } from '../utils/notifications';

export function AlertsModal({ open, lowStockItems, onClose, onRestockItem }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Shortage Alerts"
      subtitle={
        lowStockItems.length > 0
          ? `${lowStockItems.length} item${lowStockItems.length === 1 ? '' : 's'} at or below threshold`
          : 'All inventory levels look healthy'
      }
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close
        </button>
      }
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
                    <span className={`badge ${out ? 'badge-critical' : 'badge-low'}`}>
                      {out ? 'Out of Stock' : 'Low Stock'}
                    </span>
                  </div>
                  <div className="shortage-detail num">
                    {item.category} · <strong>{formatQty(item.stock, item.unit)}</strong> left (alert
                    at &le; {formatQty(item.threshold, item.unit)})
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-gold-outline btn-xs"
                  onClick={() => {
                    onClose();
                    onRestockItem(item);
                  }}
                >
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
  hasDemoData,
  canInstallPWA,
  onInstallPWA,
  onEnableNotifications,
  onTestNotification,
  onExportBackup,
  onImportBackupFile,
  onClearDemoData,
  onRestoreDemoData,
  onClearAllData,
  stats,
}) {
  const fileInputRef = useRef(null);
  const perm = getNotificationPermission();
  const notifSupported = isNotificationSupported();

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onImportBackupFile(file);
    e.target.value = '';
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings & Backup"
      subtitle="On-device IndexedDB storage · 100% free & private"
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Done
        </button>
      }
    >
      <div className="settings-group">
        <div className="settings-title">Persistent Storage</div>
        <div className="callout callout-gold" style={{ alignItems: 'center' }}>
          <Database size={16} style={{ flexShrink: 0 }} />
          <span>
            Engine: <strong>{getStorageMode()}</strong> · {stats.inventoryCount} items,{' '}
            {stats.productCount} products, {stats.orderCount} orders stored locally.
          </span>
        </div>
        <p className="settings-desc">
          Export a JSON backup regularly so you can move data between phones or recover anytime.
        </p>
        <div className="settings-btn-row">
          <button type="button" className="btn btn-primary btn-sm" onClick={onExportBackup}>
            <Download size={15} /> Export Backup (JSON)
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} /> Import Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
        </div>
      </div>

      <div className="settings-group">
        <div className="settings-title">Shortage Push Notifications</div>
        <p className="settings-desc">
          {!notifSupported
            ? 'Browser notifications are not supported on this device/browser. In-app Shortage Alerts remain active.'
            : perm === 'granted'
            ? 'Push alerts are enabled. You will receive low-stock alerts whenever items fall below threshold.'
            : perm === 'denied'
            ? 'Notifications are blocked in your browser settings. Enable them in site settings to receive alerts.'
            : 'Enable notifications to get alerted on your phone/tablet whenever oils, bottles, or boxes run low.'}
        </p>
        {notifSupported && (
          <div className="settings-btn-row">
            {perm !== 'granted' ? (
              <button
                type="button"
                className="btn btn-gold-outline btn-sm"
                onClick={onEnableNotifications}
                disabled={perm === 'denied'}
              >
                <Bell size={15} /> Enable Alerts
              </button>
            ) : (
              <span className="badge badge-ok" style={{ justifyContent: 'center', minHeight: 34 }}>
                <CheckCircle2 size={14} /> Notifications Active
              </span>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onTestNotification}
              disabled={perm !== 'granted'}
            >
              Send Test Alert
            </button>
          </div>
        )}
      </div>

      {canInstallPWA && (
        <div className="settings-group">
          <div className="settings-title">Install App</div>
          <p className="settings-desc">
            Add Al Naqwa Fragrances to your home screen for a fast, full-screen app experience.
          </p>
          <button type="button" className="btn btn-gold-outline btn-sm" onClick={onInstallPWA}>
            <Smartphone size={15} /> Install on Home Screen
          </button>
        </div>
      )}

      <div className="settings-group">
        <div className="settings-title">Demo & Data Controls</div>
        <p className="settings-desc">
          Remove the pre-loaded sample stock and orders before entering your real inventory, or restore sample data to test again.
        </p>
        <div className="settings-btn-row">
          {hasDemoData ? (
            <button type="button" className="btn btn-danger btn-sm" onClick={onClearDemoData}>
              <Trash2 size={15} /> Clear Demo Data
            </button>
          ) : (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onRestoreDemoData}>
              <RotateCcw size={15} /> Load Demo Data
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClearAllData} style={{ color: '#ef8a8a' }}>
            <AlertTriangle size={15} /> Reset All Data
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = true,
  onConfirm,
  onClose,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidth={430}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger-solid' : 'btn-primary'}`}
            onClick={() => {
              onConfirm?.();
              onClose?.();
            }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{message}</p>
    </Modal>
  );
}
