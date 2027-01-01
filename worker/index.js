// Counts what happens on the site, as plain daily totals: no names, addresses, cookies or games are kept.
// Everything else is a file, which Cloudflare serves without running this.
const SITE = 'https://aboudirazzo.uk';
// The only things that can be counted, with how they read on the totals page.
const NAMES = {
  'review': 'Chess games reviewed',
  'positions': 'Positions analysed',
  'reviewer': 'People who reviewed a game',
  'open': 'Times Retrospect was opened',
  'visit': 'Visits to the front page',
  'to-retrospect': 'Clicks through to Retrospect',
  'to-github': 'Clicks through to GitHub',
  'to-linkedin': 'Clicks through to LinkedIn',
};
const SENT = Object.keys(NAMES).filter(n => n !== 'positions'); // that one comes along with a review
const ROBOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|curl|wget|python/i;
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' };
const reply = (status, body = null, more) => new Response(body, { status, headers: { ...HEADERS, ...more } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/api/count') return await count(request, env);
      if (url.pathname === '/stats') return await stats(url, env);
    } catch (e) { console.error(e); return reply(500); }
    return env.ASSETS.fetch(request); // the usual "not found"
  },
};

async function count(request, env) {
  if (request.method !== 'POST') return reply(405, null, { Allow: 'POST' });
  if (request.headers.get('Origin') !== SITE || ROBOT.test(request.headers.get('User-Agent') || 'bot')) return reply(403);
  if (!(+request.headers.get('Content-Length') <= 100)) return reply(413);
  // The address is only used here, to stop one visitor adding hundreds. It is not stored.
  if (!(await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || '' })).success) return reply(429);
  let sent; try { sent = JSON.parse((await request.text()).slice(0, 100)); } catch { return reply(400); }
  if (!SENT.includes(sent?.name)) return reply(400);
  const add = [[sent.name, 1]];
  if (sent.name === 'review' && Number.isInteger(sent.positions) && sent.positions > 0) add.push(['positions', Math.min(sent.positions, 600)]);
  const day = new Date().toISOString().slice(0, 10);
  await env.DB.batch(add.map(([name, n]) => env.DB.prepare('INSERT INTO counts (day, name, n) VALUES (?1, ?2, ?3) ON CONFLICT (day, name) DO UPDATE SET n = n + ?3').bind(day, name, n)));
  return reply(204);
}

async function same(a, b) {
  const [x, y] = await Promise.all([a, b].map(s => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
  return crypto.subtle.timingSafeEqual(x, y);
}
// The totals, for whoever has the link with the key in it.
async function stats(url, env) {
  if (!env.STATS_KEY || !(await same(url.searchParams.get('key') || '', env.STATS_KEY))) return reply(404);
  const month = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10);
  const { results } = await env.DB.prepare('SELECT name, SUM(n) AS total, SUM(CASE WHEN day >= ?1 THEN n ELSE 0 END) AS recent, MIN(day) AS since FROM counts GROUP BY name').bind(month).all();
  const by = Object.fromEntries(results.map(r => [r.name, r])), since = results.map(r => r.since).sort()[0], num = n => (n || 0).toLocaleString('en-GB');
  const rows = Object.entries(NAMES).map(([name, words]) => `<tr><th scope="row">${words}<td>${num(by[name]?.total)}<td>${num(by[name]?.recent)}`).join('');
  return reply(200, `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Totals</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>@font-face{font-family:Bricolage;src:url(/font.woff2) format("woff2");font-weight:200 800}body{max-width:640px;margin:0 auto;padding:32px 20px;background:#f6f5f1;color:#1b1d22;font:17px/1.4 Bricolage,system-ui,sans-serif}h1{font-size:40px;letter-spacing:-.03em;margin:0}p{color:#565a63}table{width:100%;border-collapse:collapse}th,td{padding:12px 0;border-bottom:1px solid #d9d7cf;text-align:right;font-variant-numeric:tabular-nums}th:first-child{text-align:left;font-weight:500}thead th{color:#565a63;font-weight:500;font-size:15px}td:nth-child(2){font-weight:700}</style>
<h1>Totals</h1><p>${since ? `Counted since ${new Date(since).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}.` : 'Nothing counted yet.'}</p>
<table><thead><tr><th scope="col">What<th scope="col">All time<th scope="col">Last 30 days<tbody>${rows}</table>
<p>“People” counts browsers, so one person on two devices counts twice.</p></html>`, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'" });
}
