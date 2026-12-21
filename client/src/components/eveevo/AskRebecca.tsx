/**
 * Ask Rebecca: the app's per-car AI chat (rebecca_chat_screen.dart) on the web.
 * Questions go through the site's server to the same Rebecca service the app uses.
 */
import { useEffect, useRef, useState } from "react";
import { ASSISTANT as A } from "@/lib/assistant";
import { AnimatePresence, motion } from "framer-motion";
import { Send, X, Copy } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Rich } from "@/components/eveevo/CarAppSections";
import { MicButton } from "@/components/eveevo/MicButton";
import { useDictation } from "@/hooks/useDictation";

type Msg = { me: boolean; text: string };

const SUGGESTED = [
  "Is this car good for a family?",
  "How far will it go in winter?",
  "What will it cost to charge at home?",
  "Hi! Is this car available?",
  "Hi! Send me more photos of the car",
];

export function AskRebecca({ open, onClose, firebaseId, carName }: { open: boolean; onClose: () => void; firebaseId?: string | null; carName: string }) {
  const key = `rebecca-chat-${firebaseId}`;
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    try { return JSON.parse(sessionStorage.getItem(key) || "[]"); } catch { return []; }
  });
  const [text, setText] = useState("");
  const ask = trpc.rebecca.ask.useMutation();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { sessionStorage.setItem(key, JSON.stringify(msgs.slice(-40))); end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, key]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);

  const send = async (q: string) => {
    const question = q.trim();
    if (!question || ask.isPending || !firebaseId) return;
    setText("");
    setMsgs((m) => [...m, { me: true, text: question }]);
    const r = await ask.mutateAsync({ question, firebaseId }).catch(() => ({ ok: false, answer: "Sorry, I'm having trouble connecting right now. Please try again." }));
    setMsgs((m) => [...m, { me: false, text: r.answer }]);
  };
  const dictation = useDictation({ onTranscript: setText, onDone: (t) => { void send(t); } });
  const { cancel: cancelDictation } = dictation;
  useEffect(() => { if (!open) cancelDictation(); }, [open, cancelDictation]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
          <motion.aside
            role="dialog" aria-label={A.ask}
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 30, stiffness: 280 }}
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl"
          >
            <header className="relative overflow-hidden bg-gradient-to-r from-[#4fc0b4] to-[#2a9d8f] p-4 text-white">
              <div className="flex items-center gap-3">
                <span className="relative">
                  <img src="/app/rebecca-avatar.webp" alt="" className="h-14 w-14 rounded-full object-cover ring-2 ring-white/70" />
                  <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-[#9bcb90] ring-2 ring-white" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-semibold">{A.ask}</p>
                  <p className="truncate text-sm text-white/90">Your AI guide to the {carName}</p>
                </div>
                <button onClick={onClose} aria-label="Close" className="rounded-full p-2 hover:bg-white/20"><X className="h-6 w-6" /></button>
              </div>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto bg-[#f9f9f9] p-4">
              <div className="flex gap-2">
                <img src="/app/rebecca-avatar.webp" alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                <div className="rounded-2xl rounded-tl-sm bg-white p-3 text-[#12130e] shadow-sm">
                  {A.hello} {carName}. Choose one of the questions or ask your own.
                </div>
              </div>
              {msgs.length === 0 && (
                <div className="flex flex-wrap gap-2 pl-10">
                  {SUGGESTED.map((q) => (
                    <button key={q} onClick={() => send(q)} className="rounded-full border border-[#9bcb90] bg-white px-3 py-1.5 text-sm text-[#5c927a] transition hover:bg-[#9bcb90] hover:text-white">{q}</button>
                  ))}
                </div>
              )}
              {msgs.map((m, i) => m.me ? (
                <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-[#9bcb90] p-3 text-[#12130e]">{m.text}</motion.div>
              ) : (
                <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="group flex gap-2">
                  <img src="/app/rebecca-avatar.webp" alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                  <div className="relative max-w-[85%] whitespace-pre-line rounded-2xl rounded-tl-sm bg-white p-3 text-[#12130e] shadow-sm">
                    <Rich text={m.text} />
                    <button onClick={() => { navigator.clipboard.writeText(m.text); toast.success("Copied"); }} aria-label="Copy" className="absolute -right-8 top-1 text-[#b4b4b4] opacity-0 transition group-hover:opacity-100"><Copy className="h-4 w-4" /></button>
                  </div>
                </motion.div>
              ))}
              {ask.isPending && (
                <div className="flex items-center gap-2 text-sm text-[#6b6b68]">
                  <img src="/app/rebecca-avatar.webp" alt="" className="h-8 w-8 rounded-full object-cover" />
                  <span className="flex gap-1 rounded-2xl bg-white px-3 py-3 shadow-sm">
                    {[0, 1, 2].map((d) => <motion.span key={d} className="h-2 w-2 rounded-full bg-[#2a9d8f]" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: d * 0.15 }} />)}
                  </span>
                  {A.name} is typing…
                </div>
              )}
              <div ref={end} />
            </div>

            {dictation.error && <p role="alert" className="border-t bg-white px-3 pt-2 text-sm text-red-600">{dictation.error}</p>}
            <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex gap-2 border-t bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder={!firebaseId ? `${A.ask} isn't available for this car` : dictation.listening ? "Listening…" : "Ask about this car…"} disabled={!firebaseId}
                className="h-12 flex-1 rounded-xl bg-[#f9f9f9] px-4 text-[#12130e] outline-none ring-1 ring-black/5 focus:ring-2 focus:ring-[#9bcb90]" />
              <MicButton dictation={dictation} disabled={ask.isPending || !firebaseId} className="h-12 w-12" />
              <button type="submit" disabled={!text.trim() || ask.isPending || !firebaseId} aria-label="Send" className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#9bcb90] to-[#5c927a] text-white disabled:opacity-50"><Send className="h-5 w-5" /></button>
            </form>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
