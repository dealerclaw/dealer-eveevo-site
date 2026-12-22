import type { Express } from "express";
import { IDD_HTML, PRIVACY_HTML } from "./legalText";

// EVEEVO's Initial Disclosure Document and privacy notice, as plain server-rendered
// pages so they load anywhere (the app, ChatGPT, search engines, no JavaScript).
// The app and older links use /idd/ and /privacy/, so both spellings work.
// Register before serveStatic.

function page(title: string, description: string, path: string, body: string): string {
  return `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="https://www.eveevo.co.uk${path}"><link rel="icon" href="/eveevo-logo.png">
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:780px;margin:40px auto;padding:0 20px;line-height:1.6;color:#1a1a1a}h1{font-size:28px}h2{font-size:21px;margin-top:28px}a{color:#2E8B57}.logo{height:40px;margin-bottom:8px}footer{color:#666;font-size:14px;margin-top:40px;border-top:1px solid #eee;padding-top:16px}</style></head><body>
<a href="/"><img class="logo" src="/eveevo-logo.png" alt="EVEEVO"></a>
<main>${body}</main>
<footer><p><a href="/idd">Initial Disclosure Document</a> · <a href="/privacy">Privacy notice</a> · <a href="/finance-check">Car finance</a> · <a href="/">EVEEVO home</a></p></footer>
</body></html>`;
}

const IDD = page("Initial Disclosure Document | EVEEVO", "EVEEVO's Initial Disclosure Document: who we are, how we work as a credit broker, commission, who regulates us and how to complain.", "/idd", `<h1>Initial Disclosure Document</h1>\n${IDD_HTML}`);
const PRIVACY = page("Privacy notice | EVEEVO", "How EVEEVO collects, uses and protects your personal data.", "/privacy", `<h1>Privacy notice</h1>\n${PRIVACY_HTML}`);

export function registerLegalPages(app: Express): void {
  const send = (html: string) => (_req: unknown, res: { set(k: string, v: string): { type(t: string): { send(b: string): void } } }) =>
    res.set("Cache-Control", "public, max-age=3600").type("html").send(html);
  for (const p of ["/idd", "/idd/"]) app.get(p, send(IDD));
  for (const p of ["/privacy", "/privacy/"]) app.get(p, send(PRIVACY));
}
