import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } });

type Detector = { detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>> };

/** Opens the rear camera in `video` and calls `onCode` for each decoded QR. Returns a stop function. */
export async function startQrCamera(video: HTMLVideoElement, onCode: (text: string) => void): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  video.srcObject = stream; video.muted = true; video.setAttribute('playsinline', 'true');
  await video.play().catch(() => undefined);
  const Native = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  let native: Detector | null = null;
  try { native = Native ? new Native({ formats: ['qr_code'] }) : null; } catch { native = null; }
  const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let stopped = false; let timer = 0; let turn = 0;
  const decode = async (sx: number, sy: number, sw: number, sh: number, max: number) => {
    if (!ctx) return null; const scale = Math.min(1, max / Math.max(sw, sh));
    canvas.width = Math.round(sw * scale); canvas.height = Math.round(sh * scale);
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const [hit] = await readBarcodes(img, { formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 1 });
    return hit?.isValid ? hit.text : null;
  };
  const tick = async () => {
    if (stopped) return;
    const w = video.videoWidth, h = video.videoHeight;
    if (w && h) {
      let text: string | null = null;
      if (native) { try { text = (await native.detect(video))[0]?.rawValue ?? null; } catch { native = null; } }
      if (!text) {
        // Alternate between the centre crop (sharper, matches the on-screen frame) and the whole picture.
        const side = Math.min(w, h) * 0.75;
        try { text = await (turn++ % 2 === 0 ? decode((w - side) / 2, (h - side) / 2, side, side, 720) : decode(0, 0, w, h, 1280)); } catch { text = null; }
      }
      if (text && !stopped) onCode(text);
    }
    if (!stopped) timer = window.setTimeout(() => void tick(), 120);
  };
  void tick();
  return () => { stopped = true; window.clearTimeout(timer); stream.getTracks().forEach(t => t.stop()); video.srcObject = null; };
}
