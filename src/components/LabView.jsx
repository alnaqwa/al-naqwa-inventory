import { useMemo, useState } from 'react';
import { FlaskConical, Clock, CheckCircle2, AlertTriangle, History, Trash2 } from 'lucide-react';
import {
  addDaysISO,
  daysBetweenISO,
  formatDateShort,
  formatQty,
  getTodayISO,
  round2,
} from '../utils/constants';

export function LabView({
  inventory,
  batches,
  adjustments,
  onCreateBatch,
  onUpdateBatchStatus,
  onDeleteBatch,
}) {
  const oils = useMemo(
    () => inventory.filter((i) => i.category === 'Fragrance Oils'),
    [inventory]
  );
  const ipmItem = useMemo(
    () => inventory.find((i) => i.category === 'IPM') || null,
    [inventory]
  );
  const alcoholItem = useMemo(
    () => inventory.find((i) => i.category === "Perfumer's Alcohol") || null,
    [inventory]
  );

  const [batchName, setBatchName] = useState('');
  const [oilId, setOilId] = useState(oils[0]?.id || '');
  const [bottleSize, setBottleSize] = useState('30');
  const [bottleCount, setBottleCount] = useState('10');
  const [oilPct, setOilPct] = useState('30');
  const [ipmPct, setIpmPct] = useState('10');
  const [restDays, setRestDays] = useState('21');
  const [deductNow, setDeductNow] = useState(true);

  const selectedOil = oils.find((o) => o.id === oilId) || oils[0] || null;
  const totalVol = round2((Number(bottleSize) || 0) * (Number(bottleCount) || 0));
  const oilP = Math.max(0, Math.min(100, Number(oilPct) || 0));
  const ipmP = Math.max(0, Math.min(100 - oilP, Number(ipmPct) || 0));
  const alcP = round2(Math.max(0, 100 - oilP - ipmP));

  const oilNeeded = round2((totalVol * oilP) / 100);
  const ipmNeeded = round2((totalVol * ipmP) / 100);
  const alcNeeded = round2((totalVol * alcP) / 100);

  const oilShort = selectedOil && oilNeeded > (Number(selectedOil.stock) || 0);
  const ipmShort = ipmNeeded > 0 && (!ipmItem || ipmNeeded > (Number(ipmItem.stock) || 0));
  const alcShort = alcNeeded > 0 && (!alcoholItem || alcNeeded > (Number(alcoholItem.stock) || 0));
  const hasShortage = deductNow && (oilShort || ipmShort || alcShort);

  const handleMix = (e) => {
    e.preventDefault();
    if (!selectedOil || totalVol <= 0 || hasShortage) return;
    const today = getTodayISO();
    const rd = Math.max(0, Math.round(Number(restDays) || 0));
    onCreateBatch(
      {
        name: batchName.trim() || `${selectedOil.name} ${oilP}% (${bottleSize}ml ×${bottleCount})`,
        oilId: selectedOil.id,
        oilName: selectedOil.name,
        bottleSize: Number(bottleSize),
        bottleCount: Number(bottleCount),
        oilPct: oilP,
        ipmPct: ipmP,
        alcoholPct: alcP,
        oilUsed: oilNeeded,
        ipmUsed: ipmNeeded,
        alcoholUsed: alcNeeded,
        mixDate: today,
        restDays: rd,
        readyDate: addDaysISO(today, rd),
        status: rd === 0 ? 'Ready' : 'Macerating',
      },
      deductNow
        ? [
            { itemId: selectedOil.id, quantity: oilNeeded },
            ...(ipmItem && ipmNeeded > 0 ? [{ itemId: ipmItem.id, quantity: ipmNeeded }] : []),
            ...(alcoholItem && alcNeeded > 0 ? [{ itemId: alcoholItem.id, quantity: alcNeeded }] : []),
          ]
        : []
    );
    setBatchName('');
  };

  const today = getTodayISO();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Dilution & Batch Mixing Calculator */}
      <div className="surface-card">
        <div className="card-header">
          <h2 className="card-title">
            <FlaskConical size={16} style={{ color: 'var(--gold)' }} />
            Batch Mixing & Dilution Calculator
          </h2>
          <span className="badge badge-gold num">Total: {formatQty(totalVol, 'ml')}</span>
        </div>

        <form className="form-stack" onSubmit={handleMix}>
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="lab-oil">Fragrance Oil</label>
              <select id="lab-oil" value={selectedOil?.id || ''} onChange={(e) => setOilId(e.target.value)}>
                {oils.length === 0 && <option value="">Add a Fragrance Oil first</option>}
                {oils.map((o) => (
                  <option key={o.id} value={o.id}>{o.name} ({formatQty(o.stock, o.unit)})</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="lab-name">Batch Label <span className="field-hint">optional</span></label>
              <input id="lab-name" className="input" placeholder="e.g. Eid Batch #15" value={batchName} onChange={(e) => setBatchName(e.target.value)} />
            </div>
          </div>

          <div className="form-grid-3">
            <div className="field">
              <label className="field-label" htmlFor="lab-size">Bottle Size (ml)</label>
              <input id="lab-size" className="input num" type="number" min="1" step="any" value={bottleSize} onChange={(e) => setBottleSize(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="lab-count">Bottles</label>
              <input id="lab-count" className="input num" type="number" min="1" step="1" value={bottleCount} onChange={(e) => setBottleCount(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="lab-rest">Macerate (days)</label>
              <input id="lab-rest" className="input num" type="number" min="0" step="1" value={restDays} onChange={(e) => setRestDays(e.target.value)} />
            </div>
          </div>

          <div className="quick-add-row">
            <span className="field-hint" style={{ alignSelf: 'center', marginRight: 4 }}>Presets:</span>
            <button type="button" className="chip" onClick={() => { setOilPct('30'); setIpmPct('10'); }}>Extrait 30/10/60</button>
            <button type="button" className="chip" onClick={() => { setOilPct('25'); setIpmPct('5'); }}>EDP 25/5/70</button>
            <button type="button" className="chip" onClick={() => { setOilPct('20'); setIpmPct('5'); }}>Classic 20/5/75</button>
            <button type="button" className="chip" onClick={() => { setOilPct('100'); setIpmPct('0'); }}>Pure Oil 100%</button>
          </div>

          <div className="form-grid-3">
            <div className="field">
              <label className="field-label" htmlFor="lab-oil-p">Oil %</label>
              <input id="lab-oil-p" className="input num" type="number" min="0" max="100" value={oilPct} onChange={(e) => setOilPct(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="lab-ipm-p">IPM %</label>
              <input id="lab-ipm-p" className="input num" type="number" min="0" max="100" value={ipmPct} onChange={(e) => setIpmPct(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label">Alcohol %</label>
              <input className="input num" value={`${alcP}%`} readOnly style={{ opacity: 0.75 }} />
            </div>
          </div>

          <div className="bom-lines">
            <div className="bom-line">
              <span className="bom-line-name">{selectedOil?.name || 'Oil'} ({oilP}%)</span>
              <span className="num" style={{ fontWeight: 600, color: oilShort ? '#f08989' : 'var(--gold-bright)' }}>
                {formatQty(oilNeeded, 'ml')} {selectedOil ? `/ ${formatQty(selectedOil.stock, 'ml')}` : ''}
              </span>
            </div>
            {ipmNeeded > 0 && (
              <div className="bom-line">
                <span className="bom-line-name">IPM ({ipmP}%)</span>
                <span className="num" style={{ fontWeight: 600, color: ipmShort ? '#f08989' : '#79cc9d' }}>
                  {formatQty(ipmNeeded, 'ml')} {ipmItem ? `/ ${formatQty(ipmItem.stock, 'ml')}` : '(not in stock)'}
                </span>
              </div>
            )}
            {alcNeeded > 0 && (
              <div className="bom-line">
                <span className="bom-line-name">Perfumer&apos;s Alcohol ({alcP}%)</span>
                <span className="num" style={{ fontWeight: 600, color: alcShort ? '#f08989' : '#79cc9d' }}>
                  {formatQty(alcNeeded, 'ml')} {alcoholItem ? `/ ${formatQty(alcoholItem.stock, 'ml')}` : '(not in stock)'}
                </span>
              </div>
            )}
          </div>

          {hasShortage && (
            <div className="callout callout-error">
              <AlertTriangle size={15} />
              <span>Insufficient raw stock to mix & deduct this batch right now.</span>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={deductNow}
                onChange={(e) => setDeductNow(e.target.checked)}
                style={{ appearance: 'auto', WebkitAppearance: 'auto', width: 16, height: 16 }}
              />
              Auto-deduct oil, IPM & alcohol from inventory
            </label>
            <button type="submit" className="btn btn-primary btn-sm" disabled={!selectedOil || totalVol <= 0 || hasShortage}>
              <FlaskConical size={15} /> Start Maceration Batch
            </button>
          </div>
        </form>
      </div>

      {/* Maceration / Maturation Batches */}
      <div className="surface-card" style={{ marginTop: 0 }}>
        <div className="card-header">
          <h2 className="card-title">
            <Clock size={16} style={{ color: 'var(--gold)' }} />
            Maceration / Maturation Tracker ({batches.length})
          </h2>
        </div>

        {batches.length === 0 ? (
          <p className="card-meta">No batches logged yet. Use the calculator above to start tracking maceration.</p>
        ) : (
          <div className="shortage-list">
            {[...batches]
              .sort((a, b) => (b.mixDate || '').localeCompare(a.mixDate || ''))
              .map((b) => {
                const daysLeft = daysBetweenISO(today, b.readyDate);
                const isReady = b.status === 'Ready' || (b.status === 'Macerating' && daysLeft <= 0);
                return (
                  <div className="shortage-row" key={b.id} style={{ flexWrap: 'wrap' }}>
                    <div className="shortage-info" style={{ minWidth: 180 }}>
                      <div className="shortage-name">
                        <span>{b.name}</span>
                        {b.status === 'Bottled' ? (
                          <span className="badge badge-neutral">Bottled</span>
                        ) : isReady ? (
                          <span className="badge badge-ok">
                            <CheckCircle2 size={11} /> Ready to Bottle!
                          </span>
                        ) : (
                          <span className="badge badge-low num">{daysLeft}d left</span>
                        )}
                      </div>
                      <div className="shortage-detail num">
                        {b.oilPct}% oil · {b.oilUsed}ml {b.oilName} · Mixed {formatDateShort(b.mixDate)} → Ready {formatDateShort(b.readyDate)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      {b.status !== 'Bottled' && (
                        <button
                          type="button"
                          className="btn btn-emerald btn-xs"
                          onClick={() => onUpdateBatchStatus(b.id, 'Bottled')}
                        >
                          Mark Bottled
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 30, height: 30, color: '#ef8a8a' }}
                        onClick={() => onDeleteBatch(b.id)}
                        aria-label="Delete batch"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Stock Adjustment Log */}
      <div className="surface-card" style={{ marginTop: 0 }}>
        <div className="card-header">
          <h2 className="card-title">
            <History size={16} style={{ color: 'var(--gold)' }} />
            Sample / Waste / Adjustment Log ({adjustments.length})
          </h2>
        </div>
        {adjustments.length === 0 ? (
          <p className="card-meta">Use the “Adjust” button on any raw stock card to record testers, spillage, or damaged items.</p>
        ) : (
          <div className="shortage-list">
            {[...adjustments].reverse().slice(0, 15).map((adj) => (
              <div className="shortage-row" key={adj.id}>
                <div className="shortage-info">
                  <div className="shortage-name">
                    <span>{adj.itemName}</span>
                    <span className="badge badge-neutral">{adj.reason}</span>
                  </div>
                  <div className="shortage-detail">
                    {formatDateShort(adj.date)}{adj.note ? ` · ${adj.note}` : ''}
                  </div>
                </div>
                <span className="num" style={{ fontWeight: 700, color: adj.delta < 0 ? '#f08989' : '#79cc9d' }}>
                  {adj.delta > 0 ? '+' : ''}{formatQty(adj.delta, adj.unit)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
