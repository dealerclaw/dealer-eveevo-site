import type { Express } from "express";

// Server-rendered pages for the EVEEVO plugin in ChatGPT: support, privacy notice,
// terms of use and the demo video. They are plain HTML so OpenAI's review checks
// (and anyone without JavaScript) can read them. Register before serveStatic.

const SUPPORT_EMAIL = "support@eveevo.co.uk";
const COMPANY = "EVEEVO Limited, registered in England &amp; Wales, company no. 14605602";

function page(title: string, body: string, maxWidth = 760): string {
  return `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><link rel="icon" href="/eveevo-logo.png">
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:${maxWidth}px;margin:40px auto;padding:0 20px;line-height:1.6;color:#1a1a1a}h1{font-size:28px}h2{font-size:19px;margin-top:28px}a{color:#2E8B57}.logo{height:40px;margin-bottom:8px}video{width:100%;border-radius:8px;border:1px solid #ddd}footer{color:#666;font-size:14px;margin-top:36px}</style></head><body>
<a href="/"><img class="logo" src="/eveevo-logo.png" alt="EVEEVO"></a>
${body}
<footer><p><a href="/chatgpt/support">Support</a> · <a href="/chatgpt/privacy">Privacy notice</a> · <a href="/chatgpt/terms">Terms of use</a></p><p>${COMPANY}.</p></footer>
</body></html>`;
}

const SUPPORT = page("EVEEVO in ChatGPT: support", `
<h1>EVEEVO in ChatGPT: support</h1>
<p>EVEEVO helps UK buyers find, compare and choose a new or used car from live dealer stock, right inside ChatGPT. It's free to use.</p>
<h2>Contact us</h2>
<p>Email <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>. We aim to reply within two working days. Please tell us what you asked ChatGPT and what went wrong, but don't send personal or financial details.</p>
<h2>Questions about a car</h2>
<p>Each car card links to the car's page on EVEEVO, where you can find out more and contact the dealer. The dealer selling the car can answer questions about its condition, history and availability.</p>
<h2>What EVEEVO does and doesn't do in ChatGPT</h2>
<ul><li>It searches cars for sale and shows them with the dealer's photos, price, mileage and a link to each car.</li>
<li>If you give a postcode, it shows the nearest cars first, with distances.</li>
<li>It never asks for your name, contact, income or bank details, takes no payments and never reads number plates.</li>
<li>Range, charging and running costs are estimates: check them with the dealer.</li></ul>
<p>See a <a href="/chatgpt/demo">video of EVEEVO in ChatGPT</a>.</p>`, 720);

const PRIVACY = page("EVEEVO in ChatGPT: privacy notice", `
<h1>EVEEVO in ChatGPT: privacy notice</h1>
<p>Last updated: 21 December 2026</p>
<p>This notice covers the EVEEVO plugin in ChatGPT, which searches new and used cars for sale from UK dealers. It is provided by EVEEVO Limited (registered in England &amp; Wales, company no. 14605602), the data controller.</p>
<h2>What we receive</h2>
<p>When ChatGPT uses EVEEVO, it sends us the details of your car search: the words of the search and filters such as budget, fuel, body type, mileage, year, seats and range, and, only if you give one, a postcode or town and a distance. If you describe how you drive (for example miles a day), or the car you have now, those details come too.</p>
<p>ChatGPT may also send general technical information with each request, such as your language or approximate location; we don't store it. We don't receive your name, email address, phone number or chat history, and we don't ask for them. The plugin never asks for income, date of birth or bank details, takes no payments and never reads number plates. Please don't include personal details in your searches.</p>
<h2>How we use it</h2>
<ul><li>To find and show the cars that match your search.</li>
<li>If you give a postcode, we send it to postcodes.io, a free UK postcode lookup service, to find its location, so we can show the nearest cars and their distance.</li>
<li>To understand what buyers search for and improve the results, using the search text, the number of results and any postcode.</li>
<li>If you tap "WhatsApp the dealer" on a car, we count the tap (which car and dealer, and when) and then open WhatsApp with a ready-made message. We don't record who tapped, and what you then send is between you and the dealer. Dealers may see how many taps their cars got, but not who made them.</li></ul>
<p>Our legal basis is our legitimate interest in providing and improving the search you asked for. We don't sell your data, use it for advertising or share it with dealers. Nothing is sent to a dealer unless you contact them yourself from a car's page.</p>
<h2>How long we keep it</h2>
<p>We keep a record of each search (its text, number of results, any postcode and the time) for 12 months, then delete it automatically. Our servers also write technical logs, which our hosting provider keeps for a limited period for security and troubleshooting.</p>
<h2>Where it's stored</h2>
<p>Our services run on Railway, a cloud hosting provider. Your data may be processed outside the UK, with safeguards required by UK data protection law.</p>
<h2>Your rights</h2>
<p>You have the right to ask for access to, correction of or deletion of your data, to object to how we use it, and to complain to the Information Commissioner's Office (<a href="https://ico.org.uk">ico.org.uk</a>). Because we don't know who made a search, we may only be able to find it if you tell us its exact words and roughly when you made it. Contact <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
<h2>ChatGPT</h2>
<p>OpenAI's own privacy policy covers how ChatGPT handles your conversations.</p>`);

const TERMS = page("EVEEVO in ChatGPT: terms of use", `
<h1>EVEEVO in ChatGPT: terms of use</h1>
<p>Last updated: 21 December 2026</p>
<p>These terms cover your use of the EVEEVO plugin in ChatGPT. It is provided by EVEEVO Limited (registered in England &amp; Wales, company no. 14605602). By using it you agree to these terms.</p>
<h2>What EVEEVO is</h2>
<p>EVEEVO is a free car search. It shows new and used cars that UK dealers have for sale, with the dealer's photos, price, mileage and a link to each car's page. EVEEVO doesn't charge you, take payments, sell cars or arrange finance in ChatGPT.</p>
<h2>The cars and the dealers</h2>
<p>Each car is sold by the dealer named on its page, not by EVEEVO. Any purchase is between you and the dealer. Listings come from dealers and can change or sell at any time, so check the price, specification, condition, history and availability with the dealer before you buy, and inspect the car yourself.</p>
<h2>Estimates and suggestions</h2>
<p>Real-world and winter range, charging times, running costs and battery warranty are estimates based on typical figures, not measurements of the car. Recommendations and comparisons are suggestions to help you choose; they aren't professional, financial or mechanical advice.</p>
<h2>Using EVEEVO fairly</h2>
<p>Don't misuse the plugin, for example by trying to disrupt it, collecting its listings in bulk, or using it to break the law. Please don't put personal or financial details in your searches; see our <a href="/chatgpt/privacy">privacy notice</a>.</p>
<h2>Our responsibility</h2>
<p>We work to keep EVEEVO accurate and available, but we can't promise it will always be error-free or uninterrupted. As far as the law allows, we aren't responsible for dealers' listings or for any loss from relying on them. Nothing in these terms limits your statutory rights as a consumer or any liability that can't be limited by law.</p>
<h2>Changes</h2>
<p>We may update the plugin or these terms. The date at the top shows when they last changed.</p>
<h2>Law and contact</h2>
<p>These terms are governed by the law of England and Wales. Questions: <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>`);

const DEMO = page("EVEEVO in ChatGPT: demo", `
<h1>EVEEVO in ChatGPT: demo</h1>
<p>A walkthrough of the EVEEVO plugin in ChatGPT: five searches EVEEVO handles (filters, a postcode, a named model, a recommendation and a comparison) and three requests it doesn't (number plates, selling a car and car valuations).</p>
<video controls preload="metadata" poster="/chatgpt/eveevo-demo-poster.jpg"><source src="/chatgpt/eveevo-demo.mp4" type="video/mp4"></video>
<p><a href="/chatgpt/eveevo-demo.mp4">Download the video (MP4)</a></p>`, 1000);

export function registerChatgptPages(app: Express): void {
  const send = (html: string) => (_req: unknown, res: { type(t: string): { send(b: string): void } }) => res.type("html").send(html);
  app.get("/chatgpt/support", send(SUPPORT));
  app.get("/chatgpt/privacy", send(PRIVACY));
  app.get("/chatgpt/terms", send(TERMS));
  app.get("/chatgpt/demo", send(DEMO));
}
