
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  CalendarDays,
  ReceiptText,
  ChartNoAxesCombined,
  Building2,
  Sun,
  Moon,
  Menu,
  X,
  LogOut,
  LoaderCircle,
} from "lucide-react";

import { useState } from "react";
import { supabase } from "../lib/supabase";

const navItems = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "Calendar", path: "/calendar", icon: CalendarDays },
  { name: "Transactions", path: "/transactions", icon: ReceiptText },
  { name: "Reports", path: "/reports", icon: ChartNoAxesCombined },
  { name: "Branches", path: "/branches", icon: Building2 },
];

function Navbar({ dark, setDark }) {
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  // Logout administrator
  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setLogoutError("");

    try {
      const { error } = await supabase.auth.signOut({
        scope: "local",
      });

      if (error) throw error;

      setMobileOpen(false);

      navigate("/login", { replace: true });

    } catch (error) {
      console.error("Logout failed:", error);

      setLogoutError(
        "Unable to sign out. Please try again."
      );
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-beige bg-ivory/95 backdrop-blur-md dark:border-white/10 dark:bg-espresso/95">

      <div className="mx-auto max-w-[1600px] px-5 lg:px-10">

        <div className="flex h-20 items-center justify-between gap-4">

          {/* Branding */}
          <NavLink
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex shrink-0 items-center gap-3"
          >
            <img
              src="/logo.webp"
              alt="J. Crescent Cafe"
              className="h-12 w-12 rounded-full object-contain"
            />

            <div className="leading-tight">
              <h1 className="text-lg font-extrabold tracking-wide text-espresso dark:text-cream">
                J. CRESCENT
              </h1>

              <p className="mt-1 text-[9px] font-semibold tracking-[2px] text-caramel">
                FINANCIAL MONITORING
              </p>
            </div>
          </NavLink>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 xl:flex">

            {navItems.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === "/"}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
                      isActive
                        ? "bg-espresso text-cream shadow-sm dark:bg-cream dark:text-espresso"
                        : "text-stone-600 hover:bg-beige/50 hover:text-espresso dark:text-stone-300 dark:hover:bg-white/10 dark:hover:text-cream"
                    }`
                  }
                >
                  <Icon size={17} />
                  {item.name}
                </NavLink>
              );
            })}

          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2">

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={() => setDark(!dark)}
              aria-label="Toggle theme"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-beige text-coffee transition hover:bg-beige/50 dark:border-white/10 dark:text-cream dark:hover:bg-white/10"
            >
              {dark ? (
                <Sun size={19} />
              ) : (
                <Moon size={19} />
              )}
            </button>

            {/* Desktop Logout */}
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Logout"
              className="hidden h-10 items-center justify-center gap-2 rounded-xl border border-rose-200 px-3 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 xl:flex dark:border-rose-500/20 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              {loggingOut ? (
                <LoaderCircle
                  size={17}
                  className="animate-spin"
                />
              ) : (
                <LogOut size={17} />
              )}

              {loggingOut ? "Signing out..." : "Logout"}
            </button>

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation"
              aria-expanded={mobileOpen}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-beige text-coffee xl:hidden dark:border-white/10 dark:text-cream"
            >
              {mobileOpen ? (
                <X size={20} />
              ) : (
                <Menu size={20} />
              )}
            </button>

          </div>
        </div>

        {/* Logout Error */}
        {logoutError && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400"
          >
            {logoutError}
          </div>
        )}

        {/* Mobile Navigation */}
        {mobileOpen && (
          <nav className="grid gap-1 border-t border-beige py-3 xl:hidden dark:border-white/10">

            {navItems.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === "/"}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium ${
                      isActive
                        ? "bg-espresso text-cream dark:bg-cream dark:text-espresso"
                        : "text-stone-600 hover:bg-beige/50 dark:text-stone-300"
                    }`
                  }
                >
                  <Icon size={18} />
                  {item.name}
                </NavLink>
              );
            })}

            {/* Mobile Logout */}
            <div className="mt-2 border-t border-beige pt-3 dark:border-white/10">

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
              >
                {loggingOut ? (
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />
                ) : (
                  <LogOut size={18} />
                )}

                {loggingOut ? "Signing out..." : "Logout"}
              </button>

            </div>

          </nav>
        )}

      </div>
    </header>
  );
}

export default Navbar;
