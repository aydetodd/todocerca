// AppWrapper v2025-01-27 - Global notifications for all pages
import { useState, useEffect, lazy, Suspense, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useNavigate, useLocation, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { GlobalProviderTracking } from "@/components/GlobalProviderTracking";
import { GlobalGroupTracking } from "@/components/GlobalGroupTracking";
import { GlobalSOSListener } from "@/components/GlobalSOSListener";
import { useRegistrationNotifications } from "@/hooks/useRegistrationNotifications";
import { useGlobalNotifications } from "@/hooks/useGlobalNotifications";
import { SplashScreen } from "@/components/SplashScreen";
import { AppLoading } from "@/components/AppLoading";
import { useAuth } from "@/hooks/useAuth";
const MainHome = lazy(() => import("./pages/MainHome"));
const Proximamente = lazy(() => import("./pages/Proximamente"));
const Suscripciones = lazy(() => import("./pages/Suscripciones"));
const Panel = lazy(() => import("./pages/Panel"));
const AdminQuickAccess = lazy(() => import("./pages/AdminQuickAccess"));
const Index = lazy(() => import("./pages/Index"));
const Comparativa = lazy(() => import("./pages/Comparativa"));
const Auth = lazy(() => import("./pages/Auth"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const DashboardMain = lazy(() => import("./pages/DashboardMain"));
const MapView = lazy(() => import("./pages/MapView"));
const ProductSearch = lazy(() => import("./pages/ProductSearch"));

const ProviderProfile = lazy(() => import("./pages/ProviderProfile"));
const RegistroProveedor = lazy(() => import("./pages/RegistroProveedor"));
const MiPerfil = lazy(() => import("./pages/MiPerfil"));
const MisProductos = lazy(() => import("./pages/MisProductos"));
const MisRutas = lazy(() => import("./pages/MisRutas"));
const GestionPedidos = lazy(() => import("./pages/GestionPedidos"));
const TrackingGPS = lazy(() => import("./pages/TrackingGPS"));
const JoinGroup = lazy(() => import("./pages/JoinGroup"));
const GpsReports = lazy(() => import("./pages/GpsReports"));
const MessagesInbox = lazy(() => import("./pages/MessagesInbox"));
const AddContact = lazy(() => import("./pages/AddContact"));
const Favoritos = lazy(() => import("./pages/Favoritos"));
const Donar = lazy(() => import("./pages/Donar"));
const Extraviados = lazy(() => import("./pages/Extraviados"));
const Votaciones = lazy(() => import("./pages/Votaciones"));
const CrearVotacion = lazy(() => import("./pages/CrearVotacion"));
const VotacionDetalle = lazy(() => import("./pages/VotacionDetalle"));
const Privacidad = lazy(() => import("./pages/Privacidad"));
const EliminarCuenta = lazy(() => import("./pages/EliminarCuenta"));
const NotFound = lazy(() => import("./pages/NotFound"));

const GpsLocationPage = lazy(() => import("./pages/GpsLocationPage"));
const SOSView = lazy(() => import("./pages/SOSView"));
const AcceptDriverInvite = lazy(() => import("./pages/AcceptDriverInvite"));
const QrBoletos = lazy(() => import("./pages/QrBoletos"));
const WalletFamiliar = lazy(() => import("./pages/WalletFamiliar"));
const Qard = lazy(() => import("./pages/Qard"));
const QardCobrar = lazy(() => import("./pages/QardCobrar"));
const QardRecargar = lazy(() => import("./pages/QardRecargar"));
const QardMaestra = lazy(() => import("./pages/QardMaestra"));
const ConsultarSaldo = lazy(() => import("./pages/ConsultarSaldo"));
const Fletes = lazy(() => import("./pages/Fletes"));
const FletesDisponibles = lazy(() => import("./pages/FletesDisponibles"));

const ComprarBoletos = lazy(() => import("./pages/ComprarBoletos"));
// GenerarQr removed - QR codes are now generated automatically on purchase
const HistorialBoletos = lazy(() => import("./pages/HistorialBoletos"));
const ValidarQr = lazy(() => import("./pages/ValidarQr"));
const PanelMaquiladora = lazy(() => import("./pages/PanelMaquiladora"));
const PanelConcesionarioHub = lazy(() => import("./pages/PanelConcesionarioHub"));
const PanelConcesionario = lazy(() => import("./pages/PanelConcesionario"));
const PanelConcesionarioPrivado = lazy(() => import("./pages/PanelConcesionarioPrivado"));
const PanelConcesionarioForaneo = lazy(() => import("./pages/PanelConcesionarioForaneo"));
const FlotaMonitoreo = lazy(() => import("./pages/FlotaMonitoreo"));
const AcceptEmployeeInvite = lazy(() => import("./pages/AcceptEmployeeInvite"));
const TerminalInvitacion = lazy(() => import("./pages/TerminalInvitacion"));
const SolicitudDescuento = lazy(() => import("./pages/SolicitudDescuento"));
const TodoCercaTv = lazy(() => import("./pages/TodoCercaTv"));
const ReportesCiudadanos = lazy(() => import("./pages/ReportesCiudadanos"));
const ComoFunciona = lazy(() => import("./pages/ComoFunciona"));
const Eventos = lazy(() => import("./pages/Eventos"));
const PaseEvento = lazy(() => import("./pages/PaseEvento"));
const ValidarEvento = lazy(() => import("./pages/ValidarEvento"));
import { NavigationBar } from "@/components/NavigationBar";
import { AdminFloatingButton } from "@/components/AdminFloatingButton";
import { ClaveUniversalGate } from "@/components/ClaveUniversalGate";
import { ErrorBoundary } from "@/components/ErrorBoundary";
const MiTrazabilidad = lazy(() => import("./pages/MiTrazabilidad"));
import { AccessGate } from "@/components/AccessGate";
import { CuentaBloqueadaGate } from "@/components/CuentaBloqueadaGate";
const Rescate = lazy(() => import("./pages/Rescate"));
import { useDeviceVerification } from "@/hooks/useDeviceVerification";
import { useSingleSession } from "@/hooks/useSingleSession";
import { useCorporateBackground } from "@/hooks/useCorporateBackground";
import AttendanceRedirect from "@/components/attendance/AttendanceRedirect";
import { InternalComposeHost } from '@/components/InternalComposeHost';
import { UnreadMessagesProvider } from '@/hooks/useUnreadMessages';

import { isModulePaused } from '@/lib/moduleAvailability';

const ModuleAvailabilityGate = ({ children }: { children: ReactNode }) => {
  const { pathname, search } = useLocation();
  return isModulePaused(pathname, search) ? <Proximamente /> : <>{children}</>;
};

// Component to activate global notifications
const GlobalNotificationsProvider = () => {
  useRegistrationNotifications();
  useGlobalNotifications();
  return null;
};

// Rutas públicas exentas de verificación de dispositivo
const PUBLIC_PATHS = ["/comparativa", "/auth", "/rescate", "/sos/", "/chofer-invitacion", "/empleado-invitacion", "/terminal-invitacion", "/join-group", "/proveedor/", "/privacidad", "/eliminar-cuenta", "/landing", "/como-funciona", "/pase/", "/saldo"];

const CorporateBackgroundRoute = () => {
  const { pathname } = useLocation();
  useCorporateBackground(pathname);
  return null;
};

const AccessGateProvider = () => {
  const location = useLocation();
  const { status: deviceStatus, recheck: recheckDevice } = useDeviceVerification();
  const { status: sessionStatus, blockedInfo, recheck: recheckSession } = useSingleSession();

  const isPublic = PUBLIC_PATHS.some((p) => location.pathname.startsWith(p));
  if (isPublic) return null;

  const needsDevice = deviceStatus === "needs_verification";
  const blocked = sessionStatus === "blocked";
  if (!needsDevice && !blocked) return null;

  return (
    <AccessGate
      motivo={needsDevice ? "dispositivo" : "sesion"}
      sesionEn={blockedInfo}
      onVerified={() => {
        recheckDevice();
        recheckSession();
      }}
    />
  );
};

// Raíz: con sesión va al home principal; sin sesión muestra la portada pública de inmediato
const RootGate = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) {
      // Ir directamente al home principal (búsqueda, taxi, transporte, etc.)
      navigate('/home', { replace: true });
    }
  }, [loading, user, navigate]);

  if (loading || user) return <AppLoading />;
  return <Index />;
};

export default function AppWrapper() {
  // QueryClient creado dentro del componente para evitar problemas de HMR
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        retry: 1,
      },
    },
  }));

  return (
    <QueryClientProvider client={queryClient}>
      <UnreadMessagesProvider>
      <BrowserRouter>
        <CorporateBackgroundRoute />
        {/* Notificaciones globales (pedidos, citas, taxi, registros) */}
        <GlobalNotificationsProvider />
        <InternalComposeHost />
        {/* Tracking global de ubicación para proveedores */}
        <GlobalProviderTracking />
        {/* Tracking global para grupos (tracking_member_locations) */}
        <GlobalGroupTracking />
        {/* Escucha global de alertas SOS */}
        <GlobalSOSListener />
        {/* Navigation Handler - redirects root to auth/home */}
        {/* Validación única de acceso (dispositivo + sesión única) por correo */}
        <AccessGateProvider />
        <NavigationBar />
        <AdminFloatingButton />
        <ClaveUniversalGate />
        {/* Candado global si la cuenta fue bloqueada desde modo rescate */}
        <CuentaBloqueadaGate />
        <Suspense fallback={<AppLoading />}>
        <ModuleAvailabilityGate><Routes>
          <Route path="/" element={<RootGate />} />
          <Route path="/home" element={<MainHome />} />
          <Route path="/panel" element={<Panel />} />
          <Route path="/admin" element={<AdminQuickAccess />} />
          <Route path="/beto" element={<AdminQuickAccess />} />
          <Route path="/landing" element={<Index />} />
          <Route path="/comparativa" element={<Comparativa />} />
          <Route path="/como-funciona" element={<ComoFunciona />} />
          <Route path="/privacidad" element={<Privacidad />} />
          <Route path="/eventos" element={<Eventos />} />
          <Route path="/pase/:codigo" element={<PaseEvento />} />
          <Route path="/validar-evento" element={<ValidarEvento />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/rescate" element={<Rescate />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/mi-perfil" element={<MiPerfil />} />
          <Route
            path="/mi-trazabilidad"
            element={
              <ErrorBoundary
                name="MiTrazabilidad"
                fallback={
                  <div className="min-h-screen flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
                    No se pudo abrir tu mapa de trazabilidad. Recarga la página e inténtalo de nuevo.
                  </div>
                }
              >
                <MiTrazabilidad />
              </ErrorBoundary>
            }
          />
          <Route path="/mis-productos" element={<MisProductos />} />
          <Route path="/mis-rutas" element={<MisRutas />} />
          <Route path="/gestion-pedidos" element={<GestionPedidos />} />
          <Route path="/mapa" element={<MapView />} />
          <Route path="/tracking-gps" element={<TrackingGPS />} />
          <Route path="/join-group" element={<JoinGroup />} />
          <Route path="/gps-reports" element={<GpsReports />} />
          {/* Rutas geográficas amigables para LATAM */}
          <Route path="/gps/:paisCode" element={<GpsLocationPage />} />
          <Route path="/gps/:paisCode/:nivel1Slug" element={<GpsLocationPage />} />
          <Route path="/gps/:paisCode/:nivel1Slug/:nivel2Slug" element={<GpsLocationPage />} />
          <Route path="/transporte/:paisCode" element={<GpsLocationPage basePath="/transporte" title="Rutas de Transporte" />} />
          <Route path="/transporte/:paisCode/:nivel1Slug" element={<GpsLocationPage basePath="/transporte" title="Rutas de Transporte" />} />
          <Route path="/transporte/:paisCode/:nivel1Slug/:nivel2Slug" element={<GpsLocationPage basePath="/transporte" title="Rutas de Transporte" />} />
          <Route path="/search" element={<ProductSearch />} />
          <Route path="/mensajes" element={<MessagesInbox />} />
          <Route path="/agregar-contacto" element={<AddContact />} />
          <Route path="/favoritos" element={<Favoritos />} />
          <Route path="/donar" element={<Donar />} />
          <Route path="/extraviados" element={<Extraviados />} />
          {/* Protocolo 1 + 2 + 3: módulos pausados redirigen a Próximamente */}
          <Route path="/votaciones" element={<Navigate to="/proximamente" replace />} />
          <Route path="/votaciones/crear" element={<Navigate to="/proximamente" replace />} />
          <Route path="/votaciones/:id" element={<Navigate to="/proximamente" replace />} />
          <Route path="/sos/:token" element={<Navigate to="/proximamente" replace />} />
          <Route path="/tv" element={<Navigate to="/proximamente" replace />} />
          <Route path="/reportes-ciudadanos" element={<Navigate to="/proximamente" replace />} />
          
          <Route path="/chofer-invitacion" element={<AcceptDriverInvite />} />
          <Route path="/empleado-invitacion" element={<AcceptEmployeeInvite />} />
          <Route path="/terminal-invitacion" element={<TerminalInvitacion />} />
          <Route path="/proveedor/:proveedorId" element={<ProviderProfile />} />
          <Route path="/registro-proveedor" element={<RegistroProveedor />} />
          {/* Wallet QR Boletos */}
          <Route path="/wallet/qr-boletos" element={<QrBoletos />} />
          <Route path="/wallet/qr-boletos/comprar" element={<ComprarBoletos />} />
          <Route path="/wallet/familiar" element={<WalletFamiliar />} />
          {/* GenerarQr route removed - QR codes generated automatically on purchase */}
          <Route path="/wallet/qr-boletos/historial" element={<HistorialBoletos />} />
          {/* QaRd — Billetera universal */}
          <Route path="/saldo" element={<ConsultarSaldo />} />
          <Route path="/fletes" element={<Fletes />} />
          <Route path="/fletes/mis-disponibles" element={<FletesDisponibles />} />
          <Route path="/qard" element={<Qard />} />
          <Route path="/asistencia" element={<AttendanceRedirect />} />
          <Route path="/terminal-asistencia" element={<AttendanceRedirect />} />
          <Route path="/qard/cobrar" element={<QardCobrar />} />
          <Route path="/qard/recargar" element={<QardRecargar />} />
          <Route path="/panel/qard-maestra" element={<QardMaestra />} />

          <Route path="/wallet/qr-boletos/validar" element={<ValidarQr />} />
          <Route path="/wallet/qr-boletos/descuento" element={<SolicitudDescuento />} />
          <Route path="/panel-concesionario" element={<PanelConcesionarioHub />} />
          <Route path="/panel-concesionario/publico" element={<PanelConcesionario />} />
          <Route path="/panel-concesionario/privado" element={<PanelConcesionarioPrivado />} />
          <Route path="/panel-concesionario/foraneo" element={<PanelConcesionarioForaneo />} />
          <Route path="/panel-concesionario/urbano" element={<PanelConcesionarioForaneo tipo="urbano" />} />
          <Route path="/panel-concesionario/taxi-colectivo" element={<PanelConcesionarioForaneo tipo="taxi_colectivo" />} />
          <Route path="/flota-monitoreo" element={<FlotaMonitoreo />} />
          <Route path="/panel-maquiladora" element={<PanelMaquiladora />} />
          <Route path="/proximamente" element={<Proximamente />} />
          <Route path="/suscripciones" element={<Suscripciones />} />
          <Route path="/:consecutiveNumber" element={<ProviderProfile />} />
          <Route path="*" element={<NotFound />} />
        </Routes></ModuleAvailabilityGate>
        </Suspense>
        <Toaster />
        <Sonner />
      </BrowserRouter>
      </UnreadMessagesProvider>
    </QueryClientProvider>
  );
}
