import { openInternalComposer } from "@/lib/internalCompose";
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, Bus, Loader2, Users, Link, Trash2, CreditCard, Route, MapPin, Pencil, Eye, CheckSquare, Square, Crosshair, ChevronDown, ChevronUp, Cpu, Sparkles, Flame } from 'lucide-react';
import PrivateRouteDrivers from './PrivateRouteDrivers';
import { RouteEndpointsPicker } from './RouteEndpointsPicker';
import RouteTraceUploader from './RouteTraceUploader';
import UnidadGeocercasCobroDialog from './UnidadGeocercasCobroDialog';
import RouteParadasTarifasDialog from './RouteParadasTarifasDialog';

import { formatUnitLabel } from '@/lib/unitDisplay';
import { useHispanoamerica } from '@/hooks/useHispanoamerica';
import { PAISES_HISPANOAMERICA } from '@/data/paises-hispanoamerica';
import RutasMaestrasManager from './RutasMaestrasManager';
import Esp32LinkDialog from './Esp32LinkDialog';
import ConteoHeatmap from './ConteoHeatmap';


interface PrivateVehicle {
  id: string;
  nombre: string;
  descripcion: string;
  invite_token: string;
  is_available: boolean;
  created_at: string;
  route_geojson?: any;
  route_trace_filename?: string | null;
  route_origin_lat?: number | null;
  route_origin_lng?: number | null;
  route_destination_lat?: number | null;
  route_destination_lng?: number | null;
  route_geofence_radius_m?: number | null;
  route_group?: string | null;
}

interface Unit {
  id: string;
  nombre: string;
  placas: string | null;
  descripcion: string | null;
  cobro_tipo: 'por_viaje' | 'por_pasajero' | null;
  is_active: boolean;
  created_at: string;
  esp32_mac?: string | null;
  conteo_subscription_status?: string | null;
  conteo_subscription_end?: string | null;
}

const formatCobroTipo = (value: Unit['cobro_tipo']) => {
  if (value === 'por_viaje') return 'Cobra por viaje';
  if (value === 'por_pasajero') return 'Cobra por pasajero';
  return 'Sin tipo de cobro';
};

interface PrivateRouteManagementProps {
  proveedorId: string;
  businessName: string;
  transportType?: 'publico' | 'foraneo' | 'privado' | 'taxi' | 'taxi_colectivo';
}

// Mapa UI → route_type de productos. 'publico' = Transporte Urbano.
const ROUTE_TYPE_DB: Record<string, string> = { publico: 'urbana', foraneo: 'foranea', privado: 'privada', taxi: 'taxi', taxi_colectivo: 'taxi_colectivo' };
const ETIQUETA_TIPO: Record<string, string> = { publico: 'Ruta urbana', foraneo: 'Ruta foránea', privado: 'Ruta privada', taxi: 'Taxi', taxi_colectivo: 'Taxi colectivo' };
// El flujo antiguo de "Transporte Público" (línea UNE) fue sustituido por el flujo foráneo.
const LEGACY_PUBLICO = false;

export default function PrivateRouteManagement({ proveedorId, businessName, transportType = 'privado' }: PrivateRouteManagementProps) {
  // Urbano, Foráneo y Taxi Colectivo comparten el mismo flujo (trazado, geocercas A/B, catálogo por municipio).
  const esTrazado = transportType === 'foraneo' || transportType === 'publico' || transportType === 'taxi_colectivo';
  const routeTypeDb = ROUTE_TYPE_DB[transportType] || 'privada';
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState<PrivateVehicle[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [driversCount, setDriversCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [subscriptionStatus, setSubscriptionStatus] = useState<{
    subscribed: boolean;
    quantity: number;
    subscription_end?: string;
  } | null>(null);
  const [checkingSubscription, setCheckingSubscription] = useState(true);
  const [addingUnit, setAddingUnit] = useState(false);
  const [isRouteDialogOpen, setIsRouteDialogOpen] = useState(false);
  const [isUnitDialogOpen, setIsUnitDialogOpen] = useState(false);
  const [isQuantityDialogOpen, setIsQuantityDialogOpen] = useState(false);
  const [slotsToBuy, setSlotsToBuy] = useState<number>(1);
  const [deleteVehicleId, setDeleteVehicleId] = useState<string | null>(null);
  const [deleteUnitId, setDeleteUnitId] = useState<string | null>(null);
  const [showDrivers, setShowDrivers] = useState(false);
  const [endpointsOpenFor, setEndpointsOpenFor] = useState<string | null>(null);
  const [cobroFor, setCobroFor] = useState<{ id: string; nombre: string } | null>(null);
  const [paradasFor, setParadasFor] = useState<{ id: string; nombre: string } | null>(null);

  const [newVehicle, setNewVehicle] = useState({ nombre: '', descripcion: '' });
  const [newUnit, setNewUnit] = useState({ nombre: '', placas: '', descripcion: '', cobro_tipo: '' as '' | 'por_viaje' | 'por_pasajero' });
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editUnit, setEditUnit] = useState({ nombre: '', placas: '', descripcion: '', cobro_tipo: '' as '' | 'por_viaje' | 'por_pasajero' });
  const [esp32UnitId, setEsp32UnitId] = useState<string | null>(null);
  const [heatmapUnitId, setHeatmapUnitId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'units' | 'routes' | 'drivers' | 'catalogo'>('units');
  
  // Geography & route catalog state for public/foraneo routes
  const [selectedPais, setSelectedPais] = useState('MX');
  const [selectedEstado, setSelectedEstado] = useState('');
  const [selectedCiudad, setSelectedCiudad] = useState('');
  const [selectedLinea, setSelectedLinea] = useState('');
  const [selectedNombreRuta, setSelectedNombreRuta] = useState('');
  const [rutasCatalogo, setRutasCatalogo] = useState<any[]>([]);
  const [rutasLocalData, setRutasLocalData] = useState<any[]>([]);
  const [catalogoForaneo, setCatalogoForaneo] = useState<string[]>([]);
  const [foraneoNuevaModo, setForaneoNuevaModo] = useState(false);
  
  const { loading: geoLoading, getNivel1, getNivel2 } = useHispanoamerica();
  
  const selectedPaisData = PAISES_HISPANOAMERICA.find(p => p.codigo === selectedPais);
  const nivel1Options = selectedPais ? getNivel1(selectedPais) : [];
  const nivel2Options = selectedEstado ? getNivel2(selectedPais, selectedEstado) : [];
  
  // Fetch route catalog names for the selected city
  useEffect(() => {
    if (LEGACY_PUBLICO && selectedCiudad && selectedEstado) {
      supabase
        .from('rutas_catalogo')
        .select('*')
        .eq('tipo', 'publico')
        .eq('ciudad', selectedCiudad)
        .eq('is_active', true)
        .order('linea_numero')
        .then(({ data }) => setRutasCatalogo(data || []));
    }
  }, [transportType, selectedCiudad, selectedEstado]);

  // Load local route data (UNE Hermosillo, etc.) for dynamic line/name filtering
  useEffect(() => {
    if (LEGACY_PUBLICO && selectedCiudad) {
      const citySlug = selectedCiudad.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '-');
      fetch(`/data/rutas/rutas-une-${citySlug}.json`)
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data?.rutas) {
            setRutasLocalData(data.rutas);
          } else {
            setRutasLocalData([]);
          }
        })
        .catch(() => setRutasLocalData([]));
    } else {
      setRutasLocalData([]);
    }
  }, [transportType, selectedCiudad]);

  // Catálogo compartido por municipio para rutas foráneas
  useEffect(() => {
    if (!esTrazado || !selectedEstado || !selectedCiudad) {
      setCatalogoForaneo([]);
      return;
    }
    supabase
      .from('productos')
      .select('nombre')
      .eq('route_type', routeTypeDb)
      .eq('estado', selectedEstado)
      .eq('ciudad', selectedCiudad)
      .not('nombre', 'is', null)
      .then(({ data }) => {
        const uniq = Array.from(new Set((data || []).map((r: any) => (r.nombre || '').trim()).filter(Boolean)))
          .sort((a, b) => a.localeCompare(b));
        setCatalogoForaneo(uniq);
        setForaneoNuevaModo(uniq.length === 0);
      });
  }, [transportType, selectedEstado, selectedCiudad]);


  // Derive available lines and route names from local data
  const availableLines = React.useMemo(() => {
    if (rutasLocalData.length === 0) return [];
    const lineMap = new Map<string, string>();
    rutasLocalData.forEach((r: any) => {
      const key = r.linea === 0 ? 'Especial' : String(r.linea);
      if (!lineMap.has(key)) {
        lineMap.set(key, r.linea === 0 ? 'Especial' : `Línea ${r.linea}`);
      }
    });
    return Array.from(lineMap.entries()).sort((a, b) => {
      if (a[0] === 'Especial') return 1;
      if (b[0] === 'Especial') return -1;
      return Number(a[0]) - Number(b[0]);
    });
  }, [rutasLocalData]);

  const routeNamesForLine = React.useMemo(() => {
    if (!selectedLinea || rutasLocalData.length === 0) return [];
    return rutasLocalData.filter((r: any) => {
      const key = r.linea === 0 ? 'Especial' : String(r.linea);
      return key === selectedLinea;
    });
  }, [selectedLinea, rutasLocalData]);

  // Auto-select route name when only one option exists for the selected line
  useEffect(() => {
    if (routeNamesForLine.length === 1 && routeNamesForLine[0].ramal) {
      setSelectedNombreRuta(routeNamesForLine[0].ramal);
    }
  }, [routeNamesForLine]);

  const { toast } = useToast();

  useEffect(() => {
    checkSubscription();
    fetchVehicles();
    fetchUnits();
    fetchDriversCount();
  }, [proveedorId]);

  // Auto-refresh when user returns from Stripe tab
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkSubscription();
        fetchUnits();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [proveedorId]);

  const fetchDriversCount = async () => {
    try {
      const { count, error } = await supabase
        .from('choferes_empresa')
        .select('id', { count: 'exact', head: true })
        .eq('proveedor_id', proveedorId)
        .eq('transport_type', transportType);
      if (!error && count !== null) setDriversCount(count);
    } catch (error) {
      console.error('Error fetching drivers count:', error);
    }
  };

  const checkSubscription = async () => {
    try {
      setCheckingSubscription(true);
      const routeTypeMap = ROUTE_TYPE_DB;
      const { data, error } = await supabase.functions.invoke('add-private-vehicle', {
        body: { action: 'status', transportType: routeTypeMap[transportType] || 'privada' }
      });

      if (error) throw error;

      if (data?.action === 'status') {
        setSubscriptionStatus({
          subscribed: data.subscribed,
          quantity: data.quantity,
          subscription_end: data.subscription_end,
        });
      } else {
        setSubscriptionStatus({ subscribed: false, quantity: 0 });
      }
    } catch (error) {
      console.error('Error checking subscription:', error);
      setSubscriptionStatus({ subscribed: false, quantity: 0 });
    } finally {
      setCheckingSubscription(false);
    }
  };

  const fetchVehicles = async () => {
    try {
      const routeTypeMap = ROUTE_TYPE_DB;
      const routeType = routeTypeMap[transportType] || 'privada';
      
      // First get the transport category to filter properly
      const { data: category } = await supabase
        .from('product_categories')
        .select('id')
        .eq('name', 'Rutas de Transporte')
        .single();

      let query = supabase
        .from('productos')
        .select('id, nombre, descripcion, invite_token, is_available, created_at, route_geojson, route_trace_filename, route_origin_lat, route_origin_lng, route_destination_lat, route_destination_lng, route_geofence_radius_m, route_group')
        .eq('proveedor_id', proveedorId)
        .eq('route_type', routeType)
        .eq('is_mobile', true)
        .order('created_at', { ascending: true });

      if (category) {
        query = query.eq('category_id', category.id);
      }

      if (transportType === 'privado') {
        query = query.eq('is_private', true);
      }

      const { data, error } = await query;
      if (error) throw error;
      setVehicles((data || []) as PrivateVehicle[]);
    } catch (error) {
      console.error('Error fetching vehicles:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUnits = async () => {
    try {
      const { data, error } = await supabase
        .from('unidades_empresa')
        .select('*')
        .eq('proveedor_id', proveedorId)
        .eq('transport_type', transportType)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setUnits((data || []) as Unit[]);
    } catch (error) {
      console.error('Error fetching units:', error);
    }
  };

  // Check if there are available subscription slots (paid but not yet registered)
  const availableSlots = (subscriptionStatus?.quantity || 0) - units.length;
  const hasAvailableSlot = availableSlots > 0;

  // Open quantity dialog when no slots available; otherwise open the registration form
  const handleAddUnitClick = async () => {
    if (hasAvailableSlot) {
      setIsUnitDialogOpen(true);
      return;
    }
    setSlotsToBuy(1);
    setIsQuantityDialogOpen(true);
  };

  // Purchase N slots via Stripe (single subscription with quantity = N)
  const handleBuySlots = async (qty: number) => {
    try {
      setAddingUnit(true);
      const routeTypeMap2 = ROUTE_TYPE_DB;
      const { data, error } = await supabase.functions.invoke('add-private-vehicle', {
        body: {
          action: 'add',
          transportType: routeTypeMap2[transportType] || 'privada',
          uiTransportType: transportType,
          quantity: qty,
        },
      });

      if (error) throw error;

      if (data?.action === 'checkout' && data?.url) {
        window.open(data.url, '_blank');
        toast({
          title: "Redirigiendo a Stripe",
          description: `Pago por ${qty} unidad(es). Al volver podrás registrarlas.`,
        });
        setIsQuantityDialogOpen(false);
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || 'No se pudo procesar',
        variant: "destructive",
      });
    } finally {
      setAddingUnit(false);
    }
  };

  // Register unit from the dialog (only when slot is available)
  const handleAddUnit = async () => {
    if (!newUnit.nombre.trim()) {
      toast({ title: "Error", description: "El nombre es obligatorio", variant: "destructive" });
      return;
    }

    try {
      setAddingUnit(true);
      const { error } = await supabase
        .from('unidades_empresa')
        .insert({
          proveedor_id: proveedorId,
          nombre: newUnit.nombre.trim(),
          placas: newUnit.placas.trim() || null,
          descripcion: newUnit.descripcion.trim() || null,
          transport_type: transportType,
          cobro_tipo: newUnit.cobro_tipo || null,
        } as any);

      if (error) throw error;

      toast({
        title: "✅ Unidad registrada",
        description: `"${newUnit.nombre.trim()}" agregada a tu flota.`,
      });
      setIsUnitDialogOpen(false);
      setNewUnit({ nombre: '', placas: '', descripcion: '', cobro_tipo: '' });
      fetchUnits();
      checkSubscription();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || 'No se pudo procesar',
        variant: "destructive",
      });
    } finally {
      setAddingUnit(false);
    }
  };

  // After successful Stripe payment, refresh subscription and open registration form
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('private_route') === 'success') {
      // Refresh subscription, then open the unit dialog
      checkSubscription().then(() => {
        setIsUnitDialogOpen(true);
        toast({
          title: "✅ Suscripción activa",
          description: "Ahora registra los datos de tu nueva unidad.",
        });
      });
    }
  }, [proveedorId]);

  const handleSaveUnit = async (unitId: string) => {
    if (!editUnit.nombre.trim()) return;
    if (!editUnit.cobro_tipo) {
      toast({ title: "Elige la modalidad de cobro", description: "Marca si esta unidad cobra por viaje o por pasajero.", variant: "destructive" });
      return;
    }
    try {
      const { error } = await supabase
        .from('unidades_empresa')
        .update({
          nombre: editUnit.nombre.trim(),
          placas: editUnit.placas.trim() || null,
          descripcion: editUnit.descripcion.trim() || null,
          cobro_tipo: editUnit.cobro_tipo || null,
        } as any)
        .eq('id', unitId);

      if (error) throw error;
      toast({ title: "Unidad actualizada" });
      setEditingUnitId(null);
      fetchUnits();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleDeleteUnit = async () => {
    if (!deleteUnitId) return;
    try {
      const { error } = await supabase
        .from('unidades_empresa')
        .delete()
        .eq('id', deleteUnitId);

      if (error) throw error;
      toast({ title: "Unidad eliminada" });
      setDeleteUnitId(null);
      fetchUnits();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleActivateConteo = async (unitId: string, unitNombre: string) => {
    try {
      const ok = window.confirm(
        `Conteo Inteligente para "${unitNombre}"\n\n` +
        `• $500 MXN al año por esta unidad\n` +
        `• Procesa eventos del sensor ESP32\n` +
        `• Panel del chofer en tiempo real\n` +
        `• Reportes y mapa de paradas reales\n\n` +
        `¿Continuar al pago?`
      );
      if (!ok) return;
      const returnTo = window.location.pathname + window.location.search;
      const { data, error } = await supabase.functions.invoke('create-conteo-checkout', {
        body: { unit_id: unitId, returnTo },
      });
      if (error) throw error;
      if (data?.url) {
        window.open(data.url, '_blank');
        toast({ title: "Pago abierto en otra pestaña", description: "Cuando termines vuelve aquí y la unidad se activará automáticamente." });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || 'No se pudo iniciar el pago', variant: "destructive" });
    }
  };

  // Sync Conteo Inteligente subscriptions on mount, on tab focus, and after checkout
  useEffect(() => {
    const sync = async () => {
      try {
        await supabase.functions.invoke('check-conteo-subscription');
        fetchUnits();
      } catch (e) {
        console.warn('check-conteo-subscription failed', e);
      }
    };
    sync();
    const params = new URLSearchParams(window.location.search);
    if (params.get('conteo_success') === 'true') {
      toast({ title: "✅ Conteo Inteligente activado", description: "La unidad ya está habilitada." });
      // Poll a few times in case Stripe sub isn't visible yet
      let attempts = 0;
      const poll = setInterval(async () => {
        attempts++;
        await sync();
        if (attempts >= 5) clearInterval(poll);
      }, 2000);
      // Clean URL
      const url = new URL(window.location.href);
      url.searchParams.delete('conteo_success');
      url.searchParams.delete('unit_id');
      window.history.replaceState({}, '', url.pathname + (url.search || ''));
    }
    // Re-sync when user returns to the tab (after paying in another tab)
    const onFocus = () => { sync(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [proveedorId]);

  const handleCreateRoute = async () => {
    // Validation based on transport type
    if (LEGACY_PUBLICO) {
      if (!selectedLinea || !selectedPais || !selectedEstado || !selectedCiudad) {
        toast({ title: "Error", description: "Selecciona país, estado, ciudad y número de línea", variant: "destructive" });
        return;
      }
      const matchedLocalRoute = rutasLocalData.find((r: any) => {
        const key = r.linea === 0 ? 'Especial' : String(r.linea);
        const selectedLabel = (selectedNombreRuta || '').trim();
        const routeLabel = (r.ramal || '').trim();
        return key === selectedLinea && routeLabel === selectedLabel;
      });

      const routeName = matchedLocalRoute?.nombre || (
        selectedNombreRuta
          ? `Línea ${selectedLinea} - ${selectedNombreRuta}`
          : `Línea ${selectedLinea}`
      );
      
      try {
        const { data: category } = await supabase
          .from('product_categories')
          .select('id')
          .eq('name', 'Rutas de Transporte')
          .single();
        if (!category) throw new Error('Categoría no encontrada');

        const { error } = await supabase
          .from('productos')
          .insert({
            nombre: routeName,
            descripcion: newVehicle.descripcion || `Transporte público - ${selectedCiudad}`,
            precio: 0,
            stock: 1,
            unit: 'viaje',
            proveedor_id: proveedorId,
            category_id: category.id,
            route_type: 'urbana',
            is_private: false,
            is_mobile: true,
            is_available: true,
            pais: selectedPais,
            estado: selectedEstado,
            ciudad: selectedCiudad,
          });
        if (error) throw error;

        toast({ title: "¡Ruta registrada!", description: `"${routeName}" agregada.` });
        setIsRouteDialogOpen(false);
        setNewVehicle({ nombre: '', descripcion: '' });
        setSelectedLinea('');
        setSelectedNombreRuta('');
        fetchVehicles();
      } catch (error: any) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
      }
      return;
    }

    if (!newVehicle.nombre.trim()) {
      toast({ title: "Error", description: "El nombre de la ruta es obligatorio", variant: "destructive" });
      return;
    }

    try {
      const categoryName = transportType === 'taxi' ? 'Taxi' : 'Rutas de Transporte';
      const { data: category } = await supabase
        .from('product_categories')
        .select('id')
        .eq('name', categoryName)
        .single();

      if (!category) throw new Error('Categoría no encontrada');

      const { error } = await supabase
        .from('productos')
        .insert({
          nombre: newVehicle.nombre,
          descripcion: newVehicle.descripcion || `${ETIQUETA_TIPO[transportType] || 'Ruta'} - ${businessName}`,
          precio: 0,
          stock: 1,
          unit: 'viaje',
          proveedor_id: proveedorId,
          category_id: category.id,
          route_type: routeTypeDb,
          is_private: transportType === 'privado',
          is_mobile: true,
          is_available: true,
          pais: selectedPais || 'MX',
          estado: selectedEstado || null,
          ciudad: selectedCiudad || null,
        });

      if (error) throw error;

      toast({
        title: "¡Ruta registrada!",
        description: `"${newVehicle.nombre}" agregada.`,
      });

      setIsRouteDialogOpen(false);
      setNewVehicle({ nombre: '', descripcion: '' });
      fetchVehicles();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleDeleteRoute = async () => {
    if (!deleteVehicleId) return;
    try {
      const { error } = await supabase
        .from('productos')
        .delete()
        .eq('id', deleteVehicleId);

      if (error) throw error;
      toast({ title: "Ruta eliminada" });
      setDeleteVehicleId(null);
      fetchVehicles();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const sendInternalInviteLink = (vehicle: PrivateVehicle) => {
    const link = `${window.location.origin}/mapa?type=ruta&token=${vehicle.invite_token}`;
    const mensaje = encodeURIComponent(
      `🚌 *${businessName}*\n\nSigue en tiempo real la ruta *"${vehicle.nombre}"*:\n\n${link}\n\n⚠️ Este enlace es personal e intransferible.\n\n📱 Descarga la app: https://todocerca.mx`
    );
    openInternalComposer(decodeURIComponent(mensaje));
    toast({ title: "Compartir en TodoCerca", description: "Envía el enlace personalizado al pasajero" });
  };

  if (loading || checkingSubscription) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
          <p className="text-muted-foreground">Cargando...</p>
        </CardContent>
      </Card>
    );
  }



  return (
    <div className="space-y-4">
      {/* Fleet view button for admin */}
      {(vehicles.length > 0 || units.length > 0) && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                  <Bus className="h-5 w-5 text-amber-700" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-foreground">Mi Flota</p>
                  <p className="text-xs text-muted-foreground">
                    {units.length} unidad(es) · {driversCount} chofer(es) · {vehicles.length} ruta(s)
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => navigate(`/mapa?fleet=true&fleetType=${transportType}`)}
                className="shrink-0 bg-amber-500 hover:bg-amber-600 text-black font-bold"
              >
                <Eye className="h-4 w-4 mr-1" />
                Ver en Mapa
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tab switcher - Orden: Unidades → Rutas → Choferes */}
      <div className="flex gap-1">
        <Button
          variant={activeTab === 'units' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('units')}
          className="flex-1 text-xs px-2"
        >
          1. Unidades ({units.length})
        </Button>
        <Button
          variant={activeTab === 'routes' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('routes')}
          className="flex-1 text-xs px-2"
        >
          2. Rutas ({vehicles.length})
        </Button>
        <Button
          variant={activeTab === 'drivers' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('drivers')}
          className="flex-1 text-xs px-2"
        >
          3. Choferes ({driversCount})
        </Button>
        {transportType === 'foraneo' && (
          <Button
            variant={activeTab === 'catalogo' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('catalogo')}
            className="flex-1 text-xs px-2"
          >
            4. Catálogo
          </Button>
        )}
      </div>

      {activeTab === 'catalogo' && transportType === 'foraneo' && (
        <RutasMaestrasManager proveedorId={proveedorId} />
      )}

      {/* === UNITS TAB (subscription billing unit) === */}
      {activeTab === 'units' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bus className="h-5 w-5" />
              1. Unidades {transportType === 'taxi' ? '/ Taxis' : '/ Autobuses'}
            </CardTitle>
            <CardDescription>
              Cada unidad requiere una suscripción de{' '}
              <span className="font-bold text-primary">$800 MXN/año</span>
              . Registra tus unidades con placas o No. económico.

            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Subscription status */}
            {subscriptionStatus?.subscribed ? (
              <div className="bg-muted/30 p-3 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">📦 Inventario de unidades</p>
                  <Badge variant="default">Activa</Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-background rounded p-2">
                    <p className="text-xs text-muted-foreground">Pagadas</p>
                    <p className="text-lg font-bold text-foreground">{subscriptionStatus.quantity}</p>
                  </div>
                  <div className="bg-background rounded p-2">
                    <p className="text-xs text-muted-foreground">Registradas</p>
                    <p className="text-lg font-bold text-foreground">{units.length}</p>
                  </div>
                  <div className={`rounded p-2 ${availableSlots > 0 ? 'bg-primary/10' : 'bg-background'}`}>
                    <p className="text-xs text-muted-foreground">Disponibles</p>
                    <p className={`text-lg font-bold ${availableSlots > 0 ? 'text-primary' : 'text-foreground'}`}>{Math.max(0, availableSlots)}</p>
                  </div>
                </div>
                {availableSlots > 0 && (
                  <p className="text-xs text-primary font-medium">
                    ⚡ Tienes {availableSlots} cupo(s) pagado(s) listos para registrar una unidad.
                  </p>
                )}
                {subscriptionStatus.subscription_end && (
                  <p className="text-xs text-muted-foreground">
                    Renovación: {new Date(subscriptionStatus.subscription_end).toLocaleDateString('es-MX')}
                  </p>
                )}
              </div>
            ) : (
              <Alert>
                <CreditCard className="h-4 w-4" />
                <AlertDescription>
                  <span className="font-medium">Suscripción requerida:</span>{' '}
                  <span className="font-bold text-primary">$800 MXN/año</span> por unidad. Pago seguro vía Stripe.

                </AlertDescription>
              </Alert>
            )}

            {/* Existing units list */}
            {units.length > 0 && (
              <div className="space-y-2">
                {units.map((unit) => (
                  <Card key={unit.id} className="border">
                    <CardContent className="p-3">
                      {transportType === 'taxi_colectivo' && (
                        <div className="mb-2 rounded-md bg-muted/40 p-2">
                          <p className="text-xs font-medium text-foreground">¿Cuántos pasajeros le caben a tu taxi? <span className="text-muted-foreground">(sin contar al chofer, que ya tiene su lugar)</span></p>
                          <div className="mt-1 flex items-center gap-2">
                            {[3, 4, 5, 6].map((n) => {
                              const actual = Number((unit as any).capacidad_pasajeros) || 4;
                              return (
                                <Button key={n} type="button" size="sm" variant={actual === n ? 'default' : 'outline'} className="h-9 w-12 text-base"
                                  onClick={async () => {
                                    const { error } = await supabase.from('unidades_empresa').update({ capacidad_pasajeros: n } as any).eq('id', unit.id);
                                    if (error) { toast({ title: 'No se pudo guardar', description: error.message, variant: 'destructive' }); return; }
                                    setUnits((prev) => prev.map((u) => u.id === unit.id ? ({ ...u, capacidad_pasajeros: n } as any) : u));
                                    toast({ title: `Listo: le caben ${n} pasajeros` });
                                  }}>{n}</Button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {editingUnitId === unit.id ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-3 gap-2">
                            <Input
                              value={editUnit.nombre}
                              onChange={(e) => setEditUnit({ ...editUnit, nombre: e.target.value })}
                              placeholder="No. Económico"
                              className="h-8 text-sm"
                            />
                            <Input
                              value={editUnit.placas}
                              onChange={(e) => setEditUnit({ ...editUnit, placas: e.target.value })}
                              placeholder="Placas"
                              className="h-8 text-sm"
                            />
                            <Input
                              value={editUnit.descripcion}
                              onChange={(e) => setEditUnit({ ...editUnit, descripcion: e.target.value })}
                              placeholder="Descripción"
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant={editUnit.cobro_tipo === 'por_viaje' ? 'default' : 'outline'}
                              className="h-9 text-xs justify-start gap-2"
                              onClick={() => setEditUnit({ ...editUnit, cobro_tipo: 'por_viaje' })}
                            >
                              {editUnit.cobro_tipo === 'por_viaje' ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                              Por viaje
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant={editUnit.cobro_tipo === 'por_pasajero' ? 'default' : 'outline'}
                              className="h-9 text-xs justify-start gap-2"
                              onClick={() => setEditUnit({ ...editUnit, cobro_tipo: 'por_pasajero' })}
                            >
                              {editUnit.cobro_tipo === 'por_pasajero' ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                              Por pasajero
                            </Button>
                          </div>
                          <div className="flex gap-1">
                            <Button size="sm" variant="default" className="h-7 text-xs" disabled={!editUnit.cobro_tipo} onClick={() => handleSaveUnit(unit.id)}>
                              Guardar
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditingUnitId(null)}>
                              Cancelar
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Bus className="h-4 w-4 text-amber-500 shrink-0" />
                              <h4 className="font-semibold text-sm">{formatUnitLabel(unit)}</h4>
                              {unit.esp32_mac && (
                                <Badge variant="outline" className="text-[10px] gap-1">
                                  <Cpu className="h-3 w-3" /> ESP32
                                </Badge>
                              )}
                              {unit.conteo_subscription_status === 'active' && (
                                <Badge className="text-[10px] gap-1 bg-emerald-600 hover:bg-emerald-600">
                                  <Sparkles className="h-3 w-3" /> Conteo
                                </Badge>
                              )}
                            </div>
                            <Badge variant={unit.cobro_tipo ? 'secondary' : 'destructive'} className="mt-2 text-[11px]">
                              {formatCobroTipo(unit.cobro_tipo)}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {unit.conteo_subscription_status !== 'active' ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                title="Activar Conteo Inteligente ($500/año)"
                                onClick={() => handleActivateConteo(unit.id, unit.nombre)}
                              >
                                <Sparkles className="h-3 w-3 text-emerald-600" />
                              </Button>
                            ) : (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  title="Vincular ESP32 contador de pasajeros"
                                  onClick={() => setEsp32UnitId(unit.id)}
                                >
                                  <Cpu className={`h-3 w-3 ${unit.esp32_mac ? 'text-primary' : ''}`} />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  title="Mapa de calor - conteo de pasajeros"
                                  onClick={() => setHeatmapUnitId(unit.id)}
                                >
                                  <Flame className="h-3 w-3 text-orange-500" />
                                </Button>
                              </>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                setEditingUnitId(unit.id);
                                setEditUnit({ nombre: unit.nombre, placas: unit.placas || '', descripcion: unit.descripcion || '', cobro_tipo: ((unit as any).cobro_tipo as any) || '' });
                              }}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive"
                              onClick={() => setDeleteUnitId(unit.id)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {/* Add unit button */}
            <Button
              onClick={handleAddUnitClick}
              disabled={addingUnit}
              className="w-full"
              variant={hasAvailableSlot ? 'default' : 'outline'}
            >
              {addingUnit ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Procesando...</>
              ) : hasAvailableSlot ? (
                <><Plus className="h-4 w-4 mr-2" /> Registrar Unidad ({availableSlots} disponible{availableSlots > 1 ? 's' : ''})</>
              ) : (
                <><CreditCard className="h-4 w-4 mr-2" /> Comprar cupos para registrar unidades</>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* === DRIVERS TAB (second step - assign drivers to units) === */}
      {activeTab === 'drivers' && (
        <PrivateRouteDrivers
          proveedorId={proveedorId}
          productoId={vehicles[0]?.id || ''}
          vehicleName="Empresa"
          businessName={businessName}
          transportType={transportType}
          onDriversChanged={fetchDriversCount}
        />
      )}

      {/* === ROUTES TAB (third step - routes are what passengers follow) === */}
      {activeTab === 'routes' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Route className="h-5 w-5" />
              2. Rutas / Nomenclaturas
            </CardTitle>
            <CardDescription>
              Las rutas son lo más importante para los pasajeros. Registra todas las rutas que cubres (ilimitadas y sin costo).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {vehicles.length > 0 && (
              <div className="space-y-2">
                {vehicles.map((vehicle) => (
                  <Card key={vehicle.id} className="border-2 border-white/40">
                    <CardContent className="p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <MapPin className="h-5 w-5 text-primary shrink-0" />
                            <h4 className="font-semibold text-base md:text-lg">{vehicle.nombre}</h4>
                          </div>
                          {vehicle.descripcion && (
                            <p className="text-xs text-muted-foreground mt-1 ml-6">
                              {vehicle.descripcion}
                            </p>
                          )}
                          {(transportType === 'privado' || esTrazado) && vehicle.route_origin_lat != null && vehicle.route_destination_lat != null && (
                            <p className="text-[11px] text-muted-foreground mt-1 ml-6">
                              ✓ Inicio y final configurados (radio {vehicle.route_geofence_radius_m ?? 50} m)
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => setDeleteVehicleId(vehicle.id)}
                            title="Eliminar ruta"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>

                      {(transportType === 'privado' || esTrazado) && (
                        <>
                          <Button
                            type="button"
                            variant={vehicle.route_origin_lat != null && vehicle.route_destination_lat != null ? "outline" : "default"}
                            size="lg"
                            className="w-full justify-between h-auto min-h-11 whitespace-normal text-left"
                            onClick={() => setEndpointsOpenFor(endpointsOpenFor === vehicle.id ? null : vehicle.id)}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Crosshair className="h-4 w-4" />
                              {vehicle.route_origin_lat != null ? 'Editar inicio y final en el mapa' : 'Definir inicio y final en el mapa'}
                            </span>
                            {endpointsOpenFor === vehicle.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </Button>

                          {endpointsOpenFor === vehicle.id && (
                            <div className="pt-2 border-t">
                              <RouteEndpointsPicker
                                productoId={vehicle.id}
                                initial={{
                                  origin: vehicle.route_origin_lat != null && vehicle.route_origin_lng != null
                                    ? { lat: Number(vehicle.route_origin_lat), lng: Number(vehicle.route_origin_lng) } : null,
                                  destination: vehicle.route_destination_lat != null && vehicle.route_destination_lng != null
                                    ? { lat: Number(vehicle.route_destination_lat), lng: Number(vehicle.route_destination_lng) } : null,
                                  radius: vehicle.route_geofence_radius_m ?? 50,
                                }}
                                onSaved={({ origin, destination, radius }) => {
                                  setVehicles(prev => prev.map(v => v.id === vehicle.id ? {
                                    ...v,
                                    route_origin_lat: origin.lat,
                                    route_origin_lng: origin.lng,
                                    route_destination_lat: destination.lat,
                                    route_destination_lng: destination.lng,
                                    route_geofence_radius_m: radius,
                                  } : v));
                                  setEndpointsOpenFor(null);
                                }}
                              />
                            </div>
                          )}

                          {/* Grupo / Clasificación oculto por solicitud del usuario */}


                          <div className="pt-2 border-t">
                            <Label className="text-xs font-medium">Trazado de la ruta</Label>
                            <p className="text-[10px] text-muted-foreground mb-2">
                              Dibuja el recorrido a mano sobre el mapa.
                            </p>
                            <RouteTraceUploader
                              productoId={vehicle.id}
                              hasTrace={!!vehicle.route_geojson}
                              filename={vehicle.route_trace_filename || null}
                              onChanged={() => fetchVehicles()}
                            />
                          </div>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="w-full justify-start gap-2 border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
                            onClick={() => setCobroFor({ id: vehicle.id, nombre: vehicle.nombre })}
                            disabled={!vehicle.route_geojson}
                            title={vehicle.route_geojson ? 'Definir zonas de cobro IDA / VUELTA' : 'Primero dibuja el trazado de la ruta'}
                          >
                            💲 Geocercas de cobro (ida / vuelta)
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="w-full justify-start gap-2 border-blue-500/40 text-blue-300 hover:bg-blue-500/10"
                            onClick={() => setParadasFor({ id: vehicle.id, nombre: vehicle.nombre })}
                            disabled={!vehicle.route_geojson}
                            title={vehicle.route_geojson ? 'Definir paradas A, A1, A2... B y matriz de precios por tramo' : 'Primero dibuja el trazado de la ruta'}
                          >
                            📍 Paradas y tarifas por tramo (cobro QR)
                          </Button>


                          {transportType === 'privado' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => sendInternalInviteLink(vehicle)}
                              title="Enviar enlace de pasajero en TodoCerca"
                              className="w-full"
                            >
                              <Link className="h-3 w-3 mr-1" />
                              Link Pasajeros
                            </Button>
                          )}
                        </>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            <Button onClick={() => setIsRouteDialogOpen(true)} className="w-full" variant="outline">
              <Plus className="h-4 w-4 mr-2" />
              Agregar Ruta
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Dialog: ask how many unit slots to purchase */}
      <Dialog open={isQuantityDialogOpen} onOpenChange={setIsQuantityDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              ¿Cuántas unidades vas a registrar?
            </DialogTitle>
            <DialogDescription>
              Cada unidad cuesta <span className="font-bold text-primary">$800 MXN/año</span>. Paga por todas tus unidades en un solo cobro y luego registras los datos de cada una.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex items-center justify-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-12 w-12 text-2xl"
                onClick={() => setSlotsToBuy((q) => Math.max(1, q - 1))}
                disabled={slotsToBuy <= 1}
              >
                −
              </Button>
              <Input
                type="number"
                min={1}
                max={500}
                value={slotsToBuy}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  setSlotsToBuy(isNaN(v) ? 1 : Math.max(1, Math.min(500, v)));
                }}
                className="h-12 w-24 text-center text-2xl font-bold"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-12 w-12 text-2xl"
                onClick={() => setSlotsToBuy((q) => Math.min(500, q + 1))}
              >
                +
              </Button>
            </div>
            <div className="bg-muted/40 rounded-lg p-4 text-center space-y-1">
              <p className="text-xs text-muted-foreground">Total a pagar (anual)</p>
              <p className="text-3xl font-bold text-primary">
                ${(slotsToBuy * 800).toLocaleString('es-MX')} MXN
              </p>
              <p className="text-xs text-muted-foreground">
                {slotsToBuy} unidad{slotsToBuy > 1 ? 'es' : ''} × $800 MXN
              </p>
            </div>
            <p className="text-xs text-muted-foreground text-center">
              Después del pago tendrás <strong>{slotsToBuy}</strong> cupo{slotsToBuy > 1 ? 's' : ''} en tu inventario para ir registrando cada unidad (placas, número económico, etc.).
            </p>
            <Button
              className="w-full"
              size="lg"
              disabled={addingUnit}
              onClick={() => handleBuySlots(slotsToBuy)}
            >
              {addingUnit ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Redirigiendo a Stripe...</>
              ) : (
                <><CreditCard className="h-4 w-4 mr-2" /> Pagar ${(slotsToBuy * 800).toLocaleString('es-MX')} MXN</>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog for adding a new unit */}
      <Dialog open={isUnitDialogOpen} onOpenChange={setIsUnitDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bus className="h-5 w-5" />
              Agregar Unidad
            </DialogTitle>
            <DialogDescription>
              Tienes {availableSlots} cupo(s) disponible(s) en tu inventario. Registra los datos de esta unidad.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="unitName">No. Económico o Nombre *</Label>
              <Input
                id="unitName"
                value={newUnit.nombre}
                onChange={(e) => setNewUnit({ ...newUnit, nombre: e.target.value })}
                placeholder="Ej: Unidad 15, ECO-042..."
              />
            </div>
            <div>
              <Label htmlFor="unitPlates">Placas (opcional)</Label>
              <Input
                id="unitPlates"
                value={newUnit.placas}
                onChange={(e) => setNewUnit({ ...newUnit, placas: e.target.value })}
                placeholder="Ej: ABC-1234"
              />
            </div>
            <div>
              <Label htmlFor="unitDesc">Descripción (opcional)</Label>
              <Input
                id="unitDesc"
                value={newUnit.descripcion}
                onChange={(e) => setNewUnit({ ...newUnit, descripcion: e.target.value })}
                placeholder="Ej: Mercedes-Benz Sprinter, 30 pasajeros"
              />
            </div>
            <div>
              <Label>Modalidad de cobro *</Label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <Button
                  type="button"
                  variant={newUnit.cobro_tipo === 'por_viaje' ? 'default' : 'outline'}
                  className="justify-start gap-2"
                  onClick={() => setNewUnit({ ...newUnit, cobro_tipo: 'por_viaje' })}
                >
                  {newUnit.cobro_tipo === 'por_viaje' ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                  Por viaje
                </Button>
                <Button
                  type="button"
                  variant={newUnit.cobro_tipo === 'por_pasajero' ? 'default' : 'outline'}
                  className="justify-start gap-2"
                  onClick={() => setNewUnit({ ...newUnit, cobro_tipo: 'por_pasajero' })}
                >
                  {newUnit.cobro_tipo === 'por_pasajero' ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                  Por pasajero
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Elige cómo cobrará esta unidad.</p>
            </div>
            <Button
              onClick={handleAddUnit}
              disabled={addingUnit || !newUnit.nombre.trim() || !newUnit.cobro_tipo}
              className="w-full"
            >
              {addingUnit ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Registrando...</>
              ) : (
                <><Plus className="h-4 w-4 mr-2" /> Registrar Unidad</>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog for registering a new route */}
      <Dialog open={isRouteDialogOpen} onOpenChange={(open) => {
        setIsRouteDialogOpen(open);
        if (!open) {
          setSelectedLinea('');
          setSelectedNombreRuta('');
        }
      }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto" onOpenAutoFocus={(e) => e.preventDefault()} onInteractOutside={(e) => {
          // Prevent closing dialog when interacting with Select dropdown items (portaled outside dialog)
          e.preventDefault();
        }}>
          <DialogHeader>
            <DialogTitle>Agregar Ruta</DialogTitle>
            <DialogDescription>
              {LEGACY_PUBLICO
                ? 'Selecciona la ubicación y línea de transporte público.'
                : 'Registra una nomenclatura o nombre de ruta. Las rutas son ilimitadas.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Geography selectors for public and foraneo */}
            {(LEGACY_PUBLICO || esTrazado) && (
              <>
                <div>
                  <Label>País *</Label>
                  <select
                    value={selectedPais}
                    onChange={(e) => { setSelectedPais(e.target.value); setSelectedEstado(''); setSelectedCiudad(''); }}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">Selecciona país</option>
                    {PAISES_HISPANOAMERICA.map(p => (
                      <option key={p.codigo} value={p.codigo}>{p.bandera} {p.nombre}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>{selectedPaisData?.nivel1Tipo ? selectedPaisData.nivel1Tipo.charAt(0).toUpperCase() + selectedPaisData.nivel1Tipo.slice(1) : 'Estado'} *</Label>
                  <select
                    value={selectedEstado}
                    onChange={(e) => { setSelectedEstado(e.target.value); setSelectedCiudad(''); }}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">{`Selecciona ${selectedPaisData?.nivel1Tipo || 'estado'}`}</option>
                    {nivel1Options.map(n => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>{selectedPaisData?.nivel2Tipo ? selectedPaisData.nivel2Tipo.charAt(0).toUpperCase() + selectedPaisData.nivel2Tipo.slice(1) : 'Municipio'} *</Label>
                  <select
                    value={selectedCiudad}
                    onChange={(e) => setSelectedCiudad(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">{`Selecciona ${selectedPaisData?.nivel2Tipo || 'municipio'}`}</option>
                    {nivel2Options.map(n => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* Public transport: Línea number + route name dropdowns */}
            {LEGACY_PUBLICO && (
              <>
                <div>
                  <Label>Número de Línea *</Label>
                  <select
                    value={selectedLinea}
                    onChange={(e) => { setSelectedLinea(e.target.value); setSelectedNombreRuta(''); }}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">Selecciona línea</option>
                    {availableLines.length > 0
                      ? availableLines.map(([key, label]) => (
                          <option key={key} value={key}>{label}</option>
                        ))
                      : Array.from({ length: 50 }, (_, i) => i + 1).map(n => (
                          <option key={n} value={String(n)}>Línea {n}</option>
                        ))
                    }
                  </select>
                </div>
                {selectedLinea && (
                  <div>
                    <Label>Nombre de la Ruta</Label>
                    {routeNamesForLine.length > 1 ? (
                      <select
                        value={selectedNombreRuta}
                        onChange={(e) => setSelectedNombreRuta(e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <option value="">Selecciona nombre de ruta</option>
                        {routeNamesForLine.map((r: any) => (
                          <option key={r.id} value={r.ramal}>{r.ramal}</option>
                        ))}
                      </select>
                    ) : routeNamesForLine.length === 1 ? (
                      <Input
                        value={routeNamesForLine[0].ramal || `Línea ${selectedLinea}`}
                        disabled
                        className="bg-muted"
                      />
                    ) : rutasCatalogo.length > 0 ? (
                      <select
                        value={selectedNombreRuta}
                        onChange={(e) => setSelectedNombreRuta(e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <option value="">Selecciona nombre de ruta</option>
                        {rutasCatalogo.filter(r => String(r.linea_numero) === selectedLinea).map(r => (
                          <option key={r.id} value={r.nombre_ruta || r.nombre}>{r.nombre_ruta || r.nombre}</option>
                        ))}
                        
                      </select>
                    ) : (
                      <Input
                        value={selectedNombreRuta}
                        onChange={(e) => setSelectedNombreRuta(e.target.value)}
                        placeholder="Ej: La Manga, Sahuaro, Centro..."
                      />
                    )}
                  </div>
                )}
              </>
            )}

            {/* Foráneo and Privado: free text name */}
            {true && (
              <div>
                <Label htmlFor="routeName">Nombre / Nomenclatura *</Label>
                {esTrazado && selectedCiudad && catalogoForaneo.length > 0 && !foraneoNuevaModo ? (
                  <>
                    <select
                      value={newVehicle.nombre}
                      onChange={(e) => {
                        if (e.target.value === '__nueva__') {
                          setForaneoNuevaModo(true);
                          setNewVehicle({ ...newVehicle, nombre: '' });
                        } else {
                          setNewVehicle({ ...newVehicle, nombre: e.target.value });
                        }
                      }}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">Selecciona una ruta ya registrada en {selectedCiudad}</option>
                      {catalogoForaneo.map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                      <option value="__nueva__">➕ Registrar nueva ruta…</option>
                    </select>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {catalogoForaneo.length} ruta(s) ya registradas por concesionarios en {selectedCiudad}.
                    </p>
                  </>
                ) : (
                  <>
                    <Input
                      id="routeName"
                      value={newVehicle.nombre}
                      onChange={(e) => setNewVehicle({ ...newVehicle, nombre: e.target.value })}
                      placeholder={esTrazado ? 'Ej: Hermosillo - Guaymas, Express Norte...' : 'Ej: Ruta 2, Ruta Sur, Express Norte...'}
                    />
                    {esTrazado && catalogoForaneo.length > 0 && foraneoNuevaModo && (
                      <button
                        type="button"
                        onClick={() => { setForaneoNuevaModo(false); setNewVehicle({ ...newVehicle, nombre: '' }); }}
                        className="text-[11px] text-primary underline mt-1"
                      >
                        ← Elegir del catálogo existente
                      </button>
                    )}
                  </>
                )}
              </div>
            )}


            <div>
              <Label htmlFor="routeDesc">Recorrido / Descripción</Label>
              <Input
                id="routeDesc"
                value={newVehicle.descripcion}
                onChange={(e) => setNewVehicle({ ...newVehicle, descripcion: e.target.value })}
                placeholder="Ej: Colonia Centro - Zona Industrial"
              />
            </div>
            <Button onClick={handleCreateRoute} className="w-full">
              <Route className="h-4 w-4 mr-2" />
              Registrar Ruta
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete route confirmation */}
      <AlertDialog open={!!deleteVehicleId} onOpenChange={() => setDeleteVehicleId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar ruta?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará la ruta y sus invitaciones de pasajeros. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteRoute}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete unit confirmation */}
      <AlertDialog open={!!deleteUnitId} onOpenChange={() => setDeleteUnitId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar unidad?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará el registro de esta unidad. La suscripción en Stripe permanecerá activa hasta que la canceles desde tu cuenta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUnit} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Esp32LinkDialog
        open={!!esp32UnitId}
        onOpenChange={(open) => { if (!open) setEsp32UnitId(null); }}
        unitId={esp32UnitId}
        unitName={units.find(u => u.id === esp32UnitId)?.nombre}
        onSaved={fetchUnits}
      />

      <Dialog open={!!heatmapUnitId} onOpenChange={(open) => { if (!open) setHeatmapUnitId(null); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-orange-500" />
              Mapa de calor - Conteo de pasajeros
            </DialogTitle>
            <DialogDescription>
              Verde: dónde sube gente. Rojo: dónde baja gente. Últimos 7 días.
            </DialogDescription>
          </DialogHeader>
          {heatmapUnitId && (
            <ConteoHeatmap
              unidadId={heatmapUnitId}
              unidadNombre={units.find(u => u.id === heatmapUnitId)?.nombre}
            />
          )}
        </DialogContent>
      </Dialog>

      <UnidadGeocercasCobroDialog
        open={!!cobroFor}
        onOpenChange={(o) => { if (!o) setCobroFor(null); }}
        productoId={cobroFor?.id || null}
        unitName={cobroFor?.nombre}
      />

      {paradasFor && (
        <RouteParadasTarifasDialog
          open={!!paradasFor}
          onOpenChange={(o) => { if (!o) setParadasFor(null); }}
          productoId={paradasFor.id}
          routeName={paradasFor.nombre}
        />
      )}

    </div>
  );
}
