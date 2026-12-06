'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, RefreshCw, Search } from 'lucide-react';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

const MODULES = [
  { value: 'ALL', label: 'All modules' },
  { value: 'GOVERNANCE', label: 'Governance and access' },
  { value: 'VENDOR_MANAGEMENT', label: 'Suppliers' },
  { value: 'WAREHOUSE_OPERATIONS', label: 'Warehouse and stock' },
  { value: 'MASTER_DATA_MDM', label: 'Master data' },
];

const human = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

function actionVariant(action: string): BadgeVariant {
  if (/FAIL|BLOCK|REJECT|SUSPEND|DELETE/.test(action)) return 'danger';
  if (/ROLE|MFA|PASSWORD/.test(action)) return 'warning';
  if (/LOGIN/.test(action)) return 'purple';
  return 'neutral';
}

function prettyPayload(raw: unknown): string {
  try {
    return JSON.stringify(typeof raw === 'string' ? JSON.parse(raw) : raw || {}, null, 2);
  } catch {
    return String(raw || '{}');
  }
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selected, setSelected] = useState<any | null>(null);
  const seq = useRef(0);

  /** Server-side search over the full history. `before` loads the next (older) page. */
  const fetchLogs = useCallback(async (opts: { before?: string } = {}) => {
    const mine = ++seq.current;
    opts.before ? setLoadingMore(true) : setLoading(true);
    setError('');
    const qs = new URLSearchParams();
    if (searchQuery.trim()) qs.set('q', searchQuery.trim());
    if (moduleFilter !== 'ALL') qs.set('module', moduleFilter);
    if (opts.before) qs.set('before', opts.before);
    try {
      const res = await fetch(`/api/audit?${qs}`);
      const data = await res.json().catch(() => ({}));
      if (mine !== seq.current) return; // a newer search replaced this one
      if (!res.ok) throw new Error(data.error || 'Audit logs could not be loaded.');
      setLogs((prev) => (opts.before ? [...prev, ...data.logs] : data.logs));
      setNextBefore(data.nextBefore || null);
    } catch (e: any) {
      if (mine === seq.current) setError(e.message || 'Audit logs could not be loaded.');
    } finally {
      if (mine === seq.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [searchQuery, moduleFilter]);

  // Debounced so typing doesn't fire a request per key.
  useEffect(() => {
    const t = setTimeout(() => fetchLogs(), searchQuery ? 300 : 0);
    return () => clearTimeout(t);
  }, [fetchLogs, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Audit logs</h1>
          <p className="mt-1 text-sm text-slate-600">Sign-ins, account changes and data edits across the console, newest first.</p>
        </div>
        <Button variant="outline" onClick={() => fetchLogs()} disabled={loading} leftIcon={<RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />}>
          Refresh
        </Button>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--lqa-line)] bg-white p-3 md:flex-row md:items-center">
        <label className="relative flex flex-1 items-center">
          <span className="sr-only">Search audit logs</span>
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            placeholder="Search by action, user, record or details"
            maxLength={100}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <span className="shrink-0">Module</span>
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
          >
            {MODULES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </label>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">{error}</div>
      )}

      {loading ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading audit logs">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />)}
        </div>
      ) : logs.length === 0 ? (
        error ? null : <div className="rounded-2xl border border-[var(--lqa-line)] bg-white px-6 py-16 text-center">
          <FileText className="mx-auto mb-3 h-8 w-8 text-slate-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">No events match these filters.</p>
          <p className="mt-1 text-sm text-slate-500">Try a different search or module.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--lqa-line)] bg-white">
          <div className="lqa-scroll overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="border-b border-[var(--lqa-line)] bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">When</th>
                  <th scope="col" className="px-4 py-3">Event</th>
                  <th scope="col" className="px-4 py-3">Module</th>
                  <th scope="col" className="px-4 py-3">By</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Details</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-600">
                      {new Date(log.timestamp).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3"><Badge variant={actionVariant(log.action)}>{human(log.action)}</Badge></td>
                    <td className="px-4 py-3 text-slate-700">{human(log.module)}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{log.user?.fullName || log.user?.email || 'System'}</div>
                      {log.role && <div className="text-xs text-slate-500">{human(log.role)}</div>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setSelected(log)}
                        className="min-h-[36px] rounded-lg px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--lqa-line)] px-4 py-3 text-sm text-slate-600">
            <span>{logs.length} event{logs.length === 1 ? '' : 's'} shown</span>
            {nextBefore && (
              <Button variant="outline" size="sm" isLoading={loadingMore} onClick={() => fetchLogs({ before: nextBefore })}>
                Load older events
              </Button>
            )}
          </div>
        </div>
      )}

      <Modal
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title="Event details"
        subtitle={selected ? `${human(selected.action)} · ${new Date(selected.timestamp).toLocaleString('en-AU')}` : undefined}
        maxWidth="lg"
      >
        {selected && (
          <pre className="lqa-scroll max-h-96 overflow-auto rounded-xl bg-ink p-4 font-mono text-xs leading-5 text-signal-200">
            {prettyPayload(selected.payloadJson)}
          </pre>
        )}
      </Modal>
    </div>
  );
}
