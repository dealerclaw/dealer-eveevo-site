/**
 * Press-to-talk dictation using only the browser's built-in Web Speech API
 * (no server calls, no third-party speech services). Unsupported browsers
 * (e.g. Firefox) get `supported: false` and callers render nothing.
 */
import { useCallback, useEffect, useRef, useState } from "react";

type RecognitionResultList = ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: RecognitionResultList }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Joins every result heard so far (final and interim) into one line of text. */
export function joinTranscript(results: RecognitionResultList): string {
  let text = "";
  for (let i = 0; i < results.length; i++) text += results[i][0]?.transcript ?? "";
  return text.replace(/\s+/g, " ").trim();
}

export const MIC_BLOCKED_MESSAGE = "Microphone blocked. Allow it in your browser settings, or type your request.";

export type Dictation = {
  supported: boolean;
  listening: boolean;
  error: string | null;
  start: () => void;
  stop: () => void;
  toggle: () => void;
  /** Stops without sending anything. */
  cancel: () => void;
};

/**
 * @param onTranscript called with the live transcript while the user speaks
 * @param onDone called once with the full transcript when listening ends (speech ended or user tapped stop); not called if nothing was heard
 */
export function useDictation({ onTranscript, onDone, lang = "en-GB" }: { onTranscript: (text: string) => void; onDone: (text: string) => void; lang?: string }): Dictation {
  const [supported] = useState(() => getRecognitionCtor() !== null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const heard = useRef("");
  const cbs = useRef({ onTranscript, onDone });
  cbs.current = { onTranscript, onDone };

  const stop = useCallback(() => { rec.current?.stop(); }, []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor || rec.current) return;
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    heard.current = "";
    r.onresult = (e) => {
      heard.current = joinTranscript(e.results);
      cbs.current.onTranscript(heard.current);
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setError(MIC_BLOCKED_MESSAGE);
    };
    r.onend = () => {
      if (rec.current !== r) return; // cancelled or unmounted
      rec.current = null;
      setListening(false);
      const text = heard.current.trim();
      heard.current = "";
      if (text) cbs.current.onDone(text);
    };
    rec.current = r;
    setError(null);
    setListening(true);
    try { r.start(); } catch { rec.current = null; setListening(false); }
  }, [lang]);

  const cancel = useCallback(() => {
    const r = rec.current;
    rec.current = null;
    heard.current = "";
    setListening(false);
    r?.abort();
  }, []);

  const toggle = useCallback(() => { if (rec.current) stop(); else start(); }, [start, stop]);

  useEffect(() => () => { const r = rec.current; rec.current = null; r?.abort(); }, []); // stop listening on unmount

  return { supported, listening, error, start, stop, toggle, cancel };
}
