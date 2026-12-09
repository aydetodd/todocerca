const BOOT_ICON = "/icon-boot.png";

/** Aviso de carga: fondo blanco con el icono oficial de TodoCerca. */
export function AppLoading() {
  return (
    <div role="status" aria-label="Cargando TodoCerca" className="brand-loading">
      <img
        src={BOOT_ICON}
        alt="TodoCerca"
        width={112}
        height={112}
        className="brand-loading-icon"
      />
    </div>
  );
}
