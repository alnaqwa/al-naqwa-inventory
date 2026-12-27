import { useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  BarController,
  LineController,
} from 'chart.js';
import { Chart } from 'react-chartjs-2';
import { Crown, TrendingUp, Award, FileDown, Gift } from 'lucide-react';
import {
  formatBDT,
  formatMonthLabel,
  getCurrentMonthKey,
  getLastNMonthKeys,
  getMonthKey,
  getOrderItems,
  isOrderActive,
} from '../utils/constants';
import { t } from '../utils/i18n';
import { generateMonthlyBalanceSheetPDF } from '../utils/pdfReport';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  BarController,
  LineController,
  Tooltip,
  Legend
);

export function AnalyticsView({
  lang = 'en',
  theme = 'slate',
  orders,
  expenses,
  inventory,
  products = [],
  customers,
  personalUses = [],
  batches = [],
  loyaltyOrdersRequired = 5,
  onToast,
}) {
  const [rangeMonths, setRangeMonths] = useState(6);
  const [leaderFilter, setLeaderFilter] = useState('all');
  const [pdfMonth, setPdfMonth] = useState(getCurrentMonthKey());
  const [exporting, setExporting] = useState(false);
  const currentMonthKey = getCurrentMonthKey();
  const isLight = theme === 'ivory' || theme === 'sand';

  const availableMonths = useMemo(() => {
    const set = new Set([currentMonthKey]);
    for (const o of orders) set.add(getMonthKey(o.orderDate));
    for (const e of expenses) set.add(getMonthKey(e.date));
    for (const u of personalUses) set.add(getMonthKey(u.date));
    for (const b of batches) if (b.mixDate) set.add(getMonthKey(b.mixDate));
    return Array.from(set).sort().reverse();
  }, [orders, expenses, personalUses, batches, currentMonthKey]);

  const monthlySeries = useMemo(() => {
    const keys = getLastNMonthKeys(rangeMonths, currentMonthKey);
    const map = new Map();
    for (const k of keys) {
      map.set(k, {
        key: k,
        label: formatMonthLabel(k, { short: true }),
        orders: 0,
        revenue: 0,
        cost: 0,
        expenses: 0,
        personalCost: 0,
        labCost: 0,
        grossProfit: 0,
        netProfit: 0,
      });
    }
    for (const o of orders) {
      if (!isOrderActive(o)) continue;
      const mk = getMonthKey(o.orderDate);
      if (!map.has(mk)) continue;
      const row = map.get(mk);
      row.orders += 1;
      row.revenue += Number(o.totalRevenue) || 0;
      row.cost += Number(o.totalCost) || 0;
      row.grossProfit += Number(o.netProfit) || 0;
    }
    for (const e of expenses) {
      const mk = getMonthKey(e.date);
      if (!map.has(mk)) continue;
      map.get(mk).expenses += Number(e.amount) || 0;
    }
    for (const u of personalUses) {
      const mk = getMonthKey(u.date);
      if (!map.has(mk)) continue;
      map.get(mk).personalCost += Number(u.costValue) || 0;
    }
    for (const b of batches) {
      if (!b.countInPL) continue;
      const mk = getMonthKey(b.mixDate);
      if (!map.has(mk)) continue;
      map.get(mk).labCost += Number(b.totalCost) || 0;
    }
    for (const row of map.values()) {
      row.netProfit = row.grossProfit - row.expenses - row.personalCost - row.labCost;
    }
    return Array.from(map.values());
  }, [orders, expenses, personalUses, batches, rangeMonths, currentMonthKey]);

  const currentSummary = monthlySeries[monthlySeries.length - 1] || {
    orders: 0,
    revenue: 0,
    cost: 0,
    expenses: 0,
    personalCost: 0,
    labCost: 0,
    netProfit: 0,
  };

  const chartData = useMemo(
    () => ({
      labels: monthlySeries.map((m) => m.label),
      datasets: [
        { type: 'bar', label: 'Revenue (৳)', data: monthlySeries.map((m) => m.revenue), backgroundColor: isLight ? 'rgba(154, 115, 43, 0.88)' : 'rgba(214, 179, 126, 0.86)', borderRadius: 7, maxBarThickness: 40, yAxisID: 'y' },
        { type: 'bar', label: 'All Costs (৳)', data: monthlySeries.map((m) => m.cost + m.expenses + m.personalCost + m.labCost), backgroundColor: isLight ? 'rgba(110, 102, 90, 0.48)' : 'rgba(155, 170, 178, 0.46)', borderRadius: 7, maxBarThickness: 40, yAxisID: 'y' },
        { type: 'bar', label: 'True Net Profit (৳)', data: monthlySeries.map((m) => m.netProfit), backgroundColor: isLight ? 'rgba(38, 125, 80, 0.86)' : 'rgba(92, 184, 137, 0.86)', borderRadius: 7, maxBarThickness: 40, yAxisID: 'y' },
        { type: 'line', label: 'Orders', data: monthlySeries.map((m) => m.orders), borderColor: isLight ? '#1b1815' : '#f6f2eb', backgroundColor: isLight ? '#1b1815' : '#f6f2eb', borderWidth: 2.5, pointRadius: 4.5, tension: 0.32, yAxisID: 'yOrders' },
      ],
    }),
    [monthlySeries, isLight]
  );

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      layout: { padding: { top: 8, left: 4, right: 4, bottom: 2 } },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: isLight ? '#5c554c' : '#aec0c8', boxWidth: 12, boxHeight: 12, usePointStyle: true, padding: 18, font: { size: 12.5, weight: '500' } },
        },
        tooltip: {
          backgroundColor: isLight ? '#1f1c18' : '#1b313c',
          titleColor: '#f5f2eb',
          bodyColor: '#e2ddd4',
          borderColor: 'rgba(201, 169, 98, 0.45)',
          borderWidth: 1,
          padding: 13,
          cornerRadius: 10,
          titleFont: { size: 13 },
          bodyFont: { size: 12.5 },
          callbacks: {
            label(ctx) {
              if (ctx.dataset.yAxisID === 'yOrders') return ` ${ctx.dataset.label}: ${ctx.parsed.y}`;
              return ` ${ctx.dataset.label.replace(' (৳)', '')}: ${formatBDT(ctx.parsed.y)}`;
            },
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: isLight ? '#5c554c' : '#aec0c8', font: { size: 12.5, weight: '500' } }, border: { color: isLight ? 'rgba(27,24,21,0.12)' : 'rgba(255,255,255,0.1)' } },
        y: { beginAtZero: true, grid: { color: isLight ? 'rgba(27,24,21,0.08)' : 'rgba(255,255,255,0.07)' }, ticks: { color: isLight ? '#736a5e' : '#90a6b0', font: { size: 12 }, callback: (v) => (v >= 1000 ? `৳${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `৳${v}`) }, border: { display: false } },
        yOrders: { position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, ticks: { color: isLight ? '#5c554c' : '#c0ced4', precision: 0, font: { size: 12 } }, border: { display: false } },
      },
    }),
    [isLight]
  );

  const leaderboard = useMemo(() => {
    const filtered = orders.filter((o) => isOrderActive(o) && (leaderFilter === 'all' || getMonthKey(o.orderDate) === leaderFilter));
    const map = new Map();
    for (const o of filtered) {
      for (const it of getOrderItems(o)) {
        const name = it.productName || 'Product';
        const cur = map.get(name) || { name, units: 0, revenue: 0, profit: 0 };
        const q = Number(it.quantity) || 0;
        cur.units += q;
        cur.revenue += (Number(it.unitPrice) || 0) * q;
        cur.profit += ((Number(it.unitPrice) || 0) - (Number(it.unitCost) || 0)) * q;
        map.set(name, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.units - a.units || b.profit - a.profit);
  }, [orders, leaderFilter]);

  const deductionsBreakdown = useMemo(() => {
    const inPeriod = (d) => leaderFilter === 'all' || getMonthKey(d) === leaderFilter;
    const expTotal = expenses.filter((e) => inPeriod(e.date)).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const personalTotal = personalUses.filter((u) => inPeriod(u.date)).reduce((s, u) => s + (Number(u.costValue) || 0), 0);
    const labTotal = batches.filter((b) => b.countInPL && inPeriod(b.mixDate)).reduce((s, b) => s + (Number(b.totalCost) || 0), 0);
    const loyaltyTotal = orders.filter((o) => isOrderActive(o) && inPeriod(o.orderDate)).reduce((s, o) => s + (Number(o.loyaltyCost) || 0), 0);
    return [
      { label: 'Operating Expenses (Ads, Misc)', amount: expTotal },
      { label: 'Gifts & Personal Use', amount: personalTotal },
      { label: 'Experimental / Lab R&D Batches', amount: labTotal },
      { label: 'Pioneer Free Gifts (in COGS)', amount: loyaltyTotal },
    ];
  }, [expenses, personalUses, batches, orders, leaderFilter]);

  const handleDownloadPDF = async () => {
    setExporting(true);
    try {
      const filename = await generateMonthlyBalanceSheetPDF({
        monthKey: pdfMonth,
        orders,
        expenses,
        inventory,
        products,
        customers,
        personalUses,
        batches,
        loyaltyOrdersRequired,
      });
      onToast?.(`Downloaded ${filename}`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Could not generate PDF', 'error');
    } finally {
      setExporting(false);
    }
  };

  const topProduct = leaderboard[0] || null;
  const maxUnits = topProduct ? Math.max(1, topProduct.units) : 1;
  const totalNonCogs = currentSummary.expenses + currentSummary.personalCost + currentSummary.labCost;

  return (
    <section className="page-section">
      <div className="page-head">
        <div>
          <h1 className="page-title">{t(lang, 'analytics')}</h1>
          <p className="page-subtitle">Revenue, expenses, gifts/personal, lab R&amp;D &amp; monthly PDF balance sheets</p>
        </div>
        <div className="head-actions">
          <select className="select-control" style={{ minHeight: 36, fontSize: 12 }} value={pdfMonth} onChange={(e) => setPdfMonth(e.target.value)} aria-label="PDF month">
            {availableMonths.map((mk) => <option key={mk} value={mk}>{formatMonthLabel(mk)}</option>)}
          </select>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleDownloadPDF} disabled={exporting}>
            <FileDown size={15} /> {exporting ? 'Generating...' : 'Balance Sheet PDF'}
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">This Month Orders</div>
          <div className="kpi-value num">{currentSummary.orders}</div>
          <div className="kpi-foot">{formatMonthLabel(currentMonthKey, { short: true })}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Monthly Revenue</div>
          <div className="kpi-value gold num">{formatBDT(currentSummary.revenue)}</div>
          <div className="kpi-foot">Active orders</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">COGS + Other Costs</div>
          <div className="kpi-value num">{formatBDT(currentSummary.cost + totalNonCogs)}</div>
          <div className="kpi-foot num">Exp/Gifts/Lab: {formatBDT(totalNonCogs)}</div>
        </div>
        <div className="kpi-card highlight">
          <div className="kpi-label">True Net Profit</div>
          <div className={`kpi-value num ${currentSummary.netProfit >= 0 ? 'profit' : 'loss'}`}>{formatBDT(currentSummary.netProfit)}</div>
          <div className="kpi-foot num">
            {currentSummary.revenue > 0 ? `${Math.round((currentSummary.netProfit / currentSummary.revenue) * 100)}% margin` : '0% margin'}
          </div>
        </div>
      </div>

      <div className="surface-card">
        <div className="card-header">
          <div className="card-title"><TrendingUp size={16} style={{ color: 'var(--gold)' }} /> Over-the-Months Trend</div>
          <div className="segmented" style={{ marginBottom: 0 }}>
            <button type="button" className={`segmented-btn ${rangeMonths === 6 ? 'active' : ''}`} style={{ minHeight: 30, padding: '0 12px', fontSize: 11.5 }} onClick={() => setRangeMonths(6)}>6M</button>
            <button type="button" className={`segmented-btn ${rangeMonths === 12 ? 'active' : ''}`} style={{ minHeight: 30, padding: '0 12px', fontSize: 11.5 }} onClick={() => setRangeMonths(12)}>12M</button>
          </div>
        </div>
        <div className="chart-wrap"><Chart type="bar" data={chartData} options={chartOptions} /></div>
      </div>

      <div className="surface-card">
        <div className="card-header">
          <h2 className="card-title">Month-by-Month Balance Table</h2>
          <span className="card-meta">Last {rangeMonths} months</span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Month</th>
                <th className="right">Orders</th>
                <th className="right">Revenue</th>
                <th className="right">COGS</th>
                <th className="right">Exp / Gifts / Lab</th>
                <th className="right">True Net</th>
                <th className="right">Margin</th>
              </tr>
            </thead>
            <tbody>
              {[...monthlySeries].reverse().map((row) => {
                const other = row.expenses + row.personalCost + row.labCost;
                const margin = row.revenue > 0 ? Math.round((row.netProfit / row.revenue) * 100) : 0;
                const isCurrent = row.key === currentMonthKey;
                return (
                  <tr key={row.key} className={isCurrent ? 'current-row' : ''}>
                    <td style={{ fontWeight: isCurrent ? 700 : 500 }}>
                      {formatMonthLabel(row.key)}
                      {isCurrent && <span className="badge badge-gold" style={{ marginLeft: 6, fontSize: 9.5 }}>Now</span>}
                    </td>
                    <td className="right num">{row.orders}</td>
                    <td className="right num">{formatBDT(row.revenue)}</td>
                    <td className="right num" style={{ color: 'var(--text-secondary)' }}>{formatBDT(row.cost)}</td>
                    <td className="right num" style={{ color: 'var(--amber-text)' }}>{formatBDT(other)}</td>
                    <td className="right num" style={{ fontWeight: 600, color: row.netProfit > 0 ? 'var(--emerald-text)' : row.netProfit < 0 ? 'var(--crimson-text)' : 'var(--text-muted)' }}>
                      {formatBDT(row.netProfit)}
                    </td>
                    <td className="right num" style={{ color: 'var(--text-secondary)' }}>{row.revenue > 0 ? `${margin}%` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="dash-grid" style={{ marginTop: 14 }}>
        <div className="surface-card" style={{ marginTop: 0 }}>
          <div className="card-header">
            <h2 className="card-title"><Award size={16} style={{ color: 'var(--gold)' }} /> Best-Selling Leaderboard</h2>
            <select className="select-control" style={{ minHeight: 32, fontSize: 12 }} value={leaderFilter} onChange={(e) => setLeaderFilter(e.target.value)}>
              <option value="all">All Time</option>
              {availableMonths.map((mk) => <option key={mk} value={mk}>{formatMonthLabel(mk)}</option>)}
            </select>
          </div>
          {topProduct ? (
            <>
              <div className="bestseller-spotlight">
                <div className="bestseller-crown"><Crown size={20} /></div>
                <div className="bestseller-main">
                  <div className="bestseller-eyebrow">#1 Best Seller</div>
                  <div className="bestseller-name" style={{ fontSize: 21 }}>{topProduct.name}</div>
                </div>
                <div className="bestseller-stats">
                  <div><div className="bestseller-stat-val gold num">{topProduct.units} pcs</div><div className="bestseller-stat-lbl">Sold</div></div>
                  <div><div className="bestseller-stat-val num" style={{ color: 'var(--emerald-text)' }}>{formatBDT(topProduct.profit)}</div><div className="bestseller-stat-lbl">Profit</div></div>
                </div>
              </div>
              <div className="rank-list">
                {leaderboard.map((item, idx) => (
                  <div className="rank-row" key={item.name}>
                    <span className={`rank-num num ${idx === 0 ? 'first' : ''}`}>{idx + 1}</span>
                    <div className="rank-body">
                      <div className="rank-name">{item.name}</div>
                      <div className="rank-bar-track"><div className="rank-bar-fill" style={{ width: `${Math.round((item.units / maxUnits) * 100)}%` }} /></div>
                    </div>
                    <div className="rank-metrics">
                      <div className="rank-profit num">{formatBDT(item.profit)}</div>
                      <div className="rank-units num">{item.units} pcs</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : <p className="card-meta">No product sales in selected period.</p>}
        </div>

        <div className="surface-card" style={{ marginTop: 0 }}>
          <div className="card-header">
            <h2 className="card-title"><Gift size={16} style={{ color: 'var(--gold)' }} /> Cost &amp; Adjustment Breakdown</h2>
            <span className="card-meta">{leaderFilter === 'all' ? 'All Time' : formatMonthLabel(leaderFilter)}</span>
          </div>
          <div className="shortage-list">
            {deductionsBreakdown.map((item) => (
              <div className="shortage-row" key={item.label}>
                <div className="shortage-info">
                  <div className="shortage-name"><span>{item.label}</span></div>
                </div>
                <strong className="num" style={{ color: item.amount > 0 ? 'var(--amber-text)' : 'var(--text-muted)' }}>
                  {item.amount > 0 ? `-${formatBDT(item.amount)}` : formatBDT(0)}
                </strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
