import { describe, expect, it } from "vitest";
import { moderate, needsReview, normalizeText, skeleton } from "./filter";

const rules = { profanityFilter: true, stripLinks: true, blockedWords: [] as string[] };

describe("normalizeText", () => {
  it("strips zero-width chars and caps repeats", () => {
    expect(normalizeText("hi​ya   there!!!!!!!")).toBe("hiya there!!!");
  });
});

describe("skeleton", () => {
  it("de-leets and collapses repeats", () => {
    expect(skeleton("Fuuuuck")).toBe("fuck");
    expect(skeleton("$h1t")).toBe("shit");
    expect(skeleton("ch00tiya")).toBe("chotiya");
  });
});

describe("moderate", () => {
  it("passes clean messages untouched", () => {
    const r = moderate({ name: "Rahul", message: "Great stream bhai! Love from Delhi" }, rules);
    expect(r).toEqual({ name: "Rahul", message: "Great stream bhai! Love from Delhi", flags: [] });
  });

  it("masks English profanity including leet and repeats", () => {
    const r = moderate({ name: "x", message: "what the fuuuck, this is $h1t" }, rules);
    expect(r.flags).toContain("profanity");
    expect(r.message).not.toMatch(/fu+ck|\$h1t/i);
    expect(needsReview(r.flags)).toBe(true);
  });

  it("catches Hinglish and Devanagari abuse", () => {
    expect(moderate({ name: "", message: "tu chutiya hai" }, rules).flags).toContain("profanity");
    expect(moderate({ name: "", message: "MC BC" }, rules).flags).toContain("profanity");
    expect(moderate({ name: "", message: "तू चूतिया है" }, rules).flags).toContain("profanity");
  });

  it("catches spaced-out letters", () => {
    const r = moderate({ name: "", message: "f u c k you" }, rules);
    expect(r.flags).toContain("profanity");
    expect(r.message).toBe("* * * * you");
  });

  it("does not flag innocent words (Scunthorpe problem)", () => {
    for (const msg of ["chodo yaar", "first class stream", "mcdonalds after this?", "assessment done", "Dickens fan"]) {
      expect(moderate({ name: "", message: msg }, rules).flags, msg).toEqual([]);
    }
  });

  it("strips links and phone numbers", () => {
    const r = moderate({ name: "", message: "join https://scam.xyz/free and bit.ly/abc or call +91 98765 43210" }, rules);
    expect(r.message).toBe("join [link removed] and [link removed] or call [number removed]");
    expect(r.flags).toEqual(expect.arrayContaining(["link", "phone"]));
    expect(needsReview(r.flags)).toBe(false);
  });

  it("filters the supporter name too", () => {
    const r = moderate({ name: "fuckboy69", message: "hi" }, rules);
    expect(r.flags).toContain("profanity");
    expect(r.name).not.toMatch(/fuck/i);
  });

  it("applies creator blocked words", () => {
    const r = moderate({ name: "", message: "go watch OtherStreamer instead" }, { ...rules, blockedWords: ["otherstreamer"] });
    expect(r.flags).toEqual(["blocked_word"]);
  });

  it("leaves profanity alone when the filter is off", () => {
    const r = moderate({ name: "", message: "holy shit" }, { ...rules, profanityFilter: false });
    expect(r).toEqual({ name: "", message: "holy shit", flags: [] });
  });
});
