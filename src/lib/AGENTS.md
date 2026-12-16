- Internal messages use one shared inbox provider and database-scoped operational notices; server-stamped message content, participants, scope and read receipts are immutable to prevent cross-thread leaks and edits.
- Peer chat encryption uses non-extractable per-device Web Crypto keys in IndexedDB and AES-GCM envelopes for registered endpoints; system notices and historical plaintext are explicitly separate, and missing keys never trigger plaintext fallback.
- Background message alerts use VAPID Web Push with service-only subscriptions; previews carry only bounded ciphertext, decrypted by the worker with existing local keys, never plaintext through providers. Missing keys/oversized envelopes keep generic alerts; OS controls banner duration and Android heads-up permissions. Peer names use the authenticated function without opening profiles RLS.
- QR camera readers decode with zxing-wasm via qrCameraReader.ts (wasm bundled locally, no CDN); html5-qrcode failed on real phone frames that zxing reads.

- moduleAvailability gates paused modules before lazy rendering and profile actions; this presentation boundary preserves attendance/transport and never replaces server financial authorization.
- Provider status controls share one reference-counted Realtime subscription per account, using unique channel generations on remount; registering duplicate callbacks after subscribe crashes search when the map opens.

- Card PDFs are built by crearPdfTarjetasQard (no delivery); attendance previews the blob in AttendanceCardsPdfDialog before download/print, and the native share sheet is used only on touch devices, because desktop share replaced the download.
