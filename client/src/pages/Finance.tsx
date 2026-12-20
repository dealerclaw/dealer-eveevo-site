/**
 * /finance is no longer a journey of its own: one pre-approval, then My Finance.
 * Pre-approved buyers go to My Finance; everyone else to the pre-approval form.
 */
import { useEffect } from "react";
import { useLocation } from "wouter";
import { Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

export default function Finance() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, loading } = useAuth();
  const { data, isLoading } = trpc.finance.myFinanceCheck.useQuery(undefined, { enabled: isAuthenticated, retry: 0, staleTime: 60_000 });
  const ready = !loading && (!isAuthenticated || !isLoading);
  useEffect(() => {
    if (ready) setLocation(isAuthenticated && data ? "/my-finance" : "/finance-check", { replace: true });
  }, [ready, isAuthenticated, data]);
  return <div className="container flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
}
