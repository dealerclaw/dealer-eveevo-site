/**
 * The assistant's public name ("EVEEVO" until Rebecca approves the use of hers), switched in
 * Admin → Settings and stored in siteSettings, so changing it needs no new build.
 * The website reads it from /api/assistant.js before the page starts; the app from /api/assistant.
 */
import type { Express } from "express";

export const ASSISTANT_NAMES = ["EVEEVO", "Rebecca"] as const;
export type AssistantName = (typeof ASSISTANT_NAMES)[number];
const KEY = "assistant_name";

let cache: { name: AssistantName; at: number } | null = null;

export function toAssistantName(v: unknown): AssistantName {
  return String(v ?? "").trim().toLowerCase() === "rebecca" ? "Rebecca" : "EVEEVO";
}

export async function getAssistantName(): Promise<AssistantName> {
  if (cache && Date.now() - cache.at < 30_000) return cache.name;
  let name: AssistantName = "EVEEVO";
  try {
    const { getSiteSetting } = await import("../db");
    name = toAssistantName(await getSiteSetting(KEY));
  } catch {
    if (cache) return cache.name;
  }
  cache = { name, at: Date.now() };
  return name;
}

export async function setAssistantName(v: AssistantName): Promise<AssistantName> {
  const { setSiteSetting } = await import("../db");
  await setSiteSetting(KEY, v);
  cache = { name: v, at: Date.now() };
  return v;
}

/** The EVEEVO app's page in ChatGPT's app directory, once it is published (empty until then). */
const APP_URL_KEY = "chatgpt_app_url";
let urlCache: { url: string; at: number } | null = null;

export function cleanChatGptAppUrl(v: unknown): string {
  const s = String(v ?? "").trim();
  if (!s) return "";
  try {
    const u = new URL(s);
    return u.protocol === "https:" && /(^|\.)(chatgpt\.com|openai\.com)$/.test(u.hostname) ? u.toString() : "";
  } catch { return ""; }
}

export async function getChatGptAppUrl(): Promise<string> {
  if (urlCache && Date.now() - urlCache.at < 30_000) return urlCache.url;
  let url = "";
  try {
    const { getSiteSetting } = await import("../db");
    url = cleanChatGptAppUrl(await getSiteSetting(APP_URL_KEY));
  } catch {
    if (urlCache) return urlCache.url;
  }
  urlCache = { url, at: Date.now() };
  return url;
}

export async function setChatGptAppUrl(v: string): Promise<string> {
  const url = cleanChatGptAppUrl(v);
  if (String(v ?? "").trim() && !url) throw new Error("Use the https://chatgpt.com/… link from ChatGPT's app directory.");
  const { setSiteSetting } = await import("../db");
  await setSiteSetting(APP_URL_KEY, url);
  urlCache = { url, at: Date.now() };
  return url;
}

export function registerAssistantRoutes(app: Express) {
  app.get("/api/assistant.js", async (_req, res) => {
    const [name, url] = await Promise.all([getAssistantName(), getChatGptAppUrl()]);
    res.set("Cache-Control", "public, max-age=60").type("application/javascript")
      .send(`window.__ASSISTANT__=${JSON.stringify(name)};window.__CHATGPT_APP_URL__=${JSON.stringify(url).replace(/</g, "\\u003c")};`);
  });
  app.get("/api/assistant", async (_req, res) => {
    const [name, url] = await Promise.all([getAssistantName(), getChatGptAppUrl()]);
    res.set("Cache-Control", "public, max-age=60").json({ name, chatgptAppUrl: url || null });
  });
}
