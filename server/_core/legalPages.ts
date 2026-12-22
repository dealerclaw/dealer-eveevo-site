import type { Express } from "express";
import { IDD_HTML, PRIVACY_HTML } from "./legalText";

// EVEEVO's company pages: Initial Disclosure Document, privacy notice, complaints
// procedure, regulatory statement, about us, terms of use and FAQs. Plain
// server-rendered HTML so they load anywhere (the app's web views, ChatGPT, search
// engines, no JavaScript). Register before serveStatic.
//
// The IDD, privacy notice, complaints procedure and regulatory statement are EVEEVO's
// own approved wording, copied word for word: change them only with sign-off.

const SITE = "https://www.eveevo.co.uk";
const PHONE = "0208 242 4727";
const EMAIL = "hello@eveevo.co.uk";
const ADDRESS = "The Threshing Barn, Manor Farm Barns, Coates Lane, High Wycombe, Buckinghamshire, United Kingdom, HP13 5UX";

// Word for word from the app (Info Centre → Regulatory Statement).
export const REGULATORY_STATEMENT = [
  "Eveevo One Limited is an appointed representative of Financial Compliance Limited who are authorised and regulated by the Financial Conduct Authority. (FRN No : 772721).",
  "Finance is subject to status and income, Applicants must be 18 or over. Terms and Conditions apply. We act as a credit broker, not as a lender, introducing you to a number of lenders means we receive a commission. Lenders pay commission at different rates either as a fixed fee or as a fixed percentage of the amount you borrow. The commission that we receive does not affect the amount that you pay to the lender under the credit agreement.",
  "Registered office : The Threshing Barn, Manor Farm Barns, Coates Lane, High Wycombe, Buckinghamshire, United Kingdom, HP13 5UX",
];

// The complaints procedure is the "If you have a complaint" part of the IDD.
const COMPLAINTS_START = "<p><strong>If you have a complaint</strong></p>";
export const COMPLAINTS_HTML = IDD_HTML.slice(IDD_HTML.indexOf(COMPLAINTS_START));
if (!IDD_HTML.includes(COMPLAINTS_START)) throw new Error("Complaints section missing from the IDD text");

const NAV: [string, string][] = [["/about", "About us"], ["/faq", "FAQs"], ["/terms", "Terms of use"], ["/privacy", "Privacy notice"], ["/idd", "Initial Disclosure Document"], ["/complaints", "Complaints"], ["/regulatory", "Regulatory statement"]];

function page(title: string, description: string, path: string, body: string, extraHead = ""): string {
  const nav = NAV.map(([h, t]) => (h === path ? `<strong>${t}</strong>` : `<a href="${h}">${t}</a>`)).join(" · ");
  return `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${SITE}${path}"><link rel="icon" href="/eveevo-logo.png">${extraHead}
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:780px;margin:40px auto;padding:0 20px;line-height:1.6;color:#1a1a1a}h1{font-size:28px}h2{font-size:21px;margin-top:28px}h3{font-size:17px;margin:22px 0 4px}a{color:#2E8B57}.logo{height:40px;margin-bottom:8px}.box{background:#f4f8f3;border-radius:10px;padding:14px 18px;margin:18px 0}footer{color:#666;font-size:14px;margin-top:40px;border-top:1px solid #eee;padding-top:16px}footer .reg{font-size:12px;color:#888}</style></head><body>
<a href="/"><img class="logo" src="/eveevo-logo.png" alt="EVEEVO"></a>
<main>${body}</main>
<footer><p>${nav}</p><p><a href="/">Search cars</a> · <a href="/finance-check">Car finance pre-approval</a> · <a href="/guides">Car guides</a></p>
<p class="reg">${REGULATORY_STATEMENT.join(" ")}</p></footer>
</body></html>`;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const IDD = page("Initial Disclosure Document | EVEEVO", "EVEEVO's Initial Disclosure Document: who we are, how we work as a credit broker, commission, who regulates us and how to complain.", "/idd", `<h1>Initial Disclosure Document</h1>\n${IDD_HTML}`);

const PRIVACY = page("Privacy notice | EVEEVO", "How EVEEVO collects, uses and protects your personal data.", "/privacy", `<h1>Privacy notice</h1>\n${PRIVACY_HTML}`);

const COMPLAINTS = page("Complaints procedure | EVEEVO", "How to make a complaint to EVEEVO, what happens next and how to contact the Financial Ombudsman Service.", "/complaints", `<h1>Complaints procedure</h1>
<div class="box"><p><strong>To complain</strong>, call <a href="tel:+442082424727">${PHONE}</a>, email <a href="mailto:${EMAIL}">${EMAIL}</a> or write to EVEEVO ONE Ltd, ${ADDRESS}.</p></div>
${COMPLAINTS_HTML}
<p>This procedure is part of our <a href="/idd">Initial Disclosure Document</a>.</p>`);

const REGULATORY = page("Regulatory statement | EVEEVO", "EVEEVO is a credit broker, not a lender: Eveevo One Limited is an appointed representative of Financial Compliance Limited (FRN 772721).", "/regulatory", `<h1>Regulatory statement</h1>
${REGULATORY_STATEMENT.map((p) => `<p>${esc(p)}</p>`).join("\n")}
<p>You can check Financial Compliance Limited on the <a href="https://register.fca.org.uk/">FCA Register</a> using FRN 772721. For how we work, the commission we receive and how to complain, see our <a href="/idd">Initial Disclosure Document</a>.</p>`);

const ABOUT = page("About us | EVEEVO", "EVEEVO is a UK car marketplace: search new and used cars from UK dealers, compare them and get car finance pre-approval in minutes.", "/about", `<h1>About EVEEVO</h1>
<p>EVEEVO is a UK car marketplace that makes finding and paying for your next car simple. Search new and used cars from dealers across the UK (electric, hybrid, petrol and diesel), compare them side by side, and see what you could borrow before you visit a dealer.</p>
<h2>What you can do on EVEEVO</h2>
<ul>
<li><strong>Search cars from UK dealers</strong>: filter by budget, fuel, body type, mileage, range and distance from your postcode, or tell us how you drive and let our lifestyle search suggest cars that fit.</li>
<li><strong>Compare and research</strong>: compare running costs, read our <a href="/guides">car buying guides</a> and ask our car assistant about any car.</li>
<li><strong>Get car finance pre-approval in minutes</strong>: one short form shows what you could borrow and your monthly price on every car. Pre-approval uses a soft search, which doesn't affect your credit score.</li>
<li><strong>Contact the dealer</strong>: message, call or book a viewing with the dealer selling the car.</li>
</ul>
<p>EVEEVO is free for car buyers. We don't sell cars ourselves: every car is sold by the dealer that lists it.</p>
<h2>Car finance</h2>
<p>We are a credit broker, not a lender. We work with Evolution Funding Ltd (My Car Credit is part of Evolution Funding), who search their panel of lenders to find you a rate. Finance is subject to status; applicants must be 18 or over and live in the UK. Read our <a href="/idd">Initial Disclosure Document</a> for how we work and the commission we receive.</p>
<h2>For dealers</h2>
<p>Dealers can list their stock on EVEEVO and reach buyers who are ready to buy, including buyers already pre-approved for finance. <a href="/for-dealers">Find out more for dealers</a>.</p>
<h2>Who we are</h2>
<p>EVEEVO is a trading name of Eveevo One Limited, registered in England and Wales (company no. 15052153). Registered office: ${ADDRESS}. Eveevo One Limited is an appointed representative of Financial Compliance Limited, who are authorised and regulated by the Financial Conduct Authority (FRN 772721). See our <a href="/regulatory">regulatory statement</a>.</p>
<h2>Contact us</h2>
<p>Email <a href="mailto:${EMAIL}">${EMAIL}</a> or call <a href="tel:+442082424727">${PHONE}</a>. To make a complaint, see our <a href="/complaints">complaints procedure</a>.</p>`);

const TERMS = page("Terms of use | EVEEVO", "The terms for using the EVEEVO website and app.", "/terms", `<h1>Terms of use</h1>
<p>Last updated: 22 December 2026</p>
<p>These terms apply when you use the EVEEVO website (www.eveevo.co.uk) and the EVEEVO app (together, "EVEEVO"). By using EVEEVO you agree to them. If you don't agree, please don't use EVEEVO.</p>
<h2>1. Who we are</h2>
<p>EVEEVO is run by Eveevo One Limited ("we", "us"), registered in England and Wales (company no. 15052153), registered office ${ADDRESS}. Eveevo One Limited is an appointed representative of Financial Compliance Limited, who are authorised and regulated by the Financial Conduct Authority (FRN 772721). Contact us at <a href="mailto:${EMAIL}">${EMAIL}</a> or ${PHONE}.</p>
<h2>2. What EVEEVO is</h2>
<p>EVEEVO helps you find, compare and finance cars sold by UK dealers. It's free for car buyers. We don't sell cars ourselves: any purchase is between you and the dealer, on the dealer's terms.</p>
<h2>3. Car listings and information</h2>
<p>Listings, photos, prices, mileage and specifications come from the dealers and their data providers. We work to keep them accurate and up to date, but we can't guarantee them, and a car may have been sold or changed price. Always check the details, history and condition of a car with the dealer before you buy.</p>
<p>Range, running costs, monthly prices, guides, comparisons and our car assistant's answers are estimates and general information to help you choose. They aren't advice and aren't an offer.</p>
<h2>4. Car finance</h2>
<p>We are a credit broker, not a lender. When you ask for finance pre-approval or apply for finance, we pass your details to Evolution Funding Ltd (My Car Credit), who search their panel of lenders. Pre-approval isn't a finance offer: finance is subject to status and the lender's terms and conditions, applicants must be 18 or over and live in the UK, and we can't guarantee you'll be approved. Our <a href="/idd">Initial Disclosure Document</a> explains how we work and the commission we receive. Please read it before you apply.</p>
<h2>5. Your account</h2>
<p>Give accurate information, keep your sign-in details safe and tell us if you think someone else has used your account. You can delete your account at any time in the app (My Account → Info Centre) or by emailing us. We may suspend or close an account that breaks these terms.</p>
<h2>6. Using EVEEVO fairly</h2>
<p>Don't misuse EVEEVO. For example, don't break the law with it, give false information, interfere with how it works, try to get into parts you're not allowed to, or copy or collect its listings or content in bulk (by scraping or otherwise) without our written permission.</p>
<h2>7. Dealers</h2>
<p>If you're a dealer, these terms apply alongside any agreement you have with us. You're responsible for the accuracy of your listings and for meeting your legal obligations to buyers.</p>
<h2>8. Our content and other websites</h2>
<p>The EVEEVO name, logo, design and content belong to us or our licensors. Listing photos and descriptions belong to the dealers who provide them. EVEEVO links to other websites, such as dealers' sites; we aren't responsible for their content.</p>
<h2>9. Our responsibility to you</h2>
<p>We provide EVEEVO with reasonable care and skill, but we can't promise it will always be available or free of errors. We aren't responsible for a car you buy from a dealer, for the dealer's actions, or for a lender's decision. Nothing in these terms limits any liability that can't be limited by law, or your legal rights as a consumer.</p>
<h2>10. Your personal data</h2>
<p>Our <a href="/privacy">privacy notice</a> explains how we use your personal data.</p>
<h2>11. Complaints</h2>
<p>If you're unhappy with our service, please tell us. Our <a href="/complaints">complaints procedure</a> explains what happens next, and when you can go to the Financial Ombudsman Service.</p>
<h2>12. Changes to these terms</h2>
<p>We may update these terms from time to time. The date at the top shows when they last changed. If you keep using EVEEVO after a change, the new terms apply.</p>
<h2>13. Law</h2>
<p>These terms are governed by the law of England and Wales. You can bring a claim in the courts of the part of the UK where you live.</p>`);

const FAQS: { group: string; items: [string, string][] }[] = [
  { group: "Finding a car", items: [
    ["Is EVEEVO free to use?", "Yes. Searching, comparing and getting car finance pre-approval on EVEEVO are free for car buyers."],
    ["Does EVEEVO sell cars?", "No. Every car on EVEEVO is sold by the UK dealer that lists it. You buy from the dealer, and the dealer can answer questions about the car's history, condition and availability."],
    ["What kinds of cars are on EVEEVO?", "New and used cars from dealers across the UK: electric, hybrid, petrol and diesel. You can filter by budget, fuel, body type, mileage, range, seats and distance from your postcode."],
    ["How do I contact a dealer or book a viewing?", "Open the car's page and use the dealer's contact options to message, call or book a viewing. The dealer's details and location are on each car's page."],
    ["Are the prices and details up to date?", "Listings come from dealers and are refreshed regularly, but a car can sell or change price at any time. Always check the details with the dealer before you buy."],
  ] },
  { group: "Car finance", items: [
    ["Is EVEEVO a lender?", "No. We are a credit broker, not a lender. We work with Evolution Funding Ltd (My Car Credit is part of Evolution Funding), who search their panel of lenders to find you a rate. Lenders pay us commission, which doesn't affect the amount you pay the lender. Our Initial Disclosure Document explains how we work."],
    ["Does finance pre-approval affect my credit score?", "No. Pre-approval uses a soft search, which only you can see and which doesn't affect your credit score. If you go on to apply for finance on a car, the lender runs a full credit search, and we ask for your agreement first."],
    ["Who can get car finance?", "Finance is subject to status and income. Applicants must be 18 or over and live in the UK. We can't guarantee you'll be approved."],
    ["How long does pre-approval last?", "If you're pre-approved, your result shows on EVEEVO with your monthly price on each car. A pre-approval is valid for 30 days."],
    ["Who handles my finance application?", "Evolution Funding Ltd (My Car Credit) handle your application and will contact you about it. You can also call My Car Credit on 01246 458810."],
  ] },
  { group: "Your account and data", items: [
    ["How do you use my personal data?", "We only use your details to provide EVEEVO's services, such as your finance pre-approval, and only share finance details with Evolution Funding (My Car Credit). Our privacy notice explains everything."],
    ["How do I delete my account?", "In the EVEEVO app, go to My Account → Info Centre and choose delete account, or email hello@eveevo.co.uk."],
  ] },
  { group: "Help", items: [
    ["How do I contact EVEEVO?", "Email hello@eveevo.co.uk or call 0208 242 4727."],
    ["How do I make a complaint?", "Call 0208 242 4727, email hello@eveevo.co.uk or write to us. Our complaints procedure explains what happens next and when you can go to the Financial Ombudsman Service."],
    ["I'm a dealer. How do I list my cars?", "Visit our For Dealers page to find out how to list your stock on EVEEVO."],
  ] },
];
const FAQ_LINKS: Record<string, string> = { "Initial Disclosure Document": "/idd", "privacy notice": "/privacy", "complaints procedure": "/complaints", "For Dealers page": "/for-dealers" };
const linkify = (s: string) => Object.entries(FAQ_LINKS).reduce((t, [k, h]) => t.replace(k, `<a href="${h}">${k}</a>`), esc(s))
  .replace("hello@eveevo.co.uk", `<a href="mailto:${EMAIL}">${EMAIL}</a>`);
const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQS.flatMap((g) => g.items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } }))) };
const FAQ = page("FAQs | EVEEVO", "Answers to common questions about EVEEVO: finding a car, car finance pre-approval, your account and data, and how to contact us.", "/faq",
  `<h1>Frequently asked questions</h1>\n${FAQS.map((g) => `<h2>${esc(g.group)}</h2>\n${g.items.map(([q, a]) => `<h3>${esc(q)}</h3><p>${linkify(a)}</p>`).join("\n")}`).join("\n")}`,
  `<script type="application/ld+json">${JSON.stringify(faqLd).replace(/</g, "\\u003c")}</script>`);

export function registerLegalPages(app: Express): void {
  const send = (html: string) => (_req: unknown, res: { set(k: string, v: string): { type(t: string): { send(b: string): void } } }) =>
    res.set("Cache-Control", "public, max-age=3600").type("html").send(html);
  const pages: [string, string][] = [["/idd", IDD], ["/privacy", PRIVACY], ["/complaints", COMPLAINTS], ["/regulatory", REGULATORY], ["/about", ABOUT], ["/terms", TERMS], ["/faq", FAQ]];
  for (const [p, html] of pages) app.get([p, `${p}/`], send(html));
  // Older addresses used by the app and earlier sites.
  const moved: [string, string][] = [["/termsofuse", "/terms"], ["/terms-of-use", "/terms"], ["/about-us", "/about"], ["/faqs", "/faq"], ["/complaints-procedure", "/complaints"], ["/regulatory-statement", "/regulatory"], ["/privacy-policy", "/privacy"]];
  for (const [from, to] of moved) app.get([from, `${from}/`], (_req, res) => res.redirect(301, to));
}
