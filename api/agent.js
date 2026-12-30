// Server side of Wisp. Keeps the API key off the page. Runs as a Vercel function, and inside `npm run dev`.
import Anthropic from '@anthropic-ai/sdk';
import { SYSTEM, TOOLS, LIMITS } from '../src/agent-core.js';

const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

// Best-effort limit: 20 model calls per visitor per 10 minutes, per server instance.
const hits = new Map();
function limited(ip) {
  const now = Date.now(), recent = (hits.get(ip) || []).filter(t => now - t < 600000);
  recent.push(now); hits.set(ip, recent); if (hits.size > 5000) hits.clear();
  return recent.length > 20;
}

// Accept only the message shapes this site sends.
function valid(messages) {
  if (!Array.isArray(messages) || !messages.length || messages.length > LIMITS.messages || JSON.stringify(messages).length > 30000) return false;
  return messages.at(-1).role == 'user' && messages.every(m => {
    if (m?.role != 'user' && m?.role != 'assistant') return false;
    if (typeof m.content == 'string') return m.content.length > 0 && (m.role == 'assistant' || m.content.length <= LIMITS.userChars);
    const ok = m.role == 'user' ? ['tool_result'] : ['text', 'tool_use', 'thinking', 'redacted_thinking'];
    return Array.isArray(m.content) && m.content.length > 0 && m.content.every(b => ok.includes(b?.type));
  });
}

export async function POST(request) {
  if (!process.env.ANTHROPIC_API_KEY) return reply(503, { error: 'The AI guide is not set up yet.' });
  const origin = request.headers.get('origin'), host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (origin && URL.canParse(origin) && new URL(origin).host != host) return reply(403, { error: 'Not allowed.' });
  if (limited(request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local')) return reply(429, { error: 'Too many messages.' });
  let messages; try { ({ messages } = await request.json()); } catch { /* handled below */ }
  if (!valid(messages)) return reply(400, { error: 'Invalid message.' });
  try {
    const client = new Anthropic({ maxRetries: 1, timeout: 25000 });
    const r = await client.messages.create({
      model: process.env.WISP_MODEL || 'claude-haiku-5-5',
      max_tokens: 1200,
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }], // the long, fixed part is cached
      tools: TOOLS.map(t => ({ ...t, strict: true })),
      messages,
    });
    return reply(200, { content: r.content });
  } catch (e) {
    console.error('Wisp:', e?.status || '', e?.message);
    return e?.status == 429 ? reply(429, { error: 'Busy.' }) : reply(502, { error: 'The AI service did not answer.' });
  }
}
