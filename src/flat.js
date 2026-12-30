// A 2D multiverse drawn without WebGL. Runs only if the 3D scene cannot start, so the page is never blank.
import { U } from './universes.js';

export function startFlat(error) {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, old = document.querySelector('#gl');
  const cv = document.createElement('canvas'); cv.id = 'flat'; cv.setAttribute('aria-hidden', 'true'); old.replaceWith(cv);
  const g = cv.getContext('2d'), secs = [...document.querySelectorAll('[data-st]')], TAU = Math.PI * 2;
  const rgb = n => [n >> 16, n >> 8 & 255, n & 255], css = (c, a = 1) => `rgba(${c.map(Math.round)},${a})`, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const hint = document.querySelector('#hint'); hint.hidden = false;
  hint.textContent = /webgl/i.test(error?.message || '') ? '2D version. Turn on graphics acceleration in your browser to see it in 3D.' : '2D version. The 3D files did not load; refresh to try again.';
  let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const shards = Array.from({ length: 70 }, () => ({ a: rnd() * TAU, r: 1.12 + rnd() * 1.3, s: .02 + rnd() * .06, w: rnd() * TAU, c: rnd() * 3 | 0 }));
  const towers = Array.from({ length: 150 }, () => ({ a: rnd() * TAU, d: 1.35 + rnd() * 1.6, w: .05 + rnd() * .05, h: .3 + rnd() * .8, l: Array.from({ length: 5 }, () => rnd()), c: rnd() })).sort((a, b) => a.d - b.d);
  let w = 0, h = 0, cur = 0, sky = rgb(U[0].sky), spells = [], last = 0;
  const size = () => { const d = Math.min(devicePixelRatio || 1, 1.5); w = innerWidth; h = innerHeight; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); if (calm) draw(3000); };
  const shape = (n, r, step = 1, turn = 0) => { g.beginPath(); for (let i = 0; i <= n; i++) { const a = i * step / n * TAU - TAU / 4 + turn; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } };
  const stroke = (c, t) => { g.strokeStyle = c; g.lineWidth = t; g.stroke(); };

  function draw(ms) {
    const t = ms / 1000; let i = 0; secs.forEach((s, k) => { if (s.getBoundingClientRect().top < h * .55) i = k; }); cur = +secs[i].dataset.st;
    const u = U[cur], nx = U[(cur + 1) % U.length], acc = css(rgb(u.acc)), rim = css(rgb(nx.rim));
    sky = mix(sky, rgb(u.sky), calm ? 1 : .09); g.fillStyle = css(sky); g.fillRect(0, 0, w, h);
    const narrow = w <= 800, R = narrow ? Math.min(w * .4, h * .22) : Math.min(w * .21, h * .36);
    g.save(); g.translate(narrow ? w / 2 : w * .72, narrow ? (cur ? h * .31 : h * .7) : h * .52);
    if (cur == 0) for (const b of towers) { // the folded city around the first portal
      g.save(); g.rotate(b.a + (b.c > .5 ? 1 : -1) * t * .02); g.fillStyle = ['#2a1b66', '#3d2a86', '#4b349c', '#5b3590'][b.c * 4 | 0]; g.fillRect(R * b.d, -R * b.w, R * b.h, R * b.w * 2);
      b.l.forEach((v, k) => { g.fillStyle = v > .8 ? '#ff4159' : '#ffd98a'; if (v > .3) g.fillRect(R * (b.d + b.h * (k + .5) / 5), R * b.w * (v - .7), R * .035, R * .025); }); g.restore();
    }
    for (const s of shards) { const a = s.a + t * .04; g.save(); g.translate(Math.cos(a) * R * s.r, Math.sin(a) * R * s.r); g.rotate(s.w + t * .3); g.fillStyle = [rim, acc, css(rgb(u.rock))][s.c]; g.beginPath(); g.moveTo(0, -R * s.s); g.lineTo(R * s.s * .4, 0); g.lineTo(0, R * s.s); g.lineTo(-R * s.s * .4, 0); g.fill(); g.restore(); }
    g.save(); shape(7, R); g.fillStyle = css(rgb(nx.sky)); g.fill(); g.clip(); // the portal, in the next universe's colours
    for (let k = 0; k < 9; k++) { const wide = .16 + .1 * Math.sin(k * 2.1), a0 = k / 9 * TAU + t * .35; g.beginPath(); for (let q = 0; q <= 30; q++) { const r = q / 30, a = a0 + (1 - r) * 3.4; g.lineTo(Math.cos(a) * r * R * 1.05, Math.sin(a) * r * R * 1.05); } for (let q = 30; q >= 0; q--) { const r = q / 30, a = a0 + (1 - r) * 3.4 + wide * r * 1.6; g.lineTo(Math.cos(a) * r * R * 1.05, Math.sin(a) * r * R * 1.05); } g.fillStyle = css(rgb(k % 3 ? nx.rim : nx.acc), .62); g.fill(); }
    g.restore();
    shape(7, R); stroke(rim, R * .035); shape(7, R * 1.1, 1, -t * .1); stroke(acc, 2);
    for (const [r, sp, n, st] of [[.8, .12, 7, 3], [.56, -.2, 5, 2]]) { // turning spell rings
      g.save(); g.rotate(t * sp); g.beginPath(); g.arc(0, 0, R * r, 0, TAU); stroke(acc, 4); shape(n, R * r, st); stroke(acc, 2); for (let k = 0; k < 24; k++) { g.rotate(TAU / 24); g.fillStyle = acc; g.fillRect(R * r, -1, k % 3 ? 5 : 11, 2); } g.restore();
    }
    const p = 1 + .08 * Math.sin(t * 2.4), glow = g.createRadialGradient(0, 0, 0, 0, 0, R * .42 * p); glow.addColorStop(0, 'rgba(255,65,89,.8)'); glow.addColorStop(1, 'rgba(255,65,89,0)'); g.fillStyle = glow; g.fillRect(-R, -R, R * 2, R * 2);
    shape(6, R * .16 * p, 1, t * .3); g.fillStyle = '#ff4159'; g.fill(); g.restore();
    spells = spells.filter(s => ms - s.t < 1700); for (const s of spells) { const k = (ms - s.t) / 1700, r = 95 * Math.min(1, k * 5); g.save(); g.translate(s.x, s.y); g.rotate(k * 2); g.globalAlpha = 1 - k; g.beginPath(); g.arc(0, 0, r, 0, TAU); stroke(acc, 4); shape(7, r, 3); stroke(acc, 2); g.restore(); }
  }
  addEventListener('resize', size); addEventListener('scroll', () => calm && draw(3000), { passive: true });
  const spell = (x, y) => { if (!calm) spells.push({ x, y, t: performance.now() }); };
  addEventListener('click', e => { if (!e.target.closest('.panel,.band,header,aside,a,button')) spell(e.clientX, e.clientY); });
  addEventListener('cast', () => spell(innerWidth * .6, innerHeight * .45));
  const jump = document.querySelector('#jump'); jump.hidden = false; jump.onclick = () => { (secs.find(s => s.getBoundingClientRect().top > innerHeight * .5) || secs[0]).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); };
  size(); if (!calm) requestAnimationFrame(function loop(ms) { requestAnimationFrame(loop); if (document.hidden || ms - last < 30) return; last = ms; draw(ms); });
}
