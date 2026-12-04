"use client";

import { useEffect, useState } from "react";

export const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=in.moneypayee.app&pcampaignid=web_share";

/** True when the site is running inside the installed MoneyPayee Android app (WebView). */
function isInApp() {
  const ua = navigator.userAgent;
  // New app builds tag their user agent; older installs are detected as an Android WebView ("; wv)").
  return /MoneyPayeeApp/i.test(ua) || (/Android/i.test(ua) && /;\s*wv\)/i.test(ua));
}

export function PlayStoreBadge({ className = "" }: { className?: string }) {
  // Hidden until mounted so the badge never flashes inside the app.
  const [show, setShow] = useState(false);
  useEffect(() => setShow(!isInApp()), []);
  if (!show) return null;

  return (
    <a
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Get it on Google Play"
      className={`inline-flex items-center gap-2.5 rounded-xl border border-white/15 bg-black px-3.5 py-2 text-white transition hover:border-white/35 hover:bg-black/80 ${className}`}
    >
      <GooglePlayIcon />
      <span className="flex flex-col leading-none">
        <span className="text-[0.6rem] font-medium uppercase tracking-wide text-white/80">Get it on</span>
        <span className="mt-0.5 text-base font-semibold tracking-tight">Google Play</span>
      </span>
    </a>
  );
}

function GooglePlayIcon() {
  return (
    <svg width="22" height="24" viewBox="0 0 22 24" aria-hidden>
      <path fill="#00D7FE" d="M1.1.4C.8.7.6 1.2.6 1.9v20.2c0 .7.2 1.2.5 1.5l.1.1L12.5 12.4v-.3L1.2.3 1.1.4Z" />
      <path fill="#FFCE00" d="m16.3 16.2-3.8-3.8v-.3l3.8-3.8.1.1 4.5 2.6c1.3.7 1.3 1.9 0 2.6l-4.5 2.6h-.1Z" />
      <path fill="#FF3A44" d="M16.4 16.1 12.5 12.2 1.1 23.6c.4.4 1.1.5 1.9.1l13.4-7.6" />
      <path fill="#00F076" d="M16.4 8.4 3 .8C2.2.3 1.5.4 1.1.8l11.4 11.4 3.9-3.8Z" />
    </svg>
  );
}
