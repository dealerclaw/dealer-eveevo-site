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

/** Top-bar button: shows once a signed-in buyer has applied for finance; opens My finance. */
export function FinanceLightButton({ className }: { className?: string }) {
  const { isAuthenticated } = useAuth();
  const { data } = trpc.finance.myApplications.useQuery(undefined, { enabled: isAuthenticated, staleTime: 5 * 60_000, retry: 0, refetchOnWindowFocus: false });
  if (!isAuthenticated || !data?.applications.length) return null;
  return (
    <Link href="/my-finance" className={cn("inline-flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white", className)}
      title="My finance applications">
      <TrafficLight light={data.light} />
      <span className="hidden whitespace-nowrap xl:inline">My finance</span>
    </Link>
  );
}
