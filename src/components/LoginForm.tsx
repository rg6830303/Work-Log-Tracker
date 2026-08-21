"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { usernameToEmail } from "@/lib/username";
import { Field } from "@/components/ui";
import { delay } from "@/lib/motion";

/**
 * Sign-in only. Accounts are provisioned in the database
 * (supabase/provision-user.sql) rather than through a public signup form,
 * so a deployment on a public URL cannot collect strangers' accounts.
 */
export function LoginForm({
  supabaseUrl,
  supabaseAnonKey,
}: {
  /** Resolved on the server; see lib/supabase/client.ts for why. */
  supabaseUrl: string;
  supabaseAnonKey: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(searchParams.get("error"));
  const [shakeKey, setShakeKey] = useState(0);
  const usernameRef = useRef<HTMLInputElement>(null);

  const next = searchParams.get("next") ?? "/";

  useEffect(() => {
    usernameRef.current?.focus();
  }, []);

  function fail(message: string) {
    setError(message);
    // Re-keying the wrapper restarts the shake animation on every failure.
    setShakeKey((key) => key + 1);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;

    setPending(true);
    setError(null);

    try {
      const supabase = createSupabaseBrowserClient(supabaseUrl, supabaseAnonKey);
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: usernameToEmail(username),
        password,
      });

      if (signInError) {
        // Supabase says "Invalid login credentials" for a bad email too;
        // phrase it in the app's own terms.
        fail(
          /invalid login/i.test(signInError.message)
            ? "That username and password do not match."
            : signInError.message,
        );
        return;
      }

      router.replace(next.startsWith("/") ? next : "/");
      router.refresh();
    } catch (err) {
      fail(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="anim-fade-up stagger" style={{ ...delay(120) }}>
        <Field label="Username" htmlFor="username">
          <input
            ref={usernameRef}
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            className="input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="your username"
          />
        </Field>
      </div>

      <div className="anim-fade-up" style={delay(200)}>
        <Field label="Password" htmlFor="password">
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
          />
        </Field>
      </div>

      {error && (
        <p
          key={shakeKey}
          role="alert"
          className="anim-shake rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "rgb(var(--danger-soft))",
            color: "rgb(var(--danger))",
          }}
        >
          {error}
        </p>
      )}

      <div className="anim-fade-up" style={delay(280)}>
        <button
          type="submit"
          className="btn btn-primary w-full py-2.5"
          disabled={pending}
        >
          {pending ? (
            <>
              <Spinner />
              Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </button>
      </div>

      <p className="anim-fade-in muted text-center text-xs" style={delay(360)}>
        Accounts are created in the database, not here. Run{" "}
        <code>supabase/provision-user.sql</code> to add or reset one.
      </p>
    </form>
  );
}

function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="3"
        opacity="0.25"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
