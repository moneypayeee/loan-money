"use client";

import { useMemo, useState } from "react";
import {
  Globe,
  Laptop,
  MapPin,
  Monitor,
  Smartphone,
  Tablet,
  TrendingUp,
} from "lucide-react";
import { dateTime, timeAgo } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import {
  buildVisitorSummary,
  extractSourceLabel,
  formatLocation,
  toISTDate,
  type VisitorDailyPoint,
} from "@/lib/visitors";
import type { SiteVisitor, VisitorDeviceType } from "@/lib/types";
import type { AdminCtx } from "./admin-console";
import { Bar, Empty, ExportButton, Pill, plural, SearchBox, Segmented, Stat } from "./kit";

type Range = "all" | "today" | "7d" | "30d";
type VisitorTypeFilter = "all" | "new" | "returning";

function subtractDays(today: string, days: number) {
  const d = new Date(today + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

function deviceIcon(device: VisitorDeviceType) {
  if (device === "mobile") return <Smartphone size={14} />;
  if (device === "tablet") return <Tablet size={14} />;
  return <Monitor size={14} />;
}

function deviceLabel(device: VisitorDeviceType) {
  if (device === "mobile") return "Mobile";
  if (device === "tablet") return "Tablet";
  return "Desktop";
}

function shortVisitor(id: string) {
  const clean = id.replace(/^v_/, "");
  return clean.slice(0, 8).toUpperCase();
}

export function VisitorsPanel({ ctx }: { ctx: AdminCtx }) {
  const [range, setRange] = useState<Range>("all");
  const [device, setDevice] = useState<"" | VisitorDeviceType>("");
  const [visitorType, setVisitorType] = useState<VisitorTypeFilter>("all");
  const [q, setQ] = useState("");
  const [shownCount, setShownCount] = useState(50);

  const summary = useMemo(() => buildVisitorSummary(ctx.visitors, ctx.today), [ctx.visitors, ctx.today]);

  const cut7 = useMemo(() => subtractDays(ctx.today, 6), [ctx.today]);
  const cut30 = useMemo(() => subtractDays(ctx.today, 29), [ctx.today]);

  const inRange = useMemo(() => {
    if (range === "all") return ctx.visitors;
    return ctx.visitors.filter((v) => {
      const day = toISTDate(v.created_at);
      if (range === "today") return day === ctx.today;
      if (range === "7d") return day >= cut7;
      return day >= cut30;
    });
  }, [ctx.visitors, range, ctx.today, cut7, cut30]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return inRange
      .filter((v) => !device || v.device_type === device)
      .filter((v) => visitorType === "all" || (visitorType === "returning" ? v.is_returning : !v.is_returning))
      .filter((v) => {
        if (!needle) return true;
        return [
          v.path,
          v.visitor_id,
          v.browser,
          v.os,
          v.city,
          v.region,
          v.country,
          v.ref_code ?? "",
          v.utm_source ?? "",
          extractSourceLabel(v),
        ].some((field) => field.toLowerCase().includes(needle));
      });
  }, [inRange, device, visitorType, q]);

  const todayCount = useMemo(
    () => ctx.visitors.filter((v) => toISTDate(v.created_at) === ctx.today).length,
    [ctx.visitors, ctx.today],
  );
  const weekCount = useMemo(
    () => ctx.visitors.filter((v) => toISTDate(v.created_at) >= cut7).length,
    [ctx.visitors, cut7],
  );
  const monthCount = useMemo(
    () => ctx.visitors.filter((v) => toISTDate(v.created_at) >= cut30).length,
    [ctx.visitors, cut30],
  );

  const visibleRows = rows.slice(0, shownCount);

  function exportCsv() {
    downloadCsv(
      `visitors-${range}-${ctx.today}.csv`,
      ["Visited At", "Visitor ID", "Type", "Page", "Source", "Referral Code", "Device", "Browser", "OS", "Screen", "City", "Region", "Country"],
      rows.map((v) => [
        v.created_at,
        v.visitor_id,
        v.is_returning ? "Returning" : "New",
        v.path,
        extractSourceLabel(v),
        v.ref_code ?? "",
        v.device_type,
        v.browser,
        v.os,
        v.screen_size,
        v.city,
        v.region,
        v.country,
      ]),
    );
  }

  return (
    <div className="space-y-5">
      {/* Top KPI cards */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <Stat
          label="Total page views"
          value={summary.totalViews.toLocaleString("en-IN")}
          foot={`${summary.todayViews.toLocaleString("en-IN")} today · ${summary.last7DaysViews.toLocaleString("en-IN")} in 7 days`}
          tone="gold"
          onClick={() => setRange("all")}
        />
        <Stat
          label="Today visitors"
          value={summary.todayUnique.toLocaleString("en-IN")}
          foot={`${summary.todayViews.toLocaleString("en-IN")} page views today`}
          tone="gold"
          onClick={() => setRange("today")}
        />
        <Stat
          label="Unique visitors"
          value={summary.uniqueVisitors.toLocaleString("en-IN")}
          foot={`${summary.newVisitors.toLocaleString("en-IN")} new · ${summary.returningVisitors.toLocaleString("en-IN")} returning`}
          tone="ok"
          onClick={() => setVisitorType(visitorType === "returning" ? "all" : "returning")}
        />
        <Stat
          label="Sessions"
          value={summary.sessions.toLocaleString("en-IN")}
          foot={summary.sessions ? `${summary.avgPagesPerSession} pages per session` : "No sessions yet"}
        />
        <Stat
          label="Mobile traffic"
          value={`${summary.mobileShare}%`}
          foot={`${plural(summary.mobileCount, "mobile view")} · ${plural(summary.totalViews - summary.mobileCount, "desktop/tablet view")}`}
          onClick={() => setDevice(device === "mobile" ? "" : "mobile")}
        />
      </section>

      {/* 14-day traffic chart + Top pages */}
      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <section className="card p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="display text-lg">
              Website traffic <span className="text-muted">· 14 days</span>
            </h2>
            <p className="text-sm text-muted">
              Today <strong className="text-ink">{summary.todayViews.toLocaleString("en-IN")}</strong>{" "}
              <span className="text-faint">({plural(summary.todayUnique, "visitor")})</span>
            </p>
          </div>
          <VisitorDailyBars data={summary.daily} />
        </section>

        <section className="card p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="display text-lg">Top pages</h2>
            <span className="text-xs text-muted">{plural(summary.topPages.length, "page")}</span>
          </div>
          {summary.topPages.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No page views recorded yet.</p>
          ) : (
            <ul className="mt-4 space-y-3.5">
              {summary.topPages.slice(0, 6).map((p) => (
                <li key={p.label} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-mono text-xs text-ink">{p.label}</span>
                    <span className="shrink-0 text-xs text-muted">
                      <strong className="text-ink">{p.count.toLocaleString("en-IN")}</strong>{" "}
                      <span className="text-faint">({p.share}%)</span>
                    </span>
                  </div>
                  <Bar value={p.count} total={summary.topPages[0]?.count || 1} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Breakdown cards: Sources, Devices & Browsers, Locations */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg border border-gold/20 bg-gold-soft text-gold">
              <TrendingUp size={15} />
            </span>
            <div>
              <h3 className="display text-base leading-tight">Traffic sources</h3>
              <p className="text-xs text-muted">Where visitors came from</p>
            </div>
          </div>
          {summary.sources.length === 0 ? (
            <p className="mt-4 text-xs text-muted">No traffic source data yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {summary.sources.map((s) => (
                <li key={s.label} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-ink">{s.label}</span>
                    <span className="shrink-0 text-muted">
                      {s.count.toLocaleString("en-IN")} · {s.share}%
                    </span>
                  </div>
                  <Bar value={s.count} total={summary.totalViews || 1} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg border border-gold/20 bg-gold-soft text-gold">
              <Laptop size={15} />
            </span>
            <div>
              <h3 className="display text-base leading-tight">Devices &amp; browsers</h3>
              <p className="text-xs text-muted">Hardware and browser split</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {summary.devices.map((d) => (
              <button
                key={d.device}
                type="button"
                onClick={() => setDevice(device === d.device ? "" : d.device)}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  device === d.device
                    ? "border-gold/40 bg-gold-soft text-ink"
                    : "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]"
                }`}
              >
                <span className="flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-wide text-muted">
                  {deviceIcon(d.device)} {deviceLabel(d.device)}
                </span>
                <p className="display mt-1.5 text-lg leading-none">{d.share}%</p>
                <p className="mt-1 text-[0.68rem] text-faint">{d.count.toLocaleString("en-IN")}</p>
              </button>
            ))}
          </div>
          {summary.browsers.length > 0 && (
            <div className="mt-4 border-t hairline pt-3.5">
              <p className="mb-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-faint">Top browsers</p>
              <div className="flex flex-wrap gap-1.5">
                {summary.browsers.map((b) => (
                  <Pill key={b.label} tone="muted">
                    {b.label} · {b.share}%
                  </Pill>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="card p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg border border-gold/20 bg-gold-soft text-gold">
              <MapPin size={15} />
            </span>
            <div>
              <h3 className="display text-base leading-tight">Locations &amp; referrals</h3>
              <p className="text-xs text-muted">Cities and active referral links</p>
            </div>
          </div>
          {summary.locations.length === 0 ? (
            <p className="mt-4 text-xs text-muted">Location appears automatically when deployed on Vercel or behind geo headers.</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {summary.locations.slice(0, 5).map((loc) => (
                <li key={loc.label} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex min-w-0 items-center gap-1.5 truncate font-semibold text-ink">
                    <Globe size={12} className="shrink-0 text-muted" />
                    <span className="truncate">{loc.label}</span>
                  </span>
                  <span className="shrink-0 text-muted">
                    {loc.count.toLocaleString("en-IN")} ({loc.share}%)
                  </span>
                </li>
              ))}
            </ul>
          )}
          {summary.referralCodes.length > 0 && (
            <div className="mt-4 border-t hairline pt-3.5">
              <p className="mb-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-faint">Referral links visited</p>
              <div className="flex flex-wrap gap-1.5">
                {summary.referralCodes.map((r) => (
                  <Pill key={r.label} tone="gold">
                    {r.label} · {r.count}
                  </Pill>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Filter bar */}
      <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
        <Segmented
          label="Filter visitor timeframe"
          value={range}
          onChange={(v) => {
            setRange(v);
            setShownCount(50);
          }}
          options={[
            ["all", "All", ctx.visitors.length],
            ["today", "Today", todayCount],
            ["7d", "7 days", weekCount],
            ["30d", "30 days", monthCount],
          ]}
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            className="sm:!w-40"
            value={device}
            onChange={(e) => {
              setDevice(e.target.value as "" | VisitorDeviceType);
              setShownCount(50);
            }}
            aria-label="Filter by device"
          >
            <option value="">All devices</option>
            <option value="mobile">Mobile</option>
            <option value="desktop">Desktop</option>
            <option value="tablet">Tablet</option>
          </select>
          <select
            className="sm:!w-40"
            value={visitorType}
            onChange={(e) => {
              setVisitorType(e.target.value as VisitorTypeFilter);
              setShownCount(50);
            }}
            aria-label="Filter by visitor type"
          >
            <option value="all">All visitors</option>
            <option value="new">New only</option>
            <option value="returning">Returning only</option>
          </select>
          <SearchBox value={q} onChange={setQ} placeholder="Page, city, source or browser" />
          <ExportButton onClick={exportCsv} disabled={!rows.length} label="CSV" />
        </div>
      </div>

      {/* Visitor log table */}
      <div className="card overflow-hidden">
        {rows.length === 0 ? (
          <Empty>
            {q || device || visitorType !== "all" || range !== "all"
              ? "No visits match your current filters."
              : "No website visits recorded yet. Open the public site to see live traffic appear here."}
          </Empty>
        ) : (
          <>
            <table className="hidden w-full text-sm lg:table">
              <thead className="border-b hairline bg-white/[0.02] text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-3 font-semibold">Visitor</th>
                  <th className="px-5 py-3 font-semibold">Page</th>
                  <th className="px-5 py-3 font-semibold">Device &amp; Browser</th>
                  <th className="px-5 py-3 font-semibold">Source</th>
                  <th className="px-5 py-3 font-semibold">Visited</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleRows.map((v) => (
                  <VisitorTableRow key={v.id} v={v} />
                ))}
              </tbody>
            </table>

            <ul className="divide-y divide-line lg:hidden">
              {visibleRows.map((v) => (
                <li key={v.id} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-semibold text-ink">{v.path}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        #{shortVisitor(v.visitor_id)} · {formatLocation(v)}
                      </p>
                    </div>
                    <Pill tone={v.is_returning ? "gold" : "ok"}>{v.is_returning ? "Returning" : "New"}</Pill>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      {deviceIcon(v.device_type)} {v.browser || "Browser"} · {v.os || "OS"}
                    </span>
                    <span>{extractSourceLabel(v)}</span>
                    <span title={dateTime(v.created_at)}>{timeAgo(v.created_at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {rows.length > visibleRows.length && (
        <div className="text-center">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setShownCount((c) => c + 50)}
          >
            Show more ({rows.length - visibleRows.length} remaining)
          </button>
        </div>
      )}
    </div>
  );
}

function VisitorTableRow({ v }: { v: SiteVisitor }) {
  const source = extractSourceLabel(v);
  const location = formatLocation(v);
  return (
    <tr className="transition hover:bg-white/[0.03]">
      <td className="px-5 py-3.5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold text-ink">#{shortVisitor(v.visitor_id)}</span>
          <Pill tone={v.is_returning ? "gold" : "ok"}>{v.is_returning ? "Returning" : "New"}</Pill>
        </div>
        <p className="mt-1 text-xs text-muted">{location}</p>
      </td>
      <td className="px-5 py-3.5">
        <p className="font-mono text-xs font-semibold text-ink">{v.path}</p>
        {v.ref_code && (
          <span className="mt-1 inline-block rounded-md border border-gold/25 bg-gold-soft px-1.5 py-0.5 text-[0.65rem] font-semibold text-gold-ink">
            ref={v.ref_code}
          </span>
        )}
      </td>
      <td className="px-5 py-3.5">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
          <span className="text-muted">{deviceIcon(v.device_type)}</span>
          {v.browser || "Unknown"} · {v.os || "Unknown"}
        </p>
        <p className="mt-0.5 text-xs text-muted">
          {deviceLabel(v.device_type)}
          {v.screen_size ? ` · ${v.screen_size}` : ""}
        </p>
      </td>
      <td className="px-5 py-3.5">
        <Pill tone={source === "Direct" ? "muted" : "info"}>{source}</Pill>
        {v.utm_campaign && <p className="mt-1 text-[0.7rem] text-muted">{v.utm_campaign}</p>}
      </td>
      <td className="px-5 py-3.5 text-xs text-muted">
        <p className="text-ink-2">{timeAgo(v.created_at)}</p>
        <p className="mt-0.5 text-[0.7rem] text-faint">{dateTime(v.created_at)}</p>
      </td>
    </tr>
  );
}

function VisitorDailyBars({ data }: { data: VisitorDailyPoint[] }) {
  const max = Math.max(4, ...data.map((d) => d.views));
  const total = data.reduce((s, d) => s + d.views, 0);
  const fmt = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return (
    <figure className="mt-4">
      <div className="relative h-40">
        {[0.5, 1].map((t) => (
          <div key={t} className="absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${t * 100}%` }}>
            <span className="absolute -top-2.5 right-0 pl-1 text-[0.65rem] text-faint">{Math.round(max * t)}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex items-end gap-1.5 pr-6 sm:gap-2.5">
          {data.map((d) => (
            <div key={d.day} className="group relative flex h-full flex-1 items-end justify-center">
              <div
                className="w-full max-w-7 rounded-t-[4px] bg-gradient-to-t from-brand/70 to-brand transition group-hover:from-gold/70 group-hover:to-gold"
                style={{ height: d.views ? `${(d.views / max) * 100}%` : "2px", opacity: d.views ? 1 : 0.25 }}
              />
              <div className="pointer-events-none absolute bottom-full z-10 mb-2 hidden whitespace-nowrap rounded-lg border border-white/10 bg-surface px-2.5 py-1.5 text-xs text-ink shadow-lg group-hover:block">
                <strong>{d.views}</strong> views · {d.unique} unique on {fmt(d.day)}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex justify-between pr-6 text-[0.68rem] text-faint">
        <span>{data[0] && fmt(data[0].day)}</span>
        <span>{data.at(-1) && fmt(data.at(-1)!.day)}</span>
      </div>
      <figcaption className="sr-only">
        {total} page views in the last 14 days: {data.map((d) => `${fmt(d.day)} ${d.views}`).join(", ")}
      </figcaption>
    </figure>
  );
}
