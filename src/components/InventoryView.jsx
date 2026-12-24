import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  PackagePlus,
  AlertTriangle,
  Package,
  Layers,
} from 'lucide-react';
import {
  CATEGORIES,
  formatBDT,
  formatQty,
  getEffectiveUnitCost,
  isItemLowStock,
  isItemOutOfStock,
} from '../utils/constants';

export function InventoryView({
  inventory,
  products,
  subTab,
  onSubTabChange,
  onAddInventory,
  onEditInventory,
  onRestockInventory,
  onDeleteInventory,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onQuickOrderProduct,
}) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const inventoryMap = useMemo(() => {
    const map = new Map();
    for (const item of inventory) map.set(item.id, item);
    return map;
  }, [inventory]);

  const categoryCounts = useMemo(() => {
    const counts = { All: inventory.length, 'Low Stock': 0 };
    for (const cat of CATEGORIES) counts[cat] = 0;
    for (const item of inventory) {
      counts[item.category] = (counts[item.category] || 0) + 1;
      if (isItemLowStock(item)) counts['Low Stock'] += 1;
    }
    return counts;
  }, [inventory]);

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory
      .filter((item) => {
        if (selectedCategory === 'Low Stock' && !isItemLowStock(item)) return false;
        if (
          selectedCategory !== 'All' &&
          selectedCategory !== 'Low Stock' &&
          item.category !== selectedCategory
        ) {
          return false;
        }
        if (q) {
          const hay = `${item.name} ${item.category} ${item.grade || ''} ${item.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aOut = isItemOutOfStock(a) ? 0 : isItemLowStock(a) ? 1 : 2;
        const bOut = isItemOutOfStock(b) ? 0 : isItemLowStock(b) ? 1 : 2;
        if (aOut !== bOut) return aOut - bOut;
        return a.name.localeCompare(b.name);
      });
  }, [inventory, search, selectedCategory]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, search]);

  const totalInventoryValue = useMemo(
    () =>
      inventory.reduce(
        (sum, item) => sum + (Number(item.stock) || 0) * (Number(item.costPerUnit) || 0),
        0
      ),
    [inventory]
  );

  const filterOptions = ['All', 'Low Stock', ...CATEGORIES];

  return (
    <section className="page-section">
      <div className="page-head">
        <div>
          <h1 className="page-title">Inventory</h1>
          <p className="page-subtitle">
            {subTab === 'stock'
              ? `${inventory.length} items · Stock value `
              : `${products.length} sellable products with linked BOM`}
            {subTab === 'stock' && <strong className="num" style={{ color: 'var(--gold-bright)' }}>{formatBDT(totalInventoryValue)}</strong>}
          </p>
        </div>
        <div className="head-actions">
          {subTab === 'stock' ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={onAddInventory}>
              <Plus size={16} /> Add Item
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={onAddProduct}>
              <Plus size={16} /> Add Product
            </button>
          )}
        </div>
      </div>

      <div className="segmented" role="tablist" aria-label="Inventory sections">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'stock'}
          className={`segmented-btn ${subTab === 'stock' ? 'active' : ''}`}
          onClick={() => onSubTabChange('stock')}
        >
          <Package size={15} />
          Raw Stock ({inventory.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'products'}
          className={`segmented-btn ${subTab === 'products' ? 'active' : ''}`}
          onClick={() => onSubTabChange('products')}
        >
          <Layers size={15} />
          Products & BOM ({products.length})
        </button>
      </div>

      <div className="toolbar">
        <div className="search-wrap">
          <Search size={16} className="search-icon" />
          <input
            type="search"
            className="search-input"
            placeholder={
              subTab === 'stock'
                ? 'Search oils, bottles, boxes, grade...'
                : 'Search sellable products...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search inventory"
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

      {subTab === 'stock' ? (
        <>
          <div className="chip-strip" role="tablist" aria-label="Category filter">
            {filterOptions.map((cat) => {
              const count = categoryCounts[cat] || 0;
              if (cat !== 'All' && cat !== 'Low Stock' && count === 0 && selectedCategory !== cat) {
                return null;
              }
              return (
                <button
                  key={cat}
                  type="button"
                  className={`chip ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat === 'Low Stock' && <AlertTriangle size={12} />}
                  {cat}
                  <span className="chip-count num">{count}</span>
                </button>
              );
            })}
          </div>

          {filteredInventory.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <Package size={22} />
              </div>
              <div className="empty-title">No inventory items found</div>
              <div className="empty-desc">
                {inventory.length === 0
                  ? 'Add your oils, bottles, boxes, and packets to start tracking stock.'
                  : 'Try clearing your search or choosing another category.'}
              </div>
              {inventory.length === 0 && (
                <button type="button" className="btn btn-primary btn-sm" onClick={onAddInventory}>
                  <Plus size={15} /> Add First Item
                </button>
              )}
            </div>
          ) : (
            <div className="item-grid">
              {filteredInventory.map((item) => {
                const isOut = isItemOutOfStock(item);
                const isLow = isItemLowStock(item);
                const stockNum = Number(item.stock) || 0;
                const threshNum = Math.max(1, Number(item.threshold) || 1);
                const pct = Math.max(0, Math.min(100, Math.round((stockNum / (threshNum * 2.5)) * 100)));
                const itemValue = stockNum * (Number(item.costPerUnit) || 0);

                return (
                  <article
                    key={item.id}
                    className={`item-card ${isOut ? 'is-out' : isLow ? 'is-low' : ''}`}
                  >
                    <div className="item-card-top">
                      <div style={{ minWidth: 0 }}>
                        <h3 className="item-name">{item.name}</h3>
                        <div className="item-tags">
                          <span className="badge badge-neutral">{item.category}</span>
                          {item.grade && <span className="badge badge-gold">{item.grade}</span>}
                          {isOut ? (
                            <span className="badge badge-critical">Out of Stock</span>
                          ) : isLow ? (
                            <span className="badge badge-low">
                              <AlertTriangle size={11} /> Low Stock
                            </span>
                          ) : (
                            <span className="badge badge-ok">Healthy</span>
                          )}
                        </div>
                      </div>
                      <div className="stock-display">
                        <div className={`stock-qty num ${isOut ? 'out' : isLow ? 'low' : ''}`}>
                          {formatQty(stockNum)}
                          <span className="stock-unit">{item.unit}</span>
                        </div>
                        <div className="stock-thresh num">
                          Alert &le; {formatQty(item.threshold, item.unit)}
                        </div>
                      </div>
                    </div>

                    <div className="stock-meter" aria-hidden="true">
                      <div
                        className={`stock-meter-fill ${isOut ? 'out' : isLow ? 'low' : ''}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="item-meta-row">
                      <span>
                        Cost:{' '}
                        <strong className="num">
                          {formatBDT(item.costPerUnit, {
                            decimals: Number.isInteger(Number(item.costPerUnit)) ? 0 : 2,
                          })}
                        </strong>{' '}
                        / {item.unit}
                      </span>
                      <span>
                        Value: <strong className="num">{formatBDT(itemValue)}</strong>
                      </span>
                    </div>

                    {item.notes && (
                      <p style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{item.notes}</p>
                    )}

                    <div className="item-actions">
                      <button
                        type="button"
                        className="btn btn-gold-outline btn-xs"
                        onClick={() => onRestockInventory(item)}
                      >
                        <PackagePlus size={13} /> Restock
                      </button>
                      <span className="spacer" />
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 32, height: 32 }}
                        onClick={() => onEditInventory(item)}
                        aria-label={`Edit ${item.name}`}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 32, height: 32, color: '#ef8a8a' }}
                        onClick={() => onDeleteInventory(item)}
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : filteredProducts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Layers size={22} />
          </div>
          <div className="empty-title">No products in catalog</div>
          <div className="empty-desc">
            Create sellable products like “Irani Bakhur 30ml” and link oils, bottles, and boxes for automatic deduction.
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onAddProduct}>
            <Plus size={15} /> Create First Product
          </button>
        </div>
      ) : (
        <div className="item-grid">
          {filteredProducts.map((product) => {
            const unitCost = getEffectiveUnitCost(product, inventoryMap);
            const profit = product.sellingPrice - unitCost;
            const margin =
              product.sellingPrice > 0 ? Math.round((profit / product.sellingPrice) * 100) : 0;

            let maxBuild = Infinity;
            if (product.bom && product.bom.length > 0) {
              for (const line of product.bom) {
                const inv = inventoryMap.get(line.itemId);
                if (!inv || line.quantity <= 0) {
                  maxBuild = 0;
                  break;
                }
                const possible = Math.floor((Number(inv.stock) || 0) / Number(line.quantity));
                if (possible < maxBuild) maxBuild = possible;
              }
            } else {
              maxBuild = null;
            }

            return (
              <article key={product.id} className="item-card">
                <div className="item-card-top">
                  <div style={{ minWidth: 0 }}>
                    <h3 className="item-name">{product.name}</h3>
                    <div className="item-tags">
                      <span className="badge badge-neutral">
                        {product.costMode === 'manual' ? 'Manual Cost' : 'Auto BOM Cost'}
                      </span>
                      {maxBuild !== null && (
                        <span
                          className={`badge ${
                            maxBuild <= 0 ? 'badge-critical' : maxBuild <= 5 ? 'badge-low' : 'badge-ok'
                          }`}
                        >
                          Can make {maxBuild} pcs
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="badge badge-gold num">{margin}% margin</div>
                </div>

                <div className="price-strip">
                  <div className="price-cell">
                    <span className="price-cell-label">Sell Price</span>
                    <span className="price-cell-val num">{formatBDT(product.sellingPrice)}</span>
                  </div>
                  <div className="price-cell">
                    <span className="price-cell-label">Cost Price</span>
                    <span className="price-cell-val num">{formatBDT(unitCost)}</span>
                  </div>
                  <div className="price-cell">
                    <span className="price-cell-label">Unit Profit</span>
                    <span className="price-cell-val profit num">{formatBDT(profit)}</span>
                  </div>
                </div>

                {product.bom && product.bom.length > 0 ? (
                  <div className="bom-lines">
                    {product.bom.map((line, i) => {
                      const inv = inventoryMap.get(line.itemId);
                      return (
                        <div className="bom-line" key={i}>
                          <span className="bom-line-name">
                            {inv ? inv.name : 'Removed item'}
                          </span>
                          <span className="bom-line-qty num">
                            -{formatQty(line.quantity, inv?.unit || '')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    No linked inventory components.
                  </p>
                )}

                <div className="item-actions">
                  <button
                    type="button"
                    className="btn btn-gold-outline btn-xs"
                    onClick={() => onQuickOrderProduct(product)}
                  >
                    + Log Order
                  </button>
                  <span className="spacer" />
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32 }}
                    onClick={() => onEditProduct(product)}
                    aria-label={`Edit ${product.name}`}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32, color: '#ef8a8a' }}
                    onClick={() => onDeleteProduct(product)}
                    aria-label={`Delete ${product.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
