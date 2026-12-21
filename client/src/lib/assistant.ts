/**
 * The assistant's public name, in one place. Until Rebecca approves the use of her name, the site
 * says "Ask EVEEVO" and "EVEEVO Review" (the cartoon stays). Switch it in Admin → Settings: the
 * server sets window.__ASSISTANT__ in /api/assistant.js, loaded before the app, so no build is needed.
 */
/** EVEEVO's page in ChatGPT's app directory, set in Admin → Settings once the app is published. */
export const CHATGPT_APP_URL: string = typeof window !== "undefined" ? String((window as any).__CHATGPT_APP_URL__ ?? "") : "";

const rebecca = typeof window !== "undefined" && String((window as any).__ASSISTANT__ ?? "").toLowerCase() === "rebecca";

export const ASSISTANT = rebecca
  ? {
      name: "Rebecca", ask: "Ask Rebecca", tell: "Tell Rebecca", guide: "Rebecca, your AI car guide", guideShort: "Rebecca, your AI guide",
      alt: "Rebecca, EVEEVO's AI car guide", view: "Rebecca's View", verdict: "Rebecca's Verdict", review: "Rebecca's Review",
      reviews: "Rebecca Reviews", fullReview: "Read Rebecca's full review", reviewed: "Rebecca Reviewed", picks: "Rebecca's favourite picks",
      studio: "Rebecca's Studio", hello: "Hi! I'm Rebecca. I've read everything about this", chatWith: "chat with Rebecca",
      readsEvery: "Rebecca reads every listing", recommends: "Rebecca Recommends This Car ✓", notRecommends: "Rebecca Does Not Recommend ✗",
      buyVerdict: "Rebecca's Buy Verdict", aiReview: "Rebecca's AI Review", poweredBy: "Powered by DealerClaw AI · Rebecca",
    }
  : {
      name: "EVEEVO", ask: "Ask EVEEVO", tell: "Tell EVEEVO", guide: "EVEEVO, your AI car guide", guideShort: "Ask EVEEVO, your AI guide",
      alt: "EVEEVO's AI car guide", view: "EVEEVO View", verdict: "EVEEVO Verdict", review: "EVEEVO Review",
      reviews: "EVEEVO Reviews", fullReview: "Read the full EVEEVO Review", reviewed: "EVEEVO Reviewed", picks: "EVEEVO's favourite picks",
      studio: "EVEEVO Studio", hello: "Hi! I've read everything about this", chatWith: "Ask EVEEVO",
      readsEvery: "EVEEVO reads every listing", recommends: "EVEEVO Recommends This Car ✓", notRecommends: "EVEEVO Does Not Recommend ✗",
      buyVerdict: "EVEEVO Buy Verdict", aiReview: "EVEEVO AI Review", poweredBy: "Powered by DealerClaw AI",
    };
