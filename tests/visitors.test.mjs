import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildVisitorSummary, extractSourceLabel, parseUserAgent } from "../src/lib/visitors.ts";

describe("parseUserAgent", () => {
  it("detects mobile Android Chrome", () => {
    const r = parseUserAgent(
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
    );
    assert.equal(r.device_type, "mobile");
    assert.equal(r.browser, "Chrome");
    assert.equal(r.os, "Android");
    assert.equal(r.is_bot, false);
  });

  it("detects bots", () => {
    const r = parseUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");
    assert.equal(r.is_bot, true);
  });
});

describe("extractSourceLabel", () => {
  it("prioritizes utm_source, then ref_code, then referrer", () => {
    assert.equal(extractSourceLabel({ referrer: "https://google.com", utm_source: "meta_ads", ref_code: "MP123" }), "meta_ads");
    assert.equal(extractSourceLabel({ referrer: "", utm_source: null, ref_code: "mp7k2q" }), "Referral (MP7K2Q)");
    assert.equal(extractSourceLabel({ referrer: "https://www.google.co.in/search?q=loan", utm_source: null, ref_code: null }), "Google");
    assert.equal(extractSourceLabel({ referrer: "", utm_source: null, ref_code: null }), "Direct");
  });
});

describe("buildVisitorSummary", () => {
  it("computes views, unique visitors, returning count, devices, and 14-day series", () => {
    const today = "2026-12-07";
    const rows = [
      {
        id: "1",
        visitor_id: "v_1",
        session_id: "s_1",
        path: "/",
        referrer: "https://www.google.com/",
        ref_code: null,
        utm_source: null,
        utm_medium: null,
        utm_campaign: null,
        device_type: "mobile",
        browser: "Chrome",
        os: "Android",
        screen_size: "390x844",
        country: "IN",
        region: "Tamil Nadu",
        city: "Chennai",
        is_returning: false,
        created_at: "2026-12-07T08:00:00.000Z",
      },
      {
        id: "2",
        visitor_id: "v_1",
        session_id: "s_1",
        path: "/apply",
        referrer: "",
        ref_code: "MP7K2Q",
        utm_source: null,
        utm_medium: null,
        utm_campaign: null,
        device_type: "mobile",
        browser: "Chrome",
        os: "Android",
        screen_size: "390x844",
        country: "IN",
        region: "Tamil Nadu",
        city: "Chennai",
        is_returning: false,
        created_at: "2026-12-07T08:05:00.000Z",
      },
      {
        id: "3",
        visitor_id: "v_2",
        session_id: "s_2",
        path: "/",
        referrer: "",
        ref_code: null,
        utm_source: null,
        utm_medium: null,
        utm_campaign: null,
        device_type: "desktop",
        browser: "Safari",
        os: "macOS",
        screen_size: "1440x900",
        country: "IN",
        region: "Karnataka",
        city: "Bengaluru",
        is_returning: true,
        created_at: "2026-12-05T10:00:00.000Z",
      },
    ];

    const s = buildVisitorSummary(rows, today);
    assert.equal(s.totalViews, 3);
    assert.equal(s.uniqueVisitors, 2);
    assert.equal(s.sessions, 2);
    assert.equal(s.todayViews, 2);
    assert.equal(s.todayUnique, 1);
    assert.equal(s.returningVisitors, 1);
    assert.equal(s.newVisitors, 1);
    assert.equal(s.daily.length, 14);
    assert.equal(s.daily[13].day, today);
    assert.equal(s.daily[13].views, 2);
    assert.equal(s.topPages[0].label, "/");
    assert.equal(s.referralCodes[0].label, "MP7K2Q");
  });
});
