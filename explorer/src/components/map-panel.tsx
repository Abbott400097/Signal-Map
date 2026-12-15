"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BuildingSummary } from "@/lib/types";
import { SearchPanel } from "./search-panel";
import { CampusMap } from "./campus-map";
import {
  campusDay,
  campusTime,
  live,
  schedule,
  filterAgenda,
  type CampusEvent,
  type WindowKey,
} from "@/lib/agenda";

const windows = [
  ["all", "Next 72h"],
  ["now", "Live now"],
  ["today", "Today"],
] as const;
const REFRESH_MS = 5 * 60 * 1000;
const FIRST_RETRY_MS = 60 * 1000;
type Feed = {
  status: "loading" | "failed" | "ready";
  items: CampusEvent[];
  now: number;
  checkedAt?: number;
  refreshFailed?: boolean;
};
export function MapPanel({ initialBuildings: buildings }: { initialBuildings: BuildingSummary[] }) {
  const [feed, setFeed] = useState<Feed>({ status: "loading", items: [], now: 0 });
  const [revision, reload] = useState(0);
  const [scope, setScope] = useState<WindowKey>("all");
  const [credit, setCredit] = useState(false);
  const [selected, pick] = useState<BuildingSummary | null>(null);
  const [detail, show] = useState<CampusEvent | null>(null);
  const [collapsed, collapse] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const previous = useRef<string | null>(null);
  const listOffset = useRef(0);
  const lookup = useMemo(() => new Map(buildings.map((b) => [b.id, b])), [buildings]);
  useEffect(() => {
    let pending: AbortController | undefined;
    let next: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    let attemptedAt = 0;
    let retryMs = FIRST_RETRY_MS;

    async function refresh() {
      if (disposed || pending || document.visibilityState !== "visible") return;
      clearTimeout(next);
      const controller = new AbortController();
      pending = controller;
      attemptedAt = Date.now();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const params = new URLSearchParams({
        from: new Date(attemptedAt).toISOString(),
        to: new Date(attemptedAt + 72 * 3600000).toISOString(),
      });
      let delay = REFRESH_MS;
      try {
        const response = await fetch("/api/events?" + params, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw Error("Feed unavailable");
        const payload = await response.json();
        if (!Array.isArray(payload.items)) throw Error("Expected events");
        if (!disposed) {
          const checkedAt = Date.now();
          setFeed({ status: "ready", items: payload.items, now: checkedAt, checkedAt });
        }
        retryMs = FIRST_RETRY_MS;
      } catch {
        if (!disposed) setFeed((f) => ({
          ...f,
          status: f.status === "ready" ? "ready" : "failed",
          now: Date.now(),
          refreshFailed: true,
        }));
        delay = retryMs;
        retryMs = Math.min(retryMs * 2, REFRESH_MS);
      } finally {
        clearTimeout(timeout);
        pending = undefined;
        if (!disposed) next = setTimeout(refresh, delay);
      }
    }

    function resume() {
      if (document.visibilityState === "visible" && Date.now() - attemptedAt >= REFRESH_MS)
        void refresh();
    }
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    void refresh();
    return () => {
      disposed = true;
      clearTimeout(next);
      pending?.abort();
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [revision]);
  useEffect(() => {
    const timer = setInterval(() => setFeed((f) => ({ ...f, now: Date.now() })), 60000);
    return () => clearInterval(timer);
  }, []);
  const visible = useMemo(
    () => filterAgenda(feed.items, feed.now, scope, credit),
    [feed, scope, credit],
  );
  const rows = selected ? visible.filter((e) => e.buildingId === selected.id) : visible;
  const focusTitle = () =>
    requestAnimationFrame(() => {
      if (results.current) results.current.scrollTop = 0;
      title.current?.focus({ preventScroll: true });
    });
  const choose = useCallback((building: BuildingSummary) => {
    previous.current = null;
    listOffset.current = 0;
    pick(building);
    show(null);
    collapse(false);
    focusTitle();
  }, []);
  function openEvent(e: CampusEvent) {
    previous.current = e.id;
    listOffset.current = results.current?.scrollTop ?? 0;
    show(e);
    focusTitle();
  }
  const goBack = useCallback(() => {
    if (detail) {
      show(null);
      requestAnimationFrame(() => {
        if (results.current) results.current.scrollTop = listOffset.current;
        const target = document.getElementById("event-" + previous.current);
        (target ?? title.current)?.focus({ preventScroll: true });
      });
    } else {
      pick(null);
      focusTitle();
    }
  }, [detail]);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (detail || selected)) {
        collapse(false);
        goBack();
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [detail, selected, goBack]);
  const locationOf = (e: CampusEvent) => lookup.get(e.buildingId ?? "");
  const active = detail ? (locationOf(detail) ?? null) : selected;
  const filtered = scope !== "all" || credit;
  const clear = () => {
    setScope("all");
    setCredit(false);
  };
  const changeFilter = () => {
    collapse(false);
    if (results.current) results.current.scrollTop = 0;
  };
  const count = rows.length + " event" + (rows.length === 1 ? "" : "s");
  const sectionTitle = detail?.title ?? selected?.name ?? "Campus events";
  return (
    <main className={"explorer" + (collapsed ? " map-first" : "")}>
      <header className="mast">
        <h1>
          <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
            <path stroke="currentColor" strokeWidth="4" d="M4 13v8M12 5v22M20 9v14M28 12v8" />
          </svg>
          SignalMap
        </h1>
        <span className="school">UNC Chapel Hill</span>
        <SearchPanel buildings={buildings} onSelect={choose} />
      </header>
      <CampusMap
        buildings={buildings}
        events={visible}
        now={feed.now}
        selected={active}
        onPick={choose}
      />
      <section className="schedule" aria-label="Event explorer">
        <button
          className="sheet-toggle"
          aria-expanded={!collapsed}
          aria-controls="agenda"
          onClick={() => collapse(!collapsed)}
        >
          {collapsed ? "Show events" : "Expand map"}{" "}
          <span aria-hidden="true">
            <i className={"chevron " + (collapsed ? "up" : "down")} />
          </span>
        </button>
        <div id="agenda">
          <div className="schedule-head">
            {detail || selected ? (
              <button className="back" onClick={goBack}>
                <span aria-hidden="true" className="chevron prev" />{" "}
                {detail && selected ? selected.name : "All events"}
              </button>
            ) : (
              <div className="kicker">
                {feed.now ? campusDay(feed.now) : "Chapel Hill"} · Eastern time
              </div>
            )}
            <h2 tabIndex={-1} ref={title}>
              {sectionTitle}
            </h2>
            {!detail && (
              <div className="filters" role="group" aria-label="Event filters">
                {windows.map(([key, label]) => (
                  <button
                    key={key}
                    aria-pressed={key === scope}
                    onClick={() => {
                      setScope(key);
                      changeFilter();
                    }}
                  >
                    {label}
                  </button>
                ))}
                <button
                  className="cle"
                  aria-pressed={credit}
                  aria-label="CLE"
                  title="Campus Life Experience credit"
                  onClick={() => {
                    setCredit(!credit);
                    changeFilter();
                  }}
                >
                  CLE
                </button>
              </div>
            )}
          </div>
          <div className="agenda-scroll" ref={results}>
            {detail ? (
              <article className="detail">
                <p className="when">{schedule(detail.startTime, detail.endTime)} ET</p>
                <p className="venue">{detail.locationText || active?.name || "Location not listed"}</p>
                {(detail.category || detail.isCLE) && (
                  <p className="category">
                    {[detail.category, detail.isCLE ? "CLE credit" : ""].filter(Boolean).join(" · ")}
                  </p>
                )}
                {detail.description && <p className="description">{detail.description}</p>}
                {detail.organizer && <p className="organizer">Hosted by {detail.organizer}</p>}
                {active ? (
                  <button type="button" className="venue-link" onClick={() => choose(active)}>
                    Schedule at {active.name}
                    <span aria-hidden="true" className="chevron" />
                  </button>
                ) : (
                  <p className="muted">No campus pin for this event</p>
                )}
              </article>
            ) : feed.status === "failed" ? (
              <div className="notice" role="alert">
                <strong>Couldn’t load the schedule.</strong>
                <button onClick={() => reload((r) => r + 1)}>Try again</button>
              </div>
            ) : feed.status === "loading" ? (
              <div role="status" className="notice">
                Loading campus events…
              </div>
            ) : (
              <>
                <div className="totals">
                  <span role="status">
                    {count}
                    {selected ? " here" : ""}
                  </span>
                  {filtered && <button onClick={clear}>Clear filters</button>}
                </div>
                {!rows.length && (
                  <div className="notice">
                    <strong>
                      {filtered
                        ? "No events match these filters."
                        : "No events listed for the next 72 hours."}
                    </strong>
                    {selected && <button onClick={goBack}>Browse campus</button>}
                  </div>
                )}
                {rows.map((e, i) => {
                  const tag = live(e, feed.now) ? "Live now" : campusDay(e.startTime);
                  const prior = rows[i - 1];
                  const newGroup =
                    !prior || tag !== (live(prior, feed.now) ? "Live now" : campusDay(prior.startTime));
                  return (
                    <div key={e.id}>
                      {newGroup && <h3 className="group-label">{tag}</h3>}
                      <button id={"event-" + e.id} className="event-row" onClick={() => openEvent(e)}>
                        <span className="time">
                          {live(e, feed.now) ? <b>LIVE</b> : campusTime(e.startTime)}
                        </span>
                        <span>
                          <strong>{e.title}</strong>
                          <small>
                            {locationOf(e)?.name ?? e.locationText ?? "Location not listed"}
                            {e.isCLE ? " · CLE" : ""}
                          </small>
                        </span>
                        <span aria-hidden="true">›</span>
                      </button>
                    </div>
                  );
                })}
              </>
            )}
          </div>
          <div className="feed-check">
            {feed.checkedAt ? (
              <>
                <span>Feed checked {campusTime(new Date(feed.checkedAt).toISOString())} ET · <a href="https://hdmap.live/" target="_blank" rel="noreferrer">Data source</a></span>
                {feed.refreshFailed && <span role="status"> · Showing the last available schedule</span>}
                <button type="button" onClick={() => reload((r) => r + 1)}>Refresh</button>
              </>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}
