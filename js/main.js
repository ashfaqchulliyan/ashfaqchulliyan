/* ===== main.js: scroll animation. Content lives in index.html, not here =====
   How it works: one loop smooths the scroll position, then every animation
   (laptop, words, marquee, headline wave) is calculated from that single value,
   so everything moves together and stays smooth at any refresh rate.
   Tweak SMOOTH below: higher = snappier, lower = more floaty. */
const SMOOTH = 9;

const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = x => x * x * x * (x * (x * 6 - 15) + 10);   /* smootherstep: soft start and end */
const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* split big headlines into per-letter spans */
const dyn = [...document.querySelectorAll('[data-dyn]')].map(el => {
  const chars = [], nodes = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) nodes.push(tw.currentNode);
  nodes.forEach(n => {
    const f = document.createDocumentFragment();
    n.textContent.split(/(\s+)/).forEach(t => {
      if (!t) return;
      if (/^\s+$/.test(t)) { f.append(' '); return; }
      const w = document.createElement('span'); w.className = 'w';
      [...t].forEach(ch => {
        const s = document.createElement('span');
        s.className = 'c'; s.setAttribute('aria-hidden', 'true'); s.textContent = ch;
        w.append(s); chars.push(s);
      });
      f.append(w);
    });
    n.replaceWith(f);
  });
  return { el, chars };
});

/* split the statement into words */
const sw = $('words'), words = sw.textContent.trim().split(/\s+/);
sw.setAttribute('aria-label', sw.textContent.trim()); sw.textContent = '';
const tw = words.map(t => { const s = document.createElement('span'); s.className = 't'; s.textContent = t; sw.append(s); return s; });

const stage = $('stage'), stmt = $('stmt'), lap = $('lap'), lid = $('lid'), feed = $('feed'),
      name = $('name'), nav = $('nav'), r1 = $('r1'), r2 = $('r2'), stackEl = $('stack'),
      pages = [...feed.children], bgs = [...document.querySelectorAll('.stmt .bg')], secs = [...document.querySelectorAll('[data-th]')],
      probe = $('vh'),
      title = document.querySelector('.brut .title'),
      heroDyn = dyn[0], contactDyn = dyn[1];

/* measure the page once (not every frame) so scrolling never forces layout */
let W, H, M = {};

/* poster title: scale the name so it spans the full width (one line on desktop, two on phones) */
function fit() {
  const avail = title.parentElement.clientWidth - parseFloat(getComputedStyle(title.parentElement).paddingLeft) * 2;
  const lines = innerWidth > 700 ? [title] : [...title.children];
  title.style.fontSize = ''; [...title.children].forEach(c => { c.style.fontSize = ''; });
  lines.forEach(el => {
    el.style.fontSize = '100px';
    const w = el.getBoundingClientRect().width || el.offsetWidth;
    el.style.fontSize = (100 * avail * .985 / w).toFixed(2) + 'px';
  });
}
function measure() {
  fit();
  W = innerWidth; H = probe.offsetHeight || innerHeight;   /* small-viewport height: stays put when phone toolbars slide away */
  const y = scrollY, top = e => e.getBoundingClientRect().top + y;
  M.stage = [top(stage), stage.offsetHeight];
  M.stmt = [top(stmt), stmt.offsetHeight];
  M.stack = [top(stackEl), stackEl.offsetHeight];
  M.contact = [top(contactDyn.el), contactDyn.el.offsetHeight];
  M.th = secs.map(s => { const t = top(s); return [t, t + s.offsetHeight, s.dataset.th]; });
  last = -1;
}
new ResizeObserver(measure).observe(document.body);
addEventListener('resize', () => { if (innerWidth !== W) measure(); });   /* phone toolbars only change the height, which needs no re-measure */
if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

const wave = (chars, phase, speed) => chars.forEach((c, k) => {
  const q = .5 + .5 * Math.cos(phase * speed + k * .5);
  c.style.fontVariationSettings = '"wght" ' + Math.round(250 + 600 * q);
});

let ys = scrollY, last = -1, prevT = 0, lightNav = null, stmtL1 = 0;

function render(y, real) {
  /* hero: laptop opens, tilts, then zooms into the screen */
  const [st, sh] = M.stage;
  if (y < st + sh + 60 && y + H > st) {
    const p = clamp((y - st) / (sh - H));
    const open = ease(clamp(p / .38));
    const theta = -90 + 98 * open - 8 * ease(clamp((p - .6) / .3));
    const yaw = -26 * (1 - ease(clamp(p / .6)));
    const tilt = lerp(24, 0, ease(clamp((p - .15) / .75)));
    const base0 = clamp(W / 1150, .36, .66), base1 = clamp(W / 1000, .42, .95);
    const fit = W >= H ? Math.max(W * 1.03 / 840, H * 1.03 / 520) : W * .97 / 840;
    let s = lerp(base0, base1, ease(clamp(p / .45)));
    s *= lerp(1, fit / base1, ease(clamp((p - .5) / .42)));
    const cy = H * lerp(.66, .5, ease(clamp(p / .9)));
    const py = cy + 540 * s * .5 * open;
    lap.style.transform = `translate3d(0,${py.toFixed(1)}px,0) rotateX(${(-tilt).toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg) scale(${s.toFixed(4)})`;
    lid.style.transform = `rotateX(${theta.toFixed(2)}deg)`;

    /* screen pages slide up one by one and cross-fade */
    const x = clamp((p - .4) / .5) * 2, i = Math.min(1, Math.floor(x)), pos = i + (x >= 2 ? 1 : ease(x - i));
    feed.style.transform = `translate3d(0,${(-(pos / 3 * 100)).toFixed(3)}%,0)`;
    pages.forEach((pg, k) => { pg.style.opacity = clamp(1.15 - Math.abs(pos - k) * 1.3).toFixed(3); });

    name.style.transform = `translate3d(0,${(-p * 14).toFixed(2)}vh,0) scale(${(1 + p * .08).toFixed(3)})`;
    name.style.opacity = (1 - ease(clamp((p - .5) / .25))).toFixed(3);
    wave(heroDyn.chars, p, 6);
  }

  /* statement: words light up with scroll */
  const [mt, mh] = M.stmt;
  if (y > mt - H && y < mt + mh) {
    const wp = clamp((y - mt) / (mh - H));
    /* background: dark -> grey -> light, text colour follows */
    const l1 = ease(clamp((wp - .2) / .22)), l2 = ease(clamp((wp - .62) / .22));
    stmtL1 = l1;
    bgs[1].style.opacity = l1.toFixed(3); bgs[2].style.opacity = l2.toFixed(3);
    const sc = (1.02 + .05 * wp).toFixed(4);
    bgs.forEach(b => { b.style.transform = `scale(${sc})`; });
    const ink = Math.round(lerp(241, 22, l1));
    sw.style.color = `rgb(${ink},${ink},${ink})`;
    tw.forEach((w, k) => { w.style.opacity = (.16 + .84 * clamp((wp * (tw.length + 3) * 1.05 - k) / 2.5)).toFixed(3); });
  }

  /* stack words slide sideways in opposite directions */
  const [kt, kh] = M.stack;
  if (y > kt - H && y < kt + kh) {
    const k = y / H;
    r1.style.transform = `translate3d(${(-k * 110 + 200).toFixed(1)}px,0,0)`;
    r2.style.transform = `translate3d(${(k * 110 - 1700).toFixed(1)}px,0,0)`;
  }

  /* contact headline: letter weight ripples as it passes */
  const [ct, ch] = M.contact, mid = (ct - y + ch / 2) / H;
  if (mid > -.5 && mid < 1.5) wave(contactDyn.chars, mid * Math.PI, 1.6);

  /* nav colour follows the surface under it (uses the real scroll, not the smoothed one) */
  let light = false;
  for (const [a, b, t] of M.th) if (a <= real + 40 && b > real + 40) { light = t === 'l' || (t === 's' && stmtL1 > .5); break; }
  if (light !== lightNav) { lightNav = light; nav.classList.toggle('lt', light); }
}

function frame(t) {
  const dt = Math.min(.05, (t - prevT) / 1000 || .016); prevT = t;
  const target = scrollY;
  ys = RM ? target : ys + (target - ys) * (1 - Math.exp(-dt * SMOOTH));  /* same feel at 60, 120 or 144 Hz */
  if (Math.abs(target - ys) < .05) ys = target;
  if (ys !== last) { last = ys; render(ys, target); }   /* nothing to do while idle */
  requestAnimationFrame(frame);
}

measure();
requestAnimationFrame(frame);
