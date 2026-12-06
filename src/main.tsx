// Cache bust: 2025-12-17T10:00:00
import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Comparativa from './pages/Comparativa';
import Index from './pages/Index';
import PublicTransport from './pages/PublicTransport';
import FormalizationGuide from './pages/FormalizationGuide';
import VerificarDocumento from './pages/VerificarDocumento';
import VerificarDomicilio from './pages/VerificarDomicilio';
import { applyTheme, getStoredTheme } from "./hooks/useTheme";
import "./index.css";
import { startDataUsageMeter } from "./lib/dataUsage";

// Aplica el tema guardado (claro por defecto) antes del primer render
applyTheme(getStoredTheme());
startDataUsageMeter();

const AppWrapper = lazy(() => import('./AppWrapper'));
const DriverTerminal = lazy(() => import('./pages/DriverTerminal'));
const Attendance = lazy(() => import('./pages/Attendance'));
const AttendanceAccess = lazy(() => import('./components/attendance/AttendanceAccess'));
const AttendanceMessagingBoundary = lazy(() => import('./components/attendance/AttendanceMessagingBoundary'));
const attendancePath = ['/asistencia', '/terminal-asistencia'].includes(window.location.pathname.replace(/\/$/, ''));
const driverTerminal = window.location.pathname.replace(/\/$/, '') === '/terminal-chofer';
const publicDocument = ['/comparativa', '/landing', '/buscar-transporte', '/guia-formalizacion'].includes(window.location.pathname.replace(/\/$/, '')) || window.location.pathname.startsWith('/verificar/');

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element not found");

createRoot(rootElement).render(
  <StrictMode>
    {driverTerminal ? <Suspense fallback={null}><DriverTerminal/></Suspense> : attendancePath ? <Suspense fallback={null}><AttendanceMessagingBoundary>{window.location.pathname.replace(/\/$/, '') === '/terminal-asistencia' ? <AttendanceAccess/> : <Attendance/>}</AttendanceMessagingBoundary></Suspense> : publicDocument ? <BrowserRouter><Routes><Route path="/comparativa" element={<Comparativa/>}/><Route path="/landing" element={<Index/>}/><Route path="/buscar-transporte" element={<PublicTransport/>}/><Route path="/guia-formalizacion" element={<FormalizationGuide/>}/><Route path="/verificar/domicilio/:hash" element={<VerificarDomicilio/>}/><Route path="/verificar/:hash" element={<VerificarDocumento/>}/></Routes></BrowserRouter> : <Suspense fallback={null}><AppWrapper /></Suspense>}
  </StrictMode>
);