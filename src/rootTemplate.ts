/**
 * Landing page served at GET / — a human-friendly status page for anyone who
 * opens the API host in a browser. Machine clients use /api/health instead.
 */
import config from './app/config';

interface RootTemplateOptions {
  version: string;
  uptimeSeconds: number;
}

const MODULES: { icon: string; name: string; base: string; desc: string }[] = [
  { icon: '🔐', name: 'Authentication', base: '/api/auth', desc: 'Role-based login, registration, OTP password reset and account deletion.' },
  { icon: '📦', name: 'Catalog', base: '/api/products', desc: 'HVAC equipment, categories, search, sorting and live pricing.' },
  { icon: '🧾', name: 'Orders', base: '/api/orders', desc: 'Contractor delivery orders with server-side pricing and timelines.' },
  { icon: '🚚', name: 'Deliveries', base: '/api/deliveries', desc: 'Driver job board, atomic claiming, ETA, proof of delivery and issues.' },
  { icon: '💬', name: 'Quotes', base: '/api/quotes', desc: 'Equipment quote requests, supplier responses and acceptance.' },
  { icon: '💳', name: 'Billing & Payments', base: '/api/payments', desc: 'Saved cards, invoices and Stripe payment intents.' },
  { icon: '🛟', name: 'Support & Chat', base: '/api/support', desc: 'Help-desk tickets, FAQs and real-time delivery messaging.' },
  { icon: '🔔', name: 'Notifications', base: '/api/notifications', desc: 'Per-user activity feed with Expo / FCM push delivery.' },
  { icon: '🛠️', name: 'Admin', base: '/api/admin', desc: 'Dashboard stats, catalog, people, pricing, broadcasts and audit trail.' },
];

const formatUptime = (s: number) => {
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m ${Math.floor(s % 60)}s`;
};

export const getRootTemplate = ({ version, uptimeSeconds }: RootTemplateOptions): string => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GOODR HVAC | API Service</title>
  <style>
    :root {
      --bg: #080b12; --surface: #0d1420; --card: #131c2b; --hair: #25344b;
      --heat: #2e90fa; --cyan: #22d3ee; --ok: #22c55e;
      --ink0: #f5f9ff; --ink1: #dce6f7; --ink2: #93a4c1; --ink3: #5d6e8c;
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif;
      background: var(--bg); color: var(--ink0); min-height: 100vh; line-height: 1.55;
      display: flex; flex-direction: column;
    }
    body::before {
      content: ''; position: fixed; top: -180px; left: 50%; transform: translateX(-50%);
      width: 900px; height: 480px; pointer-events: none; z-index: 0; filter: blur(70px);
      background: radial-gradient(circle, rgba(46,144,250,.16) 0%, rgba(34,211,238,.06) 50%, transparent 80%);
    }
    .wrap { width: 100%; max-width: 1080px; margin: 0 auto; padding: 40px 24px; position: relative; z-index: 1; flex: 1; }
    nav { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding-bottom: 24px; border-bottom: 1px solid var(--hair); }
    .brand { display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 18px; letter-spacing: -.01em; }
    .logo { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; font-size: 20px;
      background: linear-gradient(135deg, var(--heat), var(--cyan)); box-shadow: 0 6px 24px rgba(46,144,250,.35); }
    .pill { display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 999px; font-size: 13px; font-weight: 600;
      background: rgba(34,197,94,.1); color: var(--ok); border: 1px solid rgba(34,197,94,.25); white-space: nowrap; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ok); box-shadow: 0 0 0 0 rgba(34,197,94,.6); animation: pulse 2s infinite; }
    @keyframes pulse { 70% { box-shadow: 0 0 0 8px rgba(34,197,94,0); } 100% { box-shadow: 0 0 0 0 rgba(34,197,94,0); } }
    .hero { text-align: center; padding: 64px 0 48px; }
    .badge { display: inline-block; font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase;
      color: var(--cyan); background: rgba(34,211,238,.08); border: 1px solid rgba(34,211,238,.2); padding: 5px 12px; border-radius: 999px; }
    h1 { font-size: clamp(32px, 5vw, 48px); font-weight: 800; letter-spacing: -.03em; margin: 18px 0 12px;
      background: linear-gradient(180deg, var(--ink0), var(--ink2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .hero p { color: var(--ink2); font-size: 17px; max-width: 640px; margin: 0 auto; }
    .base { display: inline-flex; align-items: center; gap: 12px; margin-top: 28px; padding: 10px 10px 10px 18px;
      background: var(--surface); border: 1px solid var(--hair); border-radius: 14px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14px; }
    .base b { color: var(--heat); font-weight: 600; }
    .base a { color: var(--ink0); text-decoration: none; background: var(--card); border: 1px solid var(--hair); padding: 6px 12px; border-radius: 9px; font-family: inherit; font-size: 13px; }
    .base a:hover { border-color: var(--heat); }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-bottom: 48px; }
    .stat { background: var(--surface); border: 1px solid var(--hair); border-radius: 14px; padding: 16px 18px; }
    .stat span { display: block; font-size: 12px; color: var(--ink3); text-transform: uppercase; letter-spacing: .06em; font-weight: 600; }
    .stat strong { display: block; margin-top: 4px; font-size: 18px; font-weight: 700; color: var(--ink1); }
    h2 { font-size: 13px; font-weight: 700; color: var(--ink3); text-transform: uppercase; letter-spacing: .08em; margin-bottom: 16px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; }
    .card { background: var(--card); border: 1px solid var(--hair); border-radius: 16px; padding: 20px; transition: border-color .2s, transform .2s; }
    .card:hover { border-color: rgba(46,144,250,.5); transform: translateY(-2px); }
    .card-head { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
    .icon { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; font-size: 18px; background: rgba(46,144,250,.12); flex-shrink: 0; }
    .card h3 { font-size: 15px; font-weight: 650; }
    .card code { display: block; font-size: 12px; color: var(--heat); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .card p { color: var(--ink2); font-size: 14px; }
    footer { border-top: 1px solid var(--hair); padding: 24px; text-align: center; color: var(--ink3); font-size: 13px; position: relative; z-index: 1; }
    footer a { color: var(--ink2); text-decoration: none; margin: 0 10px; }
    footer a:hover { color: var(--ink0); }
    @media (max-width: 560px) { .hero { padding: 44px 0 36px; } .base { flex-wrap: wrap; justify-content: center; } }
  </style>
</head>
<body>
  <div class="wrap">
    <nav>
      <div class="brand"><div class="logo">❄️</div>GOODR HVAC</div>
      <div class="pill"><span class="dot"></span>All systems operational</div>
    </nav>

    <section class="hero">
      <span class="badge">TypeScript · Express 5 · MongoDB · Socket.io</span>
      <h1>GOODR HVAC API</h1>
      <p>Backend for the GOODR contractor &amp; driver apps and the admin dashboard — HVAC equipment ordering, job-site delivery and support.</p>
      <div class="base"><span><b>BASE</b>&nbsp; /api</span><a href="/api/health">Health check →</a></div>
    </section>

    <div class="stats">
      <div class="stat"><span>Environment</span><strong>${config.env}</strong></div>
      <div class="stat"><span>Version</span><strong>v${version}</strong></div>
      <div class="stat"><span>Uptime</span><strong>${formatUptime(uptimeSeconds)}</strong></div>
      <div class="stat"><span>Server time</span><strong>${new Date().toUTCString().slice(17, 22)} UTC</strong></div>
    </div>

    <h2>Core modules</h2>
    <div class="grid">
      ${MODULES.map(
        (m) => `<div class="card">
        <div class="card-head"><div class="icon">${m.icon}</div><div><h3>${m.name}</h3><code>${m.base}</code></div></div>
        <p>${m.desc}</p>
      </div>`,
      ).join('\n      ')}
    </div>
  </div>

  <footer>
    © ${new Date().getFullYear()} GOODR HVAC Services
    <a href="/privacy.html">Privacy</a>
    <a href="/delete-account.html">Delete account</a>
    <a href="/api/health">Status</a>
  </footer>
</body>
</html>`;
