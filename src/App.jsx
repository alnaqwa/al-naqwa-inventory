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
  RotateCcw,
  Palette,
} from 'lucide-react';
import {
  DEFAULT_META,
  loadAppState,
  saveAppState,
  exportBackupJSON,
  parseBackupJSON,
} from './db/storage';
import { createSeedData } from './db/seedData';
import {
  STOCK_INACTIVE_STATUSES,
  formatBDT,
  formatQty,
  generateId,
  getCurrentMonthKey,
  getTodayISO,
  isItemLowStock,
  isItemOutOfStock,
  isOrderActive,
  round2,
} from './utils/constants';
import { t } from './utils/i18n';
import {
  requestNotificationPermission,
  sendLowStockNotification,
  sendLoyaltyEligibleNotification,
} from './utils/notifications';
import { getCustomerLoyaltyState } from './utils/loyalty';
import { exportExpensesCSV, exportInventoryCSV, exportOrdersCSV } from './utils/csv';
import { generateMonthlyBalanceSheetPDF } from './utils/pdfReport';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { OrdersView } from './components/OrdersView';
import { AnalyticsView } from './components/AnalyticsView';
import { InventoryItemModal, RestockModal, StockAdjustModal } from './components/InventoryModals';
import { BottleBatchModal, ProductModal } from './components/ProductModal';
import { OrderModal } from './components/OrderModal';
import { InvoiceModal } from './components/InvoiceModal';
import { PinLockScreen } from './components/PinLockScreen';
import { AlertsModal, ConfirmModal, SettingsModal } from './components/AlertsAndSettingsModals';

const normPhone = (p) => String(p || '').replace(/\D/g, '');
const THEMES_ORDER = ['slate', 'ivory', 'sand', 'obsidian'];
const THEME_LABELS = {
  slate: 'Al Naqwa Slate',
  ivory: 'Ivory Atelier (Light)',
  sand: 'Warm Sand (Light)',
  obsidian: 'Obsidian Gold',
};
const THEME_COLORS = {
  slate: '#0F1D24',
  ivory: '#F6F4EF',
  sand: '#EFE9DE',
  obsidian: '#111216',
};

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  const [inventory, setInventory] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [adjustments, setAdjustments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [personalUses, setPersonalUses] = useState([]);
  const [meta, setMeta] = useState(DEFAULT_META);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [inventorySubTab, setInventorySubTab] = useState('stock');
  const [ordersSubTab, setOrdersSubTab] = useState('orders');
  const [labPrefillOilId, setLabPrefillOilId] = useState(null);

  // Modals
  const [invModal, setInvModal] = useState({ open: false, item: null });
  const [restockModal, setRestockModal] = useState({ open: false, item: null });
  const [adjustModal, setAdjustModal] = useState({ open: false, item: null });
  const [prodModal, setProdModal] = useState({ open: false, product: null });
  const [bottleModal, setBottleModal] = useState({ open: false, product: null });
  const [orderModal, setOrderModal] = useState({ open: false, order: null, defaultProductId: null });
  const [invoiceModal, setInvoiceModal] = useState({ open: false, order: null });
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmState, setConfirmState] = useState({ open: false, title: '', message: '', confirmLabel: 'Confirm', danger: true, onConfirm: null });

  // Toasts with 5-second Undo
  const [toasts, setToasts] = useState([]);
  const toastTimers = useRef(new Map());
  const [installPrompt, setInstallPrompt] = useState(null);

  const lang = meta.lang || 'en';

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = toastTimers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimers.current.delete(id);
    }
  }, []);

  const pushToast = useCallback((message, type = 'info', onUndo = null) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, type, onUndo }]);
    const timer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      toastTimers.current.delete(id);
    }, onUndo ? 5500 : 3500);
    toastTimers.current.set(id, timer);
  }, []);

  // Load persisted state from IndexedDB v3
  useEffect(() => {
    let active = true;
    loadAppState().then((state) => {
      if (!active) return;
      setInventory(state.inventory);
      setProducts(state.products);
      setOrders(state.orders);
      setExpenses(state.expenses);
      setBatches(state.batches);
      setSuppliers(state.suppliers);
      setAdjustments(state.adjustments);
      setCustomers(state.customers);
      setPersonalUses(state.personalUses || []);
      setMeta(state.meta);
      setUnlocked(!state.meta?.pinHash);
      setLoaded(true);
    });
    return () => { active = false; };
  }, []);

  const theme = meta.theme || 'slate';

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTag = document.querySelector('meta[name="theme-color"]');
    if (metaTag) metaTag.setAttribute('content', THEME_COLORS[theme] || '#0F1D24');
  }, [theme]);

  // Persist on state changes
  useEffect(() => {
    if (!loaded) return;
    saveAppState({ inventory, products, orders, expenses, batches, suppliers, adjustments, customers, personalUses, meta });
  }, [loaded, inventory, products, orders, expenses, batches, suppliers, adjustments, customers, personalUses, meta]);

  // PWA install prompt
  useEffect(() => {
    const handler = (e) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const lowStockItems = useMemo(
    () => inventory.filter(isItemLowStock).sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0)),
    [inventory]
  );
  const hasCriticalAlert = useMemo(() => lowStockItems.some(isItemOutOfStock), [lowStockItems]);
  const hasDemoData = useMemo(
    () =>
      Boolean(meta.demoSeeded) ||
      inventory.some((i) => i.isDemo) ||
      products.some((p) => p.isDemo) ||
      orders.some((o) => o.isDemo) ||
      expenses.some((e) => e.isDemo),
    [meta.demoSeeded, inventory, products, orders, expenses]
  );

  const goToTab = useCallback((tab, subTab) => {
    setActiveTab(tab);
    if (tab === 'inventory' && subTab) setInventorySubTab(subTab);
    if (tab === 'orders' && subTab) setOrdersSubTab(subTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleUpdateMeta = useCallback((patch) => {
    setMeta((prev) => ({ ...prev, ...patch }));
    if (patch.pinHash === null) pushToast('PIN lock disabled', 'info');
    else if (patch.pinHash) pushToast('4-digit PIN lock enabled', 'success');
    else if (patch.theme) pushToast(`Theme: ${THEME_LABELS[patch.theme] || patch.theme}`, 'info');
    else if (patch.lang) pushToast(patch.lang === 'bn' ? 'বাংলা চালু হয়েছে' : 'Switched to English', 'info');
    else if (!patch.customBottleSizes && !patch.customRecipes) pushToast('Settings saved', 'success');
  }, [pushToast]);

  // Helper to apply/restore stock for an order
  const applyOrderStock = useCallback((invList, prodList, deductions, readyDeductions, sign) => {
    const nextInv = invList.map((it) => {
      const match = (deductions || []).find((d) => d.itemId === it.id);
      if (!match) return it;
      const next = round2(Math.max(0, (Number(it.stock) || 0) + sign * (Number(match.quantity) || 0)));
      return { ...it, stock: next, updatedAt: new Date().toISOString() };
    });
    const nextProd = prodList.map((p) => {
      const match = (readyDeductions || []).find((d) => d.productId === p.id);
      if (!match) return p;
      return { ...p, readyStock: Math.max(0, Math.round((Number(p.readyStock) || 0) + sign * (Number(match.quantity) || 0))) };
    });
    return { nextInv, nextProd };
  }, []);

  // Inventory CRUD
  const handleSaveInventory = useCallback((payload) => {
    const nowIso = new Date().toISOString();
    if (payload.id) {
      const prevItem = inventory.find((i) => i.id === payload.id);
      const nextHistory = Array.isArray(prevItem?.priceHistory) ? [...prevItem.priceHistory] : [];
      if (prevItem && Number(prevItem.costPerUnit) !== Number(payload.costPerUnit)) {
        nextHistory.push({ date: getTodayISO(), costPerUnit: Number(payload.costPerUnit) });
      }
      const updated = { ...prevItem, ...payload, priceHistory: nextHistory, isDemo: false, updatedAt: nowIso };
      setInventory((prev) => prev.map((it) => (it.id === payload.id ? updated : it)));
      setInvModal({ open: false, item: null });
      pushToast(`Updated ${payload.name}`, 'success');
      if (isItemLowStock(updated) && (!prevItem || updated.stock < prevItem.stock)) {
        pushToast(`Low stock: ${updated.name} (${formatQty(updated.stock, updated.unit)})`, 'warning');
        sendLowStockNotification([updated]);
      }
    } else {
      const newItem = {
        ...payload,
        id: generateId('inv'),
        priceHistory: [{ date: getTodayISO(), costPerUnit: Number(payload.costPerUnit) }],
        isDemo: false,
        updatedAt: nowIso,
      };
      setInventory((prev) => [newItem, ...prev]);
      setInvModal({ open: false, item: null });
      pushToast(`Added ${newItem.name}`, 'success');
      if (isItemLowStock(newItem)) sendLowStockNotification([newItem]);
    }
  }, [inventory, pushToast]);

  const handleRestock = useCallback((itemId, amountToAdd, newCostPerUnit, opts = {}) => {
    const target = inventory.find((it) => it.id === itemId);
    if (!target) return;
    const prevSnapshot = [...inventory];
    const nextStock = round2((Number(target.stock) || 0) + Number(amountToAdd));
    const history = Array.isArray(target.priceHistory) ? [...target.priceHistory] : [];
    history.push({ date: opts.date || getTodayISO(), costPerUnit: newCostPerUnit, qty: amountToAdd, supplierId: opts.supplierId || '', note: opts.note || '' });

    setInventory((prev) =>
      prev.map((it) =>
        it.id === itemId
          ? { ...it, stock: nextStock, costPerUnit: newCostPerUnit, supplierId: opts.supplierId || it.supplierId, priceHistory: history, updatedAt: new Date().toISOString() }
          : it
      )
    );
    setRestockModal({ open: false, item: null });
    pushToast(`Restocked ${target.name} (+${formatQty(amountToAdd, target.unit)})`, 'success', () => {
      setInventory(prevSnapshot);
      pushToast('Restock undone', 'info');
    });
  }, [inventory, pushToast]);

  const handleAdjustInventory = useCallback((itemId, delta, reason, note) => {
    const target = inventory.find((it) => it.id === itemId);
    if (!target) return;
    const prevInv = [...inventory];
    const prevAdj = [...adjustments];
    const nextStock = round2(Math.max(0, (Number(target.stock) || 0) + delta));
    const updatedItem = { ...target, stock: nextStock, updatedAt: new Date().toISOString() };
    const adjEntry = {
      id: generateId('adj'),
      itemId,
      itemName: target.name,
      unit: target.unit,
      delta,
      reason,
      note,
      date: getTodayISO(),
    };
    setInventory((prev) => prev.map((it) => (it.id === itemId ? updatedItem : it)));
    setAdjustments((prev) => [...prev, adjEntry]);
    setAdjustModal({ open: false, item: null });
    pushToast(`Adjusted ${target.name} (${delta > 0 ? '+' : ''}${formatQty(delta, target.unit)})`, 'info', () => {
      setInventory(prevInv);
      setAdjustments(prevAdj);
      pushToast('Adjustment undone', 'info');
    });
    if (isItemLowStock(updatedItem) && delta < 0) sendLowStockNotification([updatedItem]);
  }, [inventory, adjustments, pushToast]);

  const handleDeleteInventory = useCallback((item) => {
    setConfirmState({
      open: true,
      title: 'Delete Inventory Item?',
      message: `Remove "${item.name}" from inventory? It will be unlinked from product BOMs.`,
      confirmLabel: 'Delete Item',
      danger: true,
      onConfirm: () => {
        const prevInv = [...inventory];
        const prevProds = [...products];
        setInventory((prev) => prev.filter((it) => it.id !== item.id));
        setProducts((prev) => prev.map((p) => ({ ...p, bom: (p.bom || []).filter((l) => l.itemId !== item.id) })));
        pushToast(`Deleted ${item.name}`, 'info', () => {
          setInventory(prevInv);
          setProducts(prevProds);
        });
      },
    });
  }, [inventory, products, pushToast]);

  // Products & Ready Stock Bottling
  const handleSaveProduct = useCallback((payload) => {
    const nowIso = new Date().toISOString();
    if (payload.id) {
      setProducts((prev) => prev.map((p) => (p.id === payload.id ? { ...p, ...payload, isDemo: false, updatedAt: nowIso } : p)));
      pushToast(`Updated ${payload.name}`, 'success');
    } else {
      setProducts((prev) => [{ ...payload, id: generateId('prod'), isDemo: false, updatedAt: nowIso }, ...prev]);
      pushToast(`Created ${payload.name}`, 'success');
    }
    setProdModal({ open: false, product: null });
  }, [pushToast]);

  const handleBottleProduct = useCallback((productId, count, lines) => {
    const prevInv = [...inventory];
    const prevProds = [...products];
    const nextInv = inventory.map((it) => {
      const m = lines.find((l) => l.itemId === it.id);
      if (!m) return it;
      return { ...it, stock: round2(Math.max(0, (Number(it.stock) || 0) - m.needed)), updatedAt: new Date().toISOString() };
    });
    setInventory(nextInv);
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, readyStock: (Number(p.readyStock) || 0) + count } : p)));
    setBottleModal({ open: false, product: null });
    pushToast(`Bottled ${count} pcs into Ready Stock`, 'success', () => {
      setInventory(prevInv);
      setProducts(prevProds);
    });
  }, [inventory, products, pushToast]);

  const handleDeleteProduct = useCallback((product) => {
    setConfirmState({
      open: true,
      title: 'Delete Product?',
      message: `Remove "${product.name}"? Past orders remain safe for analytics.`,
      confirmLabel: 'Delete Product',
      danger: true,
      onConfirm: () => {
        setProducts((prev) => prev.filter((p) => p.id !== product.id));
        pushToast(`Deleted ${product.name}`, 'info');
      },
    });
  }, [pushToast]);

  // Lab Batches (optionally saves finished Full Mix straight into Inventory with exact weighted cost/ml!)
  const handleCreateBatch = useCallback((batchData, deductions, mixStockOutput = null) => {
    const newBatch = { ...batchData, id: generateId('bat'), isDemo: false };
    setBatches((prev) => [newBatch, ...prev]);

    setInventory((prev) => {
      const nowIso = new Date().toISOString();
      let next = prev.map((it) => {
        const m = deductions.find((d) => d.itemId === it.id);
        if (!m) return it;
        return { ...it, stock: round2(Math.max(0, (Number(it.stock) || 0) - m.quantity)), updatedAt: nowIso };
      });

      if (mixStockOutput && mixStockOutput.volumeMl > 0 && mixStockOutput.name) {
        const targetLower = mixStockOutput.name.trim().toLowerCase();
        const existingIdx = next.findIndex(
          (it) => it.name.trim().toLowerCase() === targetLower && it.unit === 'ml'
        );
        if (existingIdx >= 0) {
          const existing = next[existingIdx];
          const oldQty = Math.max(0, Number(existing.stock) || 0);
          const addQty = Number(mixStockOutput.volumeMl) || 0;
          const totalQty = round2(oldQty + addQty);
          const blendedCost =
            totalQty > 0
              ? round2((oldQty * (Number(existing.costPerUnit) || 0) + addQty * (Number(mixStockOutput.costPerMl) || 0)) / totalQty)
              : round2(mixStockOutput.costPerMl);
          const hist = Array.isArray(existing.priceHistory) ? [...existing.priceHistory] : [];
          hist.push({ date: getTodayISO(), costPerUnit: blendedCost, qty: addQty, note: 'Lab mix top-up' });
          next[existingIdx] = {
            ...existing,
            stock: totalQty,
            costPerUnit: blendedCost,
            formula: mixStockOutput.formula || existing.formula,
            priceHistory: hist,
            isDemo: false,
            updatedAt: nowIso,
          };
        } else {
          const newItem = {
            id: generateId('inv'),
            name: mixStockOutput.name.trim(),
            category: mixStockOutput.category || 'Attar Oils',
            unit: 'ml',
            stock: round2(mixStockOutput.volumeMl),
            grade: 'Mix',
            costPerUnit: round2(mixStockOutput.costPerMl),
            threshold: mixStockOutput.category === 'Perfumes' ? 200 : 150,
            supplierId: '',
            family: mixStockOutput.family || '',
            formula: mixStockOutput.formula || null,
            notes: mixStockOutput.notes || 'Pre-mixed batch from Lab',
            priceHistory: [{ date: getTodayISO(), costPerUnit: round2(mixStockOutput.costPerMl), qty: round2(mixStockOutput.volumeMl) }],
            isDemo: false,
            updatedAt: nowIso,
          };
          next = [newItem, ...next];
        }
      }

      return next;
    });

    if (mixStockOutput && mixStockOutput.volumeMl > 0) {
      pushToast(
        `Mixed ${mixStockOutput.volumeMl}ml ${mixStockOutput.name} (${formatBDT(mixStockOutput.costPerMl, { decimals: 2 })}/ml) → added to Inventory!`,
        'success'
      );
    } else {
      pushToast(`Started batch: ${newBatch.name}`, 'success');
    }
  }, [pushToast]);

  const handleUpdateBatchStatus = useCallback((id, status) => {
    setBatches((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
    pushToast(`Batch marked ${status}`, 'success');
  }, [pushToast]);

  const handleDeleteBatch = useCallback((id) => {
    setBatches((prev) => prev.filter((b) => b.id !== id));
    pushToast('Batch removed', 'info');
  }, [pushToast]);

  // Suppliers
  const handleSaveSupplier = useCallback((data) => {
    if (data.id) {
      setSuppliers((prev) => prev.map((s) => (s.id === data.id ? { ...s, ...data, isDemo: false } : s)));
      pushToast('Supplier updated', 'success');
    } else {
      setSuppliers((prev) => [...prev, { ...data, id: generateId('sup'), isDemo: false }]);
      pushToast('Supplier added', 'success');
    }
  }, [pushToast]);

  const handleDeleteSupplier = useCallback((s) => {
    setSuppliers((prev) => prev.filter((x) => x.id !== s.id));
    pushToast(`Removed ${s.name}`, 'info');
  }, [pushToast]);

  // Customers & Pioneer Cards
  const handleSaveCustomer = useCallback((data) => {
    const normalized = {
      ...data,
      hasLoyaltyCard: Boolean(data.hasLoyaltyCard || data.isPioneer),
      isPioneer: Boolean(data.isPioneer || data.hasLoyaltyCard),
      startingStamps: Math.max(0, Math.round(Number(data.startingStamps) || 0)),
      isDemo: false,
    };
    if (data.id) {
      setCustomers((prev) => prev.map((c) => (c.id === data.id ? { ...c, ...normalized } : c)));
      pushToast(normalized.hasLoyaltyCard ? 'Pioneer member updated' : 'Customer updated', 'success');
    } else {
      const existingByPhone = customers.find((c) => normPhone(c.phone) && normPhone(c.phone) === normPhone(data.phone));
      if (existingByPhone) {
        setCustomers((prev) => prev.map((c) => (c.id === existingByPhone.id ? { ...c, ...normalized, id: existingByPhone.id } : c)));
      } else {
        setCustomers((prev) => [...prev, { ...normalized, id: generateId('cust'), joinedDate: getTodayISO() }]);
      }
      pushToast(normalized.hasLoyaltyCard ? 'Pioneer card member saved' : 'Customer saved', 'success');
    }
  }, [customers, pushToast]);

  // Expenses
  const handleAddExpense = useCallback((data) => {
    setExpenses((prev) => [{ ...data, id: generateId('exp'), isDemo: false }, ...prev]);
    pushToast(`Logged expense: ${data.title}`, 'success');
  }, [pushToast]);

  const handleDeleteExpense = useCallback((exp) => {
    const prevExp = [...expenses];
    setExpenses((prev) => prev.filter((e) => e.id !== exp.id));
    pushToast(`Deleted ${exp.title}`, 'info', () => {
      setExpenses(prevExp);
      pushToast('Expense restored', 'info');
    });
  }, [expenses, pushToast]);

  // Orders CRUD + Pioneer replay notifications + Auto BOM & Ready Stock restoration
  const handleSaveOrder = useCallback((payload) => {
    const nowIso = new Date().toISOString();
    const prevOrder = payload.id ? orders.find((o) => o.id === payload.id) : null;
    const beforeStockMap = new Map(inventory.map((i) => [i.id, Number(i.stock) || 0]));

    let nextInv = [...inventory];
    let nextProds = [...products];

    // 1. Restore previous order deductions if editing
    if (prevOrder && prevOrder.stockApplied) {
      const restored = applyOrderStock(nextInv, nextProds, prevOrder.deductions, prevOrder.readyDeductions, +1);
      nextInv = restored.nextInv;
      nextProds = restored.nextProd;
    }

    // 2. Apply new deductions if active
    if (payload.stockApplied) {
      const applied = applyOrderStock(nextInv, nextProds, payload.deductions, payload.readyDeductions, -1);
      nextInv = applied.nextInv;
      nextProds = applied.nextProd;
    }

    setInventory(nextInv);
    setProducts(nextProds);

    // 3. Build next orders list so Pioneer replay can compare exact before vs after
    const savedOrder = prevOrder
      ? { ...prevOrder, ...payload, isDemo: false, updatedAt: nowIso }
      : { ...payload, id: generateId('ord'), isDemo: false, createdAt: nowIso };
    const nextOrders = prevOrder
      ? orders.map((o) => (o.id === prevOrder.id ? savedOrder : o))
      : [savedOrder, ...orders];

    const loyaltyReq = Math.max(1, Number(meta.loyaltyOrdersRequired) || 5);
    const loyaltyBefore = getCustomerLoyaltyState({
      phone: payload.phone,
      name: payload.customerName,
      customers,
      orders,
      products: nextProds,
      inventory: nextInv,
      loyaltyOrdersRequired: loyaltyReq,
    });
    const loyaltyAfter = getCustomerLoyaltyState({
      phone: payload.phone,
      name: payload.customerName,
      customers,
      orders: nextOrders,
      products: nextProds,
      inventory: nextInv,
      loyaltyOrdersRequired: loyaltyReq,
    });

    setOrders(nextOrders);
    setOrderModal({ open: false, order: null, defaultProductId: null });

    if (prevOrder) {
      pushToast('Order updated · stock & Pioneer card recalculated', 'success');
    } else {
      pushToast(
        payload.stockApplied
          ? `Order logged (${payload.items.length} item${payload.items.length > 1 ? 's' : ''}) · Stock updated`
          : `Order saved as ${payload.status}`,
        'success'
      );
    }

    // 4. Pioneer reward notifications & audit alerts
    if (loyaltyAfter) {
      if (loyaltyAfter.hasLoyaltyCard && loyaltyAfter.eligibleRewards > (loyaltyBefore?.eligibleRewards || 0)) {
        const cardTxt = loyaltyAfter.cardNumber ? ` (${loyaltyAfter.cardNumber})` : '';
        pushToast(
          `Pioneer Reward Unlocked! ${loyaltyAfter.name}${cardTxt} is now eligible for ${loyaltyAfter.eligibleRewards} FREE perfume/attar!`,
          'success'
        );
        sendLoyaltyEligibleNotification(
          loyaltyAfter.name,
          loyaltyAfter.cardNumber,
          loyaltyAfter.eligibleRewards,
          loyaltyAfter.currentStamps
        );
      } else if (payload.redeemedRewardsCount > 0) {
        if (payload.loyaltyRedemptionValid === false) {
          pushToast(
            `Free gift recorded without enough qualifying stamps — flagged in ${loyaltyAfter.name}'s account`,
            'warning'
          );
        } else {
          pushToast(
            `Free gift redeemed for ${loyaltyAfter.name} · Pioneer goal reset (${loyaltyAfter.currentStamps}/${loyaltyReq})`,
            'info'
          );
        }
      }
    }

    // 5. Low-stock alert trigger
    if (payload.stockApplied) {
      const triggered = nextInv.filter((it) => {
        const was = beforeStockMap.get(it.id);
        return (payload.deductions || []).some((d) => d.itemId === it.id) && isItemLowStock(it) && it.stock < was;
      });
      if (triggered.length > 0) {
        pushToast(`Shortage alert: ${triggered.map((x) => `${x.name} (${formatQty(x.stock, x.unit)})`).join(', ')}`, 'warning');
        sendLowStockNotification(triggered);
      }
    }
  }, [inventory, products, orders, customers, meta.loyaltyOrdersRequired, applyOrderStock, pushToast]);

  const handleChangeOrderStatus = useCallback((order, nextStatus) => {
    const wasInactive = STOCK_INACTIVE_STATUSES.includes(order.status || 'Delivered');
    const nowInactive = STOCK_INACTIVE_STATUSES.includes(nextStatus);

    let nextStockApplied = Boolean(order.stockApplied);
    if (!wasInactive && nowInactive && order.stockApplied) {
      const restored = applyOrderStock(inventory, products, order.deductions, order.readyDeductions, +1);
      setInventory(restored.nextInv);
      setProducts(restored.nextProd);
      nextStockApplied = false;
      pushToast(`Marked ${nextStatus} — stock & Pioneer card reverted`, 'info');
    } else if (wasInactive && !nowInactive && !order.stockApplied && (order.deductions?.length || order.readyDeductions?.length)) {
      const deducted = applyOrderStock(inventory, products, order.deductions, order.readyDeductions, -1);
      setInventory(deducted.nextInv);
      setProducts(deducted.nextProd);
      nextStockApplied = true;
      pushToast(`Reopened as ${nextStatus} — stock re-deducted`, 'success');
    } else if (!wasInactive && nowInactive) {
      pushToast(`Marked ${nextStatus} — Pioneer card reverted`, 'info');
    } else {
      pushToast(`Order status → ${nextStatus}`, 'success');
    }

    const nextOrders = orders.map((o) => (o.id === order.id ? { ...o, status: nextStatus, stockApplied: nextStockApplied } : o));
    setOrders(nextOrders);

    // Notify if reopening an order makes a Pioneer member eligible again
    if (wasInactive && !nowInactive) {
      const loyaltyReq = Math.max(1, Number(meta.loyaltyOrdersRequired) || 5);
      const before = getCustomerLoyaltyState({ phone: order.phone, name: order.customerName, customers, orders, products, inventory, loyaltyOrdersRequired: loyaltyReq });
      const after = getCustomerLoyaltyState({ phone: order.phone, name: order.customerName, customers, orders: nextOrders, products, inventory, loyaltyOrdersRequired: loyaltyReq });
      if (after?.hasLoyaltyCard && after.eligibleRewards > (before?.eligibleRewards || 0)) {
        pushToast(`Pioneer Reward Unlocked! ${after.name} is eligible for a FREE perfume/attar!`, 'success');
        sendLoyaltyEligibleNotification(after.name, after.cardNumber, after.eligibleRewards, after.currentStamps);
      }
    }
  }, [inventory, products, orders, customers, meta.loyaltyOrdersRequired, applyOrderStock, pushToast]);

  const handleDeleteOrder = useCallback((order) => {
    const prevOrders = [...orders];
    const prevInv = [...inventory];
    const prevProds = [...products];

    if (order.stockApplied) {
      const restored = applyOrderStock(inventory, products, order.deductions, order.readyDeductions, +1);
      setInventory(restored.nextInv);
      setProducts(restored.nextProd);
    }
    setOrders((prev) => prev.filter((o) => o.id !== order.id));
    pushToast(order.stockApplied ? 'Order deleted · stock & Pioneer card reverted' : 'Order deleted · Pioneer card reverted', 'info', () => {
      setOrders(prevOrders);
      setInventory(prevInv);
      setProducts(prevProds);
      pushToast('Order restored', 'info');
    });
  }, [orders, inventory, products, applyOrderStock, pushToast]);

  // Gifts & Personal Use handlers (auto-deduct & restore with 5s Undo)
  const handleAddPersonalUse = useCallback((payload) => {
    const newEntry = { ...payload, id: generateId('pu'), isDemo: false };
    const prevInv = [...inventory];
    const prevProds = [...products];
    const prevPersonal = [...personalUses];

    const updated = applyOrderStock(inventory, products, payload.deductions, payload.readyDeductions, -1);
    setInventory(updated.nextInv);
    setProducts(updated.nextProd);
    setPersonalUses((prev) => [newEntry, ...prev]);
    pushToast(`Logged ${payload.purpose}: ${payload.itemName} (-${formatBDT(payload.costValue)})`, 'info', () => {
      setInventory(prevInv);
      setProducts(prevProds);
      setPersonalUses(prevPersonal);
      pushToast('Gift/personal entry undone & stock restored', 'info');
    });
  }, [inventory, products, personalUses, applyOrderStock, pushToast]);

  const handleDeletePersonalUse = useCallback((entry) => {
    const prevInv = [...inventory];
    const prevProds = [...products];
    const prevPersonal = [...personalUses];

    const restored = applyOrderStock(inventory, products, entry.deductions, entry.readyDeductions, +1);
    setInventory(restored.nextInv);
    setProducts(restored.nextProd);
    setPersonalUses((prev) => prev.filter((u) => u.id !== entry.id));
    pushToast(`Removed ${entry.itemName} & stock restored`, 'info', () => {
      setInventory(prevInv);
      setProducts(prevProds);
      setPersonalUses(prevPersonal);
    });
  }, [inventory, products, personalUses, applyOrderStock, pushToast]);

  const handleMixOilInLab = useCallback((oilId) => {
    setLabPrefillOilId(oilId);
    setActiveTab('inventory');
    setInventorySubTab('lab');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleCreateProductFromLab = useCallback((draftProduct) => {
    setProdModal({ open: true, product: draftProduct });
  }, []);

  // Copy Today's Summary
  const handleCopySummary = useCallback(() => {
    const today = getTodayISO();
    const todayOrders = orders.filter((o) => o.orderDate === today && isOrderActive(o));
    const rev = todayOrders.reduce((s, o) => s + (Number(o.totalRevenue) || 0), 0);
    const prof = todayOrders.reduce((s, o) => s + (Number(o.netProfit) || 0), 0);
    const due = orders.filter(isOrderActive).reduce((s, o) => s + Math.max(0, Number(o.dueAmount) || 0), 0);
    const todayGifts = personalUses.filter((u) => u.date === today).reduce((s, u) => s + (Number(u.costValue) || 0), 0);
    const activeMac = batches.filter((b) => b.status !== 'Bottled').length;
    const text = [
      `Arcanum of Al Naqwa Fragrances — Daily Summary (${today})`,
      `Orders Today: ${todayOrders.length}`,
      `Revenue Today: ${formatBDT(rev)}`,
      `Gross Profit Today: ${formatBDT(prof)}`,
      todayGifts > 0 ? `Gifts / Personal Cost Today: -${formatBDT(todayGifts)}` : null,
      `Total Pending COD: ${formatBDT(due)}`,
      `Under Maceration: ${activeMac} batch(es)`,
      `Low Stock Items (${lowStockItems.length}): ${lowStockItems.map((i) => `${i.name} (${formatQty(i.stock, i.unit)})`).join(', ') || 'None'}`,
    ].filter(Boolean).join('\n');
    navigator.clipboard?.writeText(text).then(
      () => pushToast("Today's summary copied!", 'success'),
      () => pushToast('Could not copy to clipboard', 'warning')
    );
  }, [orders, personalUses, batches, lowStockItems, pushToast]);

  // Backup / Export / Notifications / Demo
  const handleExportBackup = useCallback(() => {
    exportBackupJSON({ inventory, products, orders, expenses, batches, suppliers, adjustments, customers, personalUses, meta });
    setMeta((prev) => ({ ...prev, lastBackupAt: new Date().toISOString() }));
    pushToast('JSON backup downloaded', 'success');
  }, [inventory, products, orders, expenses, batches, suppliers, adjustments, customers, personalUses, meta, pushToast]);

  const handleImportBackupFile = useCallback(async (file) => {
    try {
      const text = await file.text();
      const restored = parseBackupJSON(text);
      setInventory(restored.inventory);
      setProducts(restored.products);
      setOrders(restored.orders);
      setExpenses(restored.expenses);
      setBatches(restored.batches);
      setSuppliers(restored.suppliers);
      setAdjustments(restored.adjustments);
      setCustomers(restored.customers);
      setPersonalUses(restored.personalUses || []);
      setMeta(restored.meta);
      await saveAppState(restored);
      pushToast(`Restored ${restored.inventory.length} items, ${restored.orders.length} orders`, 'success');
    } catch (err) {
      pushToast(err.message || 'Invalid backup file', 'error');
    }
  }, [pushToast]);

  const handleExportCurrentPDF = useCallback(async () => {
    try {
      await generateMonthlyBalanceSheetPDF({
        monthKey: getCurrentMonthKey(),
        orders,
        expenses,
        inventory,
        customers,
        personalUses,
        batches,
      });
      pushToast('Monthly Balance Sheet PDF downloaded!', 'success');
    } catch {
      pushToast('Could not generate PDF', 'error');
    }
  }, [orders, expenses, inventory, customers, personalUses, batches, pushToast]);

  const handleEnableNotifications = useCallback(async () => {
    const result = await requestNotificationPermission();
    if (result === 'granted') {
      setMeta((prev) => ({ ...prev, notificationsEnabled: true }));
      pushToast('Push alerts enabled', 'success');
      await sendLowStockNotification(lowStockItems, { forceTest: lowStockItems.length === 0 });
    } else pushToast('Notifications unavailable or blocked', 'warning');
  }, [lowStockItems, pushToast]);

  const handleTestNotification = useCallback(async () => {
    const ok = await sendLowStockNotification([], { forceTest: true });
    pushToast(ok ? 'Test alert sent!' : 'Check notification permission', ok ? 'success' : 'warning');
  }, [pushToast]);

  const handleInstallPWA = useCallback(async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }, [installPrompt]);

  const handleClearDemoData = useCallback(() => {
    setConfirmState({
      open: true,
      title: 'Clear Demo Data?',
      message: 'Remove all pre-loaded sample stock, products, orders, expenses, batches, suppliers, and loyalty demo cards? Your real entries are kept.',
      confirmLabel: 'Clear Demo Data',
      danger: true,
      onConfirm: () => {
        setInventory((p) => p.filter((x) => !x.isDemo));
        setProducts((p) => p.filter((x) => !x.isDemo));
        setOrders((p) => p.filter((x) => !x.isDemo));
        setExpenses((p) => p.filter((x) => !x.isDemo));
        setBatches((p) => p.filter((x) => !x.isDemo));
        setSuppliers((p) => p.filter((x) => !x.isDemo));
        setCustomers((p) => p.filter((x) => !x.isDemo));
        setPersonalUses((p) => p.filter((x) => !x.isDemo));
        setMeta((prev) => ({ ...prev, demoSeeded: false }));
        setSettingsOpen(false);
        pushToast('Demo data cleared — ready for real stock!', 'success');
      },
    });
  }, [pushToast]);

  const handleRestoreDemoData = useCallback(() => {
    setConfirmState({
      open: true,
      title: 'Load Sample Demo Data?',
      message: 'Replace current data with Arcanum sample items (incl. Irani Bakhur 500 ml & eligible loyalty card)?',
      confirmLabel: 'Load Demo Data',
      danger: false,
      onConfirm: () => {
        const s = createSeedData();
        setInventory(s.inventory);
        setProducts(s.products);
        setOrders(s.orders);
        setExpenses(s.expenses);
        setBatches(s.batches);
        setSuppliers(s.suppliers);
        setAdjustments(s.adjustments);
        setCustomers(s.customers);
        setPersonalUses(s.personalUses || []);
        setMeta((prev) => ({ ...s.meta, pinHash: prev.pinHash, lang: prev.lang, theme: prev.theme }));
        setSettingsOpen(false);
        pushToast('Sample demo data loaded', 'success');
      },
    });
  }, [pushToast]);

  const handleClearAllData = useCallback(() => {
    setConfirmState({
      open: true,
      title: 'Reset All Data?',
      message: 'Erase ALL inventory, products, orders, expenses, gifts/personal, batches, suppliers, and customers from this device?',
      confirmLabel: 'Erase Everything',
      danger: true,
      onConfirm: () => {
        setInventory([]);
        setProducts([]);
        setOrders([]);
        setExpenses([]);
        setBatches([]);
        setSuppliers([]);
        setAdjustments([]);
        setCustomers([]);
        setPersonalUses([]);
        setMeta((prev) => ({ ...DEFAULT_META, initializedAt: new Date().toISOString(), lang: prev.lang, pinHash: prev.pinHash, theme: prev.theme }));
        setSettingsOpen(false);
        pushToast('All data erased', 'info');
      },
    });
  }, [pushToast]);

  if (!loaded) {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, background: '#09090B' }}>
        <img src="./icons/icon-192.png?v=2" alt="Arcanum of Al Naqwa Fragrances" style={{ width: 72, height: 72, borderRadius: 18 }} />
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 22, color: 'var(--gold)', textAlign: 'center', padding: '0 20px' }}>
          Arcanum of Al Naqwa Fragrances
        </span>
      </div>
    );
  }

  if (meta.pinHash && !unlocked) {
    return <PinLockScreen expectedHash={meta.pinHash} lang={lang} onUnlock={() => setUnlocked(true)} />;
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <div className="brand-mark">
              <img src="./icons/icon-192.png?v=2" alt="Arcanum of Al Naqwa Fragrances" />
            </div>
            <div className="brand-text">
              <span className="brand-name">Arcanum of Al Naqwa Fragrances</span>
              <span className="brand-sub">The Purest · The Finest · BDT ৳</span>
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                const nextIdx = (THEMES_ORDER.indexOf(theme) + 1) % THEMES_ORDER.length;
                handleUpdateMeta({ theme: THEMES_ORDER[nextIdx] });
              }}
              title="Switch theme (Slate / Ivory / Sand / Obsidian)"
              aria-label="Switch theme"
            >
              <Palette size={17} />
            </button>
            <button
              type="button"
              className="lang-pill"
              onClick={() => handleUpdateMeta({ lang: lang === 'en' ? 'bn' : 'en' })}
              title="Switch language"
            >
              {lang === 'en' ? 'বাংলা' : 'EN'}
            </button>
            <button
              type="button"
              className={`icon-btn ${lowStockItems.length > 0 ? 'has-alert' : ''}`}
              onClick={() => setAlertsOpen(true)}
              aria-label="Shortage alerts"
            >
              <Bell size={18} />
              {lowStockItems.length > 0 && (
                <span className={`notif-badge num ${hasCriticalAlert ? 'critical' : ''}`}>{lowStockItems.length}</span>
              )}
            </button>
            <button type="button" className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings">
              <Settings size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Toasts with 5-second Undo */}
      <div className="toast-container" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            <div className="toast-left">
              {toast.type === 'success' && <CheckCircle2 size={16} style={{ color: '#79cc9d', flexShrink: 0 }} />}
              {toast.type === 'warning' && <AlertTriangle size={16} style={{ color: '#f0b865', flexShrink: 0 }} />}
              {toast.type === 'error' && <AlertTriangle size={16} style={{ color: '#f08989', flexShrink: 0 }} />}
              {toast.type === 'info' && <Info size={16} style={{ color: 'var(--gold)', flexShrink: 0 }} />}
              <span>{toast.message}</span>
            </div>
            {toast.onUndo && (
              <button
                type="button"
                className="toast-undo"
                onClick={() => {
                  toast.onUndo();
                  dismissToast(toast.id);
                }}
              >
                <RotateCcw size={11} style={{ marginRight: 3, verticalAlign: -1 }} />
                {t(lang, 'undo')}
              </button>
            )}
          </div>
        ))}
      </div>

      <main className="app-main">
        {activeTab === 'dashboard' && (
          <DashboardView
            lang={lang}
            inventory={inventory}
            products={products}
            orders={orders}
            expenses={expenses}
            batches={batches}
            customers={customers}
            personalUses={personalUses}
            meta={meta}
            hasDemoData={hasDemoData}
            onNewOrder={() => setOrderModal({ open: true, order: null, defaultProductId: null })}
            onAddInventory={() => { setActiveTab('inventory'); setInventorySubTab('stock'); setInvModal({ open: true, item: null }); }}
            onRestockItem={(item) => setRestockModal({ open: true, item })}
            onMixOilInLab={handleMixOilInLab}
            onGoToTab={goToTab}
            onOpenClearDemo={handleClearDemoData}
            onExportBackup={handleExportBackup}
            onCopySummary={handleCopySummary}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryView
            lang={lang}
            meta={meta}
            onUpdateMeta={handleUpdateMeta}
            inventory={inventory}
            products={products}
            orders={orders}
            batches={batches}
            adjustments={adjustments}
            suppliers={suppliers}
            subTab={inventorySubTab}
            labPrefillOilId={labPrefillOilId}
            onSubTabChange={(st) => {
              setInventorySubTab(st);
              if (st !== 'lab') setLabPrefillOilId(null);
            }}
            onMixOilInLab={handleMixOilInLab}
            onAddInventory={() => setInvModal({ open: true, item: null })}
            onEditInventory={(item) => setInvModal({ open: true, item })}
            onRestockInventory={(item) => setRestockModal({ open: true, item })}
            onAdjustInventory={(item) => setAdjustModal({ open: true, item })}
            onDeleteInventory={handleDeleteInventory}
            onAddProduct={() => setProdModal({ open: true, product: null })}
            onEditProduct={(product) => setProdModal({ open: true, product })}
            onDeleteProduct={handleDeleteProduct}
            onBottleProduct={(product) => setBottleModal({ open: true, product })}
            onQuickOrderProduct={(product) => setOrderModal({ open: true, order: null, defaultProductId: product.id })}
            onCreateBatch={handleCreateBatch}
            onUpdateBatchStatus={handleUpdateBatchStatus}
            onDeleteBatch={handleDeleteBatch}
            onCreateProductFromLab={handleCreateProductFromLab}
            onSaveSupplier={handleSaveSupplier}
            onDeleteSupplier={handleDeleteSupplier}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersView
            lang={lang}
            orders={orders}
            expenses={expenses}
            customers={customers}
            personalUses={personalUses}
            products={products}
            inventory={inventory}
            loyaltyOrdersRequired={meta.loyaltyOrdersRequired}
            subTab={ordersSubTab}
            onSubTabChange={setOrdersSubTab}
            onNewOrder={() => setOrderModal({ open: true, order: null, defaultProductId: null })}
            onEditOrder={(order) => setOrderModal({ open: true, order, defaultProductId: order.productId })}
            onDeleteOrder={handleDeleteOrder}
            onChangeOrderStatus={handleChangeOrderStatus}
            onOpenInvoice={(order) => setInvoiceModal({ open: true, order })}
            onAddExpense={handleAddExpense}
            onDeleteExpense={handleDeleteExpense}
            onSaveCustomer={handleSaveCustomer}
            onAddPersonalUse={handleAddPersonalUse}
            onDeletePersonalUse={handleDeletePersonalUse}
            onStartOrderForCustomer={(cust) =>
              setOrderModal({
                open: true,
                order: { customerName: cust.name, phone: cust.phone, orderDate: getTodayISO(), status: 'Confirmed', items: [], quantity: 1, deliveryCharge: meta.defaultDeliveryCharge },
                defaultProductId: null,
              })
            }
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            lang={lang}
            theme={theme}
            orders={orders}
            expenses={expenses}
            inventory={inventory}
            products={products}
            customers={customers}
            personalUses={personalUses}
            batches={batches}
            loyaltyOrdersRequired={meta.loyaltyOrdersRequired}
            onToast={pushToast}
          />
        )}
      </main>

      {/* Bottom Nav on Mobile/Tablet -> Left Sidebar on Desktop >= 1024px */}
      <nav className="bottom-nav" aria-label="Primary navigation">
        <div className="bottom-nav-inner">
          <button type="button" className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => goToTab('dashboard')}>
            <span className="nav-icon-wrap"><LayoutDashboard size={20} /></span>
            <span>{t(lang, 'nav_dashboard')}</span>
          </button>
          <button type="button" className={`nav-item ${activeTab === 'inventory' ? 'active' : ''}`} onClick={() => goToTab('inventory')}>
            <span className="nav-icon-wrap">
              <Package size={20} />
              {lowStockItems.length > 0 && <span className="nav-dot" />}
            </span>
            <span>{t(lang, 'nav_inventory')}</span>
          </button>
          <button type="button" className={`nav-item ${activeTab === 'orders' ? 'active' : ''}`} onClick={() => goToTab('orders')}>
            <span className="nav-icon-wrap"><ShoppingBag size={20} /></span>
            <span>{t(lang, 'nav_orders')}</span>
          </button>
          <button type="button" className={`nav-item ${activeTab === 'analytics' ? 'active' : ''}`} onClick={() => goToTab('analytics')}>
            <span className="nav-icon-wrap"><BarChart3 size={20} /></span>
            <span>{t(lang, 'nav_analytics')}</span>
          </button>
        </div>
        <div className="sidebar-foot">
          <span style={{ color: 'var(--gold)', fontWeight: 600 }}>v3.3 · Offline-Ready</span>
          <span>IndexedDB · BDT ৳</span>
        </div>
      </nav>

      {/* Modals */}
      {invModal.open && (
        <InventoryItemModal key={invModal.item?.id || 'new-inv'} open={invModal.open} item={invModal.item} suppliers={suppliers} onClose={() => setInvModal({ open: false, item: null })} onSave={handleSaveInventory} />
      )}
      {restockModal.open && (
        <RestockModal key={restockModal.item?.id || 'restock'} open={restockModal.open} item={restockModal.item} suppliers={suppliers} onClose={() => setRestockModal({ open: false, item: null })} onRestock={handleRestock} />
      )}
      {adjustModal.open && (
        <StockAdjustModal key={adjustModal.item?.id || 'adjust'} open={adjustModal.open} item={adjustModal.item} onClose={() => setAdjustModal({ open: false, item: null })} onAdjust={handleAdjustInventory} />
      )}
      {prodModal.open && (
        <ProductModal
          key={prodModal.product?.id || 'new-prod'}
          open={prodModal.open}
          product={prodModal.product}
          inventory={inventory}
          products={products}
          estimatedAdCostPerOrder={meta.estimatedAdCostPerOrder}
          onClose={() => setProdModal({ open: false, product: null })}
          onSave={handleSaveProduct}
        />
      )}
      {bottleModal.open && (
        <BottleBatchModal key={bottleModal.product?.id || 'bottle'} open={bottleModal.open} product={bottleModal.product} inventory={inventory} products={products} onClose={() => setBottleModal({ open: false, product: null })} onBottle={handleBottleProduct} />
      )}
      {orderModal.open && (
        <OrderModal
          key={orderModal.order?.id || orderModal.order?.phone || orderModal.defaultProductId || 'new-ord'}
          open={orderModal.open}
          order={orderModal.order?.id ? orderModal.order : null}
          prefillCustomer={!orderModal.order?.id && orderModal.order ? { name: orderModal.order.customerName, phone: orderModal.order.phone } : null}
          products={products}
          inventory={inventory}
          orders={orders}
          customers={customers}
          defaultProductId={orderModal.defaultProductId}
          defaultDeliveryCharge={meta.defaultDeliveryCharge}
          loyaltyOrdersRequired={meta.loyaltyOrdersRequired}
          onClose={() => setOrderModal({ open: false, order: null, defaultProductId: null })}
          onSave={handleSaveOrder}
        />
      )}
      {invoiceModal.open && (
        <InvoiceModal open={invoiceModal.open} order={invoiceModal.order} onClose={() => setInvoiceModal({ open: false, order: null })} />
      )}
      <AlertsModal open={alertsOpen} lowStockItems={lowStockItems} onClose={() => setAlertsOpen(false)} onRestockItem={(item) => setRestockModal({ open: true, item })} />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        meta={meta}
        onUpdateMeta={handleUpdateMeta}
        hasDemoData={hasDemoData}
        canInstallPWA={Boolean(installPrompt)}
        onInstallPWA={handleInstallPWA}
        onEnableNotifications={handleEnableNotifications}
        onTestNotification={handleTestNotification}
        onExportBackup={handleExportBackup}
        onImportBackupFile={handleImportBackupFile}
        onExportCurrentPDF={handleExportCurrentPDF}
        onExportOrdersCSV={() => exportOrdersCSV(orders)}
        onExportInventoryCSV={() => exportInventoryCSV(inventory)}
        onExportExpensesCSV={() => exportExpensesCSV(expenses)}
        onClearDemoData={handleClearDemoData}
        onRestoreDemoData={handleRestoreDemoData}
        onClearAllData={handleClearAllData}
        stats={{ inventoryCount: inventory.length, productCount: products.length, orderCount: orders.length }}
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
