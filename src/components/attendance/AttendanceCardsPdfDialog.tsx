import { useEffect, useMemo, useRef } from 'react';
import { Download, ExternalLink, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { descargarPdfQard, type QardPdfFile } from '@/lib/qardPrint';

export type AttendanceCardsPdf = QardPdfFile & { cards: number };

/** Muestra el PDF de gafetes ya preparado: el usuario lo revisa y luego lo descarga o imprime. */
export default function AttendanceCardsPdfDialog({ pdf, onClose }: { pdf: AttendanceCardsPdf | null; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const url = useMemo(() => (pdf ? URL.createObjectURL(pdf.blob) : ''), [pdf]);
  useEffect(() => () => { if (url) setTimeout(() => URL.revokeObjectURL(url), 60000); }, [url]);
  // Los teléfonos no muestran PDF dentro de la página; ahí se abre o descarga el archivo.
  const inline = useMemo(() => typeof matchMedia === 'function' && !matchMedia('(pointer: coarse)').matches, []);
  if (!pdf) return null;
  const sheets = pdf.pages;
  const print = () => {
    try {
      const view = frame.current?.contentWindow;
      if (!view) throw new Error('sin vista');
      view.focus();
      view.print();
    } catch {
      window.open(url, '_blank', 'noopener');
    }
  };
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="at-modal max-w-3xl">
        <DialogHeader>
          <DialogTitle>Tarjetas listas en PDF</DialogTitle>
          <DialogDescription>{pdf.cards} {pdf.cards === 1 ? 'tarjeta' : 'tarjetas'} · {sheets} {sheets === 1 ? 'hoja' : 'hojas'} · 4 por hoja. Revísalo y después imprímelo al 100%, sin «ajustar a la página».</DialogDescription>
        </DialogHeader>
        {inline
          ? <iframe ref={frame} src={url} title="Vista previa del PDF de tarjetas" className="w-full rounded-md border border-border bg-white" style={{ height: '60vh' }} />
          : <p className="text-sm text-muted-foreground">Toca «Abrir PDF» para verlo en tu teléfono, o «Descargar PDF» para guardarlo y enviarlo a la computadora con impresora.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cerrar</Button>
          <Button type="button" variant="outline" asChild><a href={url} target="_blank" rel="noopener"><ExternalLink className="mr-2 h-4 w-4" />Abrir PDF</a></Button>
          {inline && <Button type="button" variant="outline" onClick={print}><Printer className="mr-2 h-4 w-4" />Imprimir</Button>}
          <Button type="button" onClick={() => descargarPdfQard(pdf.blob, pdf.filename)}><Download className="mr-2 h-4 w-4" />Descargar PDF</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
