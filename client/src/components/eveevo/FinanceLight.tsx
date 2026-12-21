import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { cn } from "@/lib/utils";

export type Light = "green" | "amber" | "red";
const LAMP: Record<Light, string> = { red: "bg-red-500", amber: "bg-amber-400", green: "bg-emerald-500" };

/** Three lamps, the lit one showing the status: red not approved, amber in progress, green approved. */
export function TrafficLight({ light, size = "sm" }: { light: Light | null; size?: "sm" | "lg" }) {
  const d = size === "lg" ? "h-3.5 w-3.5" : "h-2 w-2";
  return (
    <span className={cn("inline-flex items-center rounded-full bg-black/70 ring-1 ring-white/15", size === "lg" ? "gap-1.5 px-2 py-1.5" : "gap-1 px-1.5 py-1")}
      role="img" aria-label={light ? { red: "Not approved", amber: "In progress", green: "Approved" }[light] : "No applications"}>
      {(["red", "amber", "green"] as Light[]).map(l => (
        <span key={l} className={cn("rounded-full", d, l === light ? cn(LAMP[l], "shadow-[0_0_6px_1px] shadow-current") : "bg-white/15")}
          style={l === light ? { color: { red: "#ef4444", amber: "#fbbf24", green: "#10b981" }[l] } : undefined} />
      ))}
    </span>
  );
}

/** Where "Finance" goes: My Finance once pre-approved, otherwise the pre-approval form. */
export function useFinanceHref() {
  const { isAuthenticated } = useAuth();
  const { data } = trpc.finance.myFinanceCheck.useQuery(undefined, { enabled: isAuthenticated, staleTime: 5 * 60_000, retry: 0, refetchOnWindowFocus: false });
  return isAuthenticated && data ? "/my-finance" : "/finance-check";
}

/**
 * Top-bar on/off pill: green "Pre-approved" once the buyer has done pre-approval (whatever the
 * score; the details are in My Finance), otherwise amber "Get pre-approved".
 */
export function PreApprovalPill({ className }: { className?: string }) {
  const { isAuthenticated } = useAuth();
  const { data, isLoading } = trpc.finance.myFinanceCheck.useQuery(undefined, { enabled: isAuthenticated, staleTime: 5 * 60_000, retry: 0, refetchOnWindowFocus: false });
  if (isAuthenticated && isLoading) return null;
  const done = isAuthenticated && !!data;
  return (
    <Link
      href={done ? "/my-finance" : "/finance-check"}
      title={done ? "Car finance pre-approved: see My Finance" : "Get car finance pre-approval in minutes"}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold shadow-sm transition-transform hover:-translate-y-0.5",
        done ? "bg-emerald-500 text-white" : "bg-amber-400 text-[#12130e]",
        className,
      )}
    >
      {done ? "✓ Car finance pre-approved" : "Car finance: get pre-approved"}
    </Link>
  );
}
