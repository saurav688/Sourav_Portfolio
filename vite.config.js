import { defineConfig, loadEnv } from 'vite';

// Runs api/agent.js during `npm run dev` and `npm run preview`, so the AI guide works locally.
const agent = env => {
  const mount = server => { server.middlewares.use('/api/agent', async (req, res) => {
    for (const k of ['ANTHROPIC_API_KEY', 'WISP_MODEL', 'ANTHROPIC_BASE_URL']) if (env[k]) process.env[k] = env[k];
    if (req.method != 'POST') { res.statusCode = 405; return res.end(); }
    const { POST } = await import('./api/agent.js');
    const parts = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > 100000) { res.statusCode = 413; return res.end(); } parts.push(c); }
    const r = await POST(new Request('http://localhost/api/agent', { method: 'POST', headers: { host: req.headers.host, 'x-forwarded-host': req.headers.host, origin: req.headers.origin || '', 'content-type': 'application/json' }, body: Buffer.concat(parts) }));
    res.statusCode = r.status; res.setHeader('content-type', 'application/json'); res.end(await r.text());
  }); };
  return { name: 'wisp-agent', configureServer: mount, configurePreviewServer: mount,
    transformIndexHtml: html => html.replace(/<script>\/\* double-click helper \*\/.*?<\/script>\n/, '') };
};

export default defineConfig(({ mode }) => ({
  base: './', // lets the build run from any folder or sub-path
  plugins: [agent(loadEnv(mode, process.cwd(), ''))],
  build: { target: 'esnext', chunkSizeWarningLimit: 900 },
}));
