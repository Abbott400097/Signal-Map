import { files } from './.build/assets.mjs';
const owner = 'https://hdmap.live';
const windowMs = 72 * 60 * 60 * 1000;
const out = (x, status = 200) => Response.json(x, { status, headers: { 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' } });
const long = (x,n=1000) => typeof x === 'string' ? x.slice(0,n) : null;
export default {
  async fetch(req) {
    const { pathname, searchParams } = new URL(req.url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', {status:405, headers:{Allow:'GET, HEAD'}});
    if (pathname === '/api/events') {
      const now = Date.now();
      const from = searchParams.has('from') ? Date.parse(searchParams.get('from')) : now;
      const to = searchParams.has('to') ? Date.parse(searchParams.get('to')) : from + windowMs;
      if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > windowMs + 1000 ||
          from < now - 10 * 60_000 || from > now + 10 * 60_000) return out({error:'Invalid time window'},400);
      const url = new URL('/api/events', owner);
      url.search = new URLSearchParams({from:new Date(from).toISOString(),to:new Date(to).toISOString()});
      try {
        const reply = await fetch(url.href, {headers:{Accept:'application/json'},redirect:'error'});
        if (!reply.ok) { console.error('Campus upstream HTTP', reply.status); return out({error:'Campus event feed unavailable'},503); }
        const {items} = await reply.json();
        if (!Array.isArray(items)) return out({error:'Campus event feed unavailable'},503);
        const rows = items.filter(e => e && e.status !== 'CANCELLED' && typeof e.id === 'string' &&
          typeof e.title === 'string' && Number.isFinite(Date.parse(e.startTime))).slice(0,500)
          .map(e => ({
            id:long(e.id,250), title:long(e.title,350), startTime:e.startTime,
            endTime:Number.isFinite(Date.parse(e.endTime)) ? e.endTime : null,
            buildingId:long(e.buildingId,250), locationText:long(e.locationText,500),
            organizer:long(e.organizer,300), category:long(e.category,300),
            description:long(e.description,5000), isCLE:e.isCLE===true
          }));
        return out({items:rows, checkedAt:new Date().toISOString()});
      } catch (err) {
        console.error('Campus upstream fetch failed', err.name, err.message);
        return out({error:'Campus event feed unavailable'},503);
      }
    }
    const entry = Object.hasOwn(files, pathname) ? files[pathname] : undefined;
    if (!entry) return new Response('Not found', {status:404});
    return new Response(req.method === 'HEAD' ? null : entry[1], {
      headers:{'Content-Type':entry[0], 'X-Content-Type-Options':'nosniff',
        'Cache-Control':pathname==='/'?'no-cache':'public, max-age=300',
        'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.basemaps.cartocdn.com; object-src 'none'; base-uri 'none'",
        'Referrer-Policy':'no-referrer'}
    });
  }
};
