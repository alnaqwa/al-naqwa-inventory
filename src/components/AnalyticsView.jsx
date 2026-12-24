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
import { Crown, TrendingUp, Award } from 'lucide-react';
import {
  formatBDT,
  formatMonthLabel,
  getCurrentMonthKey,
  getLastNMonthKeys,
  getMonthKey,
} from '../utils/constants';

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

export function AnalyticsView({ orders }) {
  const [rangeMonths, setRangeMonths] = useState(6);
  const [leaderFilter, setLeaderFilter] = useState('all'); // 'all' or YYYY-MM
  const currentMonthKey = getCurrentMonthKey();

  const availableMonths = useMemo(() => {
    const set = new Set([currentMonthKey]);
    for (const o of orders) set.add(getMonthKey(o.orderDate));
    return Array.from(set).sort().reverse();
  }, [orders, currentMonthKey]);

  const monthlySeries = useMemo(() => {
    const keys = getLastNMonthKeys(rangeMonths, currentMonthKey);
    const map = new Map();
    for (const k of keys) {
      map.set(k, { key: k, label: formatMonthLabel(k, { short: true }), orders: 0, revenue: 0, cost: 0, profit: 0 });
    }
    for (const o of orders) {
      const mk = getMonthKey(o.orderDate);
      if (!map.has(mk)) continue;
      const row = map.get(mk);
      row.orders += 1;
      row.revenue += Number(o.totalRevenue) || 0;
      row.cost += Number(o.totalCost) || 0;
      row.profit += Number(o.netProfit) || 0;
    }
    return Array.from(map.values());
  }, [orders, rangeMonths, currentMonthKey]);

  const currentMonthSummary = useMemo(() => {
    return orders
      .filter((o) => getMonthKey(o.orderDate) === currentMonthKey)
      .reduce(
        (acc, o) => {
          acc.orders += 1;
          acc.revenue += Number(o.totalRevenue) || 0;
          acc.cost += Number(o.totalCost) || 0;
          acc.profit += Number(o.netProfit) || 0;
          return acc;
        },
        { orders: 0, revenue: 0, cost: 0, profit: 0 }
      );
  }, [orders, currentMonthKey]);

  const chartData = useMemo(
    () => ({
      labels: monthlySeries.map((m) => m.label),
      datasets: [
        {
          type: 'bar',
          label: 'Revenue (৳)',
          data: monthlySeries.map((m) => m.revenue),
          backgroundColor: 'rgba(201, 169, 98, 0.78)',
          borderRadius: 6,
          borderSkipped: false,
          maxBarThickness: 28,
          yAxisID: 'y',
        },
        {
          type: 'bar',
          label: 'Cost (৳)',
          data: monthlySeries.map((m) => m.cost),
          backgroundColor: 'rgba(130, 126, 118, 0.48)',
          borderRadius: 6,
          borderSkipped: false,
          maxBarThickness: 28,
          yAxisID: 'y',
        },
        {
          type: 'bar',
          label: 'Net Profit (৳)',
          data: monthlySeries.map((m) => m.profit),
          backgroundColor: 'rgba(82, 166, 120, 0.78)',
          borderRadius: 6,
          borderSkipped: false,
          maxBarThickness: 28,
          yAxisID: 'y',
        },
        {
          type: 'line',
          label: 'Orders',
          data: monthlySeries.map((m) => m.orders),
          borderColor: '#f5f2eb',
          backgroundColor: '#f5f2eb',
          borderWidth: 2,
          pointRadius: 3.5,
          pointHoverRadius: 5,
          tension: 0.32,
          yAxisID: 'yOrders',
        },
      ],
    }),
    [monthlySeries]
  );

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#a19c92',
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            padding: 14,
            font: { size: 11.5, family: "'Plus Jakarta Sans', sans-serif" },
          },
        },
        tooltip: {
          backgroundColor: '#1a1a21',
          titleColor: '#f5f2eb',
          bodyColor: '#d7d3ca',
          borderColor: 'rgba(201, 169, 98, 0.35)',
          borderWidth: 1,
          padding: 11,
          cornerRadius: 10,
          callbacks: {
            label(ctx) {
              if (ctx.dataset.yAxisID === 'yOrders') {
                return ` ${ctx.dataset.label}: ${ctx.parsed.y}`;
              }
              return ` ${ctx.dataset.label.replace(' (৳)', '')}: ${formatBDT(ctx.parsed.y)}`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: '#9e9a90',
            font: { size: 11.5, family: "'Plus Jakarta Sans', sans-serif" },
          },
          border: { color: 'rgba(255,255,255,0.08)' },
        },
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(255, 255, 255, 0.055)' },
          ticks: {
            color: '#8f8b82',
            font: { size: 11 },
            callback(val) {
              if (val >= 1000) return `৳${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`;
              return `৳${val}`;
            },
          },
          border: { display: false },
        },
        yOrders: {
          position: 'right',
          beginAtZero: true,
          grid: { drawOnChartArea: false },
          ticks: {
            color: '#b8b4aa',
            precision: 0,
            font: { size: 11 },
          },
          border: { display: false },
        },
      },
    }),
    []
  );

  // Leaderboard
  const leaderboard = useMemo(() => {
    const filtered =
      leaderFilter === 'all'
        ? orders
        : orders.filter((o) => getMonthKey(o.orderDate) === leaderFilter);
    const map = new Map();
    for (const o of filtered) {
      const name = o.productName || 'Unknown';
      const entry = map.get(name) || { name, units: 0, orders: 0, revenue: 0, profit: 0 };
      entry.units += Number(o.quantity) || 0;
      entry.orders += 1;
      entry.revenue += Number(o.totalRevenue) || 0;
      entry.profit += Number(o.netProfit) || 0;
      map.set(name, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.units - a.units || b.profit - a.profit);
  }, [orders, leaderFilter]);

  const topProduct = leaderboard[0] || null;
  const maxUnits = topProduct ? Math.max(1, topProduct.units) : 1;

  return (
    <section className="page-section">
      <div className="page-head">
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Monthly revenue, cost, net profit & product performance</p>
        </div>
      </div>

      {/* Current Month Summary */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">This Month Orders</div>
          <div className="kpi-value num">{currentMonthSummary.orders}</div>
          <div className="kpi-foot">{formatMonthLabel(currentMonthKey, { short: true })}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Monthly Revenue</div>
          <div className="kpi-value gold num">{formatBDT(currentMonthSummary.revenue)}</div>
          <div className="kpi-foot">Total sales</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Monthly Cost</div>
          <div className="kpi-value num">{formatBDT(currentMonthSummary.cost)}</div>
          <div className="kpi-foot">Oils & packaging</div>
        </div>
        <div className="kpi-card highlight">
          <div className="kpi-label">Monthly Net Profit</div>
          <div className={`kpi-value num ${currentMonthSummary.profit >= 0 ? 'profit' : 'loss'}`}>
            {formatBDT(currentMonthSummary.profit)}
          </div>
          <div className="kpi-foot num">
            {currentMonthSummary.revenue > 0
              ? `${Math.round((currentMonthSummary.profit / currentMonthSummary.revenue) * 100)}% margin`
              : '0% margin'}
          </div>
        </div>
      </div>

      {/* Over-the-Months Interactive Chart */}
      <div className="surface-card">
        <div className="card-header">
          <div className="card-title">
            <TrendingUp size={16} style={{ color: 'var(--gold)' }} />
            Over-the-Months Trend
          </div>
          <div className="segmented" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`segmented-btn ${rangeMonths === 6 ? 'active' : ''}`}
              style={{ minHeight: 30, padding: '0 12px', fontSize: 11.5 }}
              onClick={() => setRangeMonths(6)}
            >
              6M
            </button>
            <button
              type="button"
              className={`segmented-btn ${rangeMonths === 12 ? 'active' : ''}`}
              style={{ minHeight: 30, padding: '0 12px', fontSize: 11.5 }}
              onClick={() => setRangeMonths(12)}
            >
              12M
            </button>
          </div>
        </div>
        <div className="chart-wrap">
          <Chart type="bar" data={chartData} options={chartOptions} />
        </div>
      </div>

      {/* Month-by-Month Breakdown Table */}
      <div className="surface-card">
        <div className="card-header">
          <h2 className="card-title">Month-by-Month Breakdown</h2>
          <span className="card-meta">Last {rangeMonths} months</span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Month</th>
                <th className="right">Orders</th>
                <th className="right">Revenue</th>
                <th className="right">Cost</th>
                <th className="right">Net Profit</th>
                <th className="right">Margin</th>
              </tr>
            </thead>
            <tbody>
              {[...monthlySeries].reverse().map((row) => {
                const margin =
                  row.revenue > 0 ? Math.round((row.profit / row.revenue) * 100) : 0;
                const isCurrent = row.key === currentMonthKey;
                return (
                  <tr key={row.key} className={isCurrent ? 'current-row' : ''}>
                    <td style={{ fontWeight: isCurrent ? 700 : 500 }}>
                      {formatMonthLabel(row.key)}
                      {isCurrent && (
                        <span className="badge badge-gold" style={{ marginLeft: 7, fontSize: 9.5 }}>
                          Now
                        </span>
                      )}
                    </td>
                    <td className="right num">{row.orders}</td>
                    <td className="right num">{formatBDT(row.revenue)}</td>
                    <td className="right num" style={{ color: 'var(--text-secondary)' }}>
                      {formatBDT(row.cost)}
                    </td>
                    <td
                      className="right num"
                      style={{
                        fontWeight: 600,
                        color:
                          row.profit > 0
                            ? '#79cc9d'
                            : row.profit < 0
                            ? '#f08989'
                            : 'var(--text-muted)',
                      }}
                    >
                      {formatBDT(row.profit)}
                    </td>
                    <td className="right num" style={{ color: 'var(--text-secondary)' }}>
                      {row.revenue > 0 ? `${margin}%` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Best-Selling Product & Leaderboard */}
      <div className="surface-card">
        <div className="card-header">
          <h2 className="card-title">
            <Award size={16} style={{ color: 'var(--gold)' }} />
            Best-Selling Leaderboard
          </h2>
          <select
            className="select-control"
            style={{ minHeight: 34, fontSize: 12 }}
            value={leaderFilter}
            onChange={(e) => setLeaderFilter(e.target.value)}
            aria-label="Filter leaderboard period"
          >
            <option value="all">All Time</option>
            {availableMonths.map((mk) => (
              <option key={mk} value={mk}>
                {formatMonthLabel(mk)}
              </option>
            ))}
          </select>
        </div>

        {topProduct ? (
          <>
            <div className="bestseller-spotlight">
              <div className="bestseller-crown">
                <Crown size={22} />
              </div>
              <div className="bestseller-main">
                <div className="bestseller-eyebrow">
                  #1 Best Seller · {leaderFilter === 'all' ? 'All Time' : formatMonthLabel(leaderFilter)}
                </div>
                <div className="bestseller-name">{topProduct.name}</div>
              </div>
              <div className="bestseller-stats">
                <div>
                  <div className="bestseller-stat-val gold num">{topProduct.units} pcs</div>
                  <div className="bestseller-stat-lbl">Units sold</div>
                </div>
                <div>
                  <div className="bestseller-stat-val num" style={{ color: '#79cc9d' }}>
                    {formatBDT(topProduct.profit)}
                  </div>
                  <div className="bestseller-stat-lbl">Total profit</div>
                </div>
              </div>
            </div>

            <div className="rank-list">
              {leaderboard.map((item, idx) => (
                <div className="rank-row" key={item.name}>
                  <span className={`rank-num num ${idx === 0 ? 'first' : ''}`}>{idx + 1}</span>
                  <div className="rank-body">
                    <div className="rank-name">{item.name}</div>
                    <div className="rank-bar-track">
                      <div
                        className="rank-bar-fill"
                        style={{ width: `${Math.round((item.units / maxUnits) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div className="rank-metrics">
                    <div className="rank-profit num">{formatBDT(item.profit)}</div>
                    <div className="rank-units num">{item.units} units</div>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="card-meta" style={{ padding: '12px 0' }}>
            No product sales in the selected period.
          </p>
        )}
      </div>
    </section>
  );
}
