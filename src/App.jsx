import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  BarChart3,
  Bell,
  Settings,
  AlertTriangle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import {
  loadAppState,
  saveAppState,
  exportBackupJSON,
  parseBackupJSON,
} from './db/storage';
import { createSeedData } from './db/seedData';
import {
  generateId,
  isItemLowStock,
  isItemOutOfStock,
  round2,
  formatQty,
} from './utils/constants';
import {
  requestNotificationPermission,
  sendLowStockNotification,
} from './utils/notifications';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { OrdersView } from './components/OrdersView';
import { AnalyticsView } from './components/AnalyticsView';
import { InventoryItemModal, RestockModal } from './components/InventoryModals';
import { ProductModal } from './components/ProductModal';
import { OrderModal } from './components/OrderModal';
import {
  AlertsModal,
  SettingsModal,
  ConfirmModal,
} from './components/AlertsAndSettingsModals';

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [inventory, setInventory] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState({
    id: 'app_meta',
    demoSeeded: false,
    notificationsEnabled: false,
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [inventorySubTab, setInventorySubTab] = useState('stock');

  // Modals state
  const [invModal, setInvModal] = useState({ open: false, item: null });
  const [restockModal, setRestockModal] = useState({ open: false, item: null });
  const [prodModal, setProdModal] = useState({ open: false, product: null });
  const [orderModal, setOrderModal] = useState({
    open: false,
    order: null,
    defaultProductId: null,
  });
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmState, setConfirmState] = useState({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    danger: true,
    onConfirm: null,
  });

  // Toasts
  const [toasts, setToasts] = useState([]);
  const toastTimerRef = useRef(new Map());

  // PWA install prompt
  const [installPrompt, setInstallPrompt] = useState(null);

  const pushToast = useCallback((message, type = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    const timer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      toastTimerRef.current.delete(id);
    }, 3600);
    toastTimerRef.current.set(id, timer);
  }, []);

  // Load initial state from IndexedDB
  useEffect(() => {
    let active = true;
    loadAppState().then((state) => {
      if (!active) return;
      setInventory(state.inventory || []);
      setProducts(state.products || []);
      setOrders(state.orders || []);
      setMeta(state.meta || { id: 'app_meta', demoSeeded: false });
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist on change
  useEffect(() => {
    if (!loaded) return;
    saveAppState({ inventory, products, orders, meta });
  }, [loaded, inventory, products, orders, meta]);

  // Capture PWA beforeinstallprompt
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const lowStockItems = useMemo(
    () =>
      inventory
        .filter(isItemLowStock)
        .sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0)),
    [inventory]
  );

  const hasCriticalAlert = useMemo(
    () => lowStockItems.some(isItemOutOfStock),
    [lowStockItems]
  );

  const hasDemoData = useMemo(
    () =>
      Boolean(meta.demoSeeded) ||
      inventory.some((i) => i.isDemo) ||
      products.some((p) => p.isDemo) ||
      orders.some((o) => o.isDemo),
    [meta.demoSeeded, inventory, products, orders]
  );

  const goToTab = useCallback((tab, subTab) => {
    setActiveTab(tab);
    if (tab === 'inventory' && subTab) {
      setInventorySubTab(subTab);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Inventory CRUD
  const handleSaveInventory = useCallback(
    (payload) => {
      const nowIso = new Date().toISOString();
      if (payload.id) {
        const prevItem = inventory.find((i) => i.id === payload.id);
        const updatedItem = {
          ...prevItem,
          ...payload,
          isDemo: false,
          updatedAt: nowIso,
        };
        setInventory((prev) => prev.map((it) => (it.id === payload.id ? updatedItem : it)));
        setInvModal({ open: false, item: null });
        pushToast(`Updated ${payload.name}`, 'success');

        if (isItemLowStock(updatedItem) && (!prevItem || !isItemLowStock(prevItem) || updatedItem.stock < prevItem.stock)) {
          pushToast(
            `Low stock alert: ${updatedItem.name} (${formatQty(updatedItem.stock, updatedItem.unit)})`,
            'warning'
          );
          sendLowStockNotification([updatedItem]);
        }
      } else {
        const newItem = {
          ...payload,
          id: generateId('inv'),
          isDemo: false,
          updatedAt: nowIso,
        };
        setInventory((prev) => [newItem, ...prev]);
        setInvModal({ open: false, item: null });
        pushToast(`Added ${newItem.name} to inventory`, 'success');
        if (isItemLowStock(newItem)) {
          pushToast(
            `Low stock alert: ${newItem.name} is below threshold`,
            'warning'
          );
          sendLowStockNotification([newItem]);
        }
      }
    },
    [inventory, pushToast]
  );

  const handleRestock = useCallback(
    (itemId, amountToAdd, newCostPerUnit) => {
      const target = inventory.find((it) => it.id === itemId);
      if (!target) return;
      const nextStock = round2((Number(target.stock) || 0) + Number(amountToAdd));
      setInventory((prev) =>
        prev.map((it) =>
          it.id === itemId
            ? {
                ...it,
                stock: nextStock,
                costPerUnit: newCostPerUnit,
                updatedAt: new Date().toISOString(),
              }
            : it
        )
      );
      setRestockModal({ open: false, item: null });
      pushToast(
        `Restocked ${target.name} (+${formatQty(amountToAdd, target.unit)} → ${formatQty(nextStock, target.unit)})`,
        'success'
      );
    },
    [inventory, pushToast]
  );

  const handleDeleteInventory = useCallback(
    (item) => {
      setConfirmState({
        open: true,
        title: 'Delete Inventory Item?',
        message: `Remove "${item.name}" from inventory? It will also be unlinked from any product recipes (BOM).`,
        confirmLabel: 'Delete Item',
        danger: true,
        onConfirm: () => {
          setInventory((prev) => prev.filter((it) => it.id !== item.id));
          setProducts((prev) =>
            prev.map((p) => ({
              ...p,
              bom: (p.bom || []).filter((line) => line.itemId !== item.id),
            }))
          );
          pushToast(`Deleted ${item.name}`, 'info');
        },
      });
    },
    [pushToast]
  );

  // Product CRUD
  const handleSaveProduct = useCallback(
    (payload) => {
      const nowIso = new Date().toISOString();
      if (payload.id) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === payload.id ? { ...p, ...payload, isDemo: false, updatedAt: nowIso } : p
          )
        );
        pushToast(`Updated product ${payload.name}`, 'success');
      } else {
        setProducts((prev) => [
          { ...payload, id: generateId('prod'), isDemo: false, updatedAt: nowIso },
          ...prev,
        ]);
        pushToast(`Created product ${payload.name}`, 'success');
      }
      setProdModal({ open: false, product: null });
    },
    [pushToast]
  );

  const handleDeleteProduct = useCallback(
    (product) => {
      setConfirmState({
        open: true,
        title: 'Delete Product?',
        message: `Remove "${product.name}" from the catalog? Past orders will remain intact for analytics.`,
        confirmLabel: 'Delete Product',
        danger: true,
        onConfirm: () => {
          setProducts((prev) => prev.filter((p) => p.id !== product.id));
          pushToast(`Deleted ${product.name}`, 'info');
        },
      });
    },
    [pushToast]
  );

  // Orders CRUD with exact automatic stock deduction, recalculation & restoration
  const handleSaveOrder = useCallback(
    (payload) => {
      const nowIso = new Date().toISOString();
      const prevOrder = payload.id ? orders.find((o) => o.id === payload.id) : null;

      // Clone inventory map to compute accurate stock delta
      const nextInventoryMap = new Map(inventory.map((it) => [it.id, { ...it }]));
      const beforeStockMap = new Map(inventory.map((it) => [it.id, Number(it.stock) || 0]));

      // 1. If editing an existing order that previously deducted stock, restore it first
      if (prevOrder && prevOrder.stockApplied && Array.isArray(prevOrder.deductions)) {
        for (const d of prevOrder.deductions) {
          const item = nextInventoryMap.get(d.itemId);
          if (item) {
            item.stock = round2((Number(item.stock) || 0) + (Number(d.quantity) || 0));
          }
        }
      }

      // 2. Deduct new quantities for every linked component
      const appliedDeductions = [];
      for (const d of payload.deductions || []) {
        const item = nextInventoryMap.get(d.itemId);
        if (!item) continue;
        const deductionQty = Number(d.quantity) || 0;
        item.stock = round2(Math.max(0, (Number(item.stock) || 0) - deductionQty));
        item.updatedAt = nowIso;
        appliedDeductions.push({
          itemId: item.id,
          itemName: item.name,
          quantity: deductionQty,
          unit: item.unit,
        });
      }

      const nextInventory = Array.from(nextInventoryMap.values());
      setInventory(nextInventory);

      // 3. Save order record
      if (prevOrder) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === prevOrder.id
              ? {
                  ...o,
                  ...payload,
                  deductions: appliedDeductions,
                  stockApplied: true,
                  isDemo: false,
                  updatedAt: nowIso,
                }
              : o
          )
        );
        pushToast(`Order updated & inventory recalculated`, 'success');
      } else {
        const newOrder = {
          ...payload,
          id: generateId('ord'),
          deductions: appliedDeductions,
          stockApplied: true,
          isDemo: false,
          createdAt: nowIso,
        };
        setOrders((prev) => [newOrder, ...prev]);
        pushToast(
          appliedDeductions.length > 0
            ? `Order logged · Deducted ${appliedDeductions.length} stock item${appliedDeductions.length === 1 ? '' : 's'}`
            : `Order logged for ${payload.customerName}`,
          'success'
        );
      }

      setOrderModal({ open: false, order: null, defaultProductId: null });

      // 4. Trigger shortage alerts for any item that is now at or below threshold
      const triggeredAlerts = nextInventory.filter((it) => {
        const wasStock = beforeStockMap.get(it.id);
        const touched = appliedDeductions.some((d) => d.itemId === it.id);
        return touched && isItemLowStock(it) && it.stock < wasStock;
      });

      if (triggeredAlerts.length > 0) {
        const names = triggeredAlerts
          .map((it) => `${it.name} (${formatQty(it.stock, it.unit)})`)
          .join(', ');
        pushToast(`Shortage alert: ${names}`, 'warning');
        sendLowStockNotification(triggeredAlerts);
      }
    },
    [inventory, orders, pushToast]
  );

  const handleDeleteOrder = useCallback(
    (order) => {
      const willRestore = order.stockApplied && order.deductions?.length > 0;
      const restoreSummary = willRestore
        ? ` Stock will be restored: ${order.deductions
            .map((d) => `+${formatQty(d.quantity, d.unit)} ${d.itemName}`)
            .join(', ')}.`
        : '';

      setConfirmState({
        open: true,
        title: 'Delete Order?',
        message: `Cancel & remove the order for ${order.customerName} (${order.productName} ×${order.quantity})?${restoreSummary}`,
        confirmLabel: 'Delete Order',
        danger: true,
        onConfirm: () => {
          if (willRestore) {
            const nowIso = new Date().toISOString();
            setInventory((prev) =>
              prev.map((it) => {
                const match = order.deductions.find((d) => d.itemId === it.id);
                if (!match) return it;
                return {
                  ...it,
                  stock: round2((Number(it.stock) || 0) + (Number(match.quantity) || 0)),
                  updatedAt: nowIso,
                };
              })
            );
          }
          setOrders((prev) => prev.filter((o) => o.id !== order.id));
          pushToast(
            willRestore
              ? `Order deleted & deducted stock restored`
              : `Order deleted`,
            'info'
          );
        },
      });
    },
    [pushToast]
  );

  // Settings / Backup / Demo Controls
  const handleExportBackup = useCallback(() => {
    exportBackupJSON({ inventory, products, orders, meta });
    setMeta((prev) => ({ ...prev, lastBackupAt: new Date().toISOString() }));
    pushToast('Backup downloaded as JSON file', 'success');
  }, [inventory, products, orders, meta, pushToast]);

  const handleImportBackupFile = useCallback(
    async (file) => {
      try {
        const text = await file.text();
        const restored = parseBackupJSON(text);
        setInventory(restored.inventory);
        setProducts(restored.products);
        setOrders(restored.orders);
        setMeta(restored.meta);
        await saveAppState(restored);
        pushToast(
          `Restored ${restored.inventory.length} items, ${restored.products.length} products, ${restored.orders.length} orders`,
          'success'
        );
      } catch (err) {
        pushToast(err.message || 'Could not import backup file', 'error');
      }
    },
    [pushToast]
  );

  const handleEnableNotifications = useCallback(async () => {
    const result = await requestNotificationPermission();
    if (result === 'granted') {
      setMeta((prev) => ({ ...prev, notificationsEnabled: true }));
      pushToast('Low-stock push notifications enabled', 'success');
      await sendLowStockNotification(lowStockItems.length > 0 ? lowStockItems : [], {
        forceTest: lowStockItems.length === 0,
      });
    } else if (result === 'denied') {
      pushToast('Notifications blocked by browser settings', 'warning');
    } else {
      pushToast('Notifications are not supported on this browser', 'info');
    }
  }, [lowStockItems, pushToast]);

  const handleTestNotification = useCallback(async () => {
    const ok = await sendLowStockNotification([], { forceTest: true });
    pushToast(
      ok ? 'Test notification sent!' : 'Could not send notification. Check permission.',
      ok ? 'success' : 'warning'
    );
  }, [pushToast]);

  const handleInstallPWA = useCallback(async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      pushToast('Al Naqwa installed on your device!', 'success');
    }
    setInstallPrompt(null);
  }, [installPrompt, pushToast]);

  const handleClearDemoData = useCallback(() => {
    setConfirmState({
      open: true,
      title: 'Clear Demo Data?',
      message:
        'This will remove all pre-loaded sample inventory items, sample products, and sample orders so you can start entering your real stock. Any real items you added will be kept.',
      confirmLabel: 'Clear Demo Data',
      danger: true,
      onConfirm: () => {
        setInventory((prev) => prev.filter((it) => !it.isDemo));
        setProducts((prev) => prev.filter((p) => !p.isDemo));
        setOrders((prev) => prev.filter((o) => !o.isDemo));
        setMeta((prev) => ({ ...prev, demoSeeded: false }));
        setSettingsOpen(false);
        pushToast('Demo data cleared — ready for your real stock!', 'success');
      },
    });
  }, [pushToast]);

  const handleRestoreDemoData = useCallback(() => {
    setConfirmState({
      open: true,
      title: 'Load Sample Demo Data?',
      message:
        'Replace your current data with Al Naqwa sample items (including Irani Bakhur 500 ml), products, and 6-month sample orders?',
      confirmLabel: 'Load Demo Data',
      danger: false,
      onConfirm: () => {
        const seed = createSeedData();
        setInventory(seed.inventory);
        setProducts(seed.products);
        setOrders(seed.orders);
        setMeta(seed.meta);
        setSettingsOpen(false);
        pushToast('Sample demo data loaded', 'success');
      },
    });
  }, [pushToast]);

  const handleClearAllData = useCallback(() => {
    setConfirmState({
      open: true,
      title: 'Reset All Data?',
      message:
        'Permanently erase ALL inventory, products, and orders from this device? Consider exporting a JSON backup first.',
      confirmLabel: 'Erase Everything',
      danger: true,
      onConfirm: () => {
        setInventory([]);
        setProducts([]);
        setOrders([]);
        setMeta({
          id: 'app_meta',
          initializedAt: new Date().toISOString(),
          demoSeeded: false,
          notificationsEnabled: meta.notificationsEnabled,
          lastBackupAt: meta.lastBackupAt,
        });
        setSettingsOpen(false);
        pushToast('All data cleared from this device', 'info');
      },
    });
  }, [meta, pushToast]);

  if (!loaded) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
          background: '#09090B',
        }}
      >
        <img
          src="./icons/icon-192.png?v=2"
          alt="Arcanum of Al Naqwa Fragrances"
          style={{ width: 72, height: 72, borderRadius: 18 }}
        />
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 22,
            letterSpacing: '0.04em',
            color: 'var(--gold)',
            textAlign: 'center',
            padding: '0 20px',
          }}
        >
          Arcanum of Al Naqwa Fragrances
        </span>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Top Header */}
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <div className="brand-mark">
              <img src="./icons/icon-192.png?v=2" alt="Arcanum of Al Naqwa Fragrances logo" />
            </div>
            <div className="brand-text">
              <span className="brand-name">Arcanum of Al Naqwa Fragrances</span>
              <span className="brand-sub">The Purest · The Finest · BDT ৳</span>
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className={`icon-btn ${lowStockItems.length > 0 ? 'has-alert' : ''}`}
              onClick={() => setAlertsOpen(true)}
              aria-label={`Shortage alerts (${lowStockItems.length})`}
              title="Shortage Alerts"
            >
              <Bell size={18} />
              {lowStockItems.length > 0 && (
                <span className={`notif-badge num ${hasCriticalAlert ? 'critical' : ''}`}>
                  {lowStockItems.length}
                </span>
              )}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label="Settings and backup"
              title="Settings & Backup"
            >
              <Settings size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Toasts */}
      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'success' && <CheckCircle2 size={17} style={{ color: '#79cc9d', flexShrink: 0 }} />}
            {t.type === 'warning' && <AlertTriangle size={17} style={{ color: '#f0b865', flexShrink: 0 }} />}
            {t.type === 'error' && <AlertTriangle size={17} style={{ color: '#f08989', flexShrink: 0 }} />}
            {t.type === 'info' && <Info size={17} style={{ color: 'var(--gold)', flexShrink: 0 }} />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      {/* Main Content */}
      <main className="app-main">
        {activeTab === 'dashboard' && (
          <DashboardView
            inventory={inventory}
            orders={orders}
            hasDemoData={hasDemoData}
            onNewOrder={() => setOrderModal({ open: true, order: null, defaultProductId: null })}
            onAddInventory={() => {
              setActiveTab('inventory');
              setInventorySubTab('stock');
              setInvModal({ open: true, item: null });
            }}
            onRestockItem={(item) => setRestockModal({ open: true, item })}
            onGoToTab={goToTab}
            onOpenClearDemo={handleClearDemoData}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryView
            inventory={inventory}
            products={products}
            subTab={inventorySubTab}
            onSubTabChange={setInventorySubTab}
            onAddInventory={() => setInvModal({ open: true, item: null })}
            onEditInventory={(item) => setInvModal({ open: true, item })}
            onRestockInventory={(item) => setRestockModal({ open: true, item })}
            onDeleteInventory={handleDeleteInventory}
            onAddProduct={() => setProdModal({ open: true, product: null })}
            onEditProduct={(product) => setProdModal({ open: true, product })}
            onDeleteProduct={handleDeleteProduct}
            onQuickOrderProduct={(product) =>
              setOrderModal({ open: true, order: null, defaultProductId: product.id })
            }
          />
        )}

        {activeTab === 'orders' && (
          <OrdersView
            orders={orders}
            onNewOrder={() => setOrderModal({ open: true, order: null, defaultProductId: null })}
            onEditOrder={(order) =>
              setOrderModal({ open: true, order, defaultProductId: order.productId })
            }
            onDeleteOrder={handleDeleteOrder}
          />
        )}

        {activeTab === 'analytics' && <AnalyticsView orders={orders} />}
      </main>

      {/* Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Primary navigation">
        <div className="bottom-nav-inner">
          <button
            type="button"
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => goToTab('dashboard')}
          >
            <span className="nav-icon-wrap">
              <LayoutDashboard size={20} strokeWidth={activeTab === 'dashboard' ? 2.1 : 1.7} />
            </span>
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'inventory' ? 'active' : ''}`}
            onClick={() => goToTab('inventory')}
          >
            <span className="nav-icon-wrap">
              <Package size={20} strokeWidth={activeTab === 'inventory' ? 2.1 : 1.7} />
              {lowStockItems.length > 0 && <span className="nav-dot" aria-hidden="true" />}
            </span>
            <span>Inventory</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => goToTab('orders')}
          >
            <span className="nav-icon-wrap">
              <ShoppingBag size={20} strokeWidth={activeTab === 'orders' ? 2.1 : 1.7} />
            </span>
            <span>Orders</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => goToTab('analytics')}
          >
            <span className="nav-icon-wrap">
              <BarChart3 size={20} strokeWidth={activeTab === 'analytics' ? 2.1 : 1.7} />
            </span>
            <span>Analytics</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      {invModal.open && (
        <InventoryItemModal
          key={invModal.item?.id || 'new-inv'}
          open={invModal.open}
          item={invModal.item}
          onClose={() => setInvModal({ open: false, item: null })}
          onSave={handleSaveInventory}
        />
      )}

      {restockModal.open && (
        <RestockModal
          key={restockModal.item?.id || 'restock'}
          open={restockModal.open}
          item={restockModal.item}
          onClose={() => setRestockModal({ open: false, item: null })}
          onRestock={handleRestock}
        />
      )}

      {prodModal.open && (
        <ProductModal
          key={prodModal.product?.id || 'new-prod'}
          open={prodModal.open}
          product={prodModal.product}
          inventory={inventory}
          onClose={() => setProdModal({ open: false, product: null })}
          onSave={handleSaveProduct}
        />
      )}

      {orderModal.open && (
        <OrderModal
          key={orderModal.order?.id || orderModal.defaultProductId || 'new-order'}
          open={orderModal.open}
          order={orderModal.order}
          products={products}
          inventory={inventory}
          defaultProductId={orderModal.defaultProductId}
          onClose={() => setOrderModal({ open: false, order: null, defaultProductId: null })}
          onSave={handleSaveOrder}
        />
      )}

      <AlertsModal
        open={alertsOpen}
        lowStockItems={lowStockItems}
        onClose={() => setAlertsOpen(false)}
        onRestockItem={(item) => setRestockModal({ open: true, item })}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        hasDemoData={hasDemoData}
        canInstallPWA={Boolean(installPrompt)}
        onInstallPWA={handleInstallPWA}
        onEnableNotifications={handleEnableNotifications}
        onTestNotification={handleTestNotification}
        onExportBackup={handleExportBackup}
        onImportBackupFile={handleImportBackupFile}
        onClearDemoData={handleClearDemoData}
        onRestoreDemoData={handleRestoreDemoData}
        onClearAllData={handleClearAllData}
        stats={{
          inventoryCount: inventory.length,
          productCount: products.length,
          orderCount: orders.length,
        }}
      />

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm}
        onClose={() => setConfirmState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
