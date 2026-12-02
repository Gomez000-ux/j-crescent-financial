
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import { supabase } from "../lib/supabase";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e) {
    e.preventDefault();

    setLoading(true);
    setError("");

    try {
      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) {
        throw loginError;
      }

      const { data: isAdmin, error: roleError } =
        await supabase.rpc("is_financial_admin");

      if (roleError || isAdmin !== true) {
        await supabase.auth.signOut();

        throw new Error(
          "You are not authorized to access the Financial Monitoring System."
        );
      }

      navigate("/", { replace: true });

    } catch (err) {
      setError(err.message || "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4 py-10">

      <div className="w-full max-w-md">

        {/* LOGIN CARD */}
        <div className="rounded-3xl border border-beige bg-ivory p-8 shadow-xl sm:p-10">

          {/* BRAND */}
          <div className="mb-8 text-center">

            <img
              src="/logo.webp"
              alt="J. Crescent Cafe & Eatery"
              className="mx-auto mb-5 h-28 w-28 rounded-full object-contain"
            />

            <p className="text-xs font-bold tracking-[3px] text-caramel">
              J. CRESCENT CAFE & EATERY
            </p>

            <h1 className="mt-3 text-2xl font-bold text-espresso">
              Welcome Back
            </h1>

            <p className="mt-2 text-sm text-stone-500">
              Financial Monitoring System
            </p>

          </div>

          {/* ERROR */}
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
            >
              <AlertCircle size={18} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* LOGIN FORM */}
          <form onSubmit={handleLogin} className="space-y-5">

            {/* EMAIL */}
            <div>

              <label
                htmlFor="email"
                className="mb-2 block text-sm font-semibold text-espresso"
              >
                Email Address
              </label>

              <div className="flex items-center gap-3 rounded-xl border border-beige bg-white px-4 focus-within:border-caramel">

                <Mail size={19} className="text-caramel" />

                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  required
                  className="w-full bg-transparent py-3.5 text-sm text-espresso outline-none"
                />

              </div>

            </div>

            {/* PASSWORD */}
            <div>

              <label
                htmlFor="password"
                className="mb-2 block text-sm font-semibold text-espresso"
              >
                Password
              </label>

              <div className="flex items-center gap-3 rounded-xl border border-beige bg-white px-4 focus-within:border-caramel">

                <LockKeyhole
                  size={19}
                  className="shrink-0 text-caramel"
                />

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  required
                  className="min-w-0 flex-1 bg-transparent py-3.5 text-sm text-espresso outline-none"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                  className="text-stone-400 hover:text-caramel"
                >
                  {showPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>

              </div>

            </div>

            {/* LOGIN BUTTON */}
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-coffee py-3.5 text-sm font-bold text-white transition hover:bg-espresso disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <LoaderCircle
                    size={19}
                    className="animate-spin"
                  />
                  Signing in...
                </>
              ) : (
                <>
                  <LogIn size={19} />
                  Sign In
                </>
              )}
            </button>

          </form>

          {/* SECURITY NOTICE */}
          <div className="mt-7 flex items-center justify-center gap-2 border-t border-beige pt-5">

            <ShieldCheck size={17} className="text-caramel" />

            <p className="text-xs text-stone-500">
              Authorized personnel only
            </p>

          </div>

        </div>

        {/* FOOTER */}
        <p className="mt-6 text-center text-xs text-coffee">
          © {new Date().getFullYear()} J. Crescent Cafe & Eatery
        </p>

      </div>

    </div>
  );
}

export default Login;
