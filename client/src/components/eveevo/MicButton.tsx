/** Press-to-talk mic for Rebecca's text boxes: tap to dictate, tap again (or pause) to send. Renders nothing where the browser can't dictate. */
import { Mic, MicOff } from "lucide-react";
import type { Dictation } from "@/hooks/useDictation";

export function MicButton({ dictation, disabled, className = "" }: { dictation: Dictation; disabled?: boolean; className?: string }) {
  if (!dictation.supported) return null;
  const { listening, toggle } = dictation;
  return (
    <button
      type="button" onClick={toggle} disabled={disabled && !listening}
      aria-label={listening ? "Stop listening" : "Speak your request"} aria-pressed={listening}
      title={listening ? "Stop listening" : "Speak your request"}
      className={`flex shrink-0 items-center justify-center rounded-xl transition disabled:opacity-50 ${listening ? "animate-pulse bg-red-500 text-white shadow-[0_0_0_4px_rgba(239,68,68,.25)]" : "bg-[#f1f5ef] text-[#5c927a] hover:bg-[#9bcb90]/30"} ${className}`}
    >
      {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
    </button>
  );
}
