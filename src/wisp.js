// Wisp, the AI guide.
// 1. Common requests are answered here instantly, with no AI call.
// 2. Everything else goes to the model, which can use the tools below on the page.
import { $, pickService } from './content.js';
import { ABOUT, PROJECTS, SKILLS, SERVICES } from './profile.js';
import { SYSTEM, TOOLS, PLACES, LIMITS } from './agent-core.js';

const box = $('#wisp'), log = $('#wisp-log'), input = $('#wisp-input'), send = $('#wisp-send');
let busy = false, acted = '';

/* ---------- Page actions. Every input is checked, because it can come from a model. ---------- */
const NAMES = { top: 'the start', about: 'About', experience: 'Experience', projects: 'Projects', services: 'Services', start: 'the project brief', skills: 'Skills', achievements: 'Achievements', contact: 'Contact', ...Object.fromEntries(PROJECTS.map(p => [p.id, p.t])) };
function fly(id) {
  box.classList.remove('left');
  const a = document.createElement('a'); a.href = '#' + id; a.hidden = true; document.body.append(a); a.click(); a.remove(); // scene.js animates it; without 3D it is a normal jump
}
function note(t) { acted = t; line('act', t); dispatchEvent(new Event('cast')); }
const ACT = {
  go_to({ place }) { if (!PLACES.includes(place)) throw Error('Unknown place'); fly(place); note('Went to ' + NAMES[place]); return 'The visitor now sees ' + NAMES[place]; },
  show_skill_group({ group }) {
    const i = SKILLS.findIndex(s => s[0] == group); if (i < 0) throw Error('Unknown group');
    fly('skills'); const b = $('#groups').children[i]; if (b.getAttribute('aria-pressed') != 'true') b.click();
    $('#groups').children[i].setAttribute('aria-pressed', true); note('Lit up the ' + group + ' ring'); return 'Showing: ' + SKILLS[i][1];
  },
  show_service({ service }) { const i = SERVICES.findIndex(s => s.id == service); if (i < 0) throw Error('Unknown service'); fly('services'); pickService(i); note('Opened ' + SERVICES[i].t); return SERVICES[i].d; },
  draft_brief({ service, goal, timeline, budget }) {
    const sel = $('#b-service'); if (![...sel.options].some(o => o.value == service)) throw Error('Unknown service');
    const put = (id, v) => { if (v) { const e = $('#' + id); e.value = String(v).slice(0, 1500); e.dispatchEvent(new Event('input', { bubbles: true })); } };
    put('b-service', service); put('b-goal', goal); put('b-time', timeline); put('b-budget', budget);
    $('#b-draft').hidden = false; fly('brief'); if (innerWidth <= 800) open(false); else box.classList.add('left'); note('Drafted your brief. Nothing has been sent.'); return 'Draft placed in the form. The visitor must add their name and email, check it, and send it.';
  },
};
const run = (name, args) => { if (!Object.hasOwn(ACT, name)) throw Error('Unknown tool'); return ACT[name](args || {}); };

/* ---------- Instant answers: no AI, no cost, no waiting ---------- */
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function instant(q) {
  const s = q.toLowerCase().trim(), short = s.split(/\s+/).length <= 7;
  if (!short) return null;
  if (/^(hi|hello|hey|namaste)[!. ]*$/.test(s)) return 'Hello! I can show you Sourav\'s work, find proof of a skill, or help you write a project brief. What are you after?';
  if (/\b(e-?mail|contact|reach)\b/.test(s) && !/\b(form|page|build|need|want)\b/.test(s)) { run('go_to', { place: 'contact' }); return `Email Sourav at ${ABOUT.email}. His GitHub and LinkedIn are here too.`; }
  if (/\b(resume|résumé|cv)\b/.test(s)) { run('go_to', { place: 'contact' }); return 'The Open resume button is right here in the contact section.'; }
  if (/^(what (can|do) you (build|make|offer)( for me)?|(show )?(your |his |the )?services)\??$/.test(s)) { run('go_to', { place: 'services' }); return 'Sourav builds websites, 3D web experiences, AI agents and full web apps. Tell me your idea and I\'ll suggest the best fit.'; }
  if (/\b(price|prices|pricing|cost|costs|rate|rates|charge|quote)\b/.test(s)) { run('go_to', { place: 'start' }); return 'I can\'t give prices. Sourav quotes each project after reading the brief, so tell me what you need and I\'ll help you write one.'; }
  if (/\b(game|play)\b/.test(s)) { open(false); $('#play').click(); return 'Opening Rift Runners. Good luck!'; }
  const p = PROJECTS.find(p => s.includes(p.t.toLowerCase()) || s.includes(p.id));
  if (p && /^(show|open|go to|take me to|see)\b/.test(s)) { run('go_to', { place: p.id }); return p.d; }
  if (/\b(know|knows|use|uses|skilled|experience (in|with))\b/.test(s)) for (const [g, list] of SKILLS) for (const k of list.split(', '))
    if (new RegExp(`(^|[^\\w+])${esc(k.toLowerCase())}($|[^\\w+])`).test(s)) { run('show_skill_group', { group: g }); const w = PROJECTS.find(p => p.k.toLowerCase().split(', ').includes(k.toLowerCase())); return `Yes, ${k} is in his ${g} ring.` + (w ? ` He used it in ${w.t}. Want to see that project?` : ''); }
  return null;
}

/* ---------- The model: inside Claude the page asks Claude directly; on your own site it calls /api/agent ---------- */
let history = [], provider;
async function getProvider() {
  if (globalThis.claude?.use) {
    const sample = await Promise.race([claude.use('sample').catch(() => null), new Promise(r => setTimeout(r, 8000, null))]);
    return sample ? (q, show) => viaClaude(sample, q, show) : null;
  }
  return location.protocol == 'file:' ? null : viaServer;
}
async function viaClaude(sample, q, show) {
  const turns = [...history, { role: 'user', content: q }].slice(-LIMITS.messages);
  while (turns[0].role != 'user') turns.shift();
  turns[0] = { role: 'user', content: SYSTEM + '\n\nConversation starts here. Visitor: ' + turns[0].content };
  const r = await sample(turns, { cache: false, onText: ({ text }) => show(text), tools: TOOLS.map(t => ({ name: t.name, description: t.description, inputSchema: t.input_schema, execute: a => run(t.name, a) })) });
  return r.text;
}
let raw = []; // full message list for the API, including tool calls
async function viaServer(q, show) {
  const start = raw.length; raw.push({ role: 'user', content: q });
  try {
    for (let step = 0; step < LIMITS.steps; step++) {
      const res = await fetch('./api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: raw }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(Error(data.error || 'unavailable'), { code: res.status == 429 ? 'rate_limited' : 'unavailable' });
      raw.push({ role: 'assistant', content: data.content });
      const text = data.content.filter(b => b.type == 'text').map(b => b.text).join('\n').trim(); if (text) show(text);
      const calls = data.content.filter(b => b.type == 'tool_use');
      if (!calls.length) return text;
      raw.push({ role: 'user', content: calls.map(c => { let content, bad = false; try { content = run(c.name, c.input); } catch (e) { content = e.message; bad = true; } return { type: 'tool_result', tool_use_id: c.id, content, is_error: bad }; }) });
    }
    raw.push({ role: 'assistant', content: 'Done.' }); return '';
  } catch (e) { raw.length = start; throw e; }
}

/* ---------- Chat window ---------- */
function line(cls, text) { const p = document.createElement('p'); p.className = cls; p.textContent = text; log.append(p); log.scrollTop = log.scrollHeight; return p; }
const CHIPS = [['What can you build?', 'What can you build?'], ['Show AI work', 'Show CertiProof'], ['Does he know React?', 'Does he know React?'], ['Help me plan a website', 'Help me plan a website for my business']];
$('#wisp-chips').innerHTML = CHIPS.map(c => `<button type="button">${c[0]}</button>`).join('');
[...$('#wisp-chips').children].forEach((b, i) => b.onclick = () => ask(CHIPS[i][1]));

async function ask(q) {
  q = q.trim().slice(0, LIMITS.userChars); if (!q || busy) return;
  $('#wisp-chips').hidden = true; $('#wisp-chips').style.display = 'none'; line('me', q); input.value = '';
  let reply = instant(q);
  if (reply) { line('bot', reply); remember(q, reply); return; }
  busy = true; send.disabled = true; box.classList.add('busy'); acted = '';
  let out = null; const show = t => { out ??= line('bot', ''); out.textContent = t; if (out.nextElementSibling?.className == 'act') log.append(out); log.scrollTop = log.scrollHeight; };
  const wait = line('dim', 'Thinking');
  try {
    provider ??= await getProvider(); if (!provider) throw { code: 'off' };
    reply = await provider(q, t => { wait.remove(); show(t); });
    if (reply) show(reply); else if (!out) show(acted ? 'There you go. What next?' : 'I didn\'t catch that. Could you say it another way?');
    remember(q, out.textContent, true);
  } catch (e) {
    if (e?.code == 'off' || e?.code == 'unavailable' || e?.code == 'not_granted') { if (e.code == 'off') provider = undefined; run('go_to', { place: 'start' }); line('bot', `I can't think that one through right now. The brief form is open here, or email Sourav at ${ABOUT.email}.`); }
    else line('bot', e?.code == 'rate_limited' ? 'I\'ve had a lot of questions in a short time. Please try again in a few minutes.' : `Something went wrong. Please try again, or email ${ABOUT.email}.`);
  } finally { wait.remove(); busy = false; send.disabled = false; box.classList.remove('busy'); }
}
function remember(q, a, fromModel) {
  history.push({ role: 'user', content: q }, { role: 'assistant', content: a }); history = history.slice(-LIMITS.messages);
  if (!fromModel) raw.push({ role: 'user', content: q }, { role: 'assistant', content: a });
  while (raw.length > LIMITS.messages - 8) { raw.shift(); while (raw.length && !(raw[0].role == 'user' && typeof raw[0].content == 'string')) raw.shift(); }
}
function open(on) {
  box.hidden = !on; $('#dock').style.display = on ? 'none' : ''; $('#wisp-open').setAttribute('aria-expanded', on);
  if (on && !log.children.length) line('bot', 'I\'m Wisp, an AI guide. I can fly you to the right project, check a skill, or turn your idea into a project brief.');
  (on ? input : $('#wisp-open')).focus({ preventScroll: true });
}
$('#wisp-open').onclick = () => open(true); $('#wisp-close').onclick = () => open(false);
box.addEventListener('keydown', e => { if (e.key == 'Escape') open(false); });
$('#wisp-form').onsubmit = e => { e.preventDefault(); ask(input.value); };
$('#b-wisp').onclick = () => { open(true); if (innerWidth > 800) box.classList.add('left'); line('bot', 'Happy to help. In a sentence or two: what should it do, and who is it for?'); };
