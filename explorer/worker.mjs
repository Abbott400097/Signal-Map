import { files } from './.build/assets.mjs';
export default {
  async fetch(req) {
    const { pathname } = new URL(req.url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', {status:405, headers:{Allow:'GET, HEAD'}});
    const entry = Object.hasOwn(files, pathname) ? files[pathname] : undefined;
    if (!entry) return new Response('Not found', {status:404});
    return new Response(req.method === 'HEAD' ? null : entry[1], {
      headers:{'Content-Type':entry[0], 'X-Content-Type-Options':'nosniff',
        'Cache-Control':pathname==='/'?'no-cache':'public, max-age=300',
        'Content-Security-Policy':"default-src 'self'; script-src 'self'; connect-src 'self' https://calendar.unc.edu; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.basemaps.cartocdn.com; object-src 'none'; base-uri 'none'",
        'Referrer-Policy':'no-referrer'}
    });
  }
};
