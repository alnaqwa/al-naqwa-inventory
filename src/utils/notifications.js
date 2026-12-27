import { formatQty } from './constants';

export function isNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export async function sendLowStockNotification(items, { forceTest = false } = {}) {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }

  let title = 'Arcanum of Al Naqwa Fragrances — Shortage Alert';
  let body = '';

  if (forceTest) {
    title = 'Arcanum of Al Naqwa Fragrances';
    body = 'Low-stock push notifications are active. You will be alerted when oils, bottles, or boxes run low.';
  } else if (!items || items.length === 0) {
    return false;
  } else if (items.length === 1) {
    const it = items[0];
    const status = Number(it.stock) <= 0 ? 'OUT OF STOCK' : 'Low Stock';
    title = `${status}: ${it.name}`;
    body = `Remaining: ${formatQty(it.stock, it.unit)} (alert below ${formatQty(it.threshold, it.unit)}). Restock soon.`;
  } else {
    title = `Arcanum — ${items.length} Items Low on Stock`;
    body = items
      .slice(0, 3)
      .map((it) => `${it.name} (${formatQty(it.stock, it.unit)})`)
      .join(', ');
    if (items.length > 3) {
      body += ` +${items.length - 3} more`;
    }
  }

  const tag = forceTest ? 'al-naqwa-test' : `al-naqwa-low-${Date.now()}`;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          tag,
          icon: './icons/icon-192.png?v=2',
          badge: './icons/favicon-64.png?v=2',
          vibrate: [120, 60, 120],
          renotify: true,
        });
        return true;
      }
      if (reg && reg.active) {
        reg.active.postMessage({
          type: 'SHOW_NOTIFICATION',
          payload: { title, body, tag },
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      tag,
      icon: './icons/icon-192.png?v=2',
    });
    return true;
  } catch {
    return false;
  }
}

export async function sendLoyaltyEligibleNotification(customerName, cardNumber, eligibleCount = 1, stamps = 5) {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }

  const cardLabel = cardNumber ? ` (${cardNumber})` : '';
  const title = `Pioneer Reward Unlocked — ${customerName}!`;
  const body = `${customerName}${cardLabel} reached ${stamps} qualifying stamps and is eligible for ${eligibleCount} FREE perfume/attar.`;
  const tag = `al-naqwa-pioneer-${customerName.replace(/\s+/g, '-').toLowerCase()}`;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          tag,
          icon: './icons/icon-192.png?v=2',
          badge: './icons/favicon-64.png?v=2',
          vibrate: [120, 60, 120],
          renotify: true,
        });
        return true;
      }
      if (reg && reg.active) {
        reg.active.postMessage({
          type: 'SHOW_NOTIFICATION',
          payload: { title, body, tag },
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      tag,
      icon: './icons/icon-192.png?v=2',
    });
    return true;
  } catch {
    return false;
  }
}

