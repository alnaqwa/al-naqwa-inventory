import { useEffect, useState } from 'react';
import { Download, Share2, Phone, MessageCircle } from 'lucide-react';
import { Modal } from './Modal';
import { renderInvoiceDataUrl } from '../utils/invoice';
import { formatBDT, toWhatsAppUrl } from '../utils/constants';

export function InvoiceModal({ open, order, onClose }) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    if (!open || !order) return;
    let active = true;
    renderInvoiceDataUrl(order).then((url) => {
      if (active) setDataUrl(url);
    });
    return () => { active = false; };
  }, [open, order]);

  if (!order) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `arcanum-invoice-${order.customerName.replace(/\s+/g, '-')}-${order.orderDate}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleShare = async () => {
    if (!dataUrl || !navigator.share) return handleDownload();
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `invoice-${order.id}.png`, { type: 'image/png' });
      await navigator.share({
        title: 'Arcanum of Al Naqwa Fragrances — Order Memo',
        text: `Thank you ${order.customerName}! Your order total is ${formatBDT(order.totalRevenue)}.`,
        files: [file],
      });
    } catch {
      handleDownload();
    }
  };

  const waUrl = toWhatsAppUrl(
    order.phone,
    `Assalamu Alaikum ${order.customerName}, thank you for ordering from Arcanum of Al Naqwa Fragrances!\nOrder Total: ${formatBDT(order.totalRevenue)}${order.dueAmount > 0 ? `\nDue (COD): ${formatBDT(order.dueAmount)}` : '\nPayment: Paid'}${order.trackingId ? `\nCourier: ${order.courier} (${order.trackingId})` : ''}`
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Digital Order Memo"
      subtitle="Save PNG or share straight to WhatsApp / Messenger"
      maxWidth={500}
      footer={
        <>
          {order.phone && (
            <a href={`tel:${order.phone}`} className="btn btn-secondary btn-sm">
              <Phone size={14} /> Call
            </a>
          )}
          {waUrl && (
            <a href={waUrl} target="_blank" rel="noreferrer" className="btn btn-emerald btn-sm">
              <MessageCircle size={14} /> WhatsApp
            </a>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleShare}>
            <Share2 size={14} /> Share
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleDownload}>
            <Download size={14} /> Save PNG
          </button>
        </>
      }
    >
      {dataUrl ? (
        <img src={dataUrl} alt="Digital Order Invoice" className="invoice-preview-img" />
      ) : (
        <p className="card-meta" style={{ padding: 24, textAlign: 'center' }}>Rendering luxury memo...</p>
      )}
    </Modal>
  );
}
