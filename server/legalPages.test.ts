import { describe, expect, it } from "vitest";
import express from "express";
import type { AddressInfo } from "net";
import { COMPLAINTS_HTML, registerLegalPages } from "./_core/legalPages";

async function withServer(fn: (base: string) => Promise<void>) {
  const app = express();
  registerLegalPages(app);
  const server = app.listen(0);
  try { await fn(`http://127.0.0.1:${(server.address() as AddressInfo).port}`); } finally { server.close(); }
}

describe("EVEEVO company pages", () => {
  it("serves each page, with and without the trailing slash", async () => {
    const pages: [string, string][] = [
      ["/idd", "appointed representative of Financial Compliance Limited"],
      ["/privacy", "Evolution Funding T/A Mycarcredit"],
      ["/complaints", "Financial Ombudsman Service"],
      ["/regulatory", "FRN No : 772721"],
      ["/about", "credit broker, not a lender"],
      ["/terms", "governed by the law of England and Wales"],
      ["/faq", "\"@type\":\"FAQPage\""],
    ];
    await withServer(async (base) => {
      for (const [path, text] of pages) for (const p of [path, `${path}/`]) {
        const r = await fetch(base + p);
        expect(r.status, p).toBe(200);
        expect(r.headers.get("content-type")).toContain("text/html");
        const body = await r.text();
        expect(body).toContain(text);
        expect(body).toContain("FRN No : 772721"); // regulatory statement in every footer
        expect(body).not.toMatch(/live-website\.com|Lorem ipsum|Rebecca/);
      }
    });
  });

  it("takes the complaints procedure from the IDD", () => {
    expect(COMPLAINTS_HTML.startsWith("<p><strong>If you have a complaint</strong></p>")).toBe(true);
    expect(COMPLAINTS_HTML).toContain("eight weeks");
  });

  it("redirects old addresses, including the app's /termsofuse", async () => {
    await withServer(async (base) => {
      for (const [from, to] of [["/termsofuse", "/terms"], ["/about-us", "/about"], ["/faqs", "/faq"], ["/regulatory-statement", "/regulatory"]]) {
        const r = await fetch(base + from, { redirect: "manual" });
        expect(r.status).toBe(301);
        expect(r.headers.get("location")).toBe(to);
      }
    });
  });
});
