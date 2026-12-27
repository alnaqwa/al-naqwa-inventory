import { getOrderItems } from './constants';

function csvCell(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadCSV(filename, headers, rows) {
  const lines = [headers.map(csvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(csvCell).join(','));
  }
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportOrdersCSV(orders) {
  const headers = [
    'Order ID',
    'Date',
    'Customer',
    'Phone',
    'Status',
    'Campaign',
    'Items',
    'Total Qty',
    'Subtotal (BDT)',
    'Discount (BDT)',
    'Delivery Charge (BDT)',
    'Total Revenue (BDT)',
    'Product Cost (BDT)',
    'Net Profit (BDT)',
    'Payment Method',
    'Advance Paid (BDT)',
    'Due (BDT)',
    'Courier',
    'Tracking ID',
  ];
  const rows = orders.map((o) => {
    const items = getOrderItems(o);
    const itemsStr = items.map((i) => `${i.productName} x${i.quantity}`).join(' | ');
    return [
      o.id,
      o.orderDate,
      o.customerName,
      o.phone || '',
      o.status || 'Delivered',
      o.campaign || '',
      itemsStr,
      o.quantity,
      o.subtotal ?? o.totalRevenue,
      o.discount ?? 0,
      o.deliveryCharge ?? 0,
      o.totalRevenue,
      o.totalCost,
      o.netProfit,
      o.paymentMethod || 'COD',
      o.advancePaid ?? o.totalRevenue,
      o.dueAmount ?? 0,
      o.courier || '',
      o.trackingId || '',
    ];
  });
  downloadCSV(`arcanum-orders-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

export function exportInventoryCSV(inventory) {
  const headers = [
    'ID',
    'Item Name',
    'Category',
    'Unit',
    'Current Stock',
    'Grade',
    'Cost per Unit (BDT)',
    'Stock Value (BDT)',
    'Low-Stock Threshold',
    'Notes',
  ];
  const rows = inventory.map((i) => [
    i.id,
    i.name,
    i.category,
    i.unit,
    i.stock,
    i.grade || '',
    i.costPerUnit,
    Math.round((Number(i.stock) || 0) * (Number(i.costPerUnit) || 0)),
    i.threshold,
    i.notes || '',
  ]);
  downloadCSV(`arcanum-inventory-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

export function exportExpensesCSV(expenses) {
  const headers = ['ID', 'Date', 'Category', 'Description', 'Amount (BDT)'];
  const rows = expenses.map((e) => [e.id, e.date, e.category, e.title, e.amount]);
  downloadCSV(`arcanum-expenses-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

export function exportPersonalUsesCSV(personalUses) {
  const headers = ['ID', 'Date', 'Type', 'Item / Product', 'Qty', 'Source', 'Recipient / Note', 'Cost Value (BDT)'];
  const rows = personalUses.map((u) => [
    u.id,
    u.date,
    u.purpose,
    u.itemName,
    u.quantity,
    u.deductFrom || 'raw',
    u.recipient || '',
    u.costValue,
  ]);
  downloadCSV(`arcanum-gifts-personal-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}
