"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { enterDemoMode } from "@/lib/auth/session";
import { toLocaUser } from "@/lib/auth/user";
import { resumeOnboardingDraftIfAny } from "@/lib/onboarding/complete";
import { getSupabaseBrowser, hasSupabaseClientConfig } from "@/lib/supabase/client";
import { Button, Card, Field, Input } from "@/components/ui";
import { GoogleButton } from "@/components/google-button";
import { Logo } from "@/components/brand";
import { identifyUser, track } from "@/lib/analytics";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const login = useStore((s) => s.login);
  const clearUserData = useStore((s) => s.clearUserData);
  const setUser = useStore((s) => s.setUser);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  const supabaseEnabled = hasSupabaseClientConfig();
  const sessionExpired = searchParams.get("reason") === "session_expired";
  const fromOnboarding = searchParams.get("from") === "onboarding";
  // ¿A dónde volver después de loguear? (ej: /admin te manda a /login?next=/admin).
  // Solo rutas internas ("/algo", nunca "//" ni absolutas): evita open redirect.
  const nextParam = searchParams.get("next");
  const nextPath = nextParam && /^\/(?!\/)/.test(nextParam) ? nextParam : null;

  async function afterAuth(supabaseUser: Parameters<typeof toLocaUser>[0]) {
    const newUser = toLocaUser(supabaseUser);
    const prev = useStore.getState().user;
    if (prev?.id !== newUser.id) clearUserData();
    setUser(newUser);
    identifyUser(newUser);
    track("login_completed", { fromOnboarding });
    if (await resumeOnboardingDraftIfAny(router)) return;
    if (fromOnboarding) {
      router.push("/onboarding");
      return;
    }
    router.push(nextPath || "/dashboard");
  }

  useEffect(() => {
    if (!supabaseEnabled) {
      setCheckingSession(false);
      return;
    }
    getSupabaseBrowser()
      .auth.getUser()
      .then(async ({ data }) => {
        if (data.user) {
          // SIEMPRE por afterAuth: puebla el store (clave para OAuth, donde el
          // usuario llega con sesión de Supabase pero el store local vacío —
          // sin esto, /dashboard lo rebotaba acá en loop), retoma borradores
          // y respeta el destino original (?next=, ej: /admin).
          await afterAuth(data.user);
        } else {
          setCheckingSession(false);
        }
      })
      .catch(() => setCheckingSession(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, supabaseEnabled]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setError("");

    if (!supabaseEnabled) {
      login(email.trim());
      router.push(nextPath || "/dashboard");
      return;
    }

    setLoading(true);
    try {
      const supabase = getSupabaseBrowser();
      const { data, error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (err) {
        setError(
          /invalid login credentials/i.test(err.message)
            ? "Email o contraseña incorrectos"
            : /email not confirmed/i.test(err.message)
              ? "Confirmá tu email antes de entrar (revisá tu casilla)"
              : err.message
        );
        return;
      }
      if (data.user) await afterAuth(data.user);
    } finally {
      setLoading(false);
    }
  };

  async function startDemo() {
    setLoading(true);
    try {
      await enterDemoMode();
      router.push("/dashboard");
    } finally {
      setLoading(false);
    }
  }

  if (checkingSession) {
    return (
      <main className="loca-soft-bg flex min-h-screen items-center justify-center px-5 py-10">
        <p className="text-sm text-faint">Verificando sesión…</p>
      </main>
    );
  }

  return (
    <main className="loca-soft-bg flex min-h-screen items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-7 text-center">
          <Link href="/" className="inline-block transition hover:opacity-80">
            <Logo className="text-3xl" />
          </Link>
          <p className="mt-3 text-sm text-muted-foreground">Tu marketing listo en minutos.</p>
        </div>
        <Card className="p-8">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Hola de nuevo 👋</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {fromOnboarding
              ? "Iniciá sesión para que Eva genere tu estrategia con los datos que completaste."
              : supabaseEnabled
                ? "Ingresá con tu email y contraseña."
                : "Ingresá tu email para continuar."}
          </p>
          {sessionExpired && (
            <p className="mt-3 rounded-xl bg-marca-naranja/15 px-3 py-2 text-sm font-medium text-foreground">
              Tu sesión expiró. Volvé a iniciar sesión para continuar.
            </p>
          )}
          <form onSubmit={submit} className="mt-7 space-y-4">
            <Field label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vos@negocio.com"
                required
              />
            </Field>
            {supabaseEnabled && (
              <Field label="Contraseña">
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={6}
                />
              </Field>
            )}
            {error && <p className="text-sm font-medium text-foreground">{error}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? "Entrando…" : fromOnboarding ? "Entrar y generar estrategia" : "Entrar"}
            </Button>
          </form>
          {supabaseEnabled && (
            <div className="mt-4">
              <GoogleButton next={nextPath || "/dashboard"} />
            </div>
          )}
          <div className="mt-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs font-medium text-faint">o probá sin cuenta</span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <Button
            variant="outline"
            size="lg"
            className="mt-5 w-full"
            disabled={loading}
            onClick={() => void startDemo()}
          >
            Probar demo
          </Button>
          <p className="mt-7 text-center text-sm text-muted-foreground">
            ¿No tenés cuenta?{" "}
            <Link href="/signup" className="font-semibold text-foreground underline decoration-marca-rosa decoration-2 underline-offset-4 hover:decoration-foreground">
              Crear cuenta
            </Link>
          </p>
        </Card>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="loca-soft-bg flex min-h-screen items-center justify-center px-5 py-10">
          <p className="text-sm text-faint">Cargando…</p>
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
