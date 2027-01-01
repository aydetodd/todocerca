// Cache bust: 2025-12-17T10:00:00
import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from 'react-router-dom';
const Comparativa = lazy(() => import('./pages/Comparativa'));
const Index = lazy(() => import('./pages/Index'));
const PublicTransport = lazy(() => import('./pages/PublicTransport'));
const FormalizationGuide = lazy(() => import('./pages/FormalizationGuide'));
const CondicionesServicio = lazy(() => import('./pages/CondicionesServicio'));
const AttendanceManual = lazy(() => import('./pages/AttendanceManual'));
const AttendanceTerminalEntry = lazy(() => import('./pages/AttendanceTerminalEntry'));
const VerificarDocumento = lazy(() => import('./pages/VerificarDocumento'));
const VerificarDomicilio = lazy(() => import('./pages/VerificarDomicilio'));
import { applyTheme, getStoredTheme } from "./hooks/useTheme";
import "./index.css";
import { startDataUsageMeter } from "./lib/dataUsage";
import { AppLoading } from "./components/AppLoading";

// Aplica el tema guardado (claro por defecto) antes del primer render
applyTheme(getStoredTheme());
startDataUsageMeter();

const AppWrapper = lazy(() => import('./AppWrapper'));
const DriverTerminal = lazy(() => import('./pages/DriverTerminal'));
const Attendance = lazy(() => import('./pages/Attendance'));
const AttendanceAccess = lazy(() => import('./components/attendance/AttendanceAccess'));
const AttendanceReaderAccess = lazy(() => import('./components/attendance/AttendanceReaderAccess'));
const invitedReader = window.location.pathname.replace(/\/$/, '') === '/terminal-asistencia' && new URLSearchParams(window.location.search).get('acceso') === 'invitacion';
const AttendanceMessagingBoundary = lazy(() => import('./components/attendance/AttendanceMessagingBoundary'));
const attendancePath = ['/asistencia', '/terminal-asistencia'].includes(window.location.pathname.replace(/\/$/, ''));
const GafeteQr = lazy(() => import('./pages/GafeteQr'));
const gafeteQr = window.location.pathname.startsWith('/gafete-qr/');
const driverTerminal = window.location.pathname.replace(/\/$/, '') === '/terminal-chofer';
const publicDocument = ['/comparativa', '/landing', '/buscar-transporte', '/guia-formalizacion', '/condiciones-del-servicio', '/manual-reloj-checador-digital-2027', '/acceso-terminal-asistencia'].includes(window.location.pathname.replace(/\/$/, '')) || window.location.pathname.startsWith('/verificar/');

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element not found");

createRoot(rootElement).render(
  <StrictMode>
    {gafeteQr ? <Suspense fallback={<AppLoading />}><GafeteQr/></Suspense> : driverTerminal ? <Suspense fallback={<AppLoading />}><DriverTerminal/></Suspense> : invitedReader ? <Suspense fallback={<AppLoading />}><div className="min-h-screen bg-background text-foreground px-4 py-6 pb-40"><AttendanceReaderAccess redirectToReader={false}/></div></Suspense> : attendancePath ? <Suspense fallback={<AppLoading />}><AttendanceMessagingBoundary>{window.location.pathname.replace(/\/$/, '') === '/terminal-asistencia' ? <AttendanceAccess/> : <Attendance/>}</AttendanceMessagingBoundary></Suspense> : publicDocument ? <Suspense fallback={<AppLoading />}><BrowserRouter><Routes><Route path="/comparativa" element={<Comparativa/>}/><Route path="/landing" element={<Index/>}/><Route path="/buscar-transporte" element={<PublicTransport/>}/><Route path="/guia-formalizacion" element={<FormalizationGuide/>}/><Route path="/condiciones-del-servicio" element={<CondicionesServicio/>}/><Route path="/manual-reloj-checador-digital-2027" element={<AttendanceManual/>}/><Route path="/acceso-terminal-asistencia" element={<AttendanceTerminalEntry/>}/><Route path="/verificar/domicilio/:hash" element={<VerificarDomicilio/>}/><Route path="/verificar/:hash" element={<VerificarDocumento/>}/></Routes></BrowserRouter></Suspense> : <Suspense fallback={<AppLoading />}><AppWrapper /></Suspense>}
  </StrictMode>
);