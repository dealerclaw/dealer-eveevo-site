/**
 * "Link the EVEEVO app": one Finance Check for the app and the website. Shows a 6-digit code to
 * type into the app (Finance → Link website); same-Google-account users are linked already.
 */
import { useEffect, useState } from "react";
import { CheckCircle2, Smartphone, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

export function LinkApp({ dark = false }: { dark?: boolean }) {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [code, setCode] = useState<{ code: string; minutes: number } | null>(null);
  const status = trpc.finance.appLink.useQuery(undefined, {
    enabled: !!user, retry: 0, staleTime: 60_000,
    // While a code is showing, check every few seconds for the app to use it.
    refetchInterval: code ? 4000 : false,
  });
  const make = trpc.finance.appLinkCode.useMutation({ onSuccess: setCode });
  const linked = status.data?.linked;
  useEffect(() => {
    if (linked && code) { setCode(null); utils.finance.myFinanceCheck.invalidate(); utils.finance.cardQuote.invalidate(); }
  }, [linked]);

  if (!user || !status.data?.enabled) return null;
  const muted = dark ? "text-white/75" : "text-[#30302e]";
  const strong = dark ? "text-white" : "text-[#12130e]";

  if (linked) {
    return (
      <p className={`flex items-center gap-2 text-sm ${muted}`}>
        <CheckCircle2 className={`h-4 w-4 ${dark ? "text-[#9bcb90]" : "text-[#5c927a]"}`} />
        Linked with the EVEEVO app: your Finance Check, budget and applications are the same on both.
      </p>
    );
  }
  if (code) {
    return (
      <div className={`rounded-xl p-4 ${dark ? "bg-white/10" : "bg-[rgba(155,203,144,.14)]"}`}>
        <p className={`text-sm ${muted}`}>In the EVEEVO app, go to <strong className={strong}>Finance → Link website</strong> and enter:</p>
        <p className={`mt-1 font-mono text-4xl font-semibold tracking-[0.3em] ${strong}`}>{code.code}</p>
        <p className={`mt-1 flex items-center gap-2 text-xs ${muted}`}>
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Waiting for the app · the code works for {code.minutes} minutes
        </p>
      </div>
    );
  }
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 text-sm ${muted}`}>
      <span className="flex items-center gap-2"><Smartphone className="h-4 w-4" /> Use the EVEEVO app too? Link it once and your Finance Check moves between them.</span>
      <button
        type="button"
        onClick={() => make.mutate()}
        disabled={make.isPending}
        className={`rounded-full px-4 py-2 font-semibold ${dark ? "bg-white/15 text-white hover:bg-white/25" : "bg-[#12130e] text-white hover:bg-black"}`}
      >
        {make.isPending ? "Getting a code…" : "Link the EVEEVO app"}
      </button>
      {make.error && <span className="w-full text-[#b45309]">{make.error.message}</span>}
    </div>
  );
}
