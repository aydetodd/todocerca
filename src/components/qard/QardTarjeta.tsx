import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Copy, Eye, EyeOff, History, Printer, RotateCw } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { cardIsInColor } from "@/lib/qardCardState";
import { bonoPorIndice } from "@/lib/qardBonos";
import QardTypeIcon from "./QardTypeIcon";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { protegerNombreQard, rayasNivelQard } from "@/lib/qardCardPresentation";
import { QardDocumentControl } from './QardDocument';
import { AddressCertificateControl } from './AddressCertificate';

type Props = {
  numero: string;
  nombre: string;
  indice: number;
  estado: string;
  vence?: string | null;
  cvv?: string | null;
  cvvVisible: boolean;
  onVerCvv: () => void;
  onRotarCvv: () => void;
  onQr: () => void;
  onImprimir?: () => void;
  onEstadoCuenta?: () => void;
  estadoCuentaLabel?: string;
  nivel?: number;
  activada?: boolean;
  encendida?: boolean;
  cambiandoEstado?: boolean;
  powerDisabled?: boolean;
  onPowerChange?: () => void;
  empresarial?: boolean;
  pendiente?: boolean;
  saldo?: number;
  compactControls?: boolean;
  sinQr?: boolean;
  documentSavingsToken?: string | null;
  operational?: { label: string; subtitle?: string; companyName?: string; companyAddress?: string; qrValue?: string; actions?: ReactNode; balanceLabel?: string; balanceValue?: string; balanceNote?: string };
};

export default function QardTarjeta(props: Props) {
  const saldo = props.saldo ?? 0;
  const apagada = props.operational ? !props.encendida : !cardIsInColor(saldo, !!props.activada, props.estado === "activa");
  const previous = useRef(saldo);
  const [glow, setGlow] = useState(false);
  useEffect(() => {
    const deposited = previous.current <= 0 && saldo > 0 && !apagada;
    previous.current = saldo;
    if (!deposited) return;
    setGlow(true);
    const timeout = setTimeout(() => setGlow(false), 1200);
    return () => clearTimeout(timeout);
  }, [saldo, apagada]);
  const label = props.operational?.label ?? (props.indice === 0 ? 'Personal' : props.indice === 1 ? 'Empresarial' : props.indice === 10 ? 'Ahorro' : bonoPorIndice(props.indice)?.nombre ?? 'Familiar');
  const rayas = rayasNivelQard(props.nivel ?? 0);
  const numero = props.numero.replace(/\D/g, "");
  const grupos = numero.length === 16 ? numero.match(/.{4}/g) ?? [] : ["••••", "••••", "••••", "••••"];
  const nombre = (props.operational ? props.nombre : protegerNombreQard(props.nombre)) || "••••";
  return (
    <div className="qard-card-group">
    <div className={`qard-plastic ${apagada ? "qard-plastic-off qard-without-funds" : ""} ${glow ? "qard-deposit-glow" : ""} ${props.empresarial && !apagada ? "qard-plastic-empresarial" : ""}`} aria-label={`Tarjeta ${label} ${apagada ? "inactiva" : props.operational ? 'activa' : "con saldo"}`}>
      <div className="qard-card-header flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <img src="/icon-512.png" alt="TodoCerca" className="qard-logo h-8 w-8 shrink-0 rounded-full object-cover" />
          <div className="min-w-0">
            <div className="qard-marca text-lg font-bold">QaRd</div>
            <div className="text-[10px] opacity-80 truncate" title={props.operational?.companyName ?? label}>{props.operational?.companyName ?? <>{label} · {String(props.indice).padStart(2, "0")}</>}</div>
            {props.operational ? <div className="text-[10px] line-clamp-2" title={props.operational.companyName ? props.operational.companyAddress : props.operational.subtitle}>{props.operational.companyName ? props.operational.companyAddress : props.operational.subtitle ?? (apagada ? 'Inactiva' : 'Activa')}</div> : !props.pendiente && saldo === 0 && <div className="text-[10px]">Inactiva</div>}
          </div>
        </div>
        <Button variant="ghost" className="qard-qr h-auto shrink-0 p-1" onClick={props.onQr} disabled={props.pendiente || props.sinQr} title="Agrandar QR" aria-label={`Agrandar QR de ${props.nombre}`}>
          {props.pendiente || props.sinQr ? <span className="flex h-12 w-12 items-center justify-center text-[10px]">—</span> : <QRCodeSVG value={props.operational?.qrValue ?? props.numero} size={48} className="!h-12 !w-12" level="H" />}
        </Button>
      </div>
      <div className="qard-card-chip flex items-center">
        <div className="flex items-center gap-2">
          <div className="qard-chip h-6 w-9 rounded-md"><div className="h-full border-x rounded-md opacity-50" /></div>
          {!props.operational && <QardTypeIcon index={props.indice} />}
          {rayas > 0 && <svg width="28" height="32" viewBox="0 0 28 32" role="img" aria-label={`Nivel de verificación ${rayas}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            {["M5 12 Q9 16 5 20", "M10 8 Q18 16 10 24", "M15 4 Q27 16 15 28"].slice(0, rayas).map(d => <path key={d} d={d} />)}
          </svg>}
        </div>
      </div>
      <div className="qard-card-number flex justify-between gap-1 font-mono text-lg font-semibold select-text">{props.operational && numero.length !== 16 ? <span className="text-sm">{label}</span> : grupos.map((grupo, i) => <span key={i}>{grupo}</span>)}</div>
      {props.operational ? <div className="qard-card-details flex items-end justify-between gap-3"><div className="min-w-0"><div className="text-[8px] opacity-70">TITULAR</div><div className="text-xs font-semibold break-words line-clamp-2">{nombre}</div></div><div className="text-right shrink-0"><div className="text-[8px] opacity-70">{props.operational.balanceLabel ?? 'SALDO'}</div><div className="text-sm font-mono">{props.operational.balanceValue ?? '$0.00'}</div>{props.operational.balanceNote && <div className="text-[8px] opacity-70">{props.operational.balanceNote}</div>}</div></div> : <div className="qard-card-details grid grid-cols-[minmax(0,1fr)_42px_80px] items-end gap-2">
        <div className="min-w-0"><div className="text-[8px] opacity-70">TITULAR</div><svg className="h-3.5 w-full" viewBox="0 0 190 14" preserveAspectRatio="xMinYMid meet" role="img" aria-label={nombre}><text x="0" y="11" fill="currentColor" fontSize="11" fontWeight="600" textLength={Math.min(190, nombre.length * 6.6)} lengthAdjust="spacingAndGlyphs">{nombre}</text></svg></div>
        <div><div className="text-[8px] opacity-70">VENCE</div><div className="font-mono text-[10px] leading-[14px]">{props.pendiente ? "—" : props.vence ?? "12/99"}</div></div>
        <div className="text-center"><div className="text-[8px] opacity-70">CVV</div><div className="font-mono text-[10px] font-bold leading-[14px]">{props.cvvVisible ? props.cvv ?? "•••" : "•••"}</div></div>
      </div>}
    </div>
    {!props.pendiente && <div className="flex items-center gap-1 pt-2" aria-label="Controles de tarjeta">
      {props.onPowerChange && <Switch className="mr-auto" aria-label={props.operational ? `Activar o desactivar ${props.nombre}` : props.indice === 0 ? "Encender o apagar QaRd principal" : `Encender o apagar tarjeta familiar ${props.indice}`} checked={props.encendida} disabled={props.powerDisabled || props.cambiandoEstado} onCheckedChange={props.onPowerChange} />}
      {props.cambiandoEstado && <span className="text-xs text-muted-foreground">Guardando…</span>}
      <div className="ml-auto flex items-center">
        {numero.length === 16 && <Button variant="ghost" size="icon" aria-label={`Copiar número ${label}`} title="Copiar número" onClick={async () => { try { await navigator.clipboard.writeText(numero); toast({ title: 'Número copiado' }); } catch { toast({ title: 'No se pudo copiar', variant: 'destructive' }); } }}><Copy className="h-4 w-4" /></Button>}
        {!props.operational && <><QardDocumentControl number={numero} token={props.documentSavingsToken} /><AddressCertificateControl number={numero} /></>}
        {props.operational?.actions}
        {props.onEstadoCuenta && <Button variant="ghost" size="icon" onClick={props.onEstadoCuenta} title={props.estadoCuentaLabel ?? "Estado de cuenta"} aria-label={props.estadoCuentaLabel ?? "Estado de cuenta"}><History className="h-4 w-4" /></Button>}
        {props.onImprimir && <Button variant="ghost" size="icon" onClick={props.onImprimir} title="Imprimir tarjetas" aria-label="Imprimir tarjetas"><Printer className="h-4 w-4" /></Button>}
        {!props.compactControls && <Button variant="ghost" size="icon" onClick={props.onVerCvv} title={props.cvvVisible ? "Ocultar CVV" : "Ver CVV"} aria-label={props.cvvVisible ? "Ocultar CVV" : "Ver CVV"}>{props.cvvVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>}
        {!props.compactControls && props.estado !== "cancelada" && <Button variant="ghost" size="icon" onClick={props.onRotarCvv} title="Cambiar CVV" aria-label="Cambiar CVV"><RotateCw className="h-4 w-4" /></Button>}
      </div>
    </div>}
    </div>
  );
}