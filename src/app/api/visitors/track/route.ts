import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { parseUserAgent } from "@/lib/visitors";

export const dynamic = "force-dynamic";

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey || url.includes("YOUR_PROJECT") || serviceKey.includes("YOUR_")) return null;
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}

function cleanText(val: unknown, max: number): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, max);
}

function decodeHeader(val: string | null, max: number): string {
  if (!val) return "";
  try {
    return decodeURIComponent(val).trim().slice(0, max);
  } catch {
    return val.trim().slice(0, max);
  }
}

export async function POST(req: Request) {
  try {
    const db = getServiceClient();
    if (!db) {
      return NextResponse.json({ tracked: false, reason: "unconfigured" });
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ tracked: false, reason: "invalid_body" }, { status: 400 });
    }

    const path = cleanText(body.path, 500) || "/";
    if (path.startsWith("/admin") || path.startsWith("/api")) {
      return NextResponse.json({ tracked: false, reason: "ignored_path" });
    }

    const ua = req.headers.get("user-agent") || "";
    const parsed = parseUserAgent(ua);
    if (parsed.is_bot) {
      return NextResponse.json({ tracked: false, reason: "bot" });
    }

    const visitor_id = cleanText(body.visitor_id, 120);
    const session_id = cleanText(body.session_id, 120);
    if (visitor_id.length < 4 || session_id.length < 4) {
      return NextResponse.json({ tracked: false, reason: "invalid_ids" }, { status: 400 });
    }

    const rawIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip")?.trim() ||
      "";
    const ip_hash = rawIp
      ? crypto.createHash("sha256").update(rawIp).digest("hex").slice(0, 16)
      : "";

    const city = decodeHeader(req.headers.get("x-vercel-ip-city"), 120);
    const region = decodeHeader(req.headers.get("x-vercel-ip-country-region"), 120);
    const country = decodeHeader(
      req.headers.get("x-vercel-ip-country") || req.headers.get("cf-ipcountry"),
      80,
    );

    const ref_code = cleanText(body.ref_code, 40) || null;
    const utm_source = cleanText(body.utm_source, 120) || null;
    const utm_medium = cleanText(body.utm_medium, 120) || null;
    const utm_campaign = cleanText(body.utm_campaign, 120) || null;

    const { error } = await db.from("site_visitors").insert({
      visitor_id,
      session_id,
      path,
      referrer: cleanText(body.referrer, 500),
      ref_code: ref_code ? ref_code.toUpperCase() : null,
      utm_source,
      utm_medium,
      utm_campaign,
      device_type: parsed.device_type,
      browser: parsed.browser,
      os: parsed.os,
      screen_size: cleanText(body.screen_size, 40),
      country,
      region,
      city,
      ip_hash,
      user_agent: ua.slice(0, 500),
      is_returning: body.is_returning === true,
    });

    if (error) {
      return NextResponse.json({ tracked: false, reason: "db_error" });
    }

    return NextResponse.json({ tracked: true });
  } catch {
    return NextResponse.json({ tracked: false });
  }
}
