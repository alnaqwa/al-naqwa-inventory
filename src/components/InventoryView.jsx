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
  FlaskConical,
  Users,
  SlidersHorizontal,
  Download,
  PackageCheck,
  Gift,
} from 'lucide-react';
import {
  BASE_MIX_CATEGORIES,
  computeFormulaBreakdown,
  daysBetweenISO,
  estimateDaysLeftMap,
  expandProductBom,
  formatBDT,
  formatQty,
  getEffectiveUnitCost,
  getProductBaseVolumeMl,
  getTodayISO,
  isFragranceLiquidCategory,
  isItemLowStock,
  isItemOutOfStock,
  isOilCategory,
  isPerfumeCategory,
} from '../utils/constants';
import { t } from '../utils/i18n';
import { exportInventoryCSV } from '../utils/csv';
import { LabView } from './LabView';
import { SuppliersView } from './SuppliersView';

export function InventoryView({
  lang = 'en',
  meta,
  onUpdateMeta,
  inventory,
  products,
  orders,
  batches,
  adjustments,
  suppliers,
  subTab,
  labPrefillOilId,
  onSubTabChange,
  onMixOilInLab,
  onAddInventory,
  onEditInventory,
  onRestockInventory,
  onAdjustInventory,
  onDeleteInventory,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onBottleProduct,
  onQuickOrderProduct,
  onCreateBatch,
  onUpdateBatchStatus,
  onDeleteBatch,
  onCreateProductFromLab,
  onSaveSupplier,
  onDeleteSupplier,
}) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const today = getTodayISO();

  const activeBatchesByOil = useMemo(() => {
    const map = new Map();
    for (const b of batches) {
      if (b.status === 'Bottled') continue;
      if (b.oilId) {
        const list = map.get(b.oilId) || [];
        list.push(b);
        map.set(b.oilId, list);
      }
      if (Array.isArray(b.ingredients)) {
        for (const ing of b.ingredients) {
          if (ing.itemId && ing.itemId !== b.oilId) {
            const list = map.get(ing.itemId) || [];
            if (!list.some((x) => x.id === b.id)) list.push(b);
            map.set(ing.itemId, list);
          }
        }
      }
    }
    return map;
  }, [batches]);

  const inventoryMap = useMemo(() => new Map(inventory.map((i) => [i.id, i])), [inventory]);
  const productsMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const daysLeftMap = useMemo(() => estimateDaysLeftMap(inventory, orders), [inventory, orders]);

  const getItemGroup = (item) => {
    if (isOilCategory(item.category)) return 'Oils';
    if (isPerfumeCategory(item.category)) return 'Perfumes';
    if (BASE_MIX_CATEGORIES.includes(item.category)) return 'Bases & Mix';
    return 'Packaging';
  };

  const categoryCounts = useMemo(() => {
    const counts = { All: inventory.length, Oils: 0, Perfumes: 0, 'Bases & Mix': 0, Packaging: 0, 'Low Stock': 0 };
    for (const item of inventory) {
      const grp = getItemGroup(item);
      counts[grp] = (counts[grp] || 0) + 1;
      if (isItemLowStock(item)) counts['Low Stock'] += 1;
    }
    return counts;
  }, [inventory]);

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory
      .filter((item) => {
        if (selectedCategory === 'Low Stock' && !isItemLowStock(item)) return false;
        if (selectedCategory !== 'All' && selectedCategory !== 'Low Stock' && getItemGroup(item) !== selectedCategory) return false;
        if (q) {
          const hay = `${item.name} ${item.category} ${item.grade || ''} ${item.family || ''} ${item.notes || ''}`.toLowerCase();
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

  const groupedInventory = useMemo(() => {
    const order = [
      { key: 'Oils', label: 'Oils (Attar & Raw Oils)' },
      { key: 'Perfumes', label: 'Perfumes (EDP / Blends)' },
      { key: 'Bases & Mix', label: 'Other Things (IPM, Alcohol & Mix)' },
      { key: 'Packaging', label: 'Bottles, Boxes & Packaging' },
    ];
    return order
      .map((g) => ({ ...g, items: filteredInventory.filter((it) => getItemGroup(it) === g.key) }))
      .filter((g) => g.items.length > 0);
  }, [filteredInventory]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const hay = `${p.name} ${p.family || ''} ${p.topNotes || ''} ${p.middleNotes || ''} ${p.baseNotes || ''} ${p.gender || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [products, search]);

  const totalInventoryValue = useMemo(
    () => inventory.reduce((s, item) => s + (Number(item.stock) || 0) * (Number(item.costPerUnit) || 0), 0),
    [inventory]
  );

  const filterOptions = ['All', 'Oils', 'Perfumes', 'Bases & Mix', 'Packaging', 'Low Stock'];

  return (
    <section className="page-section">
      <div className="page-head">
        <div>
          <h1 className="page-title">{t(lang, 'inventory')}</h1>
          <p className="page-subtitle">
            {subTab === 'stock'
              ? `${inventory.length} items · Stock value `
              : subTab === 'products'
              ? `${products.length} products & gift bundles`
              : subTab === 'lab'
              ? 'Batch dilution calculator, maceration & adjustments'
              : 'Suppliers & contact book'}
            {subTab === 'stock' && <strong className="num" style={{ color: 'var(--gold-bright)' }}>{formatBDT(totalInventoryValue)}</strong>}
          </p>
        </div>
        <div className="head-actions">
          {subTab === 'stock' && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportInventoryCSV(inventory)}>
                <Download size={15} /> CSV
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={onAddInventory}>
                <Plus size={16} /> {t(lang, 'add_item')}
              </button>
            </>
          )}
          {subTab === 'products' && (
            <button type="button" className="btn btn-primary btn-sm" onClick={onAddProduct}>
              <Plus size={16} /> {t(lang, 'add_product')}
            </button>
          )}
        </div>
      </div>

      <div className="segmented-scroll">
        <div className="segmented" role="tablist">
          <button type="button" className={`segmented-btn ${subTab === 'stock' ? 'active' : ''}`} onClick={() => onSubTabChange('stock')}>
            <Package size={14} /> {t(lang, 'raw_stock')} ({inventory.length})
          </button>
          <button type="button" className={`segmented-btn ${subTab === 'products' ? 'active' : ''}`} onClick={() => onSubTabChange('products')}>
            <Layers size={14} /> {t(lang, 'products_bom')} ({products.length})
          </button>
          <button type="button" className={`segmented-btn ${subTab === 'lab' ? 'active' : ''}`} onClick={() => onSubTabChange('lab')}>
            <FlaskConical size={14} /> {t(lang, 'lab')} ({batches.length})
          </button>
          <button type="button" className={`segmented-btn ${subTab === 'suppliers' ? 'active' : ''}`} onClick={() => onSubTabChange('suppliers')}>
            <Users size={14} /> {t(lang, 'suppliers')} ({suppliers.length})
          </button>
        </div>
      </div>

      {(subTab === 'stock' || subTab === 'products') && (
        <div className="toolbar">
          <div className="search-wrap">
            <Search size={16} className="search-icon" />
            <input
              type="search"
              className="search-input"
              placeholder={
                subTab === 'stock'
                  ? 'Search oils, bottles, boxes, grade, scent family...'
                  : 'Search products or notes (oud, smoky, saffron)...'
              }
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
      )}

      {subTab === 'stock' && (
        <>
          <div className="chip-strip">
            {filterOptions.map((cat) => {
              const count = categoryCounts[cat] || 0;
              return (
                <button key={cat} type="button" className={`chip ${selectedCategory === cat ? 'active' : ''}`} onClick={() => setSelectedCategory(cat)}>
                  {cat === 'Low Stock' && <AlertTriangle size={12} />}
                  {cat} <span className="chip-count num">{count}</span>
                </button>
              );
            })}
          </div>

          {filteredInventory.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon"><Package size={22} /></div>
              <div className="empty-title">No inventory items found</div>
              <div className="empty-desc">Add oils, perfumes, bases (IPM/alcohol), bottles, or boxes to track stock and alerts.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              {groupedInventory.map((group) => (
                <div key={group.key}>
                  {selectedCategory === 'All' && (
                    <div className="inv-group-heading">
                      <span>{group.label}</span>
                      <span className="chip-count num">{group.items.length}</span>
                    </div>
                  )}
                  <div className="item-grid">
                    {group.items.map((item) => {
                      const isOut = isItemOutOfStock(item);
                      const isLow = isItemLowStock(item);
                      const stockNum = Number(item.stock) || 0;
                      const threshNum = Math.max(1, Number(item.threshold) || 1);
                      const pct = Math.max(0, Math.min(100, Math.round((stockNum / (threshNum * 2.5)) * 100)));
                      const itemValue = stockNum * (Number(item.costPerUnit) || 0);
                      const daysLeft = daysLeftMap.get(item.id);
                      const isLiquid = isFragranceLiquidCategory(item.category);
                      const hasRatio = isLiquid && item.formula?.oilPct > 0 && item.formula.oilPct < 100;
                      const rawShare = hasRatio ? Math.round((stockNum * item.formula.oilPct) / 100 * 100) / 100 : null;
                      const otherShare = hasRatio ? Math.round((stockNum - rawShare) * 100) / 100 : null;

                      return (
                        <article key={item.id} className={`item-card ${isOut ? 'is-out' : isLow ? 'is-low' : ''}`}>
                          <div className="item-card-top">
                            <div style={{ minWidth: 0 }}>
                              <h3 className="item-name">{item.name}</h3>
                              <div className="item-tags">
                                <span className={`badge ${isPerfumeCategory(item.category) ? 'badge-blue' : isOilCategory(item.category) ? 'badge-gold' : 'badge-neutral'}`}>
                                  {item.category}
                                </span>
                                {item.grade && <span className="badge badge-neutral">{item.grade}</span>}
                                {isOut ? (
                                  <span className="badge badge-critical">Out of Stock</span>
                                ) : isLow ? (
                                  <span className="badge badge-low"><AlertTriangle size={11} /> Low</span>
                                ) : (
                                  <span className="badge badge-ok">Healthy</span>
                                )}
                                {daysLeft !== null && (
                                  <span className={`badge num ${daysLeft <= 10 ? 'badge-low' : 'badge-neutral'}`}>
                                    ~{daysLeft}d left
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="stock-display">
                              <div className={`stock-qty num ${isOut ? 'out' : isLow ? 'low' : ''}`}>
                                {formatQty(stockNum)}<span className="stock-unit">{item.unit}</span>
                              </div>
                              <div className="stock-thresh num">Alert &le; {formatQty(item.threshold, item.unit)}</div>
                            </div>
                          </div>

                          <div className="stock-meter"><div className={`stock-meter-fill ${isOut ? 'out' : isLow ? 'low' : ''}`} style={{ width: `${pct}%` }} /></div>

                          <div className="item-meta-row">
                            <span>Cost: <strong className="num">{formatBDT(item.costPerUnit, { decimals: Number.isInteger(Number(item.costPerUnit)) ? 0 : 2 })}</strong> / {item.unit}</span>
                            <span>Value: <strong className="num">{formatBDT(itemValue)}</strong></span>
                          </div>

                          {hasRatio && (
                            <div className="formula-mini-pill">
                              <span>
                                Ratio: <strong>{item.formula.oilPct}% oil / {100 - item.formula.oilPct}% other</strong>
                              </span>
                              <span className="num" style={{ color: 'var(--text-secondary)' }}>
                                {formatQty(rawShare, 'ml')} raw + {formatQty(otherShare, 'ml')} other
                              </span>
                            </div>
                          )}

                          {isLiquid && isLow && (
                            <div style={{ fontSize: 11.5, color: 'var(--gold-bright)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <FlaskConical size={12} />
                              {(activeBatchesByOil.get(item.id) || []).length > 0 ? (
                                <span>
                                  Under maceration:{' '}
                                  <strong>{activeBatchesByOil.get(item.id)[0].name}</strong>{' '}
                                  ({(() => {
                                    const b = activeBatchesByOil.get(item.id)[0];
                                    const dl = daysBetweenISO(today, b.readyDate);
                                    return b.status === 'Ready' || dl <= 0 ? 'Ready!' : `${dl}d left`;
                                  })()})
                                </span>
                              ) : (
                                <span>Recommended: Mix a maceration batch in Lab</span>
                              )}
                            </div>
                          )}

                          <div className="item-actions">
                            <button type="button" className="btn btn-gold-outline btn-xs" onClick={() => onRestockInventory(item)}>
                              <PackagePlus size={13} /> {t(lang, 'restock')}
                            </button>
                            {isLiquid && isLow && onMixOilInLab && (
                              <button type="button" className="btn btn-emerald btn-xs" onClick={() => onMixOilInLab(item.id)}>
                                <FlaskConical size={12} /> Macerate
                              </button>
                            )}
                            <button type="button" className="btn btn-secondary btn-xs" onClick={() => onAdjustInventory(item)}>
                              <SlidersHorizontal size={12} /> {t(lang, 'adjust')}
                            </button>
                            <span className="spacer" />
                            <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => onEditInventory(item)} aria-label="Edit item">
                              <Pencil size={13} />
                            </button>
                            <button type="button" className="icon-btn" style={{ width: 30, height: 30, color: '#ef8a8a' }} onClick={() => onDeleteInventory(item)} aria-label="Delete item">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {subTab === 'products' && (
        filteredProducts.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Layers size={22} /></div>
            <div className="empty-title">No products found</div>
            <div className="empty-desc">Create sellable perfumes, attars, or multi-product gift bundles.</div>
          </div>
        ) : (
          <div className="item-grid">
            {filteredProducts.map((product) => {
              const unitCost = getEffectiveUnitCost(product, inventoryMap, productsMap);
              const profit = product.sellingPrice - unitCost;
              const margin = product.sellingPrice > 0 ? Math.round((profit / product.sellingPrice) * 100) : 0;
              const flat = expandProductBom(product, productsMap, 1, 0, { inventoryMap });
              const baseVol = getProductBaseVolumeMl(product, inventoryMap);
              const formulaInfo = product.formula?.enabled
                ? computeFormulaBreakdown(product.formula, baseVol || 30, inventoryMap)
                : null;

              let maxBuild = flat.size > 0 ? Infinity : null;
              if (maxBuild !== null) {
                for (const [itemId, q] of flat.entries()) {
                  const inv = inventoryMap.get(itemId);
                  if (!inv || q <= 0) { maxBuild = 0; break; }
                  maxBuild = Math.min(maxBuild, Math.floor((Number(inv.stock) || 0) / q));
                }
              }

              return (
                <article key={product.id} className="item-card">
                  <div className="item-card-top">
                    <div style={{ minWidth: 0 }}>
                      <h3 className="item-name" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {product.type === 'bundle' && <Gift size={14} style={{ color: 'var(--gold)' }} />}
                        {product.name}
                      </h3>
                      <div className="item-tags">
                        {product.type === 'bundle' && <span className="badge badge-gold">Bundle</span>}
                        {product.productKind === 'attar' && <span className="badge badge-gold">Attar</span>}
                        {product.productKind === 'perfume' && <span className="badge badge-blue">Perfume</span>}
                        {product.family && <span className="badge badge-neutral">{product.family}</span>}
                        {Number(product.readyStock) > 0 && (
                          <span className="badge badge-blue num">{product.readyStock} ready</span>
                        )}
                        {maxBuild !== null && (
                          <span className={`badge num ${maxBuild <= 0 ? 'badge-critical' : maxBuild <= 5 ? 'badge-low' : 'badge-ok'}`}>
                            Can make {maxBuild}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="badge badge-gold num">{margin}%</span>
                  </div>

                  <div className="price-strip">
                    <div className="price-cell">
                      <span className="price-cell-label">Price</span>
                      <span className="price-cell-val num">{formatBDT(product.sellingPrice)}</span>
                    </div>
                    <div className="price-cell">
                      <span className="price-cell-label">Cost</span>
                      <span className="price-cell-val num">{formatBDT(unitCost)}</span>
                    </div>
                    <div className="price-cell">
                      <span className="price-cell-label">Profit</span>
                      <span className="price-cell-val profit num">{formatBDT(profit)}</span>
                    </div>
                  </div>

                  {formulaInfo && (
                    <div className="formula-mini-pill">
                      <span>
                        <strong>{formulaInfo.oilPct}% oil</strong> / {formulaInfo.otherTotalPct}% other
                      </span>
                      <span className="num" style={{ color: 'var(--gold-bright)' }}>
                        {formatBDT(formulaInfo.liquidCostPerMl, { decimals: 2 })}/ml
                      </span>
                    </div>
                  )}

                  {(product.topNotes || product.middleNotes || product.baseNotes) && (
                    <div className="notes-box">
                      {product.topNotes && <div><strong>Top:</strong> {product.topNotes}</div>}
                      {product.middleNotes && <div><strong>Heart:</strong> {product.middleNotes}</div>}
                      {product.baseNotes && <div><strong>Base:</strong> {product.baseNotes}</div>}
                    </div>
                  )}

                  {flat.size > 0 && (
                    <div className="bom-lines">
                      {Array.from(flat.entries()).slice(0, 5).map(([itemId, qty]) => {
                        const inv = inventoryMap.get(itemId);
                        return (
                          <div className="bom-line" key={itemId}>
                            <span className="bom-line-name">{inv ? inv.name : 'Removed item'}</span>
                            <span className="bom-line-qty num">-{formatQty(qty, inv?.unit || '')}</span>
                          </div>
                        );
                      })}
                      {flat.size > 5 && <div className="field-hint">+{flat.size - 5} more items</div>}
                    </div>
                  )}

                  <div className="item-actions">
                    <button type="button" className="btn btn-gold-outline btn-xs" onClick={() => onQuickOrderProduct(product)}>
                      + Order
                    </button>
                    {flat.size > 0 && (
                      <button type="button" className="btn btn-secondary btn-xs" onClick={() => onBottleProduct(product)}>
                        <PackageCheck size={12} /> Bottle
                      </button>
                    )}
                    <span className="spacer" />
                    <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => onEditProduct(product)} aria-label="Edit product">
                      <Pencil size={13} />
                    </button>
                    <button type="button" className="icon-btn" style={{ width: 30, height: 30, color: '#ef8a8a' }} onClick={() => onDeleteProduct(product)} aria-label="Delete product">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {subTab === 'lab' && (
        <LabView
          key={labPrefillOilId || 'lab-default'}
          inventory={inventory}
          batches={batches}
          adjustments={adjustments}
          meta={meta}
          prefillOilId={labPrefillOilId}
          onUpdateMeta={onUpdateMeta}
          onCreateBatch={onCreateBatch}
          onUpdateBatchStatus={onUpdateBatchStatus}
          onDeleteBatch={onDeleteBatch}
          onCreateProductFromLab={onCreateProductFromLab}
        />
      )}

      {subTab === 'suppliers' && (
        <SuppliersView
          suppliers={suppliers}
          inventory={inventory}
          onSaveSupplier={onSaveSupplier}
          onDeleteSupplier={onDeleteSupplier}
        />
      )}
    </section>
  );
}
