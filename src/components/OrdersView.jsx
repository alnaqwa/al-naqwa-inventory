import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  ShoppingBag,
  Phone,
  MessageCircle,
  Calendar,
  FileText,
  Download,
  Gift,
  Wallet,
  Users,
} from 'lucide-react';
import {
  ORDER_STATUSES,
  formatBDT,
  formatDateShort,
  formatMonthLabel,
  formatQty,
  getCurrentMonthKey,
  getMonthKey,
  getOrderItems,
  getStatusBadgeClass,
  isOrderActive,
  toWhatsAppUrl,
} from '../utils/constants';
import { t } from '../utils/i18n';
import { exportOrdersCSV } from '../utils/csv';
import { ExpensesView } from './ExpensesView';
import { CustomersView } from './CustomersView';
import { GiftsPersonalView } from './GiftsPersonalView';

export function OrdersView({
  lang = 'en',
  orders,
  expenses,
  customers,
  personalUses = [],
  products = [],
  inventory = [],
  loyaltyOrdersRequired = 5,
  subTab,
  onSubTabChange,
  onNewOrder,
  onEditOrder,
  onDeleteOrder,
  onChangeOrderStatus,
  onOpenInvoice,
  onAddExpense,
  onDeleteExpense,
  onSaveCustomer,
  onStartOrderForCustomer,
  onAddPersonalUse,
  onDeletePersonalUse,
}) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const availableMonths = useMemo(() => {
    const set = new Set([getCurrentMonthKey()]);
    for (const o of orders) set.add(getMonthKey(o.orderDate));
    return Array.from(set).sort().reverse();
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((o) => {
        if (selectedMonth !== 'all' && getMonthKey(o.orderDate) !== selectedMonth) return false;
        if (statusFilter !== 'All' && (o.status || 'Delivered') !== statusFilter) return false;
        if (q) {
          const itemsStr = getOrderItems(o).map((i) => i.productName).join(' ');
          const hay = `${o.customerName || ''} ${o.phone || ''} ${itemsStr} ${o.trackingId || ''} ${o.campaign || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.orderDate !== a.orderDate) return b.orderDate.localeCompare(a.orderDate);
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [orders, selectedMonth, statusFilter, search]);

  const stats = useMemo(
    () =>
      filteredOrders.reduce(
        (acc, o) => {
          if (isOrderActive(o)) {
            acc.count += 1;
            acc.units += Number(o.quantity) || 0;
            acc.revenue += Number(o.totalRevenue) || 0;
            acc.profit += Number(o.netProfit) || 0;
            acc.due += Math.max(0, Number(o.dueAmount) || 0);
          }
          return acc;
        },
        { count: 0, units: 0, revenue: 0, profit: 0, due: 0 }
      ),
    [filteredOrders]
  );

  return (
    <section className="page-section">
      <div className="page-head">
        <div>
          <h1 className="page-title">{t(lang, 'orders')}</h1>
          <p className="page-subtitle">
            {subTab === 'orders'
              ? `${selectedMonth === 'all' ? t(lang, 'all_time') : formatMonthLabel(selectedMonth)} · ${stats.count} active orders`
              : subTab === 'expenses'
              ? 'Ads, courier fees & operating costs'
              : subTab === 'personal'
              ? 'Perfumes & attars kept for yourself or gifted'
              : 'Pioneer members, repeat buyers & free gift eligibility'}
          </p>
        </div>
        {subTab === 'orders' && (
          <div className="head-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportOrdersCSV(filteredOrders)}>
              <Download size={15} /> CSV
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onNewOrder}>
              <Plus size={16} /> {t(lang, 'new_order')}
            </button>
          </div>
        )}
      </div>

      <div className="segmented-scroll">
        <div className="segmented">
          <button type="button" className={`segmented-btn ${subTab === 'orders' ? 'active' : ''}`} onClick={() => onSubTabChange('orders')}>
            <ShoppingBag size={14} /> {t(lang, 'orders')} ({orders.length})
          </button>
          <button type="button" className={`segmented-btn ${subTab === 'expenses' ? 'active' : ''}`} onClick={() => onSubTabChange('expenses')}>
            <Wallet size={14} /> {t(lang, 'expenses')} ({expenses.length})
          </button>
          <button type="button" className={`segmented-btn ${subTab === 'personal' ? 'active' : ''}`} onClick={() => onSubTabChange('personal')}>
            <Gift size={14} /> {t(lang, 'gifts_personal')} ({personalUses.length})
          </button>
          <button type="button" className={`segmented-btn ${subTab === 'customers' ? 'active' : ''}`} onClick={() => onSubTabChange('customers')}>
            <Users size={14} /> Pioneer &amp; Repeat
          </button>
        </div>
      </div>

      {subTab === 'orders' && (
        <>
          <div className="month-bar">
            <select className="select-control" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)}>
              <option value="all">{t(lang, 'all_time')} ({orders.length})</option>
              {availableMonths.map((mk) => <option key={mk} value={mk}>{formatMonthLabel(mk)}</option>)}
            </select>
            <div className="search-wrap" style={{ minWidth: 170 }}>
              <Search size={16} className="search-icon" />
              <input
                type="search"
                className="search-input"
                placeholder="Customer, phone, product, tracking..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button type="button" className="search-clear" onClick={() => setSearch('')} aria-label="Clear">
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="chip-strip">
            {['All', ...ORDER_STATUSES].map((st) => (
              <button key={st} type="button" className={`chip ${statusFilter === st ? 'active' : ''}`} onClick={() => setStatusFilter(st)}>
                {st}
              </button>
            ))}
          </div>

          <div className="surface-card" style={{ padding: '12px 15px', marginBottom: 14, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
            <div>
              <div className="price-cell-label">Active</div>
              <div className="price-cell-val num">{stats.count} <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>({stats.units}u)</span></div>
            </div>
            <div>
              <div className="price-cell-label">Revenue</div>
              <div className="price-cell-val num">{formatBDT(stats.revenue)}</div>
            </div>
            <div>
              <div className="price-cell-label">Due COD</div>
              <div className="price-cell-val num" style={{ color: stats.due > 0 ? '#f0b865' : 'var(--text-secondary)' }}>{formatBDT(stats.due)}</div>
            </div>
            <div>
              <div className="price-cell-label">Profit</div>
              <div className="price-cell-val profit num">{formatBDT(stats.profit)}</div>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon"><ShoppingBag size={22} /></div>
              <div className="empty-title">No orders found</div>
              <div className="empty-desc">Try changing the month/status filter or log a new order.</div>
            </div>
          ) : (
            <div className="order-list">
              {filteredOrders.map((order) => {
                const status = order.status || 'Delivered';
                const active = isOrderActive(order);
                const items = getOrderItems(order);
                const hasFreeGift = items.some((i) => i.isLoyaltyFree);
                const waUrl = toWhatsAppUrl(order.phone, `Assalamu Alaikum ${order.customerName}, update on your Arcanum of Al Naqwa Fragrances order (${formatBDT(order.totalRevenue)}): Status is ${status}.`);

                return (
                  <article key={order.id} className={`order-row ${!active ? 'cancelled' : ''}`}>
                    <div className="order-row-top">
                      <div style={{ minWidth: 0 }}>
                        <div className="order-customer">
                          {order.customerName}
                          <span className={`badge ${getStatusBadgeClass(status)}`}>{status}</span>
                          {hasFreeGift && order.loyaltyRedemptionValid === false ? (
                            <span className="badge badge-critical"><Gift size={10} /> Freebie (Check)</span>
                          ) : hasFreeGift ? (
                            <span className="badge badge-gold"><Gift size={10} /> Pioneer Freebie</span>
                          ) : null}
                        </div>
                        <div className="order-phone">
                          {order.phone && (
                            <>
                              <a href={`tel:${order.phone}`} className="quick-contact num"><Phone size={11} /> {order.phone}</a>
                              {waUrl && <a href={waUrl} target="_blank" rel="noreferrer" className="quick-contact wa"><MessageCircle size={11} /> WA</a>}
                            </>
                          )}
                          {order.campaign && <span className="badge badge-neutral" style={{ fontSize: 10 }}>{order.campaign}</span>}
                        </div>
                      </div>
                      <div className="order-money">
                        <div className="order-revenue num">{formatBDT(order.totalRevenue)}</div>
                        {active && (
                          <div className={`order-profit num ${order.netProfit < 0 ? 'loss' : ''}`}>
                            {order.netProfit >= 0 ? '+' : ''}{formatBDT(order.netProfit)} profit
                          </div>
                        )}
                        {order.dueAmount > 0 && active && (
                          <div className="num" style={{ fontSize: 11, color: '#f0b865', fontWeight: 600 }}>
                            Due: {formatBDT(order.dueAmount)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="order-detail-row">
                      <div className="order-items-stack">
                        {items.map((it, i) => (
                          <span className="order-product-pill" key={i}>
                            <strong>×{it.quantity}</strong> {it.productName}
                            {Number(it.volumeMl) > 0 && !/\d+(\.\d+)?\s*ml\b/i.test(it.productName || '') && (
                              <span className="badge badge-neutral num" style={{ fontSize: 9.5, padding: '1px 5px' }}>{it.volumeMl}ml</span>
                            )}
                            {it.isLoyaltyFree && <span className="badge badge-ok" style={{ fontSize: 9.5, padding: '1px 5px' }}>FREE</span>}
                          </span>
                        ))}
                      </div>
                      <div style={{ textAlign: 'right', fontSize: 11.5 }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Calendar size={11} /> {formatDateShort(order.orderDate)}</div>
                        {order.courier && <div style={{ color: 'var(--text-muted)' }}>{order.courier}{order.trackingId ? ` · ${order.trackingId}` : ''}</div>}
                      </div>
                    </div>

                    <div className="order-actions">
                      <div className="deduction-chips">
                        {order.stockApplied && order.deductions?.length > 0 ? (
                          order.deductions.slice(0, 3).map((d, idx) => (
                            <span className="deduction-chip num" key={idx}>-{formatQty(d.quantity, d.unit)} {d.itemName}</span>
                          ))
                        ) : (
                          <span className="deduction-chip">{order.paymentMethod || 'COD'}</span>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <select
                          className="status-select"
                          value={status}
                          onChange={(e) => onChangeOrderStatus(order, e.target.value)}
                          aria-label="Order status"
                        >
                          {ORDER_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                        </select>
                        <button type="button" className="icon-btn" style={{ width: 30, height: 30, color: 'var(--gold-bright)' }} onClick={() => onOpenInvoice(order)} aria-label="Digital Invoice" title="Order Memo / Invoice">
                          <FileText size={13} />
                        </button>
                        <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => onEditOrder(order)} aria-label="Edit order">
                          <Pencil size={13} />
                        </button>
                        <button type="button" className="icon-btn" style={{ width: 30, height: 30, color: '#ef8a8a' }} onClick={() => onDeleteOrder(order)} aria-label="Delete order">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {subTab === 'expenses' && (
        <ExpensesView expenses={expenses} onAddExpense={onAddExpense} onDeleteExpense={onDeleteExpense} />
      )}

      {subTab === 'personal' && (
        <GiftsPersonalView
          personalUses={personalUses}
          products={products}
          inventory={inventory}
          onAddPersonalUse={onAddPersonalUse}
          onDeletePersonalUse={onDeletePersonalUse}
        />
      )}

      {subTab === 'customers' && (
        <CustomersView
          customers={customers}
          orders={orders}
          products={products}
          inventory={inventory}
          loyaltyOrdersRequired={loyaltyOrdersRequired}
          onSaveCustomer={onSaveCustomer}
          onStartOrderForCustomer={onStartOrderForCustomer}
        />
      )}
    </section>
  );
}
