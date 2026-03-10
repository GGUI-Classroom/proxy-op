# PROXY//CORE

A general-purpose HTTP proxy with a gaming-aesthetic UI, deployable on Vercel.

## Features
- Forward any HTTP/HTTPS request through the proxy
- Set custom request headers
- POST/PUT/PATCH body support
- Request log with status, timing, method
- Gaming HUD-style UI (swap in your own `main.css` anytime)

## Project Structure
```
proxy-app/
├── api/
│   └── proxy.js        ← Vercel serverless function (the proxy engine)
├── public/
│   └── index.html      ← Gaming UI
├── vercel.json         ← Routing config
└── package.json
```

## Deploy to Vercel

### Option A — Vercel CLI
```bash
npm i -g vercel
vercel
```

### Option B — GitHub + Vercel Dashboard
1. Push this folder to a GitHub repo
2. Go to https://vercel.com/new
3. Import the repo — Vercel auto-detects the config
4. Deploy ✓

## How to Use

1. Open your deployed URL
2. Select HTTP method (GET, POST, etc.)
3. Paste the target URL
4. Add headers or a body if needed
5. Click **EXECUTE**
6. Response and log appear below

## How the Proxy Works

The UI sends requests to `/api/proxy` with:
- `X-Proxy-Target` header → the URL to forward to
- Any custom headers you added
- Your request body (for POST/PUT/PATCH)

The serverless function strips internal headers, forwards the request to the target, and streams the response back.

## Swapping in Your Own CSS

Replace or extend the `<style>` block in `public/index.html` with your `main.css`.  
All design tokens are CSS variables in `:root` — easy to retheme.

## Environment Variables (optional)

| Variable | Purpose |
|---|---|
| `PROXY_ALLOWED_ORIGINS` | Restrict which origins can use the proxy *(not yet implemented — add as needed)* |
