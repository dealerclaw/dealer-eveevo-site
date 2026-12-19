import { lazy, Suspense } from "react";
import { useLocation } from "wouter";
import { Loader2 } from "lucide-react";
import type { District } from "@/components/eveevo/EvCity";

const EvCity = lazy(() => import("@/components/eveevo/EvCity"));

type AppBridge = { callHandler: (name: string, ...args: unknown[]) => Promise<unknown> };

/**
 * EVEEVO City on its own, full screen, with no header: the race view the EVEEVO app shows.
 * In the app, tapping a district tells the app (which opens its own screen); in a browser it goes
 * to the district's page as on the home page.
 */
export default function CityView() {
  const [, setLocation] = useLocation();
  const onDistrict = (d: District) => {
    const app = (window as unknown as { flutter_inappwebview?: AppBridge }).flutter_inappwebview;
    if (app?.callHandler) {
      void app.callHandler("district", d.key, d.href);
      return;
    }
    setLocation(d.href.startsWith("#") ? `/${d.href}` : d.href);
  };
  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0d1f14]">
      <Suspense fallback={<div className="grid h-full place-items-center text-[#9bcb90]"><Loader2 className="h-8 w-8 animate-spin" /></div>}>
        <EvCity className="absolute inset-0" onDistrict={onDistrict} fullScreen />
      </Suspense>
    </div>
  );
}
