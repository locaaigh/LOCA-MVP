"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { getSupabaseBrowser, hasSupabaseClientConfig } from "@/lib/supabase/client";
import { toLocaUser } from "@/lib/auth/user";
import { Button, Card, Field, Input } from "@/components/ui";
import { GoogleButton } from "@/components/google-button";
import { TermsCheckbox } from "@/components/terms-checkbox";
import { Logo } from "@/components/brand";
import { getFirstTouchUtm, identifyUser, track } from "@/lib/analytics";

// TODO (producción): sumar "Continuar con Google". Supabase ya soporta OAuth y la
// ruta /auth/callback ya intercambia el code. Faltan: (1) crear la OAuth app en
// Google Cloud, (2) configurar el provider Google en el panel de Supabase, y
// (3) agregar un botón que llame a supabase.auth.signInWithOAuth({ provider: "google" }).

export default function SignupPage() {
  const router = useRouter();
  const signup = useStore((s) => s.signup);
  const clearUserData = useStore((s) => s.clearUserData);
  const setUser = useStore((s) => s.setUser);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const supabaseEnabled = hasSupabaseClientConfig();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    if (!accepted) {
      setError("Tenés que aceptar los Términos y la Política de Privacidad para continuar.");
      return;
    }
    setError("");

    if (!supabaseEnabled) {
      signup(email.trim(), name.trim() || email.split("@")[0]);
      router.push("/onboarding");
      return;
    }

    setLoading(true);
    try {
      const supabase = getSupabaseBrowser();
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { name: name.trim() || email.split("@")[0] },
        },
      });
      if (err) {
        setError(
          /already registered/i.test(err.message)
            ? "Ese email ya tiene cuenta. Probá iniciar sesión."
            : err.message
        );
        return;
      }
      if (!data.session?.user) {
        setError("No se pudo crear la sesión. Probá iniciar sesión.");
        return;
      }
      const newUser = toLocaUser(data.session.user);
      const prev = useStore.getState().user;
      if (prev?.id !== newUser.id) clearUserData();
      setUser(newUser);
      identifyUser(newUser);
      track("signup_completed", { source: "signup_page", ...(getFirstTouchUtm() ?? {}) });
      router.push("/dashboard");
    } finally {
      setLoading(false);
    }
  };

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
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Creá tu cuenta</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Empezá gratis. Toma 2 minutos.</p>
          <form onSubmit={submit} className="space-y-4">
            <Field label="Nombre">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" />
            </Field>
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
                  placeholder="Mínimo 6 caracteres"
                  required
                  minLength={6}
                />
              </Field>
            )}
            <TermsCheckbox checked={accepted} onChange={setAccepted} />
            {error && <p className="text-sm font-medium text-foreground">{error}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={loading || !accepted}>
              {loading ? "Creando cuenta…" : "Crear cuenta y empezar"}
            </Button>
          </form>
          {supabaseEnabled && (
            <div className="mt-4">
              <GoogleButton label="Registrarme con Google" />
              <p className="mt-2 text-center text-[11px] text-faint">
                Al continuar con Google aceptás los Términos y la Política de privacidad.
              </p>
            </div>
          )}
          <p className="mt-7 text-center text-sm text-muted-foreground">
            ¿Ya tenés cuenta?{" "}
            <Link href="/login" className="font-semibold text-foreground underline decoration-marca-rosa decoration-2 underline-offset-4 hover:decoration-foreground">
              Iniciar sesión
            </Link>
          </p>
        </Card>
      </div>
    </main>
  );
}
