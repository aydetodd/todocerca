import AdminBonos from '@/components/qard/AdminBonos';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Bus, Ticket, Building2, ShieldCheck, Search, Package, Clock3 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useState, useEffect } from 'react';
import DriverProfilePanel from '@/components/DriverProfilePanel';
import { BrandIcon } from '@/components/BrandIcon';
import HomeTerminalPanel from '@/components/qard/HomeTerminalPanel';
import RefundRequests from '@/components/qard/RefundRequests';
import RefundClaim from '@/components/qard/RefundClaim';
import { NotificationBell } from '@/components/NotificationBell';

export default function MainHome() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [isEmpresaTransporte, setIsEmpresaTransporte] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isRefundAdmin, setIsRefundAdmin] = useState(false);

  useEffect(() => {
    if (!user) {
      return;
    }
    const checkEmpresaTransporte = async () => {
      const { count } = await supabase
        .from('empresas_transporte')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_active', true);
      setIsEmpresaTransporte((count ?? 0) > 0);
    };
    const checkAdmin = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('consecutive_number')
        .eq('user_id', user.id)
        .maybeSingle();
      setIsAdmin(data?.consecutive_number === 1);
    };
    checkEmpresaTransporte();
    checkAdmin();
    void supabase.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').then(({ data }) => setIsRefundAdmin((data?.length ?? 0) > 0));
  }, [user]);

  return (
    <div className="min-h-screen bg-background pb-40">
      {/* Header simple */}
      <header className="bg-primary/5 border-b border-border">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0"><BrandIcon className="h-8 w-8" />
          <h1 className="text-2xl font-bold text-foreground text-center">TodoCerca</h1></div>
          <NotificationBell />
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-4">
        {isAdmin && (
          <Card
            className="cursor-pointer border-primary transition-all hover:border-primary hover:shadow-lg"
            onClick={() => navigate('/beto')}
          >
            <CardContent className="p-5 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="h-7 w-7 text-primary" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-lg">Panel de administrador</h3>
                <p className="text-sm text-muted-foreground">Autorizar solicitudes y cambios</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Panel de chofer (auto-oculto si el usuario no es chofer activo) */}
        {isRefundAdmin && <AdminBonos />}
        {isRefundAdmin && <><RefundRequests ambito="cobros" admin /><details><summary className="cursor-pointer text-sm font-semibold">Devolución excepcional</summary><RefundClaim admin /></details></>}
        <DriverProfilePanel />

        {/* Terminal de cobro invitada (auto-oculta si no hay invitación) */}
        <HomeTerminalPanel />

        {/* === Protocolo 1: Solo movilidad === */}
        {/* Protocolo 2: Taxi oculto */}
        {/* <Card 
          className="cursor-pointer hover:border-primary transition-all hover:shadow-lg"
          onClick={() => navigate('/search?category=taxi')}
        >
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Car className="h-7 w-7 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-lg">Taxis</h3>
              <p className="text-sm text-muted-foreground">Ver taxis disponibles en el mapa</p>
            </div>
          </CardContent>
        </Card> */}

        <Card 
          className="cursor-pointer hover:border-primary transition-all hover:shadow-lg"
          onClick={() => navigate('/search?category=rutas')}
        >
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Bus className="h-7 w-7 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-lg">Rutas de Transporte</h3>
              <p className="text-sm text-muted-foreground">Buscar rutas de transporte público</p>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="cursor-pointer hover:border-primary transition-all hover:shadow-lg"
          onClick={() => navigate('/qard')}
        >
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Ticket className="h-7 w-7 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-lg">QaRd saldo digital</h3>
              <p className="text-sm text-muted-foreground">Tu tarjeta universal recargable de 16 dígitos</p>
            </div>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer hover:border-primary transition-all hover:shadow-lg"
          onClick={() => { window.location.href = '/asistencia'; }}
        >
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Clock3 className="h-7 w-7 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-lg">Reloj checador digital</h3>
              <p className="text-sm text-muted-foreground">Empleados, turnos, asistencia y reportes</p>
            </div>
          </CardContent>
        </Card>

        {/* Búsqueda general de productos y servicios (Protocolo 1 levantado) */}
        <Card className="cursor-pointer hover:border-primary transition-all hover:shadow-lg" onClick={() => navigate('/search')}>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Package className="h-7 w-7 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-lg">Productos y servicios</h3>
              <p className="text-sm text-muted-foreground">Busca comercios, oficios y profesionales cerca de ti</p>
            </div>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-primary transition-all hover:shadow-lg" onClick={() => navigate('/saldo')}>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Search className="h-7 w-7 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-lg">Consultar y bloquear QaRd</h3>
              <p className="text-sm text-muted-foreground">Ver saldo y movimientos, o bloquear una QaRd perdida</p>
            </div>
          </CardContent>
        </Card>

        {/* Eventos y suscripciones ahora viven en el Panel del perfil */}

        {isEmpresaTransporte && (
          <Card
            className="cursor-pointer hover:border-primary transition-all hover:shadow-lg border-orange-500/30"
            onClick={() => navigate('/panel-maquiladora')}
          >
            <CardContent className="p-5 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-orange-500/10 flex items-center justify-center flex-shrink-0">
                <Building2 className="h-7 w-7 text-orange-500" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-lg">Panel Empresa</h3>
                <p className="text-sm text-muted-foreground">Transporte de personal y reportes</p>
              </div>
            </CardContent>
          </Card>
        )}




      </main>

      {/* SOS oculto - Protocolo 1 */}

    </div>
  );
}
