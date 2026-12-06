import { openInternalComposer } from "@/lib/internalCompose";
import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Plus, Pencil, Trash2, Save, X, AlertCircle, Image, Link, Copy } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useHispanoamerica } from '@/hooks/useHispanoamerica';
import { PAISES_HISPANOAMERICA, getPaisPorCodigo } from '@/data/paises-hispanoamerica';
import { PhoneInput } from '@/components/ui/phone-input';
import { LocationPermissionGuide } from '@/components/LocationPermissionGuide';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Product {
  id: string;
  nombre: string;
  descripcion: string;
  precio: number;
  unit: string;
  category_id: string;
  keywords: string;
  is_available: boolean;
  is_mobile: boolean;
  is_price_from: boolean;
  is_private?: boolean;
  route_type?: string;
  invite_token?: string;
  stock: number;
  foto_url?: string;
  pais?: string;
  estado?: string;
  ciudad?: string;
}

interface Category {
  id: string;
  name: string;
}

interface Category {
  id: string;
  name: string;
}

interface ProductManagementProps {
  proveedorId: string;
}

// Tipos de ruta
const ROUTE_TYPES = [
  { value: 'urbana', label: 'Urbanas (1-30)', description: 'Rutas urbanas numeradas' },
  { value: 'foranea', label: 'Foráneas', description: 'Rutas foráneas con nombre libre' },
  { value: 'privada', label: 'Privadas', description: 'Solo visible para invitados' },
];

// Generar lista de rutas disponibles (1-30)
const AVAILABLE_ROUTES = Array.from({ length: 30 }, (_, i) => `Ruta ${i + 1}`);

// Lista de profesiones y oficios comunes
const PROFESIONES_OFICIOS = [
  'Electricista',
  'Plomero',
  'Carpintero',
  'Albañil',
  'Pintor',
  'Mecánico',
  'Cerrajero',
  'Jardinero',
  'Técnico en refrigeración',
  'Técnico en aire acondicionado',
  'Soldador',
  'Herrero',
  'Vidriero',
  'Tapicero',
  'Fumigador',
  'Abogado',
  'Contador',
  'Médico',
  'Dentista',
  'Enfermero/a',
  'Psicólogo/a',
  'Veterinario/a',
  'Arquitecto',
  'Ingeniero',
  'Diseñador gráfico',
  'Fotógrafo',
  'Profesor/a particular',
  'Traductor/a',
  'Nutriólogo/a',
  'Fisioterapeuta',
  'Estilista',
  'Barbero',
  'Manicurista',
  'Masajista',
  'Costurera/Sastre',
  'Chef / Cocinero',
  'Mesero/a',
  'Chofer privado',
  'Mudanzas',
  'Instalador de pisos',
  'Instalador de abanicos',
  'Instalador de cortinas',
  'Limpieza del hogar',
  'Cuidador/a de adultos mayores',
  'Niñera',
  'Paseador de perros',
  'Entrenador personal',
  'Otro (especificar)',
];

// Sub-component to show existing photo with delete button
function ExistingProductPhoto({ productoId, onDeleted }: { productoId: string; onDeleted: () => void }) {
  const [photo, setPhoto] = useState<{ id: string; url: string; nombre_archivo: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    loadPhoto();
  }, [productoId]);

  const loadPhoto = async () => {
    try {
      const { data, error } = await supabase
        .from('fotos_productos')
        .select('id, url, nombre_archivo')
        .eq('producto_id', productoId)
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      setPhoto(data);
    } catch (error) {
      console.error('Error loading photo:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!photo) return;
    try {
      // Delete from storage
      const pathMatch = photo.url.match(/product-photos\/(.+)$/);
      if (pathMatch) {
        await supabase.storage.from('product-photos').remove([pathMatch[1]]);
      }
      // Delete from DB
      await supabase.from('fotos_productos').delete().eq('id', photo.id);
      setPhoto(null);
      onDeleted();
      toast({ title: "Foto eliminada", description: "Puedes subir una nueva foto." });
    } catch (error) {
      console.error('Error deleting photo:', error);
      toast({ title: "Error", description: "No se pudo eliminar la foto", variant: "destructive" });
    }
  };

  if (loading) return <Skeleton className="w-full h-48" />;
  if (!photo) return null;

  return (
    <div className="relative inline-block">
      <img src={photo.url} alt="Foto actual" className="w-full max-w-xs h-48 object-cover rounded border" />
      <button
        type="button"
        onClick={handleDelete}
        className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full w-6 h-6 flex items-center justify-center"
      >
        <X className="h-4 w-4" />
      </button>
      <span className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded">Foto actual</span>
    </div>
  );
}

export default function ProductManagement({ proveedorId }: ProductManagementProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [allRouteProducts, setAllRouteProducts] = useState<{nombre: string}[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteProductId, setDeleteProductId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isSpecialProvider, setIsSpecialProvider] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState<string>('');
  const [routeVariant, setRouteVariant] = useState<string>('');
  const [selectedRouteType, setSelectedRouteType] = useState<string>('urbana');
  const [selectedProfesion, setSelectedProfesion] = useState<string>('');
  const [customProfesion, setCustomProfesion] = useState<string>('');
  const [showPermissionGuide, setShowPermissionGuide] = useState(false);
  const [invitedPhones, setInvitedPhones] = useState<string[]>([]);
  const [newInvitePhone, setNewInvitePhone] = useState('');
  const { toast } = useToast();
  const { getNivel1, getNivel2, allPaises } = useHispanoamerica();

  const [formData, setFormData] = useState({
    nombre: '',
    descripcion: '',
    precio: 0,
    unit: 'kg',
    category_id: '',
    keywords: '',
    is_available: true,
    is_mobile: false,
    is_price_from: false,
    is_private: false,
    route_type: 'urbana',
    stock: 1,
    pais: 'MX',
    estado: '',
    ciudad: '',
  });

  // Get labels based on selected country
  const selectedPaisData = getPaisPorCodigo(formData.pais);
  const nivel1Label = selectedPaisData?.nivel1Tipo 
    ? selectedPaisData.nivel1Tipo.charAt(0).toUpperCase() + selectedPaisData.nivel1Tipo.slice(1) 
    : 'Estado';
  const nivel2Label = selectedPaisData?.nivel2Tipo 
    ? selectedPaisData.nivel2Tipo.charAt(0).toUpperCase() + selectedPaisData.nivel2Tipo.slice(1) 
    : 'Municipio';

  // Detectar si la categoría seleccionada es "Rutas de Transporte" o "Profesiones y oficios"
  const isRutasCategory = categories.find(c => c.id === formData.category_id)?.name === 'Rutas de Transporte';
  const isProfesionesCategory = categories.find(c => c.id === formData.category_id)?.name === 'Profesiones y oficios';
  const rutasCategoryId = categories.find(c => c.name === 'Rutas de Transporte')?.id;
  // Preserve dedicated special-provider and transport flows.
  const supportsPhotos = isSpecialProvider || isRutasCategory;
  const productSupportsPhotos = (product: Product) =>
    isSpecialProvider || product.category_id === rutasCategoryId;

  // Contar variantes por número de ruta (globalmente)
  const routeVariantCount = AVAILABLE_ROUTES.reduce((acc, route) => {
    // Contar cuántos productos tienen este número de ruta (exacto o con variante)
    const count = allRouteProducts.filter(p => 
      p.nombre === route || p.nombre.startsWith(`${route} - `)
    ).length;
    acc[route] = count;
    return acc;
  }, {} as Record<string, number>);

  // Rutas disponibles (con menos de 3 variantes)
  const availableRoutes = AVAILABLE_ROUTES.filter(r => routeVariantCount[r] < 3);

  // Exclusividad mutua: detectar tipos de ruta existentes del proveedor
  const hasPublicOrForanea = products.some(p => p.route_type === 'urbana' || p.route_type === 'foranea');
  const hasPrivada = products.some(p => p.route_type === 'privada' || p.is_private);
  
  // Determinar qué tipos están disponibles
  const getRouteTypeDisabled = (routeType: string): boolean => {
    if (routeType === 'privada' && hasPublicOrForanea) return true;
    if ((routeType === 'urbana' || routeType === 'foranea') && hasPrivada) return true;
    return false;
  };
  
  const getRouteTypeHint = (): string | null => {
    if (hasPublicOrForanea) return 'Ya tienes rutas públicas/foráneas. Las rutas privadas requieren un registro separado.';
    if (hasPrivada) return 'Ya tienes rutas privadas. Las rutas públicas/foráneas requieren un registro separado.';
    return null;
  };

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    checkUserRole();
  }, [proveedorId]);

  // Fetch all route products globally when category changes
  useEffect(() => {
    if (rutasCategoryId) {
      fetchAllRouteProducts();
    }
  }, [rutasCategoryId]);

  const fetchAllRouteProducts = async () => {
    try {
      const { data, error } = await supabase
        .from('productos')
        .select('nombre')
        .eq('category_id', rutasCategoryId);

      if (error) throw error;
      setAllRouteProducts(data || []);
    } catch (error) {
      console.error('Error fetching route products:', error);
    }
  };

  const checkUserRole = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('role, tipo_proveedor')
        .eq('user_id', user.id)
        .single();

      setUserRole(profile?.role || null);
      setIsSpecialProvider(['concesionario', 'anexo_escuela', 'gasolinera', 'penitenciaria'].includes(profile?.tipo_proveedor ?? ''));
    } catch (error) {
      console.error('Error checking user role:', error);
    }
  };

  const fetchProducts = async () => {
    try {
      const { data, error } = await supabase
        .from('productos')
        .select(`
          *,
          fotos_productos(url, es_principal)
        `)
        .eq('proveedor_id', proveedorId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      // Agregar la URL de la foto principal a cada producto
      const productsWithPhotos = (data || []).map((product: any) => ({
        ...product,
        foto_url: product.fotos_productos?.find((f: any) => f.es_principal)?.url || 
                  product.fotos_productos?.[0]?.url || null,
      }));
      
      setProducts(productsWithPhotos);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "No se pudieron cargar los productos",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('product_categories')
        .select('*')
        .order('name');

      if (error) throw error;
      setCategories(data || []);
    } catch (error: any) {
      console.error('Error fetching categories:', error);
    }
  };

  const handleOpenDialog = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        nombre: product.nombre,
        descripcion: product.descripcion,
        precio: product.precio,
        unit: product.unit,
        category_id: product.category_id,
        keywords: product.keywords || '',
        is_available: product.is_available,
        is_mobile: product.is_mobile,
        is_price_from: product.is_price_from || false,
        is_private: (product as any).is_private || false,
        route_type: (product as any).route_type || 'urbana',
        stock: product.stock,
        pais: product.pais || 'MX',
        estado: product.estado || '',
        ciudad: product.ciudad || '',
      });
      setSelectedRouteType((product as any).route_type || 'urbana');
    } else {
      setEditingProduct(null);
      setFormData({
        nombre: '',
        descripcion: '',
        precio: 0,
        unit: 'kg',
        category_id: '',
        keywords: '',
        is_available: true,
        is_mobile: false,
        is_price_from: false,
        is_private: false,
        route_type: 'urbana',
        stock: 1,
        pais: 'MX',
        estado: '',
        ciudad: '',
      });
      setSelectedRoute('');
      setRouteVariant('');
      setSelectedRouteType('urbana');
      setSelectedProfesion('');
      setCustomProfesion('');
      setInvitedPhones([]);
      setNewInvitePhone('');
    }
    setSelectedFiles([]);
    setIsDialogOpen(true);
  };

  const uploadProductPhotos = async (files: File[], productId: string, isFirstProduct: boolean = false): Promise<void> => {
    try {
      setUploadingPhoto(true);
      
      const file = files[0];
      if (!file) return;

      // Validar tamaño
      const maxSize = 500 * 1024; // 500KB
      if (file.size > maxSize) {
        toast({
          title: "Archivo muy grande",
          description: "La foto supera los 500KB. Toma un screenshot para reducir el tamaño.",
          variant: "destructive",
        });
        throw new Error('Archivo muy grande');
      }

      // Delete existing photos for this product (only 1 allowed)
      const { data: existingPhotos } = await supabase
        .from('fotos_productos')
        .select('id, url, nombre_archivo')
        .eq('producto_id', productId);

      if (existingPhotos && existingPhotos.length > 0) {
        for (const photo of existingPhotos) {
          const pathMatch = photo.url.match(/product-photos\/(.+)$/);
          if (pathMatch) {
            await supabase.storage.from('product-photos').remove([pathMatch[1]]);
          }
          await supabase.from('fotos_productos').delete().eq('id', photo.id);
        }
      }

      // Upload new photo
      const fileExt = file.name.split('.').pop();
      const fileName = `${productId}_${Date.now()}.${fileExt}`;
      const filePath = `${proveedorId}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('product-photos')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('product-photos')
        .getPublicUrl(filePath);

      const { error: dbError } = await supabase
        .from('fotos_productos')
        .insert({
          producto_id: productId,
          url: publicUrl,
          nombre_archivo: fileName,
          file_size: file.size,
          mime_type: file.type,
          es_principal: true,
        });

      if (dbError) throw dbError;

      toast({
        title: "Éxito",
        description: "Foto subida correctamente",
      });
    } catch (error) {
      console.error('Error uploading photo:', error);
      toast({
        title: "Error",
        description: "No se pudo subir la foto",
        variant: "destructive",
      });
      throw error;
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProduct = async () => {
    try {
      if (!formData.nombre || (supportsPhotos && !formData.descripcion) || !formData.category_id) {
        toast({
          title: "Error",
          description: "Por favor completa todos los campos obligatorios",
          variant: "destructive",
        });
        return;
      }

      let productId = editingProduct?.id;

      if (editingProduct) {
        // Update existing product
        const { error } = await supabase
          .from('productos')
          .update(formData)
          .eq('id', editingProduct.id);

        if (error) throw error;

        // Si hay nuevas fotos, subirlas
        if (supportsPhotos && selectedFiles.length > 0) {
          await uploadProductPhotos(selectedFiles, editingProduct.id, false);
        }

        toast({
          title: "Éxito",
          description: "Producto actualizado correctamente",
        });
      } else {
        // Create new product
        const { data, error } = await supabase
          .from('productos')
          .insert({
            ...formData,
            proveedor_id: proveedorId,
          })
          .select()
          .single();

        if (error) throw error;
        productId = data.id;

        // Si hay fotos, subirlas
        if (supportsPhotos && selectedFiles.length > 0 && productId) {
          await uploadProductPhotos(selectedFiles, productId, true);
        }

        // Si es ruta privada, guardar invitaciones
        if (formData.is_private && invitedPhones.length > 0 && productId) {
          const invitations = invitedPhones.map(phone => ({
            producto_id: productId,
            telefono_invitado: phone,
          }));
          
          const { error: invError } = await supabase
            .from('ruta_invitaciones')
            .insert(invitations);
          
          if (invError) {
            console.error('Error saving invitations:', invError);
          }
        }

        toast({
          title: "Éxito",
          description: formData.is_private 
            ? `Ruta privada creada. ${invitedPhones.length} invitación(es) enviada(s).`
            : "Producto creado correctamente",
        });
      }

      setIsDialogOpen(false);
      setSelectedFiles([]);
      fetchProducts();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDeleteProduct = async () => {
    if (!deleteProductId) return;

    try {
      // Verificar si el producto tiene pedidos asociados
      const { data: itemsPedido, error: checkError } = await supabase
        .from('items_pedido')
        .select('id')
        .eq('producto_id', deleteProductId)
        .limit(1);

      if (checkError) throw checkError;

      if (itemsPedido && itemsPedido.length > 0) {
        // El producto tiene pedidos asociados, no se puede eliminar
        toast({
          title: "No se puede eliminar",
          description: "Este producto tiene pedidos asociados. En lugar de eliminarlo, puedes marcarlo como 'No disponible' para ocultarlo de las búsquedas.",
          variant: "destructive",
        });
        setDeleteProductId(null);
        return;
      }

      // Si no tiene pedidos, eliminar el producto
      const { error } = await supabase
        .from('productos')
        .delete()
        .eq('id', deleteProductId);

      if (error) throw error;

      toast({
        title: "Éxito",
        description: "Producto eliminado correctamente",
      });

      setDeleteProductId(null);
      fetchProducts();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
      setDeleteProductId(null);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">Cargando productos...</div>
        </CardContent>
      </Card>
    );
  }

  // Verificar si el usuario es proveedor
  if (userRole && userRole !== 'proveedor') {
    return (
      <Alert className="max-w-2xl">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Solo los proveedores pueden gestionar productos. Si deseas ofrecer productos o servicios, 
          contacta al administrador para actualizar tu cuenta a proveedor.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Mis Productos</h2>
          <p className="text-muted-foreground">Gestiona tu inventario ({products.length}/500)</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()}>
              <Plus className="h-4 w-4 mr-2" />
              Nuevo Producto
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
              </DialogTitle>
              <DialogDescription>
                {editingProduct 
                  ? 'Modifica los datos del producto' 
                  : 'Completa los datos del nuevo producto'}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {/* Categoría primero para rutas de transporte */}
              <div>
                <Label htmlFor="category">Categoría *</Label>
                <Select
                  value={formData.category_id}
                  onValueChange={(value) => {
                    setFormData({...formData, category_id: value, nombre: '', descripcion: ''});
                    setSelectedRoute('');
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona una categoría" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Selector especial para Rutas de Transporte */}
              {isRutasCategory && !editingProduct && (
                <>
                  {/* Tipo de ruta */}
                  <div>
                    <Label>Tipo de Ruta *</Label>
                    <Select
                      value={selectedRouteType}
                      onValueChange={(value) => {
                        setSelectedRouteType(value);
                        setSelectedRoute('');
                        setRouteVariant('');
                        setFormData({
                          ...formData,
                          nombre: '',
                          route_type: value,
                          is_private: value === 'privada',
                          unit: 'viaje',
                        });
                        setInvitedPhones([]);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona tipo de ruta" />
                      </SelectTrigger>
                      <SelectContent>
                        {ROUTE_TYPES.map((type) => {
                          const isDisabled = getRouteTypeDisabled(type.value);
                          return (
                            <SelectItem 
                              key={type.value} 
                              value={type.value}
                              disabled={isDisabled}
                            >
                              {type.label} {isDisabled ? '🔒' : ''}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground mt-1">
                      {selectedRouteType === 'urbana' && 'Rutas urbanas numeradas del 1 al 30'}
                      {selectedRouteType === 'foranea' && 'Rutas foráneas con nombre libre'}
                      {selectedRouteType === 'privada' && 'Solo visible para personal invitado en TodoCerca'}
                    </p>
                    {getRouteTypeHint() && (
                      <Alert className="mt-2">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription className="text-xs">
                          {getRouteTypeHint()}
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>

                  {/* Selector para rutas urbanas (1-30) */}
                  {selectedRouteType === 'urbana' && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="route">Número de Ruta *</Label>
                        <Select
                          value={selectedRoute}
                          onValueChange={(value) => {
                            setSelectedRoute(value);
                            const fullName = routeVariant ? `${value} - ${routeVariant}` : value;
                            setFormData({
                              ...formData, 
                              nombre: fullName,
                              unit: 'viaje',
                              keywords: ''
                            });
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Selecciona ruta" />
                          </SelectTrigger>
                          <SelectContent className="max-h-60 bg-background">
                            {availableRoutes.length > 0 ? (
                              availableRoutes.map((route) => (
                                <SelectItem key={route} value={route}>
                                  {route}
                                </SelectItem>
                              ))
                            ) : (
                              <div className="px-2 py-4 text-center text-muted-foreground text-sm">
                                Todas las rutas tienen 3 variantes registradas
                              </div>
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="routeVariant">Variante (opcional)</Label>
                        <Input
                          id="routeVariant"
                          value={routeVariant}
                          onChange={(e) => {
                            const variant = e.target.value;
                            setRouteVariant(variant);
                            if (selectedRoute) {
                              const fullName = variant ? `${selectedRoute} - ${variant}` : selectedRoute;
                              setFormData({
                                ...formData,
                                nombre: fullName
                              });
                            }
                          }}
                          placeholder="Ej: Centro, Periférico, Manga"
                        />
                      </div>
                    </div>
                  )}

                  {/* Campo libre para rutas foráneas */}
                  {selectedRouteType === 'foranea' && (
                    <div>
                      <Label htmlFor="nombreForanea">Nombre de la Ruta Foránea *</Label>
                      <Input
                        id="nombreForanea"
                        value={formData.nombre}
                        onChange={(e) => setFormData({...formData, nombre: e.target.value})}
                        placeholder="Ej: Hermosillo - Guaymas, Ciudad Obregón - Los Mochis..."
                      />
                    </div>
                  )}

                  {/* Campo libre para rutas privadas + invitaciones */}
                  {selectedRouteType === 'privada' && (
                    <>
                      <div>
                        <Label htmlFor="nombrePrivada">Nombre de la Ruta Privada *</Label>
                        <Input
                          id="nombrePrivada"
                          value={formData.nombre}
                          onChange={(e) => setFormData({...formData, nombre: e.target.value})}
                          placeholder="Ej: Ruta Empresa ABC, Transporte Escolar XYZ..."
                        />
                      </div>
                      
                      {/* Lista de invitados en TodoCerca */}
                      <div className="bg-muted/30 p-4 rounded-lg space-y-3">
                        <Label className="flex items-center gap-2">
                          🔒 Invitados (solo ellos verán esta ruta)
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Agrega los teléfonos registrados en TodoCerca. Al agregar, se abrirá una conversación para invitarlos.
                        </p>
                        
                        <div className="flex gap-2 items-end">
                          <div className="flex-1">
                            <PhoneInput
                              value={newInvitePhone}
                              onChange={(value) => setNewInvitePhone(value || '')}
                              placeholder="Número de teléfono"
                              label=""
                            />
                          </div>
                          <Button
                            type="button"
                            variant="default"
                            size="icon"
                            className="shrink-0"
                            onClick={() => {
                              if (newInvitePhone && newInvitePhone.length >= 10) {
                                // Agregar a la lista
                                setInvitedPhones([...invitedPhones, newInvitePhone]);
                                
                               // Abrir Internal con mensaje de invitación (link se agregará al guardar)
                                const cleanPhone = newInvitePhone.replace(/[^0-9]/g, '');
                                const rutaNombre = formData.nombre || 'una ruta privada';
                                const mensaje = encodeURIComponent(
                                  `¡Hola! 👋 Te invito a ver mi ruta de transporte "${rutaNombre}" en TodoCerca. ` +
                                 `Cuando guardes la ruta, copia el enlace de invitación y compártelo aquí. ` +
                                 `Descarga la app: https://todocerca.mx`
                                );
                                openInternalComposer(decodeURIComponent(mensaje), cleanPhone);
                                
                                setNewInvitePhone('');
                              }
                            }}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                        
                        {invitedPhones.length > 0 && (
                          <div className="space-y-1">
                            {invitedPhones.map((phone, idx) => (
                              <div key={idx} className="flex items-center justify-between bg-background p-2 rounded text-sm">
                                <span>{phone}</span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setInvitedPhones(invitedPhones.filter((_, i) => i !== idx))}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {selectedRouteType === 'urbana' && (
                    <p className="text-xs text-muted-foreground">
                      Si hay varias rutas con el mismo número pero diferente recorrido, agrega una variante para identificarla. 
                      Ejemplo: "Ruta 1 - Centro" o "Ruta 1 - Periférico"
                    </p>
                  )}
                  
                  {/* Mostrar nombre final */}
                  {formData.nombre && (
                    <div className="bg-muted/50 p-3 rounded-md">
                      <Label className="text-xs text-muted-foreground">Nombre de tu ruta:</Label>
                      <p className="font-semibold text-lg">{formData.nombre}</p>
                      {selectedRouteType === 'privada' && (
                        <span className="text-xs text-orange-500">🔒 Ruta privada</span>
                      )}
                    </div>
                  )}
                  
                  {/* Campo de recorrido para rutas */}
                  {formData.nombre && (
                    <div>
                      <Label htmlFor="recorrido">Recorrido / Puntos Importantes *</Label>
                      <Textarea
                        id="recorrido"
                        value={formData.descripcion}
                        onChange={(e) => setFormData({...formData, descripcion: e.target.value})}
                        placeholder="Describe las calles principales y puntos importantes. Ej: Calle 200, Calle Michoacán, Centro Comercial X, Hospital Y..."
                        rows={4}
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Escribe las calles y lugares por donde pasa tu ruta para que los usuarios puedan identificarla
                      </p>
                    </div>
                  )}
                  
                  {/* Campo de concepto/detalle para rutas */}
                  {formData.nombre && (
                    <div>
                      <Label htmlFor="concepto">Concepto / Detalle Adicional</Label>
                      <Input
                        id="concepto"
                        value={formData.keywords}
                        onChange={(e) => setFormData({...formData, keywords: e.target.value})}
                        placeholder="Ej: Servicio express, Aire acondicionado, Horario nocturno..."
                      />
                    </div>
                  )}
                </>
              )}

              {/* Selector especial para Profesiones y oficios */}
              {isProfesionesCategory && !editingProduct && (
                <>
                  <div>
                    <Label htmlFor="profesion">Profesión u Oficio *</Label>
                    <Select
                      value={selectedProfesion}
                      onValueChange={(value) => {
                        setSelectedProfesion(value);
                        if (value !== 'Otro (especificar)') {
                          setFormData({
                            ...formData,
                            nombre: value,
                            unit: 'servicio',
                          });
                          setCustomProfesion('');
                        } else {
                          setFormData({
                            ...formData,
                            nombre: '',
                            unit: 'servicio',
                          });
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona tu profesión u oficio" />
                      </SelectTrigger>
                      <SelectContent className="max-h-60 bg-background">
                        {PROFESIONES_OFICIOS.map((profesion) => (
                          <SelectItem key={profesion} value={profesion}>
                            {profesion}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Campo personalizado si selecciona "Otro" */}
                  {selectedProfesion === 'Otro (especificar)' && (
                    <div>
                      <Label htmlFor="customProfesion">Especifica tu profesión *</Label>
                      <Input
                        id="customProfesion"
                        value={customProfesion}
                        onChange={(e) => {
                          setCustomProfesion(e.target.value);
                          setFormData({
                            ...formData,
                            nombre: e.target.value,
                          });
                        }}
                        placeholder="Ej: Técnico en paneles solares"
                      />
                    </div>
                  )}

                  {/* Mostrar nombre seleccionado */}
                  {(selectedProfesion && selectedProfesion !== 'Otro (especificar)') && (
                    <div className="bg-muted/50 p-3 rounded-md">
                      <Label className="text-xs text-muted-foreground">Tu profesión/oficio:</Label>
                      <p className="font-semibold text-lg">{formData.nombre}</p>
                    </div>
                  )}

                  {/* Campo de descripción del servicio */}
                  {selectedProfesion && (
                    <div>
                      <Label htmlFor="descripcionServicio">Descripción de tus servicios{supportsPhotos ? " *" : " (opcional)"}</Label>
                      <Textarea
                        id="descripcionServicio"
                        value={formData.descripcion}
                        onChange={(e) => setFormData({...formData, descripcion: e.target.value})}
                        placeholder="Describe los servicios que ofreces, tu experiencia, horarios de trabajo, zonas que cubres, etc."
                        rows={4}
                      />
                    </div>
                  )}

                  {/* Campo de palabras clave */}
                  {selectedProfesion && (
                    <div>
                      <Label htmlFor="keywordsProfesion">Palabras clave (opcional)</Label>
                      <Input
                        id="keywordsProfesion"
                        value={formData.keywords}
                        onChange={(e) => setFormData({...formData, keywords: e.target.value})}
                        placeholder="Ej: instalación, reparación, urgencias, 24 horas..."
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Agrega palabras que ayuden a los clientes a encontrarte
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* Nombre del producto (solo si no es categoría especial o está editando) */}
              {(!isRutasCategory && !isProfesionesCategory || editingProduct) && (
                <div>
                  <Label htmlFor="nombre">Nombre del Producto *</Label>
                  <Input
                    id="nombre"
                    value={formData.nombre}
                    onChange={(e) => setFormData({...formData, nombre: e.target.value})}
                    placeholder="Ej: Tomate rojo"
                  />
                </div>
              )}
              
              {/* Descripción para productos normales */}
              {(!isRutasCategory && !isProfesionesCategory || editingProduct) && (
                <div>
                  <Label htmlFor="descripcion">Descripción{supportsPhotos ? " *" : " (opcional)"}</Label>
                  <Textarea
                    id="descripcion"
                    value={formData.descripcion}
                    onChange={(e) => setFormData({...formData, descripcion: e.target.value})}
                    placeholder="Describe tu producto..."
                    rows={3}
                  />
                </div>
              )}
              
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="precio">Precio *</Label>
                    <Input
                      id="precio"
                      type="number"
                      value={formData.precio}
                      onChange={(e) => setFormData({...formData, precio: parseFloat(e.target.value) || 0})}
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                    />
                  </div>
                  <div>
                    <Label htmlFor="unit">Unidad *</Label>
                    <Select
                      value={formData.unit}
                      onValueChange={(value) => setFormData({...formData, unit: value})}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="kg">Kilos</SelectItem>
                        <SelectItem value="l">Litros</SelectItem>
                        <SelectItem value="pz">Piezas</SelectItem>
                        <SelectItem value="m">Metros</SelectItem>
                        <SelectItem value="paquete">Paquetes</SelectItem>
                        <SelectItem value="caja">Cajas</SelectItem>
                        <SelectItem value="bulto">Bultos</SelectItem>
                        <SelectItem value="ton">Toneladas</SelectItem>
                        <SelectItem value="g">Gramos</SelectItem>
                        <SelectItem value="km">Kilómetros</SelectItem>
                        <SelectItem value="cita">Citas</SelectItem>
                        <SelectItem value="proceso">Procesos</SelectItem>
                        <SelectItem value="evento">Eventos</SelectItem>
                        <SelectItem value="viaje">Viajes</SelectItem>
                        <SelectItem value="servicio">Servicios</SelectItem>
                        <SelectItem value="hora">Hora</SelectItem>
                        <SelectItem value="visita">Visitas</SelectItem>
                        <SelectItem value="otros">Otros</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                {/* Tipo de precio: Fijo o Desde */}
                <div>
                  <Label className="mb-2 block">Tipo de precio</Label>
                  <RadioGroup
                    value={formData.is_price_from ? "desde" : "fijo"}
                    onValueChange={(value) => setFormData({...formData, is_price_from: value === "desde"})}
                    className="flex gap-4"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="fijo" id="precio-fijo" />
                      <Label htmlFor="precio-fijo" className="font-normal cursor-pointer">
                        Precio fijo
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="desde" id="precio-desde" />
                      <Label htmlFor="precio-desde" className="font-normal cursor-pointer">
                        Desde... (precio inicial)
                      </Label>
                    </div>
                  </RadioGroup>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formData.is_price_from 
                      ? "El precio puede variar según complejidad, modelo, etc." 
                      : "Este es el precio exacto del producto/servicio."}
                  </p>
                </div>
              </div>
              
              {/* Ubicación: País, Estado y Ciudad */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="pais">País *</Label>
                  <Select
                    value={formData.pais}
                    onValueChange={(value) => setFormData({...formData, pais: value, estado: '', ciudad: ''})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona país" />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      {allPaises.map((pais) => (
                        <SelectItem key={pais.codigo} value={pais.codigo}>
                          <span className="flex items-center gap-2">
                            <span>{pais.bandera}</span>
                            <span>{pais.nombre}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="estado">{nivel1Label} *</Label>
                  <Select
                    value={formData.estado}
                    onValueChange={(value) => setFormData({...formData, estado: value, ciudad: ''})}
                    disabled={!formData.pais}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={`Selecciona ${nivel1Label.toLowerCase()}`} />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      {getNivel1(formData.pais).map((estado) => (
                        <SelectItem key={estado} value={estado}>
                          {estado}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="ciudad">{nivel2Label} *</Label>
                  <Select
                    value={formData.ciudad}
                    onValueChange={(value) => setFormData({...formData, ciudad: value})}
                    disabled={!formData.estado}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={`Selecciona ${nivel2Label.toLowerCase()}`} />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      {getNivel2(formData.pais, formData.estado).map((municipio) => (
                        <SelectItem key={municipio} value={municipio}>
                          {municipio}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="is_mobile"
                  checked={formData.is_mobile}
                  onChange={(e) => {
                    const isChecked = e.target.checked;
                    setFormData({...formData, is_mobile: isChecked});
                    
                    // Mostrar guía de permisos si es plataforma nativa y está activando
                    if (isChecked && Capacitor.isNativePlatform()) {
                      setShowPermissionGuide(true);
                    }
                  }}
                  className="h-4 w-4 rounded border-input"
                />
                <Label htmlFor="is_mobile" className="text-sm font-normal cursor-pointer">
                  Este producto se vende en ubicación móvil (vendedor ambulante)
                </Label>
              </div>
              {supportsPhotos && <div>
                <Label htmlFor="photos">Foto del Producto</Label>
                <div className="space-y-2 mt-2">
                  {/* Show existing photo for editing with delete button */}
                  {editingProduct && !selectedFiles.length && (
                    <ExistingProductPhoto 
                      productoId={editingProduct.id} 
                      onDeleted={() => {
                        fetchProducts();
                      }}
                    />
                  )}
                  
                  {/* New photo selection - only if no file selected yet */}
                  {selectedFiles.length === 0 && (
                    <Input
                      id="photos"
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const maxSize = 500 * 1024; // 500KB
                        
                        if (file.size > maxSize) {
                          toast({
                            title: "Archivo muy grande",
                            description: `La foto supera los 500KB (${(file.size / 1024).toFixed(0)}KB). Toma un screenshot de la foto para reducir el tamaño.`,
                            variant: "destructive",
                          });
                          e.target.value = '';
                          return;
                        }
                        
                        setSelectedFiles([file]);
                      }}
                    />
                  )}
                  
                  {/* Preview of selected new photo with X to remove */}
                  {selectedFiles.length > 0 && (
                    <div className="relative inline-block">
                      <img
                        src={URL.createObjectURL(selectedFiles[0])}
                        alt="Vista previa"
                        className="w-full max-w-xs h-48 object-cover rounded border"
                      />
                      <button
                        type="button"
                        onClick={() => setSelectedFiles([])}
                        className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full w-6 h-6 flex items-center justify-center"
                      >
                        <X className="h-4 w-4" />
                      </button>
                      <span className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded">
                        {(selectedFiles[0].size / 1024).toFixed(0)}KB
                      </span>
                    </div>
                  )}
                </div>
                <div className="mt-2 p-2 bg-muted/50 rounded text-xs text-muted-foreground space-y-1">
                  <p>📷 <strong>Máximo 500KB</strong>. Formatos: JPG, PNG, WEBP.</p>
                  <p>💡 <strong>Tip:</strong> Toma la foto del producto, luego haz un <em>screenshot</em> (captura de pantalla) de esa foto para reducir su tamaño automáticamente. Solo se permite <strong>1 foto por artículo</strong>.</p>
                </div>
              </div>}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="stock">Stock</Label>
                  <Input
                    id="stock"
                    type="number"
                    value={formData.stock}
                    onChange={(e) => setFormData({...formData, stock: parseInt(e.target.value) || 0})}
                    min="0"
                  />
                </div>
                <div className="flex items-center space-x-2 pt-8">
                  <input
                    type="checkbox"
                    id="is_available"
                    checked={formData.is_available}
                    onChange={(e) => setFormData({...formData, is_available: e.target.checked})}
                    className="h-4 w-4"
                  />
                  <Label htmlFor="is_available">Disponible</Label>
                </div>
              </div>
            </div>
            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                <X className="h-4 w-4 mr-2" />
                Cancelar
              </Button>
              <Button onClick={handleSaveProduct} disabled={supportsPhotos && uploadingPhoto}>
                <Save className="h-4 w-4 mr-2" />
                {supportsPhotos && uploadingPhoto ? 'Subiendo foto...' : 'Guardar'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {products.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <p className="text-muted-foreground mb-4">No tienes productos registrados</p>
            <Button onClick={() => handleOpenDialog()}>
              <Plus className="h-4 w-4 mr-2" />
              Agregar tu primer producto
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <Card key={product.id} className="overflow-hidden">
              {productSupportsPhotos(product) && product.foto_url && (
                <div className="w-full h-48 bg-muted relative">
                  <img 
                    src={product.foto_url} 
                    alt={product.nombre}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              {productSupportsPhotos(product) && !product.foto_url && (
                <div className="w-full h-48 bg-muted flex items-center justify-center">
                  <Image className="h-12 w-12 text-muted-foreground" />
                </div>
              )}
              <CardHeader>
                <CardTitle className="space-y-3">
                  <span className="block text-xl break-words">{product.nombre}</span>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenDialog(product)}
                    >
                      <Pencil className="h-4 w-4 mr-2" />
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteProductId(product.id)}
                    >
                      <Trash2 className="h-4 w-4 mr-2 text-destructive" />
                      Eliminar
                    </Button>
                  </div>
                </CardTitle>
                <CardDescription className="text-lg font-semibold text-foreground">
                  {product.is_price_from ? "Desde " : ""}${product.precio.toFixed(2)} / {product.unit}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {product.descripcion && <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                  {product.descripcion}
                </p>}
                {/* Show copy link button for private routes */}
                {(product as any).is_private && (product as any).invite_token && (
                  <div className="mb-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full text-xs"
                      onClick={async () => {
                        const inviteLink = `${window.location.origin}/mapa?type=ruta&token=${(product as any).invite_token}`;
                        try {
                          await navigator.clipboard.writeText(inviteLink);
                          toast({
                            title: "Enlace copiado",
                            description: "Compártelo en TodoCerca para invitar pasajeros",
                          });
                        } catch (err) {
                          // Fallback for older browsers
                          const input = document.createElement('input');
                          input.value = inviteLink;
                          document.body.appendChild(input);
                          input.select();
                          document.execCommand('copy');
                          document.body.removeChild(input);
                          toast({
                            title: "Enlace copiado",
                            description: "Compártelo en TodoCerca para invitar pasajeros",
                          });
                        }
                      }}
                    >
                      <Link className="h-3 w-3 mr-1" />
                      Copiar enlace de invitación
                    </Button>
                  </div>
                )}
                <div className="flex items-center justify-between text-xs">
                  <span className={product.is_available && (productSupportsPhotos(product) || product.stock > 0) ? 'text-foreground' : 'text-destructive'}>
                    {productSupportsPhotos(product)
                      ? (product.is_available ? '● Disponible' : '● No disponible')
                      : (product.is_available && product.stock > 0 ? '● Disponible' : '● Agotado')}
                  </span>
                  {(product as any).is_private && (
                    <span className="text-orange-500">🔒 Privada</span>
                  )}
                  {!(product as any).is_private && (
                  <span className="text-muted-foreground">
                    Stock: {product.stock}
                  </span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={!!deleteProductId} onOpenChange={() => setDeleteProductId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. El producto será eliminado permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteProduct}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Guía de permisos de ubicación para proveedores ambulantes */}
      <LocationPermissionGuide 
        open={showPermissionGuide} 
        onClose={() => setShowPermissionGuide(false)} 
      />
    </div>
  );
}