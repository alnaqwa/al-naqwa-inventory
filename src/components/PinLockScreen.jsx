import { useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { hashPIN } from '../utils/constants';
import { t } from '../utils/i18n';

export function PinLockScreen({ expectedHash, lang = 'en', onUnlock }) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);

  const pressDigit = async (d) => {
    if (digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);
    setError(false);
    if (next.length === 4) {
      const h = await hashPIN(next);
      if (h === expectedHash) {
        onUnlock();
      } else {
        setError(true);
        setTimeout(() => {
          setDigits('');
          setError(false);
        }, 500);
      }
    }
  };

  return (
    <div className="pin-screen">
      <img
        src="./icons/icon-192.png?v=2"
        alt="Arcanum of Al Naqwa Fragrances"
        style={{ width: 76, height: 76, borderRadius: 20, border: '1px solid rgba(201,169,98,0.4)' }}
      />
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, color: 'var(--text-primary)' }}>
          Arcanum of Al Naqwa Fragrances
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: 12.5, color: error ? '#f08989' : 'var(--gold)' }}>
          <Lock size={13} /> {error ? t(lang, 'pin_wrong') : t(lang, 'pin_lock_title')}
        </div>
      </div>

      <div className="pin-dots">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`pin-dot ${digits.length > i ? 'filled' : ''} ${error ? 'error' : ''}`} />
        ))}
      </div>

      <div className="pin-pad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" className="pin-key num" onClick={() => pressDigit(d)}>{d}</button>
        ))}
        <span />
        <button type="button" className="pin-key num" onClick={() => pressDigit('0')}>0</button>
        <button type="button" className="pin-key" onClick={() => setDigits((p) => p.slice(0, -1))} aria-label="Backspace">
          <Delete size={20} />
        </button>
      </div>
    </div>
  );
}
