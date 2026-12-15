import type { CampusEvent } from './agenda';
import type { BuildingSummary } from './types';
export const calendarHome = 'https://calendar.unc.edu/';
const clean = (s: unknown, limit = 500) => typeof s === 'string' ? s.trim().slice(0, limit) : '';
const key = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const urlFor = (v: unknown) => {
  try {
    const u = new URL(clean(v, 1000), calendarHome);
    return u.origin === new URL(calendarHome).origin && u.pathname.startsWith('/event/') ? u.href : null;
  } catch { return null; }
};

export function parseCalendar(payload: any, buildings: BuildingSummary[]): CampusEvent[] {
  if (!Array.isArray(payload?.events)) throw new Error('Unexpected calendar response');
  const aliases = new Map<string, Set<string>>();
  for (const b of buildings) for (const name of [b.name, ...b.aliases]) {
    const k = key(name);
    if (!k) continue;
    if (!aliases.has(k)) aliases.set(k, new Set());
    aliases.get(k)!.add(b.id);
  }
  const out = new Map<string, CampusEvent>();
  for (const wrapper of payload.events) {
    const e = wrapper?.event;
    if (!e || !clean(e.title) || e.canceled === true || e.cancelled === true || e.status === 'canceled' || e.status === 'cancelled') continue;
    const venue = clean(e.location_name), room = clean(e.room), match = aliases.get(key(venue));
    const description = clean(e.description_text, 5000);
    const filterLabels = Array.isArray(e.filters?.event_types) ? e.filters.event_types.map((x: any) => clean(x?.name)) : [];
    const isCLE = filterLabels.some((s: string) => /^campus life experience$/i.test(s)) ||
      /\bcampus life experience\b|\b(?:receive|earn|for) CLE credit\b/i.test(description);
    if (!Array.isArray(e.event_instances)) continue;
    for (const entry of e.event_instances) {
      const i = entry?.event_instance;
      if (!i || !i.id || !Number.isFinite(Date.parse(i.start)) || i.canceled === true || i.cancelled === true) continue;
      const id = 'unc-' + i.id;
      out.set(id, {
        id, title: clean(e.title), startTime: i.start, endTime: Number.isFinite(Date.parse(i.end)) ? i.end : null,
        buildingId: match?.size === 1 ? [...match][0] : null,
        locationText: [venue, room].filter(Boolean).join(' · ') || null,
        category: filterLabels.filter(Boolean).join(', ') || null,
        description: description || null, organizer: null, isCLE, sourceUrl: urlFor(e.localist_url)
      });
    }
  }
  return [...out.values()];
}
export async function readCalendar(buildings: BuildingSummary[], signal: AbortSignal) {
  const combined = new Map<string, CampusEvent>();
  for (let page=1; page<=5; page++) {
    const url = new URL('api/2/events', calendarHome);
    url.search = new URLSearchParams({days:'4', pp:'100', page:String(page)}).toString();
    const response = await fetch(url, { signal, cache:'no-store', credentials:'omit' });
    if (!response.ok) throw new Error('UNC calendar unavailable');
    const payload = await response.json();
    for (const event of parseCalendar(payload, buildings)) combined.set(event.id, event);
    if (!Number.isFinite(Number(payload.page?.total)) || page >= Number(payload.page.total)) break;
  }
  return [...combined.values()];
}
