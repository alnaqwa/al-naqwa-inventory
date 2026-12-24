import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  ShoppingBag,
  Phone,
  Calendar,
} from 'lucide-react';
import {
  formatBDT,
  formatDateShort,
  formatMonthLabel,
  formatQty,
  getCurrentMonthKey,
  getMonthKey,
} from '../utils/constants';

export function OrdersView({ orders, onNewOrder, onEditOrder, onDeleteOrder }) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [search, setSearch] = useState('');

  const availableMonths = useMemo(() => {
    const set = new Set([getCurrentMonthKey()]);
    for (const o of orders) {
      set.add(getMonthKey(o.orderDate));
    }
    return Array.from(set).sort().reverse();
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((o) => {
        if (selectedMonth !== 'all' && getMonthKey(o.orderDate) !== selectedMonth) {
          return false;
        }
        if (q) {
          const hay = `${o.customerName || ''} ${o.phone || ''} ${o.productName || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.orderDate !== a.orderDate) return b.orderDate.localeCompare(a.orderDate);
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [orders, selectedMonth, search]);

  const stats = useMemo(() => {
    return filteredOrders.reduce(
      (acc, o) => {
        acc.count += 1;
        acc.units += Number(o.quantity) || 0;
        acc.revenue += Number(o.totalRevenue) || 0;
        acc.profit += Number(o.netProfit) || 0;
        return acc;
      },
      { count: 0, units: 0, revenue: 0, profit: 0 }
    );
  }, [filteredOrders]);

  return (
    <section className="page-section">
      <div className="page-head">
        <div>
          <h1 className="page-title">Orders</h1>
          <p className="page-subtitle">
            {selectedMonth === 'all' ? 'All months' : formatMonthLabel(selectedMonth)} ·{' '}
            <strong className="num" style={{ color: 'var(--gold-bright)' }}>
              {stats.count} {stats.count === 1 ? 'order' : 'orders'}
            </strong>
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={onNewOrder}>
            <Plus size={16} /> New Order
          </button>
        </div>
      </div>

      <div className="month-bar">
        <select
          className="select-control"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          aria-label="Filter orders by month"
        >
          <option value="all">All Time ({orders.length})</option>
          {availableMonths.map((mk) => (
            <option key={mk} value={mk}>
              {formatMonthLabel(mk)}
            </option>
          ))}
        </select>

        <div className="search-wrap" style={{ minWidth: 180 }}>
          <Search size={16} className="search-icon" />
          <input
            type="search"
            className="search-input"
            placeholder="Customer, phone, or product..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search orders"
          />
          {search && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Month summary strip */}
      <div
        className="surface-card"
        style={{
          padding: '13px 16px',
          marginBottom: 14,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 10,
        }}
      >
        <div>
          <div className="price-cell-label">Orders Done</div>
          <div className="price-cell-val num" style={{ fontSize: 16 }}>
            {stats.count}
            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 4 }}>
              ({stats.units} pcs)
            </span>
          </div>
        </div>
        <div>
          <div className="price-cell-label">Revenue</div>
          <div className="price-cell-val num" style={{ fontSize: 16 }}>
            {formatBDT(stats.revenue)}
          </div>
        </div>
        <div>
          <div className="price-cell-label">Net Profit</div>
          <div
            className="price-cell-val num"
            style={{ fontSize: 16, color: stats.profit >= 0 ? '#79cc9d' : '#f08989' }}
          >
            {formatBDT(stats.profit)}
          </div>
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <ShoppingBag size={22} />
          </div>
          <div className="empty-title">No orders found</div>
          <div className="empty-desc">
            {search
              ? 'No orders match your search criteria.'
              : 'Log your first order to automatically deduct inventory and track profit.'}
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onNewOrder}>
            <Plus size={15} /> Log New Order
          </button>
        </div>
      ) : (
        <div className="order-list">
          {filteredOrders.map((order) => (
            <article key={order.id} className="order-row">
              <div className="order-row-top">
                <div style={{ minWidth: 0 }}>
                  <div className="order-customer">{order.customerName}</div>
                  {order.phone && (
                    <div className="order-phone" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Phone size={11} />
                      <span className="num">{order.phone}</span>
                    </div>
                  )}
                </div>
                <div className="order-money">
                  <div className="order-revenue num">{formatBDT(order.totalRevenue)}</div>
                  <div className={`order-profit num ${order.netProfit < 0 ? 'loss' : ''}`}>
                    {order.netProfit >= 0 ? '+' : ''}
                    {formatBDT(order.netProfit)} profit
                  </div>
                </div>
              </div>

              <div className="order-detail-row">
                <span className="order-product-pill">
                  <strong>×{order.quantity}</strong> {order.productName}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                  <Calendar size={12} />
                  {formatDateShort(order.orderDate)}
                </span>
              </div>

              <div className="order-actions">
                <div className="deduction-chips">
                  {order.stockApplied && order.deductions?.length > 0 ? (
                    order.deductions.map((d, idx) => (
                      <span className="deduction-chip num" key={idx}>
                        -{formatQty(d.quantity, d.unit)} {d.itemName}
                      </span>
                    ))
                  ) : order.isDemo && !order.stockApplied ? (
                    <span className="badge badge-neutral" style={{ fontSize: 10.5 }}>
                      Sample record
                    </span>
                  ) : (
                    <span className="deduction-chip">No stock deducted</span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32 }}
                    onClick={() => onEditOrder(order)}
                    aria-label={`Edit order for ${order.customerName}`}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32, color: '#ef8a8a' }}
                    onClick={() => onDeleteOrder(order)}
                    aria-label={`Delete order for ${order.customerName}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
