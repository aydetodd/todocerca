import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { ThemeToggle } from '@/components/ThemeToggle';
import { MapPin, User, RefreshCw, Eye, EyeOff, Mail } from "lucide-react";
import ProviderRegistration from "@/components/ProviderRegistration";
import PasswordRecovery from "@/components/PasswordRecovery";
import { PhoneInput } from "@/components/ui/phone-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import UbicacionSelector, { UbicacionValue } from "@/components/UbicacionSelector";
import { CLAVE_LENGTH, claveToPassword, esClaveUniversal, passwordVariants } from "@/lib/claveUniversal";
import CoinChallenge from '@/components/CoinChallenge';
import { getDeviceFingerprint, getDeviceName, getDeviceType } from "@/lib/deviceFingerprint";
import {
  isEmailConflictError,
  maskEmailAddress,
  normalizeVerificationEmail,
  validateRegistrationEmail,
} from "@/lib/emailVerification";

async function extractFunctionError(error: any, fallback: string): Promise<string> {
  let detail = error?.message || fallback;
  if (error instanceof FunctionsHttpError) {
    try {
      const body = await error.context.json();
      if (body?.error) detail = body.error;
    } catch {
      /* ignore parse error */
    }
  }
  return detail;
}

const Auth = () => {
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [emailMasked, setEmailMasked] = useState("");
  const [password, setPassword] = useState("");
  const [usarClaveLarga, setUsarClaveLarga] = useState(false);

  const [nombre, setNombre] = useState("");
  const [apodo, setApodo] = useState("");
  const [loading, setLoading] = useState(false);
  const [isLogin, setIsLogin] = useState(() => new URLSearchParams(window.location.search).get('mode') !== 'register');
  const [coinVerified, setCoinVerified] = useState(false);
  // Todos se registran como cliente, upgrade a proveedor desde perfil
  const userType = 'cliente';
  const [showProviderRegistration, setShowProviderRegistration] = useState(false);
  const [skipAutoRedirect, setSkipAutoRedirect] = useState(false);
  const [userIdConsecutivo, setUserIdConsecutivo] = useState<number | null>(null);
  const [showIdConsecutivo, setShowIdConsecutivo] = useState(false);
  const [showPasswordRecovery, setShowPasswordRecovery] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedProhibitedContent, setAcceptedProhibitedContent] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [showVerification, setShowVerification] = useState(false);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [ubicacion, setUbicacion] = useState<UbicacionValue>({ paisId: '', estadoId: '', municipioId: '' });
  
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    const redirectParam = searchParams.get('redirect') || searchParams.get('returnTo');
    const isSafeInternalPath = redirectParam?.startsWith('/') && !redirectParam.startsWith('//');
    if (redirectParam && isSafeInternalPath) {
      localStorage.setItem('redirectAfterLogin', redirectParam);
    }
  }, [searchParams]);

  const phoneLoginEmails = (phone: string) => {
    const digits = phone.replace(/\D/g, '');
    const candidates = new Set<string>();
    if (digits) candidates.add(`${digits}@todocerca.app`);
    if (digits.startsWith('52') && digits.length > 10) candidates.add(`${digits.slice(2)}@todocerca.app`);
    return Array.from(candidates);
  };

  // Redirect if already authenticated
  useEffect(() => {
    if (!authLoading && user && !showProviderRegistration && !skipAutoRedirect) {
      // Verificar si hay una URL guardada para redirigir
      const redirectUrl = localStorage.getItem('redirectAfterLogin');
      if (redirectUrl) {
        localStorage.removeItem('redirectAfterLogin');
        navigate(redirectUrl);
      } else {
        // Ir a la pantalla principal después del login
        navigate("/home");
      }
    }
  }, [user, authLoading, navigate, showProviderRegistration, skipAutoRedirect]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coinVerified) return;
    console.log('🚀 handleAuth called!');
    console.log('📋 Form state:', { 
      isLogin, 
      userType, 
      telefono: telefono ? 'filled' : 'empty', 
      password: password ? 'filled' : 'empty',
      nombre: nombre ? 'filled' : 'empty',
      apodo: apodo ? 'filled' : 'empty'
    });
    
    // Basic validation
    if (!telefono || !password) {
      console.log('❌ Missing telefono or password');
      toast({
        title: "Error",
        description: "Teléfono y contraseña son obligatorios",
        variant: "destructive",
      });
      return;
    }
    
    if (!isLogin && !apodo) {
      console.log('❌ Missing apodo for registration');
      toast({
        title: "Error", 
        description: "El alias es obligatorio para el registro",
        variant: "destructive",
      });
      return;
    }

    if (!isLogin) {
      const emailCheck = validateRegistrationEmail(email);
      if (!emailCheck.valid) {
        toast({
          title: "Correo inválido",
          description: emailCheck.error || "Escribe un correo electrónico válido.",
          variant: "destructive",
        });
        return;
      }
    }

    // Validar términos en registro
    if (!isLogin && (!acceptedTerms || !acceptedProhibitedContent)) {
      console.log('❌ Terms not accepted');
      toast({
        title: "Error",
        description: "Debes aceptar los Términos de Uso y la Política de Contenido Prohibido",
        variant: "destructive",
      });
      return;
    }

    // Validar país / estado / municipio en registro (obligatorio para el QaRd)
    if (!isLogin && (!ubicacion.paisId || !ubicacion.estadoId || !ubicacion.municipioId)) {
      toast({
        title: "Faltan datos de ubicación",
        description: "Selecciona País, Estado y Municipio. Estos datos definen tu número de usuario (QaRd) y no podrán cambiarse después.",
        variant: "destructive",
      });
      return;
    }

    // La clave universal son 5 números
    if ((!isLogin || !usarClaveLarga) && !esClaveUniversal(password)) {
      toast({
        title: "Clave inválida",
        description: "Tu clave son 5 números, por ejemplo 12345.",
        variant: "destructive",
      });
      return;
    }

    
    
    setLoading(true);
    setShowIdConsecutivo(false);
    console.log('⏳ Starting authentication process...');

    try {
      if (isLogin) {
        console.log('🔑 Attempting login with phone:', telefono);

        const loginEmails = phoneLoginEmails(telefono);
        const { data: preProfile } = await supabase.rpc('find_user_by_phone', { phone_param: telefono });
        if (preProfile && preProfile.length > 0) {
          const { data: realEmail } = await supabase.rpc('get_user_email_by_id', {
            p_user_id: preProfile[0].user_id,
          });
          if (realEmail && !loginEmails.includes(realEmail)) {
            loginEmails.unshift(realEmail);
          }
        }
        let loginData: any = null;
        let loginError: any = null;
        const variantes = passwordVariants(password);
        for (const emailToUse of loginEmails) {
          console.log('📧 Trying direct login with:', emailToUse);
          for (const pwd of variantes) {
            const { data, error } = await supabase.auth.signInWithPassword({ email: emailToUse, password: pwd });
            if (!error) {
              loginData = data;
              loginError = null;
              break;
            }
            loginError = error;
          }
          if (loginData) break;
        }

        if (loginError) {
          // Si falla, intentar buscar el perfil por teléfono
          if (loginError.message.includes('Invalid login credentials')) {
            // Buscar perfil usando función flexible que normaliza teléfonos
            const { data: profileData, error: searchError } = await supabase
              .rpc('find_user_by_phone', { phone_param: telefono });
            
            console.log('🔍 Search result:', { profileData, searchError });

            if (!profileData || profileData.length === 0) {
              console.error('❌ Phone not found in database');
              throw new Error('Número de teléfono no encontrado. Verifica que esté registrado.');
            }

            const userProfile = profileData[0];
            
            // Obtener el email del usuario usando una función segura
            const { data: userData } = await supabase.rpc('get_user_email_by_id', {
              p_user_id: userProfile.user_id
            });
            
            if (userData) {
              // Reintentar con el email real de la cuenta, probando clave nueva y anterior
              let retryData: any = null;
              let retryError: any = null;
              for (const pwd of variantes) {
                const { data: d, error: e } = await supabase.auth.signInWithPassword({
                  email: userData,
                  password: pwd,
                });
                if (!e) {
                  retryData = d;
                  retryError = null;
                  break;
                }
                retryError = e;
              }

              if (retryError || !retryData) {
                throw new Error('Teléfono o contraseña incorrectos');
              }
              loginData = retryData;
            } else {
              throw new Error('Teléfono o contraseña incorrectos');
            }
          } else {
            throw loginError;
          }
        }

        // Si llegamos aquí, el login fue exitoso
        // Verificar si existe el perfil, si no, crearlo (fix para usuarios fantasma)
        const currentUser = loginData?.user || (await supabase.auth.getUser()).data.user;
        
        if (currentUser) {
          const { data: existingProfile } = await supabase
            .from('profiles')
            .select('id, consecutive_number')
            .eq('user_id', currentUser.id)
            .maybeSingle();

          if (!existingProfile) {
            // Usuario fantasma detectado - recrear perfil
            console.log('👻 Ghost user detected, recreating profile...');
            const metadata = currentUser.user_metadata || {};
            
            const { data: newProfile, error: profileError } = await supabase
              .from('profiles')
              .insert({
                user_id: currentUser.id,
                nombre: metadata.nombre || metadata.apodo || 'Usuario',
                apodo: metadata.apodo || 'Usuario',
                telefono: metadata.telefono || telefono,
                email: currentUser.email,
                role: 'cliente',
              })
              .select('consecutive_number')
              .single();

            if (profileError) {
              console.error('Error recreating profile:', profileError);
            } else if (newProfile) {
              setUserIdConsecutivo(newProfile.consecutive_number);
              setShowIdConsecutivo(true);
              toast({
                title: "¡Bienvenido!",
                description: `Perfil recuperado. Tu número: ${newProfile.consecutive_number}`,
              });
            }
          } else {
            setUserIdConsecutivo(existingProfile.consecutive_number);
            setShowIdConsecutivo(true);
            toast({
              title: "¡Bienvenido!",
              description: `Tu número de usuario: ${existingProfile.consecutive_number}`,
            });
          }
        }

        // Check provider registration
        try {
          setSkipAutoRedirect(true);
          const role = loginData?.user?.user_metadata?.role || currentUser?.user_metadata?.role;
          const userId = loginData?.user?.id || currentUser?.id;
          if (role === 'proveedor' && userId) {
            const { data: existingProvider } = await supabase
              .from('proveedores')
              .select('id')
              .eq('user_id', userId)
              .maybeSingle();
            if (!existingProvider) {
              setShowProviderRegistration(true);
              toast({
                title: "Completa tu perfil de proveedor",
                description: "Registra tus productos para comenzar.",
              });
            } else {
              setSkipAutoRedirect(false);
              const redirectUrl = localStorage.getItem('redirectAfterLogin');
              if (redirectUrl) {
                localStorage.removeItem('redirectAfterLogin');
                navigate(redirectUrl);
              }
            }
          } else {
            setSkipAutoRedirect(false);
            const redirectUrl = localStorage.getItem('redirectAfterLogin');
            if (redirectUrl) {
              localStorage.removeItem('redirectAfterLogin');
              navigate(redirectUrl);
            }
          }
        } catch (e) {
          console.log('⚠️ Post-login error:', e);
          setSkipAutoRedirect(false);
        }
      } else {
        // REGISTRO CON VERIFICACIÓN POR CORREO ELECTRÓNICO
        const cleanEmail = normalizeVerificationEmail(email);
        setSkipAutoRedirect(true);

        const { data: existingPhone } = await supabase.rpc('find_user_by_phone', { phone_param: telefono });
        if (existingPhone && existingPhone.length > 0) {
          setSkipAutoRedirect(false);
          throw new Error('Este teléfono ya está registrado. Intenta iniciar sesión.');
        }
        
        // Timeout para evitar que la app se quede colgada
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('La conexión tardó demasiado. Verifica tu conexión a internet e intenta de nuevo.')), 30000)
        );
        
        // Crear usuario con timeout
        const signUpPromise = supabase.auth.signUp({
          email: cleanEmail,
          password: claveToPassword(password),
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: {
              nombre: nombre || apodo,
              apodo,
              role: userType,
              telefono,
              email: cleanEmail,
            },
          },
        });

        const { data, error } = await Promise.race([signUpPromise, timeoutPromise]) as any;

        if (error) {
          setSkipAutoRedirect(false);
          if (isEmailConflictError(error.message || '')) {
            throw new Error('Este correo ya está registrado en otra cuenta. Usa otro correo o inicia sesión.');
          }
          if (error.message.includes('network') || error.message.includes('fetch')) {
            throw new Error('Error de conexión. Verifica tu internet e intenta de nuevo.');
          }
          throw error;
        }

        if (data.user) {
          console.log('✅ User created:', data.user.id);
          setPendingUserId(data.user.id);

          // Actualizar perfil (con timeout corto, no es crítico)
          try {
            await Promise.race([
              supabase.from('profiles').update({
                telefono,
                email: cleanEmail,
                recovery_email: cleanEmail,
                clave_universal_migrada: true,
              }).eq('user_id', data.user.id),
              new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 10000))
            ]);
          } catch (e) {
            console.warn('Profile update timeout, continuing...', e);
          }

          // Fijar municipio elegido y generar QaRd definitivo en ese bucket
          try {
            const { data: qardNumber, error: qardErr } = await supabase.rpc(
              'qard_finalize_registration',
              { _nivel2_id: ubicacion.municipioId }
            );
            if (qardErr) throw qardErr;
            console.log('🎫 QaRd generado en municipio elegido:', qardNumber);
          } catch (e: any) {
            console.error('Error generando QaRd por municipio:', e);
            const msg = String(e?.message || '');
            if (msg.includes('MUNICIPIO_AGOTADO')) {
              toast({
                title: 'Municipio saturado',
                description: 'Este municipio ya alcanzó 9,999,999 usuarios. Elige un municipio cercano y vuelve a intentarlo.',
                variant: 'destructive',
              });
              await supabase.auth.signOut();
              setSkipAutoRedirect(false);
              setLoading(false);
              return;
            }
            // Otros errores: seguimos, el QaRd se puede regenerar después
            toast({
              title: 'Aviso',
              description: 'No se pudo asignar tu número por municipio en este momento. Se generará automáticamente al iniciar sesión.',
            });
          }

          // Enviar clave de verificación por correo electrónico inmediatamente
          const emailPromise = supabase.functions.invoke('send-verification-email', {
            body: { email: cleanEmail, phone: telefono, userId: data.user.id },
          });

          const emailResult = await Promise.race([
            emailPromise,
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error('El envío del correo tardó demasiado. Usa el botón de reenviar clave.')), 20000)
            ),
          ]) as any;

          if (emailResult.error || emailResult.data?.error) {
            const detail = emailResult.data?.error || await extractFunctionError(emailResult.error, 'No se pudo enviar el correo.');
            console.error('Error enviando correo de verificación:', detail);
            setEmailMasked(maskEmailAddress(cleanEmail));
            toast({
              title: "Aviso",
              description: `${detail} Puedes intentar con el botón "Reenviar clave".`,
              variant: "default",
            });
          } else {
            setEmailMasked(emailResult.data?.email_masked || maskEmailAddress(cleanEmail));
            toast({
              title: "¡Clave enviada a tu correo!",
              description: "Revisa tu bandeja de entrada (y la carpeta de Spam) e ingresa la clave de 6 dígitos.",
              duration: 5000,
            });
          }

          // Cerrar sesión temporal hasta verificar el correo
          await supabase.auth.signOut();

          setShowVerification(true);
        }
      }
    } catch (error: any) {
      console.error('💥 Authentication error:', error);
      toast({
        title: "Error",
        description: error.message || 'Ocurrió un error durante el proceso',
        variant: "destructive",
      });
    } finally {
      console.log('🏁 Authentication process finished');
      setLoading(false);
    }
  };

  const handleProviderRegistrationComplete = () => {
    setShowProviderRegistration(false);
    setSkipAutoRedirect(false);
    navigate('/home');
  };

  const handleForgotPassword = () => {
    setShowPasswordRecovery(true);
  };

  const handleProceedWithLogin = () => {
    if (!showIdConsecutivo) {
      toast({
        title: "Error",
        description: "Primero valida tus credenciales",
        variant: "destructive",
      });
      return;
    }
    
    // El usuario ya está autenticado, solo redirigir
    setSkipAutoRedirect(false);
  };

  // Auto-verificar cuando el código tiene 6 dígitos
  useEffect(() => {
    if (verificationCode.length === 6 && showVerification && !loading) {
      handleVerifyCode();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verificationCode]);

  if (showPasswordRecovery) {
    return (
      <PasswordRecovery
        onBack={() => setShowPasswordRecovery(false)}
        initialPhone={telefono}
      />
    );
  }

  const handleVerifyCode = async () => {
    if (!verificationCode || verificationCode.length !== 6) {
      toast({
        title: "Error",
        description: "Ingresa la clave de 6 dígitos enviada a tu correo",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('verify-email-code', {
        body: {
          email: normalizeVerificationEmail(email),
          code: verificationCode,
          userId: pendingUserId,
          device_fingerprint: getDeviceFingerprint(),
          device_name: getDeviceName(),
          device_type: getDeviceType(),
          user_agent: navigator.userAgent,
        },
      });

      if (error) throw new Error(await extractFunctionError(error, "Clave inválida"));
      if (data?.error) throw new Error(data.error);

      toast({
        title: "¡Correo verificado!",
        description: "Tu correo quedó confirmado. Ya puedes iniciar sesión.",
      });

      setShowVerification(false);
      setSkipAutoRedirect(false);
      setIsLogin(true);
      setVerificationCode("");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Clave inválida",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };



  const handleResendCode = async () => {
    setLoading(true);
    try {
      const { data, error: resendError } = await supabase.functions.invoke('send-verification-email', {
        body: {
          email: normalizeVerificationEmail(email),
          phone: telefono,
          userId: pendingUserId,
        },
      });

      if (resendError) throw new Error(await extractFunctionError(resendError, "No se pudo reenviar la clave"));
      if (data?.error) throw new Error(data.error);
      if (data?.email_masked) setEmailMasked(data.email_masked);

      toast({
        title: "Clave reenviada",
        description: "Revisa tu correo electrónico (y la carpeta de Spam).",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo reenviar la clave",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (showVerification) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-2">
              <Mail className="h-6 w-6 text-primary" />
            </div>
            <CardTitle className="text-xl">Verificar correo electrónico</CardTitle>
            <CardDescription>
              Ingresa la clave de 6 dígitos enviada a
              <br />
              <span className="font-semibold text-foreground break-all">{emailMasked || email}</span>
              <br />
              <span className="text-xs">Revisa también tu carpeta de Spam o Promociones.</span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-col items-center space-y-4">
              <Label className="text-center text-sm text-muted-foreground">
                Clave de verificación
              </Label>
              <InputOTP
                maxLength={6}
                value={verificationCode}
                onChange={(value) => setVerificationCode(value.replace(/\D/g, "").slice(0, 6))}
                autoFocus
              >
                <InputOTPGroup>
                  <InputOTPSlot index={0} className="w-12 h-14 text-xl" />
                  <InputOTPSlot index={1} className="w-12 h-14 text-xl" />
                  <InputOTPSlot index={2} className="w-12 h-14 text-xl" />
                  <InputOTPSlot index={3} className="w-12 h-14 text-xl" />
                  <InputOTPSlot index={4} className="w-12 h-14 text-xl" />
                  <InputOTPSlot index={5} className="w-12 h-14 text-xl" />
                </InputOTPGroup>
              </InputOTP>
              <p className="text-xs text-muted-foreground text-center">
                La clave se verificará automáticamente al completar los 6 números
              </p>
            </div>
            
            <Button 
              onClick={handleVerifyCode} 
              disabled={loading || verificationCode.length !== 6}
              className="w-full"
            >
              {loading ? "Verificando..." : "Verificar correo"}
            </Button>
            
            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                onClick={handleResendCode}
                disabled={loading}
                className="w-full"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Reenviar clave
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setShowVerification(false);
                  setSkipAutoRedirect(false);
                }}
                className="w-full"
              >
                Cancelar
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (showProviderRegistration) {
    return (
      <ProviderRegistration
        onComplete={handleProviderRegistrationComplete}
        userData={{ email: normalizeVerificationEmail(email) || `${telefono.replace(/\+/g, '')}@todocerca.app`, nombre: nombre || apodo, telefono }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 pb-40">
      <div className="fixed top-4 right-4 z-50">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <MapPin className="h-8 w-8 text-primary" />
            <h1 className="text-2xl font-bold text-foreground">TodoCerca</h1>
          </div>
          <p className="text-muted-foreground">
            {isLogin ? "Inicia sesión en tu cuenta" : "Crea tu cuenta"}
          </p>
          
          {/* Toggle Login/Register Button - Moved to top */}
          <div className="mt-6">
            {isLogin ? (
              <button
                onClick={() => setIsLogin(false)}
                className="w-full p-4 rounded-xl border-2 border-primary bg-primary/10 hover:bg-primary/20 transition-all duration-300 group"
              >
                <p className="text-lg font-medium text-muted-foreground mb-1">¿Eres nuevo en TodoCerca?</p>
                <p className="text-2xl font-bold text-primary group-hover:scale-105 transition-transform">
                  ¡Regístrate ahora!
                </p>
              </button>
            ) : (
              <button
                onClick={() => setIsLogin(true)}
                className="text-primary hover:underline font-medium"
              >
                ¿Ya tienes cuenta? <span className="font-bold">Inicia sesión</span>
              </button>
            )}
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>
              {isLogin ? "Iniciar Sesión" : "Registrarse"}
            </CardTitle>
            <CardDescription>
              {isLogin 
                ? "Ingresa tus credenciales para continuar" 
                : "Completa los datos para crear tu cuenta"
              }
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!coinVerified ? <CoinChallenge onVerified={() => setCoinVerified(true)} /> : (
            <form onSubmit={handleAuth} className="space-y-4">
              {!isLogin && (
                <>
                  {/* Registro solo como usuario - upgrade a proveedor desde perfil */}
                  <div className="bg-muted/50 rounded-lg p-3 mb-4">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <User className="h-4 w-4" />
                      <span>Te registrarás como <strong>Usuario</strong>. Podrás convertirte en proveedor desde tu perfil.</span>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="apodo">Apodo *</Label>
                    <Input
                      id="apodo"
                      type="text"
                      value={apodo}
                      onChange={(e) => setApodo(e.target.value)}
                      required
                    />
                  </div>

                  <div className="border border-primary/30 bg-primary/5 rounded-lg p-3 space-y-2">
                    <UbicacionSelector
                      value={ubicacion}
                      onChange={setUbicacion}
                      required
                      compact
                    />
                  </div>
                </>
              )}

              <PhoneInput
                id="telefono"
                value={telefono}
                onChange={setTelefono}
                label="Número de teléfono"
                required
                
              />

              {!isLogin && (
                <div>
                  <Label htmlFor="email">Correo electrónico *</Label>
                  <Input
                    id="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="tucorreo@ejemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Te enviaremos de inmediato una clave de 6 dígitos a este correo para verificar tu cuenta.
                  </p>
                </div>
              )}

              <div>
                <Label htmlFor="password">
                  {usarClaveLarga ? "Contraseña anterior *" : "Clave de 5 números *"}
                </Label>
                {usarClaveLarga ? (
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                ) : (
                  <div className="flex justify-center py-2">
                    <InputOTP
                      maxLength={CLAVE_LENGTH}
                      value={password}
                      onChange={(v) => setPassword(v.replace(/\D/g, "").slice(0, CLAVE_LENGTH))}
                      inputMode="numeric"
                    >
                      <InputOTPGroup>
                        <InputOTPSlot index={0} className="w-12 h-14 text-xl" />
                        <InputOTPSlot index={1} className="w-12 h-14 text-xl" />
                        <InputOTPSlot index={2} className="w-12 h-14 text-xl" />
                        <InputOTPSlot index={3} className="w-12 h-14 text-xl" />
                        <InputOTPSlot index={4} className="w-12 h-14 text-xl" />
                      </InputOTPGroup>
                    </InputOTP>
                  </div>
                )}
                {!isLogin && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Estos 5 números son tu clave para entrar, abrir geocercas y activar el SOS.
                  </p>
                )}
                {isLogin && (
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setUsarClaveLarga(!usarClaveLarga);
                        setPassword("");
                      }}
                      className="text-xs text-muted-foreground hover:underline"
                    >
                      {usarClaveLarga ? "Usar mi clave de 5 números" : "Tengo mi contraseña anterior"}
                    </button>
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-sm text-primary hover:underline"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>
                )}
              </div>


              {/* Términos Legales - Solo en registro */}
              {!isLogin && (
                <div className="space-y-4 border border-border rounded-lg p-4 bg-muted/30">
                  <div>
                    <h3 className="font-semibold text-lg mb-2">1. Declaración Legal</h3>
                    <div className="text-sm text-muted-foreground space-y-1 mb-4">
                      <p>Al registrarte en TodoCerca:</p>
                      <ul className="list-disc list-inside space-y-1 ml-2">
                        <li>Confirmas que tienes 18+ años.</li>
                        <li>Tú eres responsable de lo que publicas sea legal en México o en tu país.</li>
                        <li>No vendas armas, drogas, productos robados, medicinas sin receta, ni nada prohibido por la ley.</li>
                        <li>TodoCerca solo conecta vecinos — no participa en tus transacciones.</li>
                      </ul>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold text-base mb-2">2. Términos de uso</h3>
                    <div className="flex items-start space-x-3 mb-3">
                      <Checkbox 
                        id="terms"
                        checked={acceptedTerms}
                        onCheckedChange={(checked) => setAcceptedTerms(checked as boolean)}
                        className="mt-1"
                      />
                      <Label htmlFor="terms" className="text-sm leading-relaxed cursor-pointer">
                        ☑ Acepto los <span className="font-semibold">Términos de Uso</span>: Sé que TodoCerca solo es un directorio y no es responsable por transacciones, daños o problemas entre usuarios.
                      </Label>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold text-base mb-2">3. Política de Contenido Prohibido</h3>
                    <div className="flex items-start space-x-3">
                      <Checkbox 
                        id="prohibited"
                        checked={acceptedProhibitedContent}
                        onCheckedChange={(checked) => setAcceptedProhibitedContent(checked as boolean)}
                        className="mt-1"
                      />
                      <Label htmlFor="prohibited" className="text-sm leading-relaxed cursor-pointer">
                        ☑ Acepto la <span className="font-semibold">Política de Contenido Prohibido</span>: No publicaré armas, drogas, artículos falsificados, servicios sin licencia, ni nada ilegal según las leyes mexicanas o las de tu país.
                      </Label>
                    </div>
                  </div>

                  <Accordion type="single" collapsible className="w-full">
                    <AccordionItem value="terms-full">
                      <AccordionTrigger className="text-sm font-medium">
                        Ver Términos de Uso completos
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="text-sm text-muted-foreground space-y-2 p-2">
                          <h4 className="font-semibold text-foreground">Términos de Uso – TodoCerca</h4>
                          <ol className="list-decimal list-inside space-y-1 ml-2">
                            <li>TodoCerca es un directorio comunitario gratuito para conectar vecinos.</li>
                            <li>No somos parte en ninguna transacción entre usuarios.</li>
                            <li>No garantizamos la calidad, legalidad ni seguridad de lo que se publica.</li>
                            <li>Podemos suspender cualquier cuenta que viole las leyes mexicanas o las de tu país o nuestras reglas.</li>
                            <li>Al usar la aplicación, aceptas que asumes los riesgos de tus interacciones.</li>
                          </ol>
                        </div>
                      </AccordionContent>
                    </AccordionItem>

                    <AccordionItem value="prohibited-full">
                      <AccordionTrigger className="text-sm font-medium">
                        Ver Política de Contenido Prohibido completa
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="text-sm text-muted-foreground space-y-2 p-2">
                          <h4 className="font-semibold text-foreground">Política de Contenido Prohibido – TodoCerca</h4>
                          <ol className="list-decimal list-inside space-y-2 ml-2">
                            <li>
                              <span className="font-medium">Está prohibido publicar:</span>
                              <ul className="list-disc list-inside ml-4 mt-1 space-y-1">
                                <li>Armas, drogas, medicamentos sin receta, productos robados o falsificados.</li>
                                <li>Servicios que requieren licencia (médicos, legales, construcción) sin acreditarla.</li>
                              </ul>
                            </li>
                            <li>No se permite contenido fraudulento, engañoso o que viole derechos de terceros.</li>
                            <li>Reportamos actividades ilegales a las autoridades competentes en México.</li>
                          </ol>
                        </div>
                      </AccordionContent>
                    </AccordionItem>

                    <AccordionItem value="privacy">
                      <AccordionTrigger className="text-sm font-medium">
                        Ver Política de Privacidad
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="text-sm text-muted-foreground space-y-2 p-2">
                          <h4 className="font-semibold text-foreground">Política de Privacidad – TodoCerca</h4>
                          <ol className="list-decimal list-inside space-y-2 ml-2">
                            <li>Recopilamos solo lo necesario: nombre, correo, ubicación y lo que publiques (para conectar vecinos).</li>
                            <li>Tus datos no se venden ni se comparten con terceros, excepto si la ley lo exige (ej: autoridades mexicanas).</li>
                            <li>Usamos Supabase (con servidores seguros) para almacenar su información, cumpliendo con la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP).</li>
                            <li>Puedes acceder, corregir o eliminar tus datos en cualquier momento desde tu perfil.</li>
                            <li>Al registrarte, aceptas esta política y el uso de tu información para fines comunitarios locales.</li>
                          </ol>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              )}

              {/* Mostrar ID consecutivo cuando las credenciales sean válidas */}
              {isLogin && showIdConsecutivo && userIdConsecutivo && (
                <div className="bg-primary/10 border border-primary rounded-lg p-4 text-center">
                  <p className="text-sm text-muted-foreground mb-1">Tu ID es:</p>
                  <p className="text-3xl font-bold text-primary">{userIdConsecutivo}</p>
                </div>
              )}

              <div className="pt-4 pb-8">
                {isLogin && showIdConsecutivo ? (
                  <Button 
                    type="button"
                    className="w-full" 
                    onClick={handleProceedWithLogin}
                  >
                    Continuar al Dashboard
                  </Button>
                ) : (
                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={loading}
                  >
                    {loading ? "Procesando..." : (isLogin ? "Validar Credenciales" : "Registrarse")}
                  </Button>
                )}

                {/* Botón de ayuda */}
                {isLogin && !showIdConsecutivo && (
                  <div className="mt-4">
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full"
                      disabled={loading}
                      onClick={handleForgotPassword}
                    >
                      ¿Olvidaste tu contraseña?
                    </Button>
                  </div>
                )}
              </div>
            </form>
            )}
          </CardContent>
        </Card>
        <Button
          variant="link"
          className="w-full text-muted-foreground text-sm"
          onClick={() => navigate("/rescate")}
        >
          ¿Perdiste tu teléfono? Bloquea tu cuenta
        </Button>
      </div>
    </div>
  );
};

export default Auth;