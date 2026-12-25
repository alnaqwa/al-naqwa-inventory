import { useMemo } from 'react';
import {
  AlertTriangle,
  Plus,
  PackagePlus,
  TrendingUp,
  ShoppingBag,
  Crown,
  ArrowRight,
  Sparkles,
  Wallet,
  Copy,
  FlaskConical,
  Gift,
  Download,
  Target,
  Clock,
} from 'lucide-react';
import {
  daysBetweenISO,
  estimateDaysLeftMap,
  formatBDT,
  formatDateShort,
  formatMonthLabel,
  formatQty,
  getCurrentMonthKey,
  getMonthKey,
  getOrderItems,
  getTodayISO,
  isItemLowStock,
  isItemOutOfStock,
  isOrderActive,
} from '../utils/constants';
import { t } from '../utils/i18n';

const normPhone = (p) => String(p || '').replace(/\D/g, '');

export function DashboardView({
  lang = 'en',
  inventory,
  orders,
  expenses,
  batches,
  customers,
  meta,
  hasDemoData,
  onNewOrder,
  onAddInventory,
  onRestockItem,
  onGoToTab,
  onOpenClearDemo,
  onExportBackup,
  onCopySummary,
}) {
  const currentMonthKey = getCurrentMonthKey();
  const today = getTodayISO();

  const daysLeftMap = useMemo(() => estimateDaysLeftMap(inventory, orders), [inventory, orders]);

  const lowStockItems = useMemo(
    () => inventory.filter(isItemLowStock).sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0)),
    [inventory]
  );
  const hasCritical = lowStockItems.some(isItemOutOfStock);

  const readyBatches = useMemo(
    () => batches.filter((b) => b.status === 'Ready' || (b.status === 'Macerating' && daysBetweenISO(today, b.readyDate) <= 0)),
    [batches, today]
  );

  // Loyalty customers currently eligible for a FREE perfume/attar
  const eligibleLoyalty = useMemo(() => {
    const req = Math.max(1, Number(meta.loyaltyOrdersRequired) || 5);
    const counts = new Map();
    for (const o of orders) {
      if (!isOrderActive(o)) continue;
      const k = normPhone(o.phone);
      if (k) counts.set(k, (counts.get(k) || 0) + 1);
    }
    return customers
      .filter((c) => c.hasLoyaltyCard)
      .map((c) => {
        const orderCount = counts.get(normPhone(c.phone)) || 0;
        const eligible = Math.max(0, Math.floor(orderCount / req) - (Number(c.rewardsRedeemed) || 0));
        return { ...c, eligible };
      })
      .filter((c) => c.eligible > 0);
  }, [customers, orders, meta.loyaltyOrdersRequired]);

  const backupOverdue = useMemo(() => {
    if (hasDemoData && !meta.lastBackupAt) return false;
    if (!meta.lastBackupAt) return true;
    return daysBetweenISO(meta.lastBackupAt.slice(0, 10), today) >= 7;
  }, [meta.lastBackupAt, hasDemoData, today]);

  const monthOrders = useMemo(
    () => orders.filter((o) => getMonthKey(o.orderDate) === currentMonthKey && isOrderActive(o)),
    [orders, currentMonthKey]
  );

  const monthExpensesTotal = useMemo(
    () => expenses.filter((e) => getMonthKey(e.date) === currentMonthKey).reduce((s, e) => s + (Number(e.amount) || 0), 0),
    [expenses, currentMonthKey]
  );

  const summary = useMemo(
    () =>
      monthOrders.reduce(
        (acc, o) => {
          acc.orders += 1;
          acc.units += Number(o.quantity) || 0;
          acc.revenue += Number(o.totalRevenue) || 0;
          acc.cost += Number(o.totalCost) || 0;
          acc.grossProfit += Number(o.netProfit) || 0;
          return acc;
        },
        { orders: 0, units: 0, revenue: 0, cost: 0, grossProfit: 0 }
      ),
    [monthOrders]
  );

  const pendingCODTotal = useMemo(
    () => orders.filter(isOrderActive).reduce((s, o) => s + Math.max(0, Number(o.dueAmount) || 0), 0),
    [orders]
  );

  const trueNetProfit = summary.grossProfit - monthExpensesTotal;
  const marginPct = summary.revenue > 0 ? Math.round((trueNetProfit / summary.revenue) * 100) : 0;
  const goal = Math.max(1, Number(meta.monthlyProfitGoal) || 50000);
  const goalPct = Math.max(0, Math.min(100, Math.round((trueNetProfit / goal) * 100)));

  const bestSeller = useMemo(() => {
    const map = new Map();
    for (const o of monthOrders) {
      for (const it of getOrderItems(o)) {
        const key = it.productName || 'Product';
        const cur = map.get(key) || { name: key, units: 0, profit: 0, revenue: 0 };
        const q = Number(it.quantity) || 0;
        cur.units += q;
        cur.revenue += (Number(it.unitPrice) || 0) * q;
        cur.profit += ((Number(it.unitPrice) || 0) - (Number(it.unitCost) || 0)) * q;
        map.set(key, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.units - a.units || b.profit - a.profit)[0] || null;
  }, [monthOrders]);

  const recentOrders = useMemo(
    () => [...orders].sort((a, b) => b.orderDate.localeCompare(a.orderDate) || (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 5),
    [orders]
  );

  return (
    <section className="page-section">
      <div className="page-head">
        <div>
          <h1 className="page-title">{t(lang, 'overview')}</h1>
          <p className="page-subtitle">{formatMonthLabel(currentMonthKey)} performance & stock health</p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onCopySummary}>
            <Copy size={14} /> {t(lang, 'copy_summary')}
          </button>
        </div>
      </div>

      {hasDemoData && (
        <div className="demo-banner">
          <div className="demo-banner-text">
            <Sparkles size={15} style={{ flexShrink: 0 }} />
            <span>Sample data loaded (<strong>Irani Bakhur 500 ml</strong> + 1 eligible loyalty card ready to test).</span>
          </div>
          <button type="button" className="btn btn-gold-outline btn-xs" onClick={onOpenClearDemo}>Clear Demo Data</button>
        </div>
      )}

      {backupOverdue && (
        <div className="demo-banner warn">
          <div className="demo-banner-text" style={{ color: '#f2be6b' }}>
            <Download size={15} style={{ flexShrink: 0 }} />
            <span>{t(lang, 'backup_reminder')}: It&apos;s been 7+ days since your last JSON backup.</span>
          </div>
          <button type="button" className="btn btn-gold-outline btn-xs" onClick={onExportBackup}>Export Now</button>
        </div>
      )}

      {eligibleLoyalty.length > 0 && (
        <div className="demo-banner info">
          <div className="demo-banner-text" style={{ color: '#93c4e8' }}>
            <Gift size={15} style={{ flexShrink: 0 }} />
            <span>
              <strong>{eligibleLoyalty.length} Loyalty Card{eligibleLoyalty.length > 1 ? 's' : ''}</strong> eligible for a FREE perfume/attar:{' '}
              {eligibleLoyalty.map((c) => c.name).join(', ')}
            </span>
          </div>
          <button type="button" className="btn btn-secondary btn-xs" onClick={() => onGoToTab('orders', 'customers')}>View</button>
        </div>
      )}

      {readyBatches.length > 0 && (
        <div className="demo-banner" style={{ borderColor: 'rgba(82,166,120,0.34)', background: 'linear-gradient(90deg, rgba(82,166,120,0.12), rgba(82,166,120,0.03))' }}>
          <div className="demo-banner-text" style={{ color: '#82d3a5' }}>
            <FlaskConical size={15} style={{ flexShrink: 0 }} />
            <span><strong>{t(lang, 'maceration_ready')}:</strong> {readyBatches.map((b) => b.name).join(', ')}</span>
          </div>
          <button type="button" className="btn btn-emerald btn-xs" onClick={() => onGoToTab('inventory', 'lab')}>Open Lab</button>
        </div>
      )}

      {/* Low Stock / Restock Needed Panel at Top */}
      {lowStockItems.length > 0 && (
        <div className={`shortage-panel ${hasCritical ? 'critical' : ''}`}>
          <div className="card-header" style={{ marginBottom: 8 }}>
            <div className="card-title" style={{ color: hasCritical ? 'var(--crimson-text)' : 'var(--amber-text)' }}>
              <AlertTriangle size={17} /> {t(lang, 'low_stock_panel')} ({lowStockItems.length})
            </div>
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => onGoToTab('inventory', 'stock')}>
              {t(lang, 'view_all')} <ArrowRight size={13} />
            </button>
          </div>
          <div className="shortage-list">
            {lowStockItems.slice(0, 5).map((item) => {
              const out = isItemOutOfStock(item);
              const dl = daysLeftMap.get(item.id);
              return (
                <div className="shortage-row" key={item.id}>
                  <div className="shortage-info">
                    <div className="shortage-name">
                      <span>{item.name}</span>
                      <span className={`badge ${out ? 'badge-critical' : 'badge-low'}`}>{out ? 'Out' : 'Low'}</span>
                      {dl !== null && <span className="badge badge-neutral num">~{dl}d left</span>}
                    </div>
                    <div className="shortage-detail num">
                      {formatQty(item.stock, item.unit)} left · Alert &le; {formatQty(item.threshold, item.unit)}
                    </div>
                  </div>
                  <button type="button" className="btn btn-gold-outline btn-xs" onClick={() => onRestockItem(item)}>
                    <PackagePlus size={13} /> {t(lang, 'restock')}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">{t(lang, 'orders_done')} <ShoppingBag size={14} style={{ color: 'var(--gold)' }} /></div>
          <div className="kpi-value num">{summary.orders}</div>
          <div className="kpi-foot num">{summary.units} units · Due: {formatBDT(pendingCODTotal)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">{t(lang, 'revenue')}</div>
          <div className="kpi-value gold num">{formatBDT(summary.revenue)}</div>
          <div className="kpi-foot">{formatMonthLabel(currentMonthKey, { short: true })}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">{t(lang, 'cogs')} + {t(lang, 'expenses_lbl')} <Wallet size={14} style={{ color: 'var(--text-muted)' }} /></div>
          <div className="kpi-value num">{formatBDT(summary.cost + monthExpensesTotal)}</div>
          <div className="kpi-foot num">COGS {formatBDT(summary.cost)} · Exp {formatBDT(monthExpensesTotal)}</div>
        </div>

        <div className="kpi-card highlight">
          <div className="kpi-label">{t(lang, 'true_net_profit')} <TrendingUp size={14} style={{ color: trueNetProfit >= 0 ? '#79cc9d' : '#f08989' }} /></div>
          <div className={`kpi-value num ${trueNetProfit >= 0 ? 'profit' : 'loss'}`}>{formatBDT(trueNetProfit)}</div>
          <div className="kpi-foot num">{marginPct}% net margin</div>
        </div>
      </div>

      {/* Monthly Profit Goal Progress */}
      <div className="goal-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <span className="card-title" style={{ fontSize: 13.5 }}>
            <Target size={15} style={{ color: 'var(--gold)' }} /> {t(lang, 'monthly_goal')}
          </span>
          <span className="num" style={{ fontSize: 12.5, color: 'var(--gold-bright)', fontWeight: 700 }}>
            {formatBDT(trueNetProfit)} / {formatBDT(goal)} ({goalPct}%)
          </span>
        </div>
        <div className="goal-track"><div className={`goal-fill ${goalPct >= 100 ? 'complete' : ''}`} style={{ width: `${goalPct}%` }} /></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-muted)' }}>
          <span>{goalPct >= 100 ? 'Target achieved this month!' : `${formatBDT(Math.max(0, goal - trueNetProfit))} remaining to goal`}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Clock size={11} /> Pending COD: <strong className="num" style={{ color: '#f0b865' }}>{formatBDT(pendingCODTotal)}</strong></span>
        </div>
      </div>

      <div className="quick-actions-row">
        <button type="button" className="btn btn-primary" onClick={onNewOrder}>
          <Plus size={17} /> {t(lang, 'log_new_order')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onAddInventory}>
          <PackagePlus size={17} /> {t(lang, 'add_item')}
        </button>
      </div>

      <div className="dash-grid">
        <div className="surface-card">
          <div className="card-header">
            <h2 className="card-title">{t(lang, 'recent_orders')}</h2>
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => onGoToTab('orders', 'orders')}>
              {t(lang, 'see_all')} <ArrowRight size={13} />
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <p className="card-meta">No orders logged yet.</p>
          ) : (
            <div>
              {recentOrders.map((o) => (
                <div className="recent-row" key={o.id}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>{o.customerName}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {o.productName} ×{o.quantity} · {formatDateShort(o.orderDate)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="num" style={{ fontSize: 13.5, fontWeight: 600 }}>{formatBDT(o.totalRevenue)}</div>
                    <div className="num" style={{ fontSize: 11.5, color: !isOrderActive(o) ? 'var(--text-muted)' : o.netProfit >= 0 ? '#79cc9d' : '#f08989' }}>
                      {isOrderActive(o) ? `${o.netProfit >= 0 ? '+' : ''}${formatBDT(o.netProfit)}` : o.status}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card" style={{ marginTop: 0 }}>
          <div className="card-header">
            <h2 className="card-title">{t(lang, 'top_seller')}</h2>
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => onGoToTab('analytics')}>
              {t(lang, 'analytics')} <ArrowRight size={13} />
            </button>
          </div>
          {bestSeller ? (
            <>
              <div className="bestseller-spotlight">
                <div className="bestseller-crown"><Crown size={22} /></div>
                <div className="bestseller-main">
                  <div className="bestseller-eyebrow">Best-Selling Fragrance</div>
                  <div className="bestseller-name">{bestSeller.name}</div>
                </div>
              </div>
              <div className="price-strip">
                <div className="price-cell"><span className="price-cell-label">Units</span><span className="price-cell-val num">{bestSeller.units}</span></div>
                <div className="price-cell"><span className="price-cell-label">Revenue</span><span className="price-cell-val num">{formatBDT(bestSeller.revenue)}</span></div>
                <div className="price-cell"><span className="price-cell-label">Profit</span><span className="price-cell-val profit num">{formatBDT(bestSeller.profit)}</span></div>
              </div>
            </>
          ) : (
            <p className="card-meta">No sales recorded yet this month.</p>
          )}
        </div>
      </div>
    </section>
  );
}
