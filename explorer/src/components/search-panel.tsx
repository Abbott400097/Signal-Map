"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import type { BuildingSummary } from "@/lib/types";
import { indexBuildings } from "@/lib/building-search";

type Props = {
  buildings: BuildingSummary[];
  onSelect: (building: BuildingSummary) => void;
};

export function SearchPanel({ buildings, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState(0);
  const search = useMemo(() => indexBuildings(buildings), [buildings]);
  const results = useMemo(() => search(query), [search, query]);
  const dismiss = () => {
    setOpen(false);
    setQuery("");
    setActive(0);
    requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    if (open) document.getElementById("place-" + active)?.scrollIntoView({ block: "nearest" });
  }, [open, active, results]);

  const handleSelect = (building: BuildingSummary) => {
    onSelect(building);
    setQuery("");
    setActive(0);
    setOpen(false);
  };

  // Close on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActive(0);
        setQuery("");
      }
    };
    if (open) document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  // Focus input when opened
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  return (
    <div className="search-container" ref={panelRef}>
      {!open ? (
        <button
          type="button"
          ref={triggerRef}
          className="search-trigger"
          onClick={() => setOpen(true)}
          aria-label="Search buildings"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          Find a building
        </button>
      ) : (
        <div className="search-dropdown">
          <div className="search-input-row">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ opacity: 0.4, flexShrink: 0 }}
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              className="search-input"
              role="combobox"
              aria-label="Search campus buildings"
              aria-autocomplete="list"
              aria-expanded={results.length > 0}
              aria-controls={results.length ? "building-options" : undefined}
              aria-activedescendant={results[active] ? "place-" + active : undefined}
              placeholder="Name or alias, e.g. FPG"
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Escape") {
                  e.stopPropagation();
                  dismiss();
                  return;
                }
                if (!results.length) return;
                if (e.key === "Enter" && results[active]) handleSelect(results[active].building);
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive(
                    (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length,
                  );
                }
              }}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
            />
            <button type="button" className="overlay-close" aria-label="Close search" onClick={dismiss}>
              &times;
            </button>
          </div>

          {results.length > 0 && (
            <div
              id="building-options"
              className="search-results"
              role="listbox"
              aria-label="Building results"
            >
              {results.map((r, i) => (
                <button
                  key={r.building.id}
                  role="option"
                  aria-selected={i === active}
                  id={"place-" + i}
                  tabIndex={-1}
                  type="button"
                  className="search-result-item"
                  onClick={() => handleSelect(r.building)}
                >
                  <div className="search-result-name">{r.building.name}</div>
                  {(r.suggestion || r.via !== r.building.name) && (
                    <div className="search-match">
                      {r.suggestion ? "Closest spelling" : "Alias"}: {r.via}
                    </div>
                  )}
                  <div className="search-result-meta">
                    <span className="badge badge-campus" style={{ fontSize: 10, padding: "1px 6px" }}>
                      {r.building.campus === "NORTH"
                        ? "North"
                        : r.building.campus === "SOUTH"
                          ? "South"
                          : "Campus"}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {query.trim().length >= 1 && results.length === 0 && (
            <div className="search-empty" role="status">
              No match. Try a building name or abbreviation.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
