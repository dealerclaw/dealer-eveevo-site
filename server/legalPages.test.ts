import { describe, expect, it } from "vitest";
import express from "express";
import type { AddressInfo } from "net";
import { registerLegalPages } from "./_core/legalPages";

describe("IDD and privacy pages", () => {
  it("serves both, with and without the trailing slash", async () => {
    const app = express();
    registerLegalPages(app);
    const server = app.listen(0);
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      for (const [path, text] of [["/idd", "appointed representative of Financial Compliance Limited"], ["/idd/", "Financial Ombudsman Service"], ["/privacy", "Evolution Funding T/A Mycarcredit"], ["/privacy/", "ZB728179"]]) {
        const r = await fetch(base + path);
        expect(r.status).toBe(200);
        expect(r.headers.get("content-type")).toContain("text/html");
        const body = await r.text();
        expect(body).toContain(text);
        expect(body).not.toContain("live-website.com");
        expect(body).not.toContain("Lorem ipsum");
      }
    } finally {
      server.close();
    }
  });
});
