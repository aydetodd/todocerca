import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ProviderRegistration from '@/components/ProviderRegistration';
import { AppLoading } from '@/components/AppLoading';
import { BrandIcon } from '@/components/BrandIcon';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export default function RegistroProveedor() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<{ nombre: string; telefono: string | null } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      localStorage.setItem('redirectAfterLogin', '/registro-proveedor');
      navigate('/auth', { replace: true });
      return;
    }
    void supabase.from('profiles').select('nombre,telefono').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => {
        setProfile(data ?? { nombre: '', telefono: null });
        setLoading(false);
      });
  }, [user, authLoading, navigate]);

  if (authLoading || loading || !user || !profile) return <AppLoading />;

  return (
    <div className="min-h-screen bg-background pb-40">
      <header className="border-b border-border bg-primary/5">
        <div className="container mx-auto flex items-center gap-3 px-4 py-4">
          <BrandIcon className="h-8 w-8" />
          <div>
            <h1 className="text-xl font-bold">Mi vitrina en Marketplace</h1>
            <p className="text-sm text-muted-foreground">Suscripción, identidad y productos</p>
          </div>
        </div>
      </header>
      <ProviderRegistration
        userData={{
          email: user.email ?? '',
          nombre: profile.nombre,
          telefono: profile.telefono ?? '',
        }}
        onComplete={(proveedorId) => { void navigate(proveedorId ? `/proveedor/${proveedorId}` : '/home', { replace: true }); }}
      />
    </div>
  );
}
