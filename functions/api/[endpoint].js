import cuaca from '../../api/cuaca.js';
import environmentMonitor from '../../api/environment-monitor.js';
import gempa from '../../api/gempa.js';
import globeSatellite from '../../api/globe-satellite.js';
import hotspot from '../../api/hotspot.js';
import marketFx from '../../api/market-fx.js';
import newsletterProvider from '../../api/newsletter-provider.js';
import newsroomAi from '../../api/newsroom-ai.js';
import sipongi from '../../api/sipongi.js';
import social from '../../api/social.js';
import trends from '../../api/trends.js';
import wire from '../../api/wire.js';

const handlers = new Map([
  ['cuaca', cuaca],
  ['environment-monitor', environmentMonitor],
  ['gempa', gempa],
  ['globe-satellite', globeSatellite],
  ['hotspot', hotspot],
  ['market-fx', marketFx],
  ['newsletter-provider', newsletterProvider],
  ['newsroom-ai', newsroomAi],
  ['sipongi', sipongi],
  ['social', social],
  ['trends', trends],
  ['wire', wire],
]);

function error(status, message) {
  return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function onRequest({ request, params, env }) {
  const handler = handlers.get(params.endpoint);
  if (!handler) return error(404, 'Unknown endpoint');

  const acceptsPost = ['newsletter-provider', 'newsroom-ai'].includes(params.endpoint);
  if (request.method !== 'GET' && !(acceptsPost && request.method === 'POST')) {
    return error(405, 'Method not allowed');
  }

  let body;
  if (request.method === 'POST' && request.body) {
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    body = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 65536) {
        await reader.cancel();
        return error(413, 'Request body too large');
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
  }

  const headers = new Headers();
  let status = 200;
  let response;
  const res = {
    setHeader(key, value) { headers.set(key, value); },
    status(code) { status = code; return this; },
    send(value) { response = new Response(value, { status, headers }); },
  };
  const search = new URL(request.url).searchParams;
  const query = Object.create(null);
  for (const key of new Set(search.keys())) {
    const values = search.getAll(key);
    query[key] = values.length === 1 ? values[0] : values;
  }
  try {
    const hostname = new URL(request.url).hostname;
    const isDev = (hostname === 'faktavia-preview.pages.dev' || hostname.endsWith('.faktavia-preview.pages.dev'))
      && env.PUBLIC_NEWSROOM_URL === 'https://orxufhuidjlxuimrujns.supabase.co';
    const runtimeEnv = { ...env, VERCEL_ENV: isDev ? 'preview' : 'production' };
    await handler({ runtimeEnv, method: request.method, headers: Object.fromEntries(request.headers), query, body }, res);
    return response ?? error(500, 'Missing API response');
  } catch {
    return error(500, 'API unavailable');
  }
}
