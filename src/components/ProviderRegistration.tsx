import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Loader2, MapPin, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PhoneInput } from '@/components/ui/phone-input';
import { AppLoading } from '@/components/AppLoading';
import VerificarIdentidadDialog from '@/components/qard/VerificarIdentidadDialog';
import EfirmaRegistration from '@/components/qard/EfirmaRegistration';
import { locateMarketplaceBusiness } from '@/lib/marketplaceLocation';
import { trackProviderRegistration, trackConversion } from '@/lib/analytics';

interface Product {
  id: string;
  nombre: string;
  descripcion: string;
  precio: number;
  unit: string;
  category_id: string;
  keywords: string;
}

interface Category { id: string; name: string }
type PlanType = 'basico' | 'plan100' | 'plan500';
type Step = 'subscription' | 'identity' | 'form';

interface ProviderRegistrationProps {
  onComplete: (proveedorId?: string) => void;
  userData: { email: string; nombre: string; telefono: string; codigoPostal?: string };
}

const PLANS = [
  { id: 'basico' as const, name: 'Plan Básico', price: 200, maxProducts: 10, priceId: 'price_1SDaOLGyH05pxWZzSeqEjiE1' },
  { id: 'plan100' as const, name: 'Plan 100', price: 300, maxProducts: 100, priceId: 'price_1SoDm6GyH05pxWZzEbLT9Ag8' },
  { id: 'plan500' as const, name: 'Plan 500', price: 400, maxProducts: 500, priceId: 'price_1SoDmZGyH05pxWZzIRwoID4Q' },
];

const EMPTY_PRODUCT = (): Product => ({
  id: `${Date.now()}-${Math.random()}`,
  nombre: '', descripcion: '', precio: 0, unit: 'pz', category_id: '', keywords: '',
});

export default function ProviderRegistration({ onComplete, userData }: ProviderRegistrationProps) {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>('subscription');
  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanType>('basico');
  const [couponCode, setCouponCode] = useState('');
  const [subscription, setSubscription] = useState<{ plan_type: PlanType; max_products: number; amount: number; subscription_end: string } | null>(null);
  const [identityLevel, setIdentityLevel] = useState(0);
  const [identityName, setIdentityName] = useState<string | null>(null);
  const [curpConfirmed, setCurpConfirmed] = useState(false);
  const [ineConfirmed, setIneConfirmed] = useState(false);
  const [efirma, setEfirma] = useState<{ efirma_rfc: string; efirma_nombre: string; razon_social: string | null } | null>(null);
  const [identityDialogOpen, setIdentityDialogOpen] = useState(false);
  const [showEfirmaForm, setShowEfirmaForm] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [apodo, setApodo] = useState(userData.nombre);
  const [providerData, setProviderData] = useState({
    nombre: '', telefono: userData.telefono, business_address: '', description: '',
    latitude: null as number | null, longitude: null as number | null,
  });
  const [locatedName, setLocatedName] = useState('');
  const [products, setProducts] = useState<Product[]>([EMPTY_PRODUCT()]);

  const currentPlan = PLANS.find((plan) => plan.id === selectedPlan) ?? PLANS[0];
  const maxProducts = subscription?.max_products ?? currentPlan.maxProducts;
  const identityReady = identityLevel >= 2 && curpConfirmed && ineConfirmed;

  const loadCategories = useCallback(async () => {
    const { data, error } = await supabase.from('product_categories').select('id,name').order('name');
    if (error) throw error;
    setCategories((data ?? []).filter((category) => !['Rutas de Transporte', 'Taxi', 'Cosas gratis', 'Cosas Extraviadas'].includes(category.name)));
  }, []);

  const loadStatus = useCallback(async () => {
    const { data, error } = await supabase.functions.invoke('marketplace-registration', { body: { action: 'estado' } });
    if (error || data?.error) throw new Error(data?.error ?? error?.message ?? 'No se pudo comprobar la suscripción.');
    if (!data?.subscribed || !data.subscription) {
      setSubscription(null);
      setStep('subscription');
      return;
    }
    const confirmed = data.subscription;
    setSubscription(confirmed);
    setSelectedPlan(confirmed.plan_type);
    setIdentityLevel(Number(data.identity_level ?? 0));
    setIdentityName(data.identity_name ?? null);
    setCurpConfirmed(data.curp_confirmed === true);
    setIneConfirmed(data.ine_confirmed === true);
    setEfirma(data.efirma ?? null);
    setShowEfirmaForm(!data.efirma);
    setStep((current) => current === 'form' ? 'form' : 'identity');
    await loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    void loadStatus()
      .catch((error: Error) => toast({ title: 'No se pudo abrir el registro', description: error.message, variant: 'destructive' }))
      .finally(() => setInitialLoading(false));
  }, [loadStatus, toast]);

  const startPayment = async () => {
    setLoading(true);
    trackProviderRegistration('started');
    try {
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: { priceId: currentPlan.priceId, planType: currentPlan.id, couponCode: couponCode.trim() || undefined },
      });
      if (error || data?.error || !data?.url) throw new Error(data?.error ?? error?.message ?? 'No se pudo abrir el pago.');
      window.location.href = data.url;
    } catch (error) {
      toast({ title: 'No se pudo abrir el pago', description: error instanceof Error ? error.message : 'Inténtalo de nuevo.', variant: 'destructive' });
      setLoading(false);
    }
  };

  const refreshAfterVerification = async () => {
    await loadStatus();
    toast({ title: 'Documento confirmado', description: 'Tu avance quedó guardado.' });
  };

  const locateAddress = async () => {
    setLocating(true);
    try {
      const location = await locateMarketplaceBusiness(providerData.business_address);
      setProviderData((current) => ({ ...current, latitude: location.latitude, longitude: location.longitude }));
      setLocatedName(location.displayName);
      toast({ title: 'Dirección localizada', description: 'Revisa que sea la ubicación correcta de tu negocio.' });
    } catch (error) {
      toast({ title: 'No pudimos localizar la dirección', description: error instanceof Error ? error.message : 'Inténtalo de nuevo.', variant: 'destructive' });
    } finally {
      setLocating(false);
    }
  };

  const useDeviceLocation = () => {
    if (!navigator.geolocation) {
      toast({ title: 'Ubicación no disponible', description: 'Busca tu dirección escrita en lugar de usar el dispositivo.', variant: 'destructive' });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setProviderData((current) => ({ ...current, latitude: coords.latitude, longitude: coords.longitude }));
        setLocatedName('Ubicación actual del dispositivo');
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast({ title: 'No pudimos obtener tu ubicación', description: 'Permite el acceso o localiza la dirección escrita.', variant: 'destructive' });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  };

  const updateProduct = (id: string, field: keyof Product, value: string | number) => {
    setProducts((current) => current.map((product) => product.id === id ? { ...product, [field]: value } : product));
  };

  const validForm = Boolean(
    apodo.trim().length >= 2 && providerData.nombre.trim().length >= 2 && providerData.telefono &&
    providerData.business_address.trim().length >= 5 && providerData.latitude && providerData.longitude &&
    products.length > 0 && products.length <= maxProducts && products.every((product) =>
      product.nombre.trim().length >= 2 && product.descripcion.trim().length >= 2 && product.precio > 0 && product.category_id,
    )
  );

  const submitRegistration = async () => {
    if (!validForm || !subscription) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('marketplace-registration', {
        body: {
          action: 'registrar_proveedor',
          apodo: apodo.trim(), nombre: providerData.nombre.trim(), telefono: providerData.telefono,
          direccion: providerData.business_address.trim(), descripcion: providerData.description.trim(),
          latitud: providerData.latitude, longitud: providerData.longitude,
          productos: products.map(({ nombre, descripcion, precio, unit, category_id, keywords }) => ({
            nombre: nombre.trim(), descripcion: descripcion.trim(), precio, unit, category_id, keywords: keywords.trim(),
          })),
        },
      });
      if (error || data?.error || !data?.proveedor_id) throw new Error(data?.error ?? error?.message ?? 'No se pudo publicar la vitrina.');
      await supabase.auth.refreshSession();
      trackProviderRegistration('completed', products[0]?.category_id);
      trackConversion('provider_upgrade', subscription.amount);
      toast({ title: 'Vitrina publicada', description: 'Tu negocio y tus productos ya están registrados en el mapa.' });
      onComplete(data.proveedor_id);
    } catch (error) {
      toast({ title: 'No se pudo publicar la vitrina', description: error instanceof Error ? error.message : 'Inténtalo de nuevo.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  if (initialLoading) return <AppLoading />;

  if (step === 'subscription') {
    return (
      <main className="container mx-auto max-w-5xl px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle>1. Activa tu suscripción</CardTitle>
            <CardDescription>Primero paga el plan. Después podrás validar CURP, INE y e.firma para publicar tu vitrina.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-3 md:grid-cols-3">
              {PLANS.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlan(plan.id)}
                  className={`rounded-lg border p-4 text-left transition-colors ${selectedPlan === plan.id ? 'border-primary bg-primary/5 ring-2 ring-primary' : 'border-border hover:border-primary/60'}`}
                  aria-pressed={selectedPlan === plan.id}
                >
                  <span className="block font-semibold">{plan.name}</span>
                  <span className="mt-2 block text-2xl font-bold text-primary">${plan.price} MXN</span>
                  <span className="text-xs text-muted-foreground">al año · hasta {plan.maxProducts} productos</span>
                </button>
              ))}
            </div>
            <div>
              <Label htmlFor="provider-coupon">Clave del Punto de Venta o cupón (opcional)</Label>
              <Input id="provider-coupon" value={couponCode} onChange={(event) => setCouponCode(event.target.value.trim())} />
            </div>
            <p className="text-sm text-muted-foreground">El pago se realiza en Stripe. Al volver, comprobaremos la suscripción directamente con Stripe antes de continuar.</p>
            <Button className="min-h-12 w-full" disabled={loading} onClick={startPayment}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {loading ? 'Abriendo pago…' : `Pagar ${currentPlan.name} y continuar`}
            </Button>
            <Button variant="outline" className="w-full" disabled={loading} onClick={async () => {
              setLoading(true);
              try { await loadStatus(); } catch (error) {
                toast({ title: 'Aún no confirmamos el pago', description: error instanceof Error ? error.message : 'Espera un momento e inténtalo otra vez.', variant: 'destructive' });
              } finally { setLoading(false); }
            }}>Ya pagué, comprobar suscripción</Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (step === 'identity') {
    return (
      <main className="container mx-auto max-w-2xl px-4 py-6 pb-40">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>2. Confirma la identidad del proveedor</CardTitle>
              <CardDescription>Suscripción {subscription?.plan_type} confirmada. Ahora valida tus documentos; esto no activa saldo, tarjetas ni cobros QaRd.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-lg border border-border p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold">CURP e INE</h3>
                  {identityReady ? <Badge variant="secondary"><BadgeCheck className="mr-1 h-3 w-3" /> Confirmadas</Badge> : <Badge variant="outline">Pendiente</Badge>}
                </div>
                {identityName && <p className="text-sm text-muted-foreground">Titular: {identityName}</p>}
                {!identityReady && <Button className="w-full" onClick={() => setIdentityDialogOpen(true)}>Validar CURP e INE</Button>}
              </div>

              {efirma && !showEfirmaForm ? (
                <div className="rounded-lg border border-border p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold">e.firma</h3>
                    <Badge variant="secondary"><BadgeCheck className="mr-1 h-3 w-3" /> Cotejada</Badge>
                  </div>
                  <p className="text-sm">RFC {efirma.efirma_rfc}</p>
                  <p className="text-sm text-muted-foreground">{efirma.razon_social ?? efirma.efirma_nombre}</p>
                  <Button variant="outline" className="w-full" onClick={() => setShowEfirmaForm(true)}>Cotejar otra e.firma</Button>
                </div>
              ) : identityReady ? (
                <EfirmaRegistration destino="marketplace" onVerified={refreshAfterVerification} />
              ) : (
                <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">Primero confirma tu CURP y tu INE para abrir el cotejo de e.firma.</p>
              )}

              <Button className="min-h-12 w-full" disabled={!identityReady || !efirma} onClick={() => setStep('form')}>Continuar con mi negocio y productos</Button>
            </CardContent>
          </Card>
        </div>
        <VerificarIdentidadDialog
          open={identityDialogOpen}
          onOpenChange={setIdentityDialogOpen}
          onVerificada={refreshAfterVerification}
          nivelActual={identityLevel}
          nombreGuardado={identityName}
          proposito="marketplace"
        />
      </main>
    );
  }

  return (
    <main className="container mx-auto max-w-4xl px-4 py-6 pb-40">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>3. Crea tu vitrina digital</CardTitle>
            <CardDescription>Plan {subscription?.plan_type}: hasta {maxProducts} productos. La dirección se usará para mostrar tu negocio en el mapa.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div><Label htmlFor="provider-alias">Alias / nombre de usuario *</Label><Input id="provider-alias" value={apodo} onChange={(event) => setApodo(event.target.value)} maxLength={100} /></div>
            <div><Label htmlFor="provider-business">Nombre del negocio *</Label><Input id="provider-business" value={providerData.nombre} onChange={(event) => setProviderData({ ...providerData, nombre: event.target.value })} maxLength={180} /></div>
            <PhoneInput id="provider-phone" value={providerData.telefono} onChange={(value) => setProviderData({ ...providerData, telefono: value })} label="Teléfono del negocio *" required />
            <div>
              <Label htmlFor="provider-address">Dirección completa del negocio *</Label>
              <Textarea id="provider-address" value={providerData.business_address} rows={3} onChange={(event) => setProviderData({ ...providerData, business_address: event.target.value, latitude: null, longitude: null })} placeholder="Calle, número, colonia, municipio y estado" />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button type="button" variant="outline" disabled={locating || providerData.business_address.trim().length < 5} onClick={locateAddress}>
                {locating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MapPin className="mr-2 h-4 w-4" />} Localizar dirección
              </Button>
              <Button type="button" variant="outline" disabled={locating} onClick={useDeviceLocation}><MapPin className="mr-2 h-4 w-4" /> Usar ubicación del dispositivo</Button>
            </div>
            {locatedName && providerData.latitude && providerData.longitude && <p className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">Ubicación lista: {locatedName}</p>}
            <div><Label htmlFor="provider-description">Descripción del negocio (opcional)</Label><Textarea id="provider-description" value={providerData.description} rows={3} onChange={(event) => setProviderData({ ...providerData, description: event.target.value })} /></div>
          </CardContent>
        </Card>

        <section className="space-y-4" aria-labelledby="provider-products-title">
          <div className="flex items-center justify-between gap-3">
            <h2 id="provider-products-title" className="text-lg font-semibold">Productos ({products.length}/{maxProducts})</h2>
            <Button variant="outline" disabled={products.length >= maxProducts} onClick={() => setProducts((current) => [...current, EMPTY_PRODUCT()])}><Plus className="mr-2 h-4 w-4" /> Agregar</Button>
          </div>
          {products.map((product, index) => (
            <Card key={product.id}>
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                <Badge variant="outline">Producto {index + 1}</Badge>
                {products.length > 1 && <Button variant="ghost" size="icon" aria-label={`Quitar producto ${index + 1}`} onClick={() => setProducts((current) => current.filter((item) => item.id !== product.id))}><Trash2 className="h-4 w-4" /></Button>}
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <div><Label htmlFor={`product-name-${product.id}`}>Nombre *</Label><Input id={`product-name-${product.id}`} value={product.nombre} onChange={(event) => updateProduct(product.id, 'nombre', event.target.value)} maxLength={180} /></div>
                <div>
                  <Label htmlFor={`product-category-${product.id}`}>Categoría *</Label>
                  <select id={`product-category-${product.id}`} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={product.category_id} onChange={(event) => updateProduct(product.id, 'category_id', event.target.value)}>
                    <option value="">Selecciona una categoría</option>
                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </div>
                <div><Label htmlFor={`product-price-${product.id}`}>Precio MXN *</Label><Input id={`product-price-${product.id}`} type="number" min="0.01" step="0.01" value={product.precio || ''} onChange={(event) => updateProduct(product.id, 'precio', Number(event.target.value))} /></div>
                <div>
                  <Label htmlFor={`product-unit-${product.id}`}>Unidad *</Label>
                  <select id={`product-unit-${product.id}`} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={product.unit} onChange={(event) => updateProduct(product.id, 'unit', event.target.value)}>
                    {['pz', 'kg', 'g', 'l', 'ml', 'caja'].map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                  </select>
                </div>
                <div className="md:col-span-2"><Label htmlFor={`product-description-${product.id}`}>Descripción *</Label><Textarea id={`product-description-${product.id}`} value={product.descripcion} rows={2} onChange={(event) => updateProduct(product.id, 'descripcion', event.target.value)} /></div>
                <div className="md:col-span-2"><Label htmlFor={`product-keywords-${product.id}`}>Palabras clave (opcional)</Label><Input id={`product-keywords-${product.id}`} value={product.keywords} onChange={(event) => updateProduct(product.id, 'keywords', event.target.value)} /></div>
              </CardContent>
            </Card>
          ))}
        </section>

        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="outline" disabled={loading} onClick={() => setStep('identity')}>Regresar a documentos</Button>
          <Button className="min-h-12" disabled={loading || !validForm} onClick={submitRegistration}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {loading ? 'Publicando…' : 'Publicar mi vitrina en el mapa'}
          </Button>
        </div>
        {!validForm && <p className="text-center text-sm text-muted-foreground">Completa negocio, teléfono, dirección localizada y todos los productos para continuar.</p>}
      </div>
    </main>
  );
}
