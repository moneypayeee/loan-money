"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const VISITOR_KEY = "mp_visitor_id";
const SESSION_KEY = "mp_session_id";
const RETURNING_KEY = "mp_session_returning";

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
}

function getIds(): { visitorId: string; sessionId: string; isReturning: boolean } | null {
  try {
    let visitorId = localStorage.getItem(VISITOR_KEY);
    let sessionId = sessionStorage.getItem(SESSION_KEY);
    let isReturning = sessionStorage.getItem(RETURNING_KEY) === "1";

    if (!sessionId) {
      isReturning = Boolean(visitorId);
      sessionId = makeId("s");
      sessionStorage.setItem(SESSION_KEY, sessionId);
      sessionStorage.setItem(RETURNING_KEY, isReturning ? "1" : "0");
    }

    if (!visitorId) {
      visitorId = makeId("v");
      localStorage.setItem(VISITOR_KEY, visitorId);
    }

    return { visitorId, sessionId, isReturning };
  } catch {
    return null;
  }
}

export function VisitorTracker() {
  const pathname = usePathname();
  const lastSent = useRef<{ key: string; at: number } | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;

    const search = typeof window !== "undefined" ? window.location.search : "";
    const dedupeKey = `${pathname}${search}`;
    const now = Date.now();
    if (lastSent.current && lastSent.current.key === dedupeKey && now - lastSent.current.at < 3000) {
      return;
    }
    lastSent.current = { key: dedupeKey, at: now };

    const ids = getIds();
    if (!ids) return;

    const params = new URLSearchParams(search);
    const refCode = params.get("ref") || "";
    const utmSource = params.get("utm_source") || "";
    const utmMedium = params.get("utm_medium") || "";
    const utmCampaign = params.get("utm_campaign") || "";

    let referrer = "";
    try {
      if (document.referrer) {
        const refUrl = new URL(document.referrer);
        if (refUrl.origin !== window.location.origin) {
          referrer = document.referrer.slice(0, 500);
        }
      }
    } catch {
      referrer = "";
    }

    const screenSize =
      typeof window !== "undefined" && window.screen
        ? `${window.screen.width}x${window.screen.height}`
        : "";

    const payload = JSON.stringify({
      visitor_id: ids.visitorId,
      session_id: ids.sessionId,
      path: pathname,
      referrer,
      ref_code: refCode || null,
      utm_source: utmSource || null,
      utm_medium: utmMedium || null,
      utm_campaign: utmCampaign || null,
      screen_size: screenSize,
      is_returning: ids.isReturning,
    });

    try {
      void fetch("/api/visitors/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Never block or surface tracking errors to visitors
    }
  }, [pathname]);

  return null;
}
