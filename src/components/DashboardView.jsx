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
  DollarSign,
  Wallet,
} from 'lucide-react';
import {
  formatBDT,
  formatDateShort,
  formatMonthLabel,
  formatQty,
  getCurrentMonthKey,
  getMonthKey,
  isItemLowStock,
  isItemOutOfStock,
} from '../utils/constants';

export function DashboardView({
  inventory,
  orders,
  hasDemoData,
  onNewOrder,
  onAddInventory,
  onRestockItem,
  onGoToTab,
  onOpenClearDemo,
}) {
  const currentMonthKey = getCurrentMonthKey();

  const lowStockItems = useMemo(
    () =>
      inventory
        .filter(isItemLowStock)
        .sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0)),
    [inventory]
  );

  const hasCritical = lowStockItems.some(isItemOutOfStock);

  const monthOrders = useMemo(
    () => orders.filter((o) => getMonthKey(o.orderDate) === currentMonthKey),
    [orders, currentMonthKey]
  );

  const summary = useMemo(
    () =>
      monthOrders.reduce(
        (acc, o) => {
          acc.orders += 1;
          acc.units += Number(o.quantity) || 0;
          acc.revenue += Number(o.totalRevenue) || 0;
          acc.cost += Number(o.totalCost) || 0;
          acc.profit += Number(o.netProfit) || 0;
          return acc;
        },
        { orders: 0, units: 0, revenue: 0, cost: 0, profit: 0 }
      ),
    [monthOrders]
  );

  const marginPct =
    summary.revenue > 0 ? Math.round((summary.profit / summary.revenue) * 100) : 0;

  const bestSeller = useMemo(() => {
    const map = new Map();
    for (const o of monthOrders) {
      const key = o.productName || 'Unknown';
      const cur = map.get(key) || { name: key, units: 0, profit: 0, revenue: 0 };
      cur.units += Number(o.quantity) || 0;
      cur.profit += Number(o.netProfit) || 0;
      cur.revenue += Number(o.totalRevenue) || 0;
      map.set(key, cur);
    }
    const sorted = Array.from(map.values()).sort((a, b) => b.units - a.units || b.profit - a.profit);
    return sorted[0] || null;
  }, [monthOrders]);

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort((a, b) => {
          if (b.orderDate !== a.orderDate) return b.orderDate.localeCompare(a.orderDate);
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        })
        .slice(0, 5),
    [orders]
  );

  return (
    <section className="page-section">
      <div className="page-head">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-subtitle">{formatMonthLabel(currentMonthKey)} performance & stock status</p>
        </div>
      </div>

      {hasDemoData && (
        <div className="demo-banner">
          <div className="demo-banner-text">
            <Sparkles size={15} style={{ flexShrink: 0 }} />
            <span>
              Sample data loaded (<strong>Irani Bakhur 500 ml</strong> ready to test auto-deduction).
            </span>
          </div>
          <button type="button" className="btn btn-gold-outline btn-xs" onClick={onOpenClearDemo}>
            Clear Demo Data
          </button>
        </div>
      )}

      {/* Low Stock / Restock Needed Panel at Top of Dashboard */}
      {lowStockItems.length > 0 && (
        <div className={`shortage-panel ${hasCritical ? 'critical' : ''}`}>
          <div className="card-header" style={{ marginBottom: 10 }}>
            <div className="card-title" style={{ color: hasCritical ? '#f29393' : '#f2be6b' }}>
              <AlertTriangle size={17} />
              Low Stock / Restock Needed ({lowStockItems.length})
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => onGoToTab('inventory', 'stock')}
            >
              View All <ArrowRight size={13} />
            </button>
          </div>
          <div className="shortage-list">
            {lowStockItems.slice(0, 5).map((item) => {
              const out = isItemOutOfStock(item);
              return (
                <div className="shortage-row" key={item.id}>
                  <div className="shortage-info">
                    <div className="shortage-name">
                      <span>{item.name}</span>
                      <span className={`badge ${out ? 'badge-critical' : 'badge-low'}`}>
                        {out ? 'Out of Stock' : 'Low'}
                      </span>
                    </div>
                    <div className="shortage-detail num">
                      {formatQty(item.stock, item.unit)} left · Alert threshold:{' '}
                      {formatQty(item.threshold, item.unit)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-gold-outline btn-xs"
                    onClick={() => onRestockItem(item)}
                  >
                    <PackagePlus size={13} /> Restock
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Current Month Summary KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">
            Orders Done
            <ShoppingBag size={14} style={{ color: 'var(--gold)' }} />
          </div>
          <div className="kpi-value num">{summary.orders}</div>
          <div className="kpi-foot num">{summary.units} units sold</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            Revenue
            <DollarSign size={14} style={{ color: 'var(--gold)' }} />
          </div>
          <div className="kpi-value gold num">{formatBDT(summary.revenue)}</div>
          <div className="kpi-foot">{formatMonthLabel(currentMonthKey, { short: true })}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            Total Cost
            <Wallet size={14} style={{ color: 'var(--text-muted)' }} />
          </div>
          <div className="kpi-value num">{formatBDT(summary.cost)}</div>
          <div className="kpi-foot">Ingredients & packaging</div>
        </div>

        <div className="kpi-card highlight">
          <div className="kpi-label">
            Net Profit
            <TrendingUp size={14} style={{ color: summary.profit >= 0 ? '#79cc9d' : '#f08989' }} />
          </div>
          <div className={`kpi-value num ${summary.profit >= 0 ? 'profit' : 'loss'}`}>
            {formatBDT(summary.profit)}
          </div>
          <div className="kpi-foot num">{marginPct}% profit margin</div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="quick-actions-row">
        <button type="button" className="btn btn-primary" onClick={onNewOrder}>
          <Plus size={17} /> Log New Order
        </button>
        <button type="button" className="btn btn-secondary" onClick={onAddInventory}>
          <PackagePlus size={17} /> Add Inventory
        </button>
      </div>

      <div className="dash-grid">
        {/* Recent Orders */}
        <div className="surface-card">
          <div className="card-header">
            <h2 className="card-title">Recent Orders</h2>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => onGoToTab('orders')}
            >
              See all <ArrowRight size={13} />
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <p className="card-meta" style={{ padding: '12px 0' }}>
              No orders logged yet. Tap “Log New Order” to get started.
            </p>
          ) : (
            <div>
              {recentOrders.map((o) => (
                <div className="recent-row" key={o.id}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {o.customerName}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {o.productName} ×{o.quantity} · {formatDateShort(o.orderDate)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="num" style={{ fontSize: 13.5, fontWeight: 600 }}>
                      {formatBDT(o.totalRevenue)}
                    </div>
                    <div
                      className="num"
                      style={{
                        fontSize: 11.5,
                        color: o.netProfit >= 0 ? '#79cc9d' : '#f08989',
                      }}
                    >
                      +{formatBDT(o.netProfit)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Best-Selling Product This Month */}
        <div className="surface-card" style={{ marginTop: 0 }}>
          <div className="card-header">
            <h2 className="card-title">Top Seller This Month</h2>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => onGoToTab('analytics')}
            >
              Analytics <ArrowRight size={13} />
            </button>
          </div>
          {bestSeller ? (
            <>
              <div className="bestseller-spotlight" style={{ marginBottom: 14 }}>
                <div className="bestseller-crown">
                  <Crown size={22} />
                </div>
                <div className="bestseller-main">
                  <div className="bestseller-eyebrow">Best-Selling Fragrance</div>
                  <div className="bestseller-name">{bestSeller.name}</div>
                </div>
              </div>
              <div className="price-strip">
                <div className="price-cell">
                  <span className="price-cell-label">Units Sold</span>
                  <span className="price-cell-val num">{bestSeller.units}</span>
                </div>
                <div className="price-cell">
                  <span className="price-cell-label">Revenue</span>
                  <span className="price-cell-val num">{formatBDT(bestSeller.revenue)}</span>
                </div>
                <div className="price-cell">
                  <span className="price-cell-label">Profit</span>
                  <span className="price-cell-val profit num">{formatBDT(bestSeller.profit)}</span>
                </div>
              </div>
            </>
          ) : (
            <p className="card-meta" style={{ padding: '12px 0' }}>
              No sales recorded yet this month.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
