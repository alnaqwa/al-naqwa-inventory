# Al Naqwa Fragrances — Inventory & Orders PWA

Mobile-first Progressive Web App for managing inventory, Bill of Materials (BOM) auto-deduction, orders, shortage alerts, and monthly profit analytics for **Al Naqwa Fragrances** (currency: BDT `৳`).

## Features
- **Dark Luxury Mobile-First UI**: Deep obsidian surfaces, crisp ivory typography, champagne gold accents, bottom navigation (`Dashboard`, `Inventory`, `Orders`, `Analytics`).
- **On-Device Persistent Storage**: IndexedDB (with `localStorage` fallback) — 100% free with zero paid services or external databases.
- **Backup & Restore**: One-click **Export Backup (JSON)** and **Import Backup** in Settings.
- **Inventory & Products/BOM**: Track oils, IPM, perfumer's alcohol, perfume/attar bottles, boxes, packets, and custom items with smart low-stock alert defaults and automatic BOM deduction on orders.
- **Order Editing & Stock Restoration**: Editing or deleting an order automatically recalculates and restores deducted stock.
- **Shortage Alerts & Push Notifications**: In-app Restock Needed panel + Notification API / Service Worker alerts.
- **Monthly Profit Analytics**: Interactive 6M/12M trend chart, month-by-month breakdown table, and best-selling product leaderboard.

## Local Development
```bash
npm install
npm run dev
npm run build
```

## Install on Phone / Tablet
Once deployed to GitHub Pages (`https://alnaqwa.github.io/al-naqwa-inventory/`):
- **Android (Chrome)**: Open the URL → tap the **⋮ menu** → **Add to Home screen** / **Install app**.
- **iPhone / iPad (Safari)**: Open the URL → tap the **Share** icon → **Add to Home Screen**.
