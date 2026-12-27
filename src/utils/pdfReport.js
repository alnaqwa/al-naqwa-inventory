import { jsPDF } from 'jspdf';
import {
  formatDateShort,
  formatMonthLabel,
  getMonthKey,
  getOrderItems,
  isOrderActive,
} from './constants';

import { buildCustomerDirectory } from './loyalty';

function pdfMoney(val) {
  const num = Number(val) || 0;
  const abs = Math.abs(Math.round(num));
  const fmt = new Intl.NumberFormat('en-IN').format(abs);
  return `${num < 0 ? '-' : ''}BDT ${fmt}`;
}

async function loadImageAsDataURL(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateMonthlyBalanceSheetPDF({
  monthKey,
  orders,
  expenses,
  inventory,
  products = [],
  customers = [],
  personalUses = [],
  batches = [],
  loyaltyOrdersRequired = 5,
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 38;
  const contentW = pageW - margin * 2;
  let y = 0;

  const gold = [176, 138, 60];
  const darkHeader = [14, 24, 30];
  const ink = [28, 30, 34];
  const muted = [105, 108, 114];
  const green = [36, 128, 80];
  const red = [180, 62, 62];
  const softBg = [247, 245, 240];

  const monthOrders = orders
    .filter((o) => getMonthKey(o.orderDate) === monthKey)
    .sort((a, b) => (a.orderDate || '').localeCompare(b.orderDate || ''));
  const activeOrders = monthOrders.filter(isOrderActive);
  const cancelledOrders = monthOrders.filter((o) => !isOrderActive(o));
  const monthExpenses = expenses
    .filter((e) => getMonthKey(e.date) === monthKey)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const monthPersonal = personalUses
    .filter((u) => getMonthKey(u.date) === monthKey)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const monthBatches = batches
    .filter((b) => getMonthKey(b.mixDate) === monthKey)
    .sort((a, b) => (a.mixDate || '').localeCompare(b.mixDate || ''));

  const totals = activeOrders.reduce(
    (acc, o) => {
      acc.orders += 1;
      acc.units += Number(o.quantity) || 0;
      acc.subtotal += Number(o.subtotal ?? o.totalRevenue) || 0;
      acc.discount += Number(o.discount) || 0;
      acc.delivery += Number(o.deliveryCharge) || 0;
      acc.revenue += Number(o.totalRevenue) || 0;
      acc.cogs += Number(o.totalCost) || 0;
      acc.loyaltyCost += Number(o.loyaltyCost) || 0;
      acc.due += Math.max(0, Number(o.dueAmount) || 0);
      return acc;
    },
    { orders: 0, units: 0, subtotal: 0, discount: 0, delivery: 0, revenue: 0, cogs: 0, loyaltyCost: 0, due: 0 }
  );

  const totalExpenses = monthExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalPersonalCost = monthPersonal.reduce((s, u) => s + (Number(u.costValue) || 0), 0);
  const totalLabRDCost = monthBatches
    .filter((b) => b.countInPL)
    .reduce((s, b) => s + (Number(b.totalCost) || 0), 0);
  const grossProfit = totals.revenue - totals.cogs;
  const trueNetProfit = grossProfit - totalExpenses - totalPersonalCost - totalLabRDCost;
  const netMargin = totals.revenue > 0 ? Math.round((trueNetProfit / totals.revenue) * 100) : 0;
  const closingStockValue = inventory.reduce(
    (s, it) => s + (Number(it.stock) || 0) * (Number(it.costPerUnit) || 0),
    0
  );

  const addFooter = () => {
    const pages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setDrawColor(225, 222, 214);
      doc.line(margin, pageH - 34, pageW - margin, pageH - 34);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...muted);
      doc.text(
        `Arcanum of Al Naqwa Fragrances  ·  Monthly Balance Sheet (${formatMonthLabel(monthKey)})`,
        margin,
        pageH - 20
      );
      doc.text(`Page ${p} of ${pages}`, pageW - margin, pageH - 20, { align: 'right' });
    }
  };

  const ensureSpace = (needed = 30) => {
    if (y + needed > pageH - 52) {
      doc.addPage();
      y = 44;
    }
  };

  const sectionHeading = (title) => {
    ensureSpace(44);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...gold);
    doc.text(title.toUpperCase(), margin, y);
    y += 6;
    doc.setDrawColor(...gold);
    doc.setLineWidth(0.8);
    doc.line(margin, y, pageW - margin, y);
    y += 14;
  };

  // Top luxury dark banner header with logo
  doc.setFillColor(...darkHeader);
  doc.rect(0, 0, pageW, 108, 'F');
  doc.setFillColor(...gold);
  doc.rect(0, 108, pageW, 3, 'F');

  const logoData = await loadImageAsDataURL('./icons/icon-192.png?v=2');
  let titleX = margin;
  if (logoData) {
    try {
      doc.addImage(logoData, 'PNG', margin, 22, 64, 64);
      titleX = margin + 78;
    } catch {
      // skip logo if decoding fails
    }
  }

  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(245, 242, 235);
  doc.text('Arcanum of Al Naqwa Fragrances', titleX, 50);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(224, 197, 133);
  doc.text('THE PUREST  ·  THE FINEST  ·  MONTHLY BALANCE SHEET', titleX, 68);

  doc.setFontSize(9);
  doc.setTextColor(180, 186, 190);
  doc.text(`Period: ${formatMonthLabel(monthKey)}`, titleX, 84);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 186, 190);
  doc.text(`Generated: ${formatDateShort(new Date().toISOString().slice(0, 10))}`, pageW - margin, 84, {
    align: 'right',
  });

  y = 132;

  // Executive KPI row (4 boxes)
  const boxGap = 10;
  const boxW = (contentW - boxGap * 3) / 4;
  const totalOtherCosts = totalExpenses + totalPersonalCost + totalLabRDCost;
  const kpis = [
    { label: 'TOTAL REVENUE', value: pdfMoney(totals.revenue), sub: `${totals.orders} active orders`, color: ink },
    { label: 'ALL COSTS', value: pdfMoney(totals.cogs + totalOtherCosts), sub: `Exp/Gifts/Lab: ${pdfMoney(totalOtherCosts)}`, color: ink },
    {
      label: 'TRUE NET PROFIT',
      value: pdfMoney(trueNetProfit),
      sub: `${netMargin}% net margin`,
      color: trueNetProfit >= 0 ? green : red,
    },
    { label: 'CLOSING STOCK', value: pdfMoney(closingStockValue), sub: `${inventory.length} SKU items`, color: gold },
  ];

  kpis.forEach((k, idx) => {
    const x = margin + idx * (boxW + boxGap);
    doc.setFillColor(...softBg);
    doc.setDrawColor(224, 218, 204);
    doc.roundedRect(x, y, boxW, 60, 5, 5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
    doc.text(k.label, x + 10, y + 17);

    doc.setFontSize(12);
    doc.setTextColor(...k.color);
    doc.text(k.value, x + 10, y + 36);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
    doc.text(k.sub, x + 10, y + 50);
  });

  y += 84;

  // Profit & Loss Statement (Balance Sheet)
  sectionHeading('Profit & Loss Summary');

  const plRows = [
    ['Gross Product Sales (Subtotal)', pdfMoney(totals.subtotal), ink, false],
    ['Less: Discounts Given', `-${pdfMoney(totals.discount)}`, muted, false],
    ['Plus: Delivery Charges Collected', pdfMoney(totals.delivery), ink, false],
    ['Total Revenue', pdfMoney(totals.revenue), ink, true],
    ['Less: Product & Packaging Cost (COGS)', `-${pdfMoney(totals.cogs)}`, muted, false],
    ['   (incl. Pioneer Free Gift Cost)', pdfMoney(totals.loyaltyCost), muted, false],
    ['Gross Profit', pdfMoney(grossProfit), grossProfit >= 0 ? green : red, true],
    ['Less: Operating Expenses (Ads, Misc)', `-${pdfMoney(totalExpenses)}`, muted, false],
    ['Less: Gifts & Personal Use Cost', `-${pdfMoney(totalPersonalCost)}`, muted, false],
    ['Less: Experimental / Lab R&D Cost', `-${pdfMoney(totalLabRDCost)}`, muted, false],
    ['TRUE NET PROFIT (TAKE-HOME)', pdfMoney(trueNetProfit), trueNetProfit >= 0 ? green : red, true],
    ['Pending COD / Customer Due Balance', pdfMoney(totals.due), gold, false],
    ['Cancelled / Returned Orders (Restocked)', `${cancelledOrders.length} orders`, muted, false],
  ];

  plRows.forEach(([label, val, color, isBold], idx) => {
    ensureSpace(22);
    if (isBold) {
      doc.setFillColor(...softBg);
      doc.rect(margin, y - 11, contentW, 20, 'F');
    } else if (idx % 2 === 1) {
      doc.setDrawColor(238, 236, 230);
      doc.line(margin, y + 7, pageW - margin, y + 7);
    }
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...(isBold ? ink : muted));
    doc.text(label, margin + 8, y + 2);
    doc.setTextColor(...color);
    doc.text(val, pageW - margin - 8, y + 2, { align: 'right' });
    y += 21;
  });

  y += 14;

  // Expenses breakdown
  sectionHeading(`Operating Expenses (${monthExpenses.length})`);
  if (monthExpenses.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...muted);
    doc.text('No operating expenses recorded for this month.', margin, y);
    y += 20;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text('DATE', margin, y);
    doc.text('CATEGORY', margin + 80, y);
    doc.text('DESCRIPTION', margin + 205, y);
    doc.text('AMOUNT', pageW - margin, y, { align: 'right' });
    y += 12;

    for (const exp of monthExpenses) {
      ensureSpace(18);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...ink);
      doc.text(exp.date || '', margin, y);
      doc.text(String(exp.category || '').slice(0, 22), margin + 80, y);
      doc.text(String(exp.title || '').slice(0, 42), margin + 205, y);
      doc.text(pdfMoney(exp.amount), pageW - margin, y, { align: 'right' });
      y += 15;
    }
    y += 8;
  }

  // Gifts & Personal Use breakdown
  if (monthPersonal.length > 0) {
    sectionHeading(`Gifts & Personal Use (${monthPersonal.length})`);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text('DATE', margin, y);
    doc.text('ITEM', margin + 72, y);
    doc.text('TYPE / FOR', margin + 235, y);
    doc.text('QTY', margin + 410, y, { align: 'right' });
    doc.text('COST', pageW - margin, y, { align: 'right' });
    y += 12;

    for (const u of monthPersonal) {
      ensureSpace(16);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...ink);
      doc.text(u.date || '', margin, y);
      doc.text(String(u.itemName || '').slice(0, 30), margin + 72, y);
      doc.setTextColor(...muted);
      const metaLabel = `${u.purpose || ''}${u.recipient ? ` (${u.recipient})` : ''}`;
      doc.text(metaLabel.slice(0, 30), margin + 235, y);
      doc.setTextColor(...ink);
      doc.text(`${u.quantity} ${u.unit === 'pcs' ? 'pcs' : u.unit}`, margin + 410, y, { align: 'right' });
      doc.text(pdfMoney(u.costValue), pageW - margin, y, { align: 'right' });
      y += 15;
    }
    y += 8;
  }

  // Lab Batches & Experimental R&D breakdown
  if (monthBatches.length > 0) {
    sectionHeading(`Lab Batches & Maceration (${monthBatches.length})`);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text('BATCH', margin, y);
    doc.text('PURPOSE', margin + 175, y);
    doc.text('STATUS / READY', margin + 305, y);
    doc.text('P&L?', margin + 425, y, { align: 'right' });
    doc.text('COST', pageW - margin, y, { align: 'right' });
    y += 12;

    for (const b of monthBatches) {
      ensureSpace(16);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...ink);
      doc.text(String(b.name || '').slice(0, 32), margin, y);
      doc.setTextColor(...muted);
      doc.text(String(b.purpose || 'Restock / Maceration').slice(0, 22), margin + 175, y);
      doc.text(`${b.status || 'Macerating'} (${b.readyDate || ''})`, margin + 305, y);
      doc.text(b.countInPL ? 'Yes' : 'No', margin + 425, y, { align: 'right' });
      doc.setTextColor(...ink);
      doc.text(pdfMoney(b.totalCost || 0), pageW - margin, y, { align: 'right' });
      y += 15;
    }
    y += 8;
  }

  // Best-Selling Products table
  const prodStats = new Map();
  for (const o of activeOrders) {
    for (const item of getOrderItems(o)) {
      const key = item.productName || 'Product';
      const cur = prodStats.get(key) || { name: key, units: 0, free: 0, revenue: 0, cost: 0 };
      const q = Number(item.quantity) || 0;
      const uPrice = Number(item.unitPrice) || 0;
      const uCost = Number(item.unitCost) || 0;
      cur.units += q;
      if (item.isLoyaltyFree) cur.free += q;
      cur.revenue += uPrice * q;
      cur.cost += uCost * q;
      prodStats.set(key, cur);
    }
  }
  const topProds = Array.from(prodStats.values()).sort((a, b) => b.units - a.units);

  sectionHeading('Product Sales Performance');
  if (topProds.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...muted);
    doc.text('No product sales recorded in this month.', margin, y);
    y += 20;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text('PRODUCT', margin, y);
    doc.text('UNITS', margin + 265, y, { align: 'right' });
    doc.text('REVENUE', margin + 355, y, { align: 'right' });
    doc.text('COST', margin + 440, y, { align: 'right' });
    doc.text('PROFIT', pageW - margin, y, { align: 'right' });
    y += 12;

    for (const p of topProds) {
      ensureSpace(18);
      const prof = p.revenue - p.cost;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...ink);
      const label = p.free > 0 ? `${p.name} (${p.free} free)` : p.name;
      doc.text(label.slice(0, 40), margin, y);
      doc.text(String(p.units), margin + 265, y, { align: 'right' });
      doc.text(pdfMoney(p.revenue), margin + 355, y, { align: 'right' });
      doc.text(pdfMoney(p.cost), margin + 440, y, { align: 'right' });
      doc.setTextColor(...(prof >= 0 ? green : red));
      doc.text(pdfMoney(prof), pageW - margin, y, { align: 'right' });
      y += 15;
    }
    y += 8;
  }

  // Orders Ledger
  sectionHeading(`Order Ledger (${monthOrders.length})`);
  if (monthOrders.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...muted);
    doc.text('No orders recorded for this month.', margin, y);
    y += 20;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
    doc.text('DATE', margin, y);
    doc.text('CUSTOMER', margin + 62, y);
    doc.text('ITEMS', margin + 170, y);
    doc.text('STATUS', margin + 345, y);
    doc.text('TOTAL', margin + 442, y, { align: 'right' });
    doc.text('PROFIT', pageW - margin, y, { align: 'right' });
    y += 11;

    for (const o of monthOrders) {
      ensureSpace(16);
      const itemsText = getOrderItems(o)
        .map((i) => `${i.productName} x${i.quantity}`)
        .join(', ');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...ink);
      doc.text((o.orderDate || '').slice(5), margin, y);
      doc.text(String(o.customerName || '').slice(0, 20), margin + 62, y);
      doc.text(itemsText.slice(0, 32), margin + 170, y);
      doc.setTextColor(...muted);
      doc.text(o.status || 'Delivered', margin + 345, y);
      doc.setTextColor(...ink);
      doc.text(pdfMoney(o.totalRevenue), margin + 442, y, { align: 'right' });
      const pr = Number(o.netProfit) || 0;
      doc.setTextColor(...(pr >= 0 ? green : red));
      doc.text(isOrderActive(o) ? pdfMoney(pr) : '-', pageW - margin, y, { align: 'right' });
      y += 14;
    }
    y += 10;
  }

  // Closing Inventory Snapshot
  sectionHeading(`Closing Inventory Valuation (${inventory.length} items)`);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...muted);
  doc.text('ITEM', margin, y);
  doc.text('CATEGORY', margin + 190, y);
  doc.text('STOCK', margin + 345, y, { align: 'right' });
  doc.text('COST/UNIT', margin + 430, y, { align: 'right' });
  doc.text('VALUE', pageW - margin, y, { align: 'right' });
  y += 11;

  for (const it of inventory) {
    ensureSpace(15);
    const val = (Number(it.stock) || 0) * (Number(it.costPerUnit) || 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...ink);
    doc.text(String(it.name || '').slice(0, 32), margin, y);
    doc.setTextColor(...muted);
    doc.text(String(it.category || '').slice(0, 22), margin + 190, y);
    doc.setTextColor(...ink);
    doc.text(`${it.stock} ${it.unit}`, margin + 345, y, { align: 'right' });
    doc.text(pdfMoney(it.costPerUnit), margin + 430, y, { align: 'right' });
    doc.text(pdfMoney(val), pageW - margin, y, { align: 'right' });
    y += 14;
  }

  // Pioneer Loyalty Members & Repeat Customers Audit
  const customerDir = buildCustomerDirectory({
    customers,
    orders,
    products,
    inventory,
    loyaltyOrdersRequired,
  });
  const pioneerMembers = customerDir.filter((c) => c.hasLoyaltyCard);
  const repeatCount = customerDir.filter((c) => c.isRepeatCustomer).length;
  const auditFlagged = customerDir.filter((c) => c.hasAuditIssue);
  const monthFreeGifts = activeOrders.reduce((s, o) => s + (Number(o.redeemedRewardsCount) || 0), 0);

  sectionHeading(`Pioneer Loyalty & Repeat Customers (${pioneerMembers.length} cards)`);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...muted);
  doc.text(
    `Repeat Buyers: ${repeatCount}   |   Free Gifts This Month: ${monthFreeGifts} (${pdfMoney(totals.loyaltyCost)} absorbed in COGS)   |   Audit Flags: ${auditFlagged.length}`,
    margin,
    y
  );
  y += 16;

  if (pioneerMembers.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
    doc.text('CARD', margin, y);
    doc.text('MEMBER', margin + 66, y);
    doc.text('STAMPS', margin + 215, y, { align: 'right' });
    doc.text('STATUS', margin + 315, y, { align: 'right' });
    doc.text('REDEEMED', margin + 400, y, { align: 'right' });
    doc.text('FREE COST', margin + 468, y, { align: 'right' });
    doc.text('AUDIT', pageW - margin, y, { align: 'right' });
    y += 11;

    for (const m of pioneerMembers) {
      ensureSpace(16);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...ink);
      doc.text(String(m.cardNumber || 'PNR').slice(0, 10), margin, y);
      doc.text(String(m.name || '').slice(0, 26), margin + 66, y);
      doc.text(`${m.currentStamps}/${m.req}`, margin + 215, y, { align: 'right' });
      doc.setTextColor(...(m.isEligible ? green : muted));
      doc.text(m.isEligible ? `Eligible x${m.eligibleRewards}` : `${m.neededForNext} to go`, margin + 315, y, { align: 'right' });
      doc.setTextColor(...ink);
      doc.text(String(m.freeGiftsGiven || 0), margin + 400, y, { align: 'right' });
      doc.text(pdfMoney(m.freeGiftsCost || 0), margin + 468, y, { align: 'right' });
      doc.setTextColor(...(m.hasAuditIssue ? red : green));
      doc.text(m.hasAuditIssue ? 'CHECK' : 'OK', pageW - margin, y, { align: 'right' });
      y += 14;
    }
    y += 8;
  }

  addFooter();

  const filename = `Arcanum-Al-Naqwa-Balance-Sheet-${monthKey}.pdf`;
  doc.save(filename);
  return filename;
}
