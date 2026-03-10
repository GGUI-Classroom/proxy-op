// api/proxy.js — Vercel Serverless Proxy
// Usage:
//   /https://example.com   → proxies that URL
//   /some search query     → searches DuckDuckGo

export const config = {
  api: {
    bodyParser: false,
    responseLimit: false,
  },
};

function isUrl(str) {
  try {
    const u = new URL(str);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  const raw = (req.query.path || '').toString();

  const urlObj = new URL(req.url, 'http://localhost');
  urlObj.searchParams.delete('path');
  const extraQs = urlObj.searchParams.toString();
  const fullRaw = extraQs ? `${raw}?${extraQs}` : raw;

  if (!fullRaw) {
    res.status(400).send('No URL or search query provided. Usage: /https://example.com or /search terms');
    return;
  }

  let targetUrl;
  if (isUrl(fullRaw)) {
    targetUrl = fullRaw;
  } else if (isUrl('https://' + fullRaw)) {
    targetUrl = 'https://' + fullRaw;
  } else {
    targetUrl = 'https://duckduckgo.com/?q=' + encodeURIComponent(fullRaw) + '&ia=web';
  }

  const skipHeaders = new Set([
    'host', 'x-forwarded-for', 'x-real-ip', 'x-vercel-id',
    'x-vercel-deployment-url', 'x-vercel-forwarded-for',
    'connection', 'transfer-encoding', 'accept-encoding',
  ]);

  const forwardHeaders = { host: new URL(targetUrl).host };
  for (const [k, v] of Object.entries(req.headers)) {
    if (!skipHeaders.has(k.toLowerCase())) forwardHeaders[k] = v;
  }
  // Force uncompressed so we can rewrite HTML without having to decompress
  forwardHeaders['accept-encoding'] = 'identity';

  let body;
  if (!['GET', 'HEAD'].includes(req.method)) {
    body = await new Promise((resolve, reject) => {
      const chunks = [];
      req.on('data', c => chunks.push(c));
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  }

  let upstream;
  try {
    upstream = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body: body?.length ? body : undefined,
      redirect: 'follow',
    });
  } catch (err) {
    res.status(502).send(`Proxy error: could not reach ${targetUrl}\n${err.message}`);
    return;
  }

  const skipRes = new Set([
    'transfer-encoding', 'connection', 'keep-alive',
    'content-encoding',
    'content-security-policy',
    'x-frame-options',
  ]);

  for (const [k, v] of upstream.headers.entries()) {
    if (skipRes.has(k.toLowerCase())) continue;
    if (k.toLowerCase() === 'location') {
      try {
        const absolute = new URL(v, targetUrl).href;
        res.setHeader('location', '/' + absolute);
        continue;
      } catch { /* leave as-is */ }
    }
    try { res.setHeader(k, v); } catch { /* skip invalid */ }
  }

  const ct = upstream.headers.get('content-type') || '';
  const buf = Buffer.from(await upstream.arrayBuffer());

  if (ct.includes('text/html')) {
    let html = buf.toString('utf-8');

    const baseTag = `<base href="${targetUrl}">`;
    html = html.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`);

    html = html.replace(/(href|src|action)="(https?:\/\/[^"]+)"/gi, (_, attr, url) => {
      return `${attr}="/${url}"`;
    });

    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.status(upstream.status).send(html);
  } else {
    res.status(upstream.status).end(buf);
  }
}
