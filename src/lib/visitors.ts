import type { SiteVisitor, VisitorDeviceType } from "./types";

const BOT_RE = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|headlesschrome|lighthouse|pingdom|uptime/i;

export function parseUserAgent(uaRaw: string): {
  device_type: VisitorDeviceType;
  browser: string;
  os: string;
  is_bot: boolean;
} {
  const ua = uaRaw || "";
  const is_bot = BOT_RE.test(ua);

  let device_type: VisitorDeviceType = "desktop";
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    device_type = "tablet";
  } else if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua)) {
    device_type = "mobile";
  }

  let browser = "Other";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/samsungbrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/chrome|crios/i.test(ua)) browser = "Chrome";
  else if (/safari/i.test(ua)) browser = "Safari";

  let os = "Other";
  if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  return { device_type, browser, os, is_bot };
}

export function extractSourceLabel(v: Pick<SiteVisitor, "referrer" | "utm_source" | "ref_code">): string {
  if (v.utm_source && v.utm_source.trim()) return v.utm_source.trim();
  if (v.ref_code && v.ref_code.trim()) return `Referral (${v.ref_code.trim().toUpperCase()})`;
  const raw = (v.referrer || "").trim();
  if (!raw) return "Direct";
  try {
    const host = new URL(raw).hostname.replace(/^www\./i, "").toLowerCase();
    if (!host) return "Direct";
    if (host.includes("google.")) return "Google";
    if (host.includes("instagram.")) return "Instagram";
    if (host.includes("facebook.") || host === "fb.com" || host === "m.facebook.com") return "Facebook";
    if (host.includes("whatsapp.")) return "WhatsApp";
    if (host.includes("youtube.") || host === "youtu.be") return "YouTube";
    if (host === "t.co" || host.includes("twitter.") || host === "x.com") return "X / Twitter";
    if (host.includes("linkedin.")) return "LinkedIn";
    return host;
  } catch {
    return raw.slice(0, 40);
  }
}

export function formatLocation(v: Pick<SiteVisitor, "city" | "region" | "country">): string {
  const parts = [v.city, v.region, v.country].map((s) => (s || "").trim()).filter(Boolean);
  return parts.length ? parts.slice(0, 2).join(", ") : "Unknown";
}

export function toISTDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function subtractDaysISO(baseYYYYMMDD: string, days: number): string {
  const d = new Date(baseYYYYMMDD + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export type VisitorDailyPoint = { day: string; views: number; unique: number };

export type VisitorBreakdownItem = { label: string; count: number; unique?: number; share: number };

export type VisitorSummary = {
  totalViews: number;
  uniqueVisitors: number;
  sessions: number;
  todayViews: number;
  todayUnique: number;
  last7DaysViews: number;
  last7DaysUnique: number;
  returningVisitors: number;
  newVisitors: number;
  avgPagesPerSession: number;
  mobileCount: number;
  mobileShare: number;
  daily: VisitorDailyPoint[];
  topPages: VisitorBreakdownItem[];
  devices: { device: VisitorDeviceType; count: number; share: number }[];
  browsers: VisitorBreakdownItem[];
  sources: VisitorBreakdownItem[];
  locations: VisitorBreakdownItem[];
  referralCodes: VisitorBreakdownItem[];
};

export function buildVisitorSummary(visitors: SiteVisitor[], today: string): VisitorSummary {
  const totalViews = visitors.length;
  const uniqueSet = new Set<string>();
  const sessionSet = new Set<string>();
  const returningSet = new Set<string>();
  const todayUniqueSet = new Set<string>();
  const last7UniqueSet = new Set<string>();

  const sevenDaysAgo = subtractDaysISO(today, 6);
  let todayViews = 0;
  let last7DaysViews = 0;

  const pageMap = new Map<string, { views: number; visitors: Set<string> }>();
  const deviceMap: Record<VisitorDeviceType, number> = { mobile: 0, desktop: 0, tablet: 0 };
  const browserMap = new Map<string, number>();
  const sourceMap = new Map<string, number>();
  const locationMap = new Map<string, number>();
  const refCodeMap = new Map<string, number>();
  const dayMap = new Map<string, { views: number; visitors: Set<string> }>();

  for (let i = 13; i >= 0; i--) {
    const day = subtractDaysISO(today, i);
    dayMap.set(day, { views: 0, visitors: new Set() });
  }

  for (const v of visitors) {
    uniqueSet.add(v.visitor_id);
    sessionSet.add(v.session_id);
    if (v.is_returning) returningSet.add(v.visitor_id);

    const day = toISTDate(v.created_at);
    if (day === today) {
      todayViews++;
      todayUniqueSet.add(v.visitor_id);
    }
    if (day >= sevenDaysAgo && day <= today) {
      last7DaysViews++;
      last7UniqueSet.add(v.visitor_id);
    }
    const dayEntry = dayMap.get(day);
    if (dayEntry) {
      dayEntry.views++;
      dayEntry.visitors.add(v.visitor_id);
    }

    const pagePath = v.path || "/";
    const pageEntry = pageMap.get(pagePath) ?? { views: 0, visitors: new Set<string>() };
    pageEntry.views++;
    pageEntry.visitors.add(v.visitor_id);
    pageMap.set(pagePath, pageEntry);

    if (v.device_type === "mobile" || v.device_type === "tablet" || v.device_type === "desktop") {
      deviceMap[v.device_type]++;
    } else {
      deviceMap.desktop++;
    }

    const b = (v.browser || "Other").trim() || "Other";
    browserMap.set(b, (browserMap.get(b) ?? 0) + 1);

    const src = extractSourceLabel(v);
    sourceMap.set(src, (sourceMap.get(src) ?? 0) + 1);

    const loc = formatLocation(v);
    if (loc !== "Unknown") {
      locationMap.set(loc, (locationMap.get(loc) ?? 0) + 1);
    }

    if (v.ref_code && v.ref_code.trim()) {
      const code = v.ref_code.trim().toUpperCase();
      refCodeMap.set(code, (refCodeMap.get(code) ?? 0) + 1);
    }
  }

  const pct = (count: number) => (totalViews ? Math.round((count / totalViews) * 100) : 0);

  const toBreakdown = (map: Map<string, number>, limit = 6): VisitorBreakdownItem[] =>
    [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([label, count]) => ({ label, count, share: pct(count) }));

  const topPages: VisitorBreakdownItem[] = [...pageMap.entries()]
    .sort((a, b) => b[1].views - a[1].views)
    .slice(0, 8)
    .map(([label, entry]) => ({ label, count: entry.views, unique: entry.visitors.size, share: pct(entry.views) }));

  const devices = (["mobile", "desktop", "tablet"] as const).map((device) => ({
    device,
    count: deviceMap[device],
    share: pct(deviceMap[device]),
  }));

  const daily: VisitorDailyPoint[] = [...dayMap.entries()].map(([day, entry]) => ({
    day,
    views: entry.views,
    unique: entry.visitors.size,
  }));

  const uniqueVisitors = uniqueSet.size;
  const returningVisitors = returningSet.size;
  const newVisitors = Math.max(0, uniqueVisitors - returningVisitors);
  const sessions = sessionSet.size;
  const avgPagesPerSession = sessions ? Math.round((totalViews / sessions) * 10) / 10 : 0;

  return {
    totalViews,
    uniqueVisitors,
    sessions,
    todayViews,
    todayUnique: todayUniqueSet.size,
    last7DaysViews,
    last7DaysUnique: last7UniqueSet.size,
    returningVisitors,
    newVisitors,
    avgPagesPerSession,
    mobileCount: deviceMap.mobile,
    mobileShare: pct(deviceMap.mobile),
    daily,
    topPages,
    devices,
    browsers: toBreakdown(browserMap, 5),
    sources: toBreakdown(sourceMap, 6),
    locations: toBreakdown(locationMap, 6),
    referralCodes: toBreakdown(refCodeMap, 5),
  };
}
