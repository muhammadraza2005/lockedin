"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isConfigured } from "@/lib/supabase/env";
import { GoogleButton } from "./google-button";
import { Logo } from "./logo";

type Mode = "login" | "signup" | "forgot" | "reset";

const TEXT: Record<Mode, { title: string; button: string }> = {
  login: { title: "Log in", button: "Log in" },
  signup: { title: "Create your account", button: "Create account" },
  forgot: { title: "Reset your password", button: "Send reset link" },
  reset: { title: "Choose a new password", button: "Save password" },
};

const NOTICES: Record<string, string> = {
  "confirm-link": "That link could not sign you in here. If you opened it on another device, your email may already be confirmed, so try logging in.",
  google: "Google login was not finished. Try again, or use your email.",
  "reset-link": "That reset link did not work. Ask for a new one and open it on this same device and browser.",
};

/** Supabase's own messages are for developers, so the common ones are rewritten. */
function explain(error: { code?: string; message: string }): string {
  switch (error.code) {
    case "invalid_credentials": return "That email and password do not match.";
    case "email_not_confirmed": return "Confirm your email first. The link is in your inbox.";
    case "user_already_exists":
    case "email_exists": return "This email already has an account. Log in instead.";
    case "weak_password": return "That password is too easy to guess. Try a longer one.";
    case "same_password": return "That is already your password. Choose a different one.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit": return "Too many tries. Wait a few minutes, then try again.";
    case "email_address_not_authorized": return "This app cannot send emails to that address yet. Ask the owner to set up email.";
    case "email_provider_disabled": return "Email login is switched off right now.";
    case "signup_disabled": return "New accounts are turned off right now.";
    case "email_address_invalid": return "That email address does not look right.";
    default: return error.message || "Something went wrong. Try again.";
  }
}

export function AuthForm({ mode, notice, google = false }: { mode: Mode; notice?: string; google?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setProblem("");
    try {
      const { auth } = createClient();
      const back = `${location.origin}/auth/confirm`;
      if (mode === "login") {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) return setProblem(explain(error));
        location.assign("/app");
      } else if (mode === "signup") {
        const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: back } });
        if (error) return setProblem(explain(error));
        if (data.session) location.assign("/app");
        else setSent(`Check ${email} for a link to confirm your account. If you already have one, no email comes, so just log in.`);
      } else if (mode === "forgot") {
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: `${back}?next=/reset` });
        if (error) return setProblem(explain(error));
        setSent(`If ${email} has an account, a reset link is on its way. Open it on this device.`);
      } else {
        const { error } = await auth.updateUser({ password });
        if (error) return setProblem(explain(error));
        location.assign("/app");
      }
    } catch {
      setProblem("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <Logo href="/" />
      <div className="card">
        <h1>{TEXT[mode].title}</h1>
        {!isConfigured ? (
          <p role="alert">Supabase is not connected yet. Add the two keys from <code>.env.example</code> to <code>.env.local</code> and restart. Until then you can <Link className="link" href="/demo">open the demo</Link>.</p>
        ) : sent ? (
          <p role="status">{sent}</p>
        ) : (
          <form onSubmit={submit}>
            {notice && NOTICES[notice] && <p className="nudge">{NOTICES[notice]}</p>}
            {google && (
              <>
                <GoogleButton onProblem={setProblem} />
                <p className="or">or use your email</p>
              </>
            )}
            {mode !== "reset" && <label>Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>}
            {mode !== "forgot" && (
              <label>{mode === "reset" ? "New password" : "Password"}
                <span className="secret">
                <input aria-label={mode === "reset" ? "New password" : "Password"} type={visible ? "text" : "password"} autoCapitalize="none" spellCheck={false} required minLength={mode === "login" ? undefined : 8} autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" aria-pressed={visible} aria-label="Show password" onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"}</button>
                </span>
                {mode !== "login" && <small>At least 8 characters</small>}
              </label>
            )}
            {problem && <p className="problem" role="alert">{problem}</p>}
            <button className="btn green" disabled={busy}>{busy ? "One moment" : TEXT[mode].button}</button>
          </form>
        )}
      </div>
      <p className="muted">
        {mode === "login" && <><Link className="link" href="/signup">Create an account</Link> or <Link className="link" href="/forgot">reset your password</Link></>}
        {(mode === "signup" || mode === "forgot") && <>Have an account? <Link className="link" href="/login">Log in</Link></>}
        {mode === "reset" && <Link className="link" href="/app">Back to the app</Link>}
      </p>
    </main>
  );
}
