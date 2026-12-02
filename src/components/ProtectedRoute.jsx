
import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { supabase } from "../lib/supabase";

function ProtectedRoute() {
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;
    let requestId = 0;

    async function verifyAccess(session) {
      const currentRequest = ++requestId;

      if (!active) return;

      setLoading(true);
      setAuthorized(false);

      try {
        if (!session) return;

        const { data, error } = await supabase.rpc(
          "is_financial_admin"
        );

        if (error) throw error;

        if (active && currentRequest === requestId) {
          setAuthorized(data === true);
        }
      } catch (error) {
        console.error("Authorization failed:", error);

        if (active && currentRequest === requestId) {
          setAuthorized(false);
        }
      } finally {
        if (active && currentRequest === requestId) {
          setLoading(false);
        }
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setTimeout(() => {
          if (active) verifyAccess(session);
        }, 0);
      }
    );

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">

        <div className="flex flex-col items-center text-center">

          <div className="mb-5 rounded-2xl bg-beige/50 p-5">
            <ShieldCheck
              size={36}
              className="text-coffee"
            />
          </div>

          <LoaderCircle
            size={26}
            className="mb-4 animate-spin text-caramel"
          />

          <h2 className="text-lg font-bold text-espresso">
            Verifying Access
          </h2>

          <p className="mt-2 text-sm text-stone-500">
            Please wait while we verify your account.
          </p>

        </div>

      </div>
    );
  }

  if (!authorized) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
