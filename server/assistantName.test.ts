import { describe, expect, it } from "vitest";
import { toAssistantName } from "./_core/assistantName";

describe("assistant name setting", () => {
  it("is EVEEVO unless set to Rebecca", () => {
    expect(toAssistantName(null)).toBe("EVEEVO");
    expect(toAssistantName("")).toBe("EVEEVO");
    expect(toAssistantName("something")).toBe("EVEEVO");
    expect(toAssistantName(" rebecca ")).toBe("Rebecca");
    expect(toAssistantName("Rebecca")).toBe("Rebecca");
  });
});

import { cleanChatGptAppUrl } from "./_core/assistantName";
describe("ChatGPT app link setting", () => {
  it("accepts only https ChatGPT/OpenAI links", () => {
    expect(cleanChatGptAppUrl("https://chatgpt.com/apps/eveevo/abc")).toBe("https://chatgpt.com/apps/eveevo/abc");
    expect(cleanChatGptAppUrl("")).toBe("");
    expect(cleanChatGptAppUrl("http://chatgpt.com/x")).toBe("");
    expect(cleanChatGptAppUrl("https://evil.com/chatgpt.com")).toBe("");
    expect(cleanChatGptAppUrl("https://chatgpt.com.evil.com/")).toBe("");
    expect(cleanChatGptAppUrl("javascript:alert(1)")).toBe("");
  });
});
