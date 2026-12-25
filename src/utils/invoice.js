import { formatBDT, formatDateShort, getOrderItems } from './constants';

export async function renderInvoiceDataUrl(order) {
  const items = getOrderItems(order);
  const width = 760;
  const rowH = 54;
  const height = 625 + items.length * rowH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Deep obsidian background with subtle warm glow
  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createRadialGradient(width / 2, 0, 20, width / 2, 0, 520);
  grad.addColorStop(0, 'rgba(201, 169, 98, 0.16)');
  grad.addColorStop(1, 'rgba(9, 9, 11, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Outer fine gold frame
  ctx.strokeStyle = 'rgba(201, 169, 98, 0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Load brand logo safely (same-origin, no crossOrigin attribute needed)
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = './icons/icon-192.png?v=2';
    });
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(width / 2 - 36, 50, 72, 72, 16);
    ctx.clip();
    ctx.drawImage(img, width / 2 - 36, 50, 72, 72);
    ctx.restore();
    ctx.strokeStyle = 'rgba(201, 169, 98, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(width / 2 - 36, 50, 72, 72, 16);
    ctx.stroke();
  } catch {
    // Logo optional if offline image fails
  }

  // Brand Heading
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F5F2EB';
  ctx.font = '600 30px Georgia, serif';
  ctx.fillText('Arcanum of Al Naqwa Fragrances', width / 2, 160);

  ctx.fillStyle = '#C9A962';
  ctx.font = '600 13px sans-serif';
  ctx.fillText('THE PUREST  ·  THE FINEST  ·  ORDER MEMO', width / 2, 184);

  // Divider
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(56, 208);
  ctx.lineTo(width - 56, 208);
  ctx.stroke();

  // Order metadata
  ctx.textAlign = 'left';
  ctx.fillStyle = '#A19C92';
  ctx.font = '600 12px sans-serif';
  ctx.fillText('BILL TO', 56, 240);
  ctx.fillStyle = '#F5F2EB';
  ctx.font = '600 19px sans-serif';
  ctx.fillText(order.customerName || 'Customer', 56, 266);
  if (order.phone) {
    ctx.fillStyle = '#C9A962';
    ctx.font = '500 14px sans-serif';
    ctx.fillText(order.phone, 56, 288);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#A19C92';
  ctx.font = '600 12px sans-serif';
  ctx.fillText('INVOICE / DATE', width - 56, 240);
  ctx.fillStyle = '#F5F2EB';
  ctx.font = '600 16px sans-serif';
  ctx.fillText(String(order.id || '').toUpperCase().slice(0, 14), width - 56, 264);
  ctx.fillStyle = '#A19C92';
  ctx.font = '500 13px sans-serif';
  ctx.fillText(formatDateShort(order.orderDate), width - 56, 286);

  // Table header
  const tableTop = 320;
  ctx.fillStyle = 'rgba(201, 169, 98, 0.14)';
  ctx.fillRect(56, tableTop, width - 112, 38);

  ctx.fillStyle = '#E0C585';
  ctx.font = '700 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ITEM', 72, tableTop + 24);
  ctx.textAlign = 'center';
  ctx.fillText('QTY', 450, tableTop + 24);
  ctx.textAlign = 'right';
  ctx.fillText('UNIT', 565, tableTop + 24);
  ctx.fillText('TOTAL', width - 72, tableTop + 24);

  // Item rows
  let y = tableTop + 38;
  for (const line of items) {
    const lineTotal = (Number(line.unitPrice) || 0) * (Number(line.quantity) || 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(56, y + rowH);
    ctx.lineTo(width - 56, y + rowH);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#F5F2EB';
    ctx.font = '500 15px sans-serif';
    ctx.fillText(String(line.productName || '').slice(0, 34), 72, y + 32);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#A19C92';
    ctx.fillText(`×${line.quantity}`, 450, y + 32);

    ctx.textAlign = 'right';
    ctx.fillText(formatBDT(line.unitPrice), 565, y + 32);
    ctx.fillStyle = '#F5F2EB';
    ctx.font = '600 15px sans-serif';
    ctx.fillText(formatBDT(lineTotal), width - 72, y + 32);
    y += rowH;
  }

  // Totals block
  const subtotal =
    order.subtotal != null
      ? Number(order.subtotal)
      : items.reduce((s, l) => s + (Number(l.unitPrice) || 0) * (Number(l.quantity) || 0), 0);
  const discount = Number(order.discount) || 0;
  const delivery = Number(order.deliveryCharge) || 0;
  const grandTotal = subtotal - discount + delivery;
  const advance = order.advancePaid != null ? Number(order.advancePaid) : grandTotal;
  const due = Math.max(0, grandTotal - advance);

  let sy = y + 34;
  const drawSumRow = (label, val, color = '#F5F2EB', bold = false) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = bold ? '#F5F2EB' : '#A19C92';
    ctx.font = bold ? '700 17px sans-serif' : '500 14px sans-serif';
    ctx.fillText(label, 400, sy);
    ctx.textAlign = 'right';
    ctx.fillStyle = color;
    ctx.fillText(val, width - 72, sy);
    sy += bold ? 30 : 24;
  };

  drawSumRow('Subtotal', formatBDT(subtotal));
  if (discount > 0) drawSumRow('Discount', `-${formatBDT(discount)}`, '#E0C585');
  if (delivery > 0) drawSumRow('Delivery Charge', formatBDT(delivery));
  sy += 4;
  drawSumRow('Grand Total', formatBDT(grandTotal), '#E0C585', true);
  drawSumRow(`Paid (${order.paymentMethod || 'COD'})`, formatBDT(advance), '#79CC9D');
  if (due > 0) {
    drawSumRow('Due / Cash on Delivery', formatBDT(due), '#F0B865', true);
  }

  // Left footer note (courier / status)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#A19C92';
  ctx.font = '500 13px sans-serif';
  let ly = y + 34;
  ctx.fillText(`Status: ${order.status || 'Delivered'}`, 72, ly);
  if (order.courier) {
    ly += 22;
    ctx.fillText(`Courier: ${order.courier}${order.trackingId ? ` (${order.trackingId})` : ''}`, 72, ly);
  }
  if (order.paymentMethod) {
    ly += 22;
    ctx.fillText(`Payment: ${order.paymentMethod}`, 72, ly);
  }

  // Bottom thank you
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(201, 169, 98, 0.85)';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText('Thank you for choosing Al Naqwa Fragrances.', width / 2, height - 48);

  return canvas.toDataURL('image/png');
}
