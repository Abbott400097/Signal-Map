"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as Leaflet, LayerGroup, Path } from "leaflet";
import type { BuildingSummary as Building } from "@/lib/types";
import type { CampusEvent } from "@/lib/agenda";
import { live } from "@/lib/agenda";

const center: [number, number] = [35.9108, -79.0472];
type Props = {
  buildings: Building[];
  events: CampusEvent[];
  now: number;
  selected: Building | null;
  onPick: (b: Building) => void;
};

export function CampusMap({ buildings, events, now, selected, onPick }: Props) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet | null>(null);
  const pins = useRef<LayerGroup | null>(null);
  const footprints = useRef(new Map<string, Path[]>());
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let gone = false;
    const observer = new ResizeObserver(() => map.current?.invalidateSize({ pan: false }));
    import("leaflet")
      .then(async (L) => {
        if (gone || !node.current) return;
        const m = L.map(node.current, { center, zoom: 16, zoomControl: false });
        map.current = m;
        observer.observe(node.current);
        L.control.zoom({ position: "bottomright" }).addTo(m);
        const tiles = L.tileLayer(
          "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
          {
            attribution:
              '© <a href="https://www.openstreetmap.org/copyright">OSM</a> © <a href="https://carto.com/">CARTO</a>',
            maxZoom: 19,
          },
        ).addTo(m);
        let available = false;
        tiles.on("tileerror", () => {
          if (!gone && !available) setNotice("Base map unavailable · Event pins still work");
        });
        tiles.on("tileload", () => {
          available = true;
          if (!gone) setNotice("");
        });
        pins.current = L.layerGroup().addTo(m);
        setReady(true);
        try {
          const response = await fetch("/buildings.geojson");
          if (!response.ok) return;
          const geo = await response.json();
          if (gone) return;
          const byName = new Map<string, Building[]>();
          for (const b of buildings)
            for (const label of new Set([b.name, ...b.aliases])) {
              const key = label.toLowerCase();
              byName.set(key, [...(byName.get(key) ?? []), b]);
            }
          L.geoJSON(geo, {
            style: { fillColor: "#538590", fillOpacity: 0.1, color: "#739497", weight: 0.7 },
            onEachFeature: (f, layer) => {
              const name = f.properties.n;
              if (!name) return;
              const title = document.createElement("span");
              title.textContent = name;
              layer.bindTooltip(title);
              const candidates = byName.get(name.toLowerCase());
              if (candidates?.length === 1) {
                const b = candidates[0];
                footprints.current.set(b.id, [...(footprints.current.get(b.id) ?? []), layer as Path]);
                layer.on("click", () => onPick(b));
              }
            },
          }).addTo(m);
          setLoaded(true);
        } catch {
          /* DB-backed event pins remain usable without footprint outlines. */
        }
      })
      .catch(() => {
        if (!gone) setNotice("Map unavailable · Browse the event list instead");
      });
    return () => {
      gone = true;
      observer.disconnect();
      map.current?.remove();
      map.current = null;
      pins.current = null;
      footprints.current.clear();
    };
  }, [buildings, onPick]);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    import("leaflet").then((L) => {
      const layer = pins.current;
      if (cancelled || !layer) return;
      layer.clearLayers();
      const groups = new Map<string, CampusEvent[]>();
      for (const e of events)
        if (e.buildingId) {
          const group = groups.get(e.buildingId) ?? [];
          group.push(e);
          groups.set(e.buildingId, group);
        }
      for (const b of buildings) {
        const list = groups.get(b.id) ?? [];
        const active = b.id === selected?.id;
        const running = list.some((e) => live(e, now));
        const tint = running ? "#ac3620" : "#166182";
        for (const outline of footprints.current.get(b.id) ?? []) {
          const heat = running
            ? 0.65
            : list.length
              ? Date.parse(list[0].startTime) - now < 10800000
                ? 0.48
                : 0.28
              : 0.1;
          outline.setStyle({
            fillColor: list.length ? tint : "#538590",
            fillOpacity: heat,
            color: active ? "#142d3a" : list.length ? tint : "#739497",
            weight: active ? 3 : list.length ? 1.7 : 0.7,
          });
        }
        if (!list.length && !active) continue;
        const label = b.name + " · " + list.length + (list.length === 1 ? " event" : " events");
        const icon = L.divIcon({
          className: "pin" + (running ? " live" : "") + (active ? " picked" : ""),
          iconSize: [34, 34],
          html: String(list.length),
        });
        const marker = L.marker([b.lat, b.lng], {
          icon,
          title: label,
          alt: label,
          zIndexOffset: active ? 1000 : 0,
        }).addTo(layer);
        marker.getElement()?.setAttribute("aria-label", label);
        const hint = document.createElement("span");
        hint.textContent = label;
        if (active) hint.textContent = b.name;
        marker.bindTooltip(hint, { direction: "top", offset: [0, -15], permanent: active });
        marker.on("click", () => onPick(b));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ready, loaded, buildings, events, now, selected, onPick]);

  // A clock update must not interrupt someone panning the map.
  const venueIds = JSON.stringify([...new Set(events.map((e) => e.buildingId).filter(Boolean))].sort());

  useEffect(() => {
    if (!ready) return;
    const m = map.current;
    if (!m) return;
    if (selected) m.setView([selected.lat, selected.lng], 17, { animate: false });
    else {
      const ids = new Set<string>(JSON.parse(venueIds));
      const points = buildings
        .filter((b) => ids.has(b.id))
        .map((b) => [b.lat, b.lng] as [number, number]);
      if (points.length) m.fitBounds(points, { maxZoom: 16, padding: [50, 55], animate: false });
      else m.setView(center, 16, { animate: false });
    }
  }, [ready, selected, venueIds, buildings]);
  return (
    <section className="campus-map" aria-label="Campus event map">
      <div ref={node} className="map-canvas" />
      {notice && (
        <div className="map-note" role="status">
          {notice}
        </div>
      )}
      <div className="map-key">
        <i />
        Live <i />
        Upcoming
      </div>
    </section>
  );
}
