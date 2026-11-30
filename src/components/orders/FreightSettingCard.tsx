'use client';

import { useEffect, useState } from 'react';
import { Truck } from 'lucide-react';

interface Freight { amountExGst: number; waiveNextOrder: boolean }

// Owner control for the flat per-order freight, plus a one-order waiver for customers who
// email about the freight cost. The waiver switches itself off once the next order is paid.
export default function FreightSettingCard() {
  const [freight, setFreight] = useState<Freight | null>(null);
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/admin/freight').then((r) => (r.ok ? r.json() : null)).then((f: Freight | null) => {
      if (f) { setFreight(f); setAmount(f.amountExGst.toFixed(2)); }
    });
  }, []);

  const save = async (patch: Partial<Freight>) => {
    setSaving(true);
    setError('');
    const res = await fetch('/api/admin/freight', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) { setFreight(data); setAmount(data.amountExGst.toFixed(2)); } else setError(data.error || 'Could not save.');
    setSaving(false);
  };

  if (!freight) return null;
  const amountChanged = Number(amount) !== freight.amountExGst;

  return (
    <div className="bg-white rounded-2xl border p-4 flex flex-col md:flex-row md:items-center gap-4" style={{ borderColor: '#e2e8f0' }}>
      <div className="flex items-center gap-2 shrink-0">
        <Truck className="w-4 h-4" style={{ color: '#4C3AE3' }} />
        <span className="text-sm font-bold" style={{ color: '#0f172a' }}>Freight</span>
      </div>

      <label className="flex items-center gap-2 text-xs font-semibold" style={{ color: '#475569' }}>
        AUD
        <input
          type="number" min="0" step="0.01" value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-24 px-2 py-1.5 rounded-lg border text-sm font-mono" style={{ borderColor: '#e2e8f0', color: '#0f172a' }}
        />
        ex GST per order
      </label>
      {amountChanged && (
        <button onClick={() => save({ amountExGst: Number(amount) })} disabled={saving}
          className="px-3 py-1.5 rounded-lg bg-[#4C3AE3] text-white text-xs font-semibold disabled:opacity-60" style={{ color: '#ffffff' }}>
          Save
        </button>
      )}

      <label className="flex items-center gap-2 text-xs font-semibold md:ml-auto cursor-pointer" style={{ color: '#475569' }}>
        <input type="checkbox" checked={freight.waiveNextOrder} disabled={saving}
          onChange={(e) => save({ waiveNextOrder: e.target.checked })} className="w-4 h-4 accent-[#4C3AE3]" />
        No freight on the next order only
      </label>
      {freight.waiveNextOrder && (
        <span className="text-[11px] font-semibold px-2 py-1 rounded-full bg-amber-100 text-amber-700">
          On — switches back after the next paid order
        </span>
      )}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
