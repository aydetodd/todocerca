import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FileText, LockKeyhole, LockKeyholeOpen, Download, Save } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { addressTrafficLight, concentratedStatement, money, printDate, recentCalendarMonths, type Address, type DocumentSource } from '../../../supabase/functions/_shared/qardConcentrado';
import { describeCertificateLevel, WARNING_30X30, willTrigger30x30, type AddressRecord } from '../../../supabase/functions/_shared/addressCertificate';
import AddressSemaforo from './AddressSemaforo';

type Selection = { number: string; token?: string | null };
type Context = { addresses: Map<string, AddressRecord>; loading: boolean; error: boolean; open: (s: Selection) => void; reload: () => Promise<void> };
const DocumentContext = createContext<Context | null>(null);
export function useQardAddresses() { return useContext(DocumentContext); }
type Fields = Pick<Address, 'calle' | 'numero' | 'colonia' | 'cp' | 'municipio' | 'estado'>;
const empty: Fields = { calle: '', numero: '', colonia: '', cp: '', municipio: '', estado: '' };
const fields: { key: keyof Fields; label: string }[] = [{ key: 'calle', label: 'Calle' }, { key: 'numero', label: 'Número exterior / interior' }, { key: 'colonia', label: 'Colonia' }, { key: 'cp', label: 'Código postal' }, { key: 'municipio', label: 'Municipio' }, { key: 'estado', label: 'Estado' }];
const formatCard = (n?: string) => (n ? n.replace(/(\d{4})(?=\d)/g, '$1 ') : '');
const SUPABASE_BASE = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) || 'https://kijwxiumskwztbjahuhv.supabase.co';
const SUPABASE_KEY = (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) || '';

export function QardDocumentProvider({ userId, children }: { userId?: string; children: ReactNode }) {
  const [addresses, setAddresses] = useState<Map<string, AddressRecord>>(new Map());
  const [loading, setLoading] = useState(true), [error, setError] = useState(false);
  const [selected, setSelected] = useState<Selection | null>(null);
  const monthOptions = useMemo(() => recentCalendarMonths(), []);
  const [form, setForm] = useState<Fields>(empty), [month, setMonth] = useState(() => monthOptions[0]?.value ?? '');
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const [confirm30x30, setConfirm30x30] = useState(false);
  const [source, setSource] = useState<DocumentSource | null>(null);
  const [statementLoading, setStatementLoading] = useState(false);
  const [statementError, setStatementError] = useState('');
  const currentUser = useRef(userId); currentUser.current = userId;
  const loadSeq = useRef(0);
  const reload = useCallback(async () => {
    if (!userId) { setLoading(false); setError(true); return; }
    const { data, error } = await supabase.from('qard_domicilios').select('*').eq('owner_id', userId);
    if (currentUser.current !== userId) return;
    setError(!!error); setLoading(false);
    if (!error) setAddresses(new Map((data ?? []).map(row => [row.qard_number, row as AddressRecord])));
  }, [userId]);
  useEffect(() => { setSelected(null); setAddresses(new Map()); setLoading(true); void reload(); }, [reload]);
  useEffect(() => {
    if (!userId) return;
    const channel = supabase.channel(`qard-address-${crypto.randomUUID()}`).on('postgres_changes', { event: '*', schema: 'public', table: 'qard_domicilios', filter: `owner_id=eq.${userId}` }, () => void reload()).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, reload]);
  const loadStatement = useCallback(async (sel: Selection | null, selectedMonth: string) => {
    if (!sel) { setSource(null); setStatementError(''); setStatementLoading(false); return; }
    if (sel.number.endsWith('10') && !sel.token) { setSource(null); setStatementError(''); setStatementLoading(false); return; }
    const seq = ++loadSeq.current;
    setStatementLoading(true); setStatementError('');
    const { data, error: rpcError } = await supabase.rpc('qard_documento_fuente', { _qard: sel.number, _days: 30, _savings_token: sel.token ?? null, _month: selectedMonth || null });
    if (seq !== loadSeq.current) return;
    setStatementLoading(false);
    if (rpcError || !data) { setSource(null); setStatementError(rpcError?.message || 'No se pudieron consultar los movimientos.'); return; }
    setSource(data as DocumentSource);
  }, []);
  useEffect(() => { void loadStatement(selected, month); }, [selected, month, loadStatement]);
  const open = (s: Selection) => {
    const a = addresses.get(s.number);
    setForm(a ? { calle: a.calle, numero: a.numero, colonia: a.colonia, cp: a.cp, municipio: a.municipio, estado: a.estado } : { ...empty });
    setMessage(''); setConfirm30x30(false); setMonth(monthOptions[0]?.value ?? ''); setSelected(s);
  };
  const address = selected ? addresses.get(selected.number) : undefined;
  const tl = addressTrafficLight(address?.progress, address?.status);
  const certInfo = describeCertificateLevel(address, selected?.number.endsWith('00'));
  const triggers30x30 = selected ? willTrigger30x30(address, selected.number, form) : false;
  const statement = useMemo(() => (source ? concentratedStatement(source) : null), [source]);
  const save = async (confirmed = false) => {
    if (!selected) return;
    if (triggers30x30 && !confirmed) { setConfirm30x30(true); return; }
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.rpc('qard_domicilio_guardar', { _qard: selected.number, _address: form });
      if (error) throw error;
      await reload();
      setConfirm30x30(false);
      setMessage(triggers30x30
        ? 'Domicilio actualizado en protocolo estricto 30x30 (1/3 Autodeclarado · Día 0 de 30).'
        : 'Domicilio guardado (1/3 Autodeclarado). Pendiente validación de identidad y testigos.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'No se pudo guardar el domicilio.'); }
    finally { setBusy(false); }
  };
  const download = async () => {
    if (!selected) return;
    setBusy(true); setMessage('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Inicia sesión para descargar el documento.');
      const res = await fetch(`${SUPABASE_BASE}/functions/v1/qard-documento`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`, ...(SUPABASE_KEY ? { apikey: SUPABASE_KEY } : {}) },
        body: JSON.stringify({ qard: selected.number, month, savings_token: selected.token ?? undefined }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ? String(body.error) : 'No se pudo generar el documento. Intenta de nuevo.');
      }
      const contentType = (res.headers.get('Content-Type') ?? '').toLowerCase();
      const buffer = await res.arrayBuffer();
      const header = new TextDecoder('ascii').decode(new Uint8Array(buffer.slice(0, 5)));
      if (!contentType.includes('application/pdf') || header !== '%PDF-') throw new Error('El emisor no devolvió un PDF.');
      const blob = new Blob([buffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = `TodoCerca-QaRd-${selected.number.slice(-2)}-${month}.pdf`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setMessage('PDF privado descargado.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'No se pudo descargar el PDF.'); }
    finally { setBusy(false); }
  };
  return <DocumentContext.Provider value={{ addresses, loading, error, open, reload }}>
    {children}
    <Dialog open={!!selected} onOpenChange={open => { if (!open && !busy) setSelected(null); }}>
      <DialogContent className="max-w-lg max-h-[88dvh] overflow-y-auto">
        <DialogHeader><DialogTitle className="break-words text-base sm:text-lg">Estado de Cuenta · QaRd <span className="font-mono">{formatCard(selected?.number)}</span></DialogTitle></DialogHeader>
        <AddressSemaforo progress={address?.progress} status={address?.status} error={error} />
        <div className="space-y-2">
          <Label htmlFor="qard-document-period">Mes</Label>
          <select id="qard-document-period" className="w-full border border-input rounded-md bg-background p-2" value={month} disabled={busy} onChange={e => setMonth(e.target.value)}>
            {monthOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <Button className="w-full" disabled={busy || (selected?.number.endsWith('10') && !selected.token)} onClick={() => void download()}><Download className="h-4 w-4 mr-2" />{busy ? 'Generando PDF…' : 'Descargar PDF concentrado'}</Button>
          {selected?.number.endsWith('10') && !selected.token && <p className="text-xs text-muted-foreground">Abre Ahorro con tu PIN para consultar su estado.</p>}
          <p className="text-xs text-muted-foreground">PDF privado con tus datos reales y movimientos. El QR abre la verificación pública sin nombre, dirección, tarjeta ni saldo.</p>
        </div>
        {message && <p role="status" className="text-sm font-medium break-words">{message}</p>}
        <section className="border-t pt-4 space-y-3" aria-label="Resumen y movimientos del periodo">
          {selected?.number.endsWith('10') && !selected.token ? (
            <p className="text-sm text-muted-foreground">Desbloquea Ahorro con tu PIN para ver el resumen y los movimientos.</p>
          ) : statementLoading ? (
            <p role="status" className="text-sm text-muted-foreground">Consultando movimientos…</p>
          ) : statementError ? (
            <div className="space-y-2"><p role="alert" className="text-sm text-destructive">{statementError}</p><Button type="button" size="sm" variant="outline" onClick={() => void loadStatement(selected, month)}>Reintentar</Button></div>
          ) : statement && (
            <div className="space-y-2">
              <h3 className="font-semibold text-sm">Movimientos del mes</h3>
              <div className="divide-y divide-border rounded-lg border border-border text-sm">
                <div className="p-2.5 flex items-center justify-between gap-2 bg-muted/40">
                  <div className="min-w-0"><span className="font-medium">Saldo Inicial</span><span className="ml-2 text-xs text-muted-foreground">{printDate(source.start)}</span></div>
                  <div className="shrink-0 font-semibold tabular-nums">{money(statement.initial)}</div>
                </div>
                {statement.items.length === 0 ? (
                  <p className="py-5 text-center text-sm text-muted-foreground">Sin movimientos en este periodo</p>
                ) : (
                  [...statement.items].reverse().map(item => (
                    <div key={item.key} className="p-2.5 flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-medium break-words">{item.concept}</div>
                        <div className="text-xs text-muted-foreground">{printDate(item.date)} · {item.kind === 'entrada' ? 'Entrada' : 'Salida'}</div>
                        {item.hash && <div className="font-mono text-[11px] text-muted-foreground break-all" title={item.hash}>Sello: {item.hash.slice(0, 16)}…</div>}
                      </div>
                      <div className={`shrink-0 font-semibold tabular-nums ${item.kind === 'entrada' ? 'qard-amount-in' : 'qard-amount-out'}`}>
                        {item.kind === 'entrada' ? `+${money(Math.abs(item.amount))}` : `−${money(Math.abs(item.amount))}`}
                      </div>
                    </div>
                  ))
                )}
                <div className="p-2.5 flex items-start justify-between gap-2 bg-muted/40">
                  <div className="min-w-0 space-y-0.5">
                    <div><span className="font-semibold">Saldo Final</span><span className="ml-2 text-xs text-muted-foreground">{printDate(source.end)}</span></div>
                    <div className="text-xs flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
                      <span className="qard-amount-in font-medium">Entradas: +{money(statement.income)}</span>
                      <span className="qard-amount-out font-medium">Salidas: −{money(statement.outgoing)}</span>
                    </div>
                  </div>
                  <div className="shrink-0 font-semibold tabular-nums">{money(statement.final)}</div>
                </div>
              </div>
            </div>
          )}
        </section>
        <form className="border-t pt-4 space-y-3" onSubmit={e => { e.preventDefault(); void save(); }}>
          <h3 className="font-semibold">Domicilio de esta tarjeta</h3>
          {certInfo.is30x30 && certInfo.counterLabel && (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium">{certInfo.strictBadge} · {certInfo.counterLabel}</p>
          )}
          <div className="grid grid-cols-2 gap-3">{fields.map(f => <div key={f.key} className={f.key === 'calle' || f.key === 'colonia' ? 'col-span-2 space-y-1' : 'min-w-0 space-y-1'}>
            <Label htmlFor={`qard-address-${f.key}`}>{f.label}</Label>
            <Input id={`qard-address-${f.key}`} value={form[f.key]} maxLength={f.key === 'cp' ? 5 : 160} inputMode={f.key === 'cp' ? 'numeric' : 'text'} required disabled={busy} onChange={e => { setConfirm30x30(false); setForm(v => ({ ...v, [f.key]: f.key === 'cp' ? e.target.value.replace(/\D/g, '') : e.target.value })); }} />
          </div>)}</div>
          {triggers30x30 && <p role="alert" className="text-xs font-medium text-destructive">{WARNING_30X30}</p>}
          {!triggers30x30 && tl.level >= 2 && <p className="text-xs text-destructive">Cambiar el domicilio reinicia su verificación a 1/3 Autodeclarado.</p>}
          {confirm30x30 ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="destructive" disabled={busy} onClick={() => void save(true)}>Sí, cambiar y activar 30x30</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirm30x30(false)}>Cancelar</Button>
            </div>
          ) : (
            <Button type="submit" variant="outline" disabled={busy || error || !/^\d{5}$/.test(form.cp) || fields.some(f => !form[f.key].trim())}><Save className="h-4 w-4 mr-2" />Guardar domicilio</Button>
          )}
          <p className="text-xs text-muted-foreground">Guardar tu dirección registra 1/3 Autodeclarado. Prueba de vida (2/3) y comprobante documental (3/3) requieren validación verificada.</p>
        </form>
      </DialogContent>
    </Dialog>
  </DocumentContext.Provider>;
}

export function QardDocumentControl({ number, token }: { number: string; token?: string | null }) {
  const context = useContext(DocumentContext);
  if (!/^\d{16}$/.test(number)) return null;
  const address = context?.addresses.get(number);
  const tl = addressTrafficLight(address?.progress, address?.status);
  const unavailable = !context || context.error || context.loading;
  const tone = tl.level === 3 ? 'qard-document-verified' : tl.level === 2 ? 'qard-document-liveness' : tl.level === 1 ? 'qard-document-pending' : 'text-muted-foreground';
  const label = `Estado de Cuenta QaRd ${number.slice(-2)} · ${unavailable ? 'Consultando' : tl.label}`;
  return <Button variant="ghost" size="icon" className={`relative shrink-0 flex-col gap-0 ${tone}`} disabled={unavailable} title={label} aria-label={label} onClick={() => context?.open({ number, token })}>
    <span className="relative"><FileText className="h-4 w-4" />{tl.lock === 'open' ? <LockKeyholeOpen className="absolute -right-1 -bottom-0.5 h-2.5 w-2.5 bg-background" /> : <LockKeyhole className="absolute -right-1 -bottom-0.5 h-2.5 w-2.5 bg-background" />}</span>
    <span className="text-[8px] leading-3">{unavailable ? '…' : `${tl.level}/3`}</span>
  </Button>;
}