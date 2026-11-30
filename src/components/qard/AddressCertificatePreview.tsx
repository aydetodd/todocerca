import { QRCodeSVG } from 'qrcode.react';
import {
  CERTIFICATE_STAGES,
  describeCertificateLevel,
  formatCertificateDate,
  formatFullAddress,
  type AddressRecord,
} from '../../../supabase/functions/_shared/addressCertificate';

type Props = {
  holderName: string;
  address: AddressRecord;
  isPrincipal: boolean;
  issuedAt: string;
  verificationToken: string;
};

export default function AddressCertificatePreview({
  holderName,
  address,
  isPrincipal,
  issuedAt,
  verificationToken,
}: Props) {
  const info = describeCertificateLevel(address, isPrincipal);
  const fullAddress = formatFullAddress(address);
  const verifyUrl = `https://todocerca.mx/verificar/domicilio/${verificationToken}`;

  return (
    <article className="address-cert-sheet address-cert-printable w-full max-w-[640px] mx-auto" aria-label="Certificado de Domicilio TodoCerca">
      <div className="address-cert-inner space-y-5">
        <header className="text-center space-y-1.5">
          <img src="/icon-192.png" alt="TodoCerca" className="h-14 w-14 mx-auto rounded-full object-cover" />
          <p className="text-[11px] font-bold tracking-[0.22em] uppercase address-cert-title">TodoCerca</p>
          <h1 className="address-cert-title text-2xl sm:text-3xl font-bold tracking-wide">
            CERTIFICADO DE DOMICILIO
          </h1>
          <p className="address-cert-subtitle text-xs sm:text-sm">
            Registro en Libro Inmutable · Verificación Criptográfica
          </p>
          <div className="address-cert-gold-rule w-44 mx-auto mt-2" />
        </header>

        <section className="text-center space-y-3 pt-1">
          <p className="text-xs sm:text-sm leading-relaxed max-w-md mx-auto">
            TodoCerca certifica la validez, autenticidad e integridad del domicilio registrado en su Libro Inmutable a nombre de:
          </p>
          <div className="space-y-1">
            <p className="address-cert-holder text-3xl sm:text-4xl px-2 break-words">{holderName}</p>
            <div className="address-cert-gold-rule w-56 max-w-[80%] mx-auto" />
          </div>
          <div className="pt-1 space-y-1">
            <p className="text-[10px] font-semibold tracking-[0.16em] uppercase opacity-70">Domicilio registrado</p>
            <p className="text-sm sm:text-base font-bold leading-snug max-w-lg mx-auto break-words">{fullAddress}</p>
          </div>
        </section>

        <section className="border-t border-amber-900/15 pt-4 space-y-3 text-center" aria-label="Nivel de verificación alcanzado">
          <h2 className="address-cert-title text-xs sm:text-sm font-bold tracking-[0.14em] uppercase">
            NIVEL DE VERIFICACIÓN ALCANZADO
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {CERTIFICATE_STAGES.map(stage => {
              const active = stage.level === info.level;
              const done = stage.level < info.level;
              const cls = active
                ? 'address-cert-pill-active font-bold'
                : done
                  ? 'address-cert-pill-done font-semibold'
                  : 'address-cert-pill-inactive';
              return (
                <div key={stage.level} className={`rounded-md px-2.5 py-2 text-xs leading-tight ${cls}`}>
                  {stage.label}
                </div>
              );
            })}
          </div>
          <p className="text-xs sm:text-sm font-bold address-cert-title">{info.summary}</p>
          {info.is30x30 && info.strictBadge && info.counterLabel && (
            <div className="address-cert-pill-active rounded-md px-3 py-2 text-xs space-y-0.5 max-w-md mx-auto">
              <div className="font-bold">{info.strictBadge}</div>
              <div>{info.counterLabel}</div>
            </div>
          )}
          {info.isInherited && info.level === 2 && (
            <p className="text-[11px] italic opacity-75">
              Domicilio prellenado por herencia · Falta completar testigos virtuales 3x3 en esta tarjeta.
            </p>
          )}
        </section>

        <footer className="border-t pt-4 grid grid-cols-1 sm:grid-cols-[auto_1fr_auto] items-center gap-4" style={{ borderColor: 'var(--cert-gold)' }}>
          <div className="flex flex-col items-center gap-1">
            <div className="address-cert-qr-frame inline-block">
              <QRCodeSVG value={verifyUrl} size={92} level="M" fgColor="#1E3A8A" bgColor="#FFFFFF" />
            </div>
            <span className="text-[10px] font-semibold address-cert-title">Escanear para verificar</span>
          </div>

          <div className="space-y-1.5 text-left min-w-0">
            <p className="text-xs font-bold address-cert-title">Fecha de emisión: {formatCertificateDate(issuedAt)}</p>
            <p className="text-[11px] leading-snug">
              Sello criptográfico SHA-256 registrado en el Libro Inmutable de TodoCerca. Este documento acredita únicamente la autenticidad e integridad del domicilio registrado.
            </p>
            <div className="space-y-0.5">
              <p className="text-[10px] font-semibold opacity-70">Código de verificación (SHA-256):</p>
              <p className="font-mono text-[10px] break-all address-cert-title">{verificationToken}</p>
            </div>
          </div>

          <div className="address-cert-seal mx-auto sm:mx-0 shrink-0" aria-label="Sello TodoCerca Libro Inmutable">
            <div className="address-cert-seal-inner px-1">
              <span className="text-[9px] font-bold tracking-wider">TODOCERCA</span>
              <span className="address-cert-gold-rule w-12 my-1" />
              <span className="address-cert-seal-sub text-[8px] font-bold leading-tight">LIBRO<br />INMUTABLE</span>
            </div>
          </div>
        </footer>
      </div>
    </article>
  );
}