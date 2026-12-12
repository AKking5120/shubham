"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { isAuthError } from "@supabase/supabase-js";
import { formatAuthError } from "@/lib/auth-errors";
import { normalizeMobile } from "@/lib/quote-workflow";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const inputClass = "mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-brand-blue";
const buttonClass = "w-full rounded-xl bg-brand-blue py-3 font-semibold text-white disabled:opacity-50";

export function MobileAuthForm({ isLogin, next }: { isLogin: boolean; next: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const localPhone = normalizeMobile(String(form.get("mobile") ?? ""));
    const password = String(form.get("password") ?? "");
    setMessage("");

    if (!localPhone) {
      setMessage("Enter a valid Indian mobile number.");
      return;
    }
    if (!isLogin && !/^\d{6}$/.test(password) && (password.length < 8 || /^\d+$/.test(password))) {
      setMessage("Choose a 6-digit PIN or a password of at least 8 characters with a non-digit character.");
      return;
    }

    setLoading(true);
    try {
      const { auth } = createSupabaseBrowserClient();
      const phone = `+91${localPhone}`;
      const { data, error } = isLogin
        ? await auth.signInWithPassword({ phone, password })
        : await auth.signUp({
            phone,
            password,
            options: { data: { full_name: String(form.get("name") ?? "").trim() } },
          });

      if (error?.code === "invalid_credentials") {
        setMessage("Check your mobile number and PIN or password.");
        return;
      }
      if (error?.code === "phone_not_confirmed" || (!error && !data.session)) {
        setMessage("Mobile access is pending. Please contact the shop for help signing in.");
        return;
      }
      if (error) throw error;

      router.push(next);
      router.refresh();
    } catch (error) {
      setMessage(isAuthError(error) ? formatAuthError(error) : "Could not continue. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      {!isLogin && (
        <label className="block text-sm font-medium">
          Full name
          <input name="name" autoComplete="name" required maxLength={120} className={inputClass} />
        </label>
      )}
      <label className="block text-sm font-medium">
        Mobile number
        <input name="mobile" type="tel" autoComplete="tel" maxLength={20} placeholder="+91 or 10-digit mobile" required className={inputClass} />
      </label>
      <label className="block text-sm font-medium">
        6-digit PIN or password
        <input name="password" type="password" autoComplete={isLogin ? "current-password" : "new-password"} minLength={6} maxLength={72} required className={inputClass} />
      </label>
      {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
      <button type="submit" disabled={loading} className={buttonClass}>
        {loading ? "Please wait…" : isLogin ? "Sign in" : "Sign up"}
      </button>
    </form>
  );
}
