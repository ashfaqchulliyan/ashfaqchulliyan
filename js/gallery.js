/* ===== gallery.js: curved 3D "drag to explore" gallery for Selected work =====
   Content lives in index.html (the <article class="tile"> blocks inside #ring).
   How it works: the tiles stand on the inside of a circle and the camera sits inside that
   circle, so tiles at the back look small and tiles at the sides look big and angled.
   Dragging, swiping, arrow keys and the two buttons all just turn the ring.
   Tweak AUTO below: milliseconds between automatic moves, 0 turns it off. */
(() => {
  const AUTO = 4200;

  const gal = document.getElementById('gal'), ring = document.getElementById('ring'),
        pcs = document.getElementById('pcs'), cnt = document.getElementById('cnt'),
        hintN = document.getElementById('hintN'), prev = document.getElementById('prev'), next = document.getElementById('next');
  if (!gal || !ring || !pcs) return;

  const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const mod = (a, n) => ((a % n) + n) % n;
  const norm = a => mod(a + 180, 360) - 180;          /* any angle -> -180..180 */
  const pad = n => String(n).padStart(2, '0');

  /* the tiles written in the HTML are the projects; move their text into the caption */
  const protos = [...ring.children];
  const P = protos.length;
  if (!P) return;
  const infos = protos.map(t => {
    const pi = t.querySelector('.pi') || document.createElement('div');
    pi.classList.add('pc');
    pcs.append(pi);
    return pi;
  });
  if (hintN) hintN.textContent = P + (P === 1 ? ' project' : ' projects');

  let reps = 0, N = 0, step = 0, R = 0, thr = 100, dpp = .12;
  let tiles = [], hid = [];
  let rot = 0, target = 0, proj = -1;
  let running = false, lastT = 0;
  let down = false, active = false, dragging = false, pid = -1, sx = 0, base = 0, pT = 0, pV = 0, vel = 0;
  let hover = false, inView = false, idleUntil = 0;

  function setProj(c) {
    proj = c;
    infos.forEach((el, i) => el.classList.toggle('on', i === c));
    if (cnt) cnt.innerHTML = '<b>' + pad(c + 1) + '</b> / ' + pad(P);
  }

  function paint() {
    ring.style.transform = 'rotateY(' + rot.toFixed(3) + 'deg)';
    for (let j = 0; j < N; j++) {
      const h = Math.abs(norm(j * step + rot)) > thr;   /* hide tiles that are off screen or behind the camera */
      if (h !== hid[j]) { hid[j] = h; tiles[j].style.visibility = h ? 'hidden' : ''; }
    }
    const c = mod(Math.round(-rot / step), N) % P;
    if (c !== proj) setProj(c);
  }

  function build() {
    const W = gal.clientWidth, Hh = gal.clientHeight;
    if (!W || !Hh) return;

    /* at least 8 cards on the circle, so there is always a neighbour on each side */
    const nr = Math.ceil(8 / P);
    if (nr !== reps) {
      const keep = Math.max(proj, 0);
      reps = nr; N = P * reps; step = 360 / N;
      ring.textContent = '';
      tiles = []; hid = [];
      for (let j = 0; j < N; j++) {
        const t = protos[j % P].cloneNode(true);
        ring.append(t); tiles.push(t); hid.push(false);
      }
      rot = target = -keep * step;
    }

    /* 16:9 cards. front = width of the centre card as a share of the screen,
       pk = camera distance (bigger = flatter). Phones get one large card with the next ones peeking in. */
    const [front, pk] = W < 640 ? [.19, .8] : W < 1000 ? [.38, 1.1] : [.16, .8];
    const cw = front * W * (pk + 1) / pk, ch = cw * 9 / 16;
    R = cw * 1.1 / (2 * Math.sin(Math.PI / N));            /* 1.1 = gap between cards */
    gal.style.perspective = (pk * R).toFixed(1) + 'px';
    gal.style.setProperty('--cw', cw.toFixed(1) + 'px');
    gal.style.setProperty('--ch', ch.toFixed(1) + 'px');
    tiles.forEach((t, j) => {
      t.style.transform = 'rotateY(' + (j * step).toFixed(3) + 'deg) translateZ(' + (-R).toFixed(1) + 'px)';
    });

    /* find the angle where a tile leaves the stage, so tiles are hidden only once fully out of view */
    let view = 175;
    for (let a = 0; a < 175; a += .25) {
      const r = a * Math.PI / 180, d = pk + Math.cos(r);
      if (d < .02) break;
      if (R * pk * Math.sin(r) / d >= W / 2) { view = a; break; }
    }
    thr = Math.min(view + (cw / 2 / R) * 180 / Math.PI + 2, 175);
    dpp = 130 / W;                                      /* dragging the full width turns the ring about 130 degrees */

    ring.classList.add('ready');
    paint();
  }

  /* one loop that only runs while something is moving */
  function tick(t) {
    const dt = Math.min(.05, (t - lastT) / 1000 || .016); lastT = t;
    const k = RM ? 60 : dragging ? 22 : 7;
    rot += (target - rot) * (1 - Math.exp(-dt * k));
    if (Math.abs(target - rot) < .02) { rot = target; running = false; }
    paint();
    if (running) requestAnimationFrame(tick);
  }
  function kick() {
    if (running) return;
    running = true; lastT = performance.now(); requestAnimationFrame(tick);
  }
  const wake = () => { idleUntil = performance.now() + 9000; };   /* pause auto-advance after any touch of the gallery */
  const snap = () => Math.round(target / step) * step;
  function go(d, auto) {                                          /* d = +1 next project, -1 previous */
    target = snap() - d * step;
    if (!auto) wake();
    kick();
  }

  /* drag / swipe. Vertical swipes still scroll the page (touch-action: pan-y in the CSS) */
  gal.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    down = true; active = false; pid = e.pointerId; sx = e.clientX; base = target; vel = 0;
    pT = performance.now(); pV = target; wake();
  });
  gal.addEventListener('pointermove', e => {
    if (!down || e.pointerId !== pid) return;
    if (!active) {
      if (Math.abs(e.clientX - sx) < 6) return;                   /* small movement is still a tap */
      active = true; dragging = true; gal.classList.add('drag');
      try { gal.setPointerCapture(pid); } catch (_) {}
      sx = e.clientX; base = target; pT = performance.now(); pV = target;
    }
    target = base - (e.clientX - sx) * dpp;
    const now = performance.now(), dt = now - pT;
    if (dt >= 8) { vel = vel * .7 + ((target - pV) / dt) * .3; pT = now; pV = target; }
    kick();
  });
  function end(e, cancelled) {
    if (!down || e.pointerId !== pid) return;
    down = false;
    if (active) {
      active = false; dragging = false; gal.classList.remove('drag');
      try { gal.releasePointerCapture(pid); } catch (_) {}
      const fling = Math.max(-step * 2.5, Math.min(step * 2.5, vel * 240));
      target = Math.round((target + fling) / step) * step;        /* glide, then settle on a tile */
      kick();
    } else if (!cancelled) {                                      /* a tap: bring that tile to the centre */
      const el = document.elementFromPoint(e.clientX, e.clientY), t = el && el.closest ? el.closest('.tile') : null;
      const j = t ? tiles.indexOf(t) : -1;
      if (j >= 0) { const b = snap(); target = b - norm(j * step + b); kick(); }
    }
  }
  gal.addEventListener('pointerup', e => end(e, false));
  gal.addEventListener('pointercancel', e => end(e, true));
  gal.addEventListener('dragstart', e => e.preventDefault());

  /* trackpad two-finger sideways swipe */
  let wT;
  gal.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;         /* normal vertical scrolling is left alone */
    e.preventDefault(); wake();
    target += e.deltaX * dpp * .8; kick();
    clearTimeout(wT); wT = setTimeout(() => { target = snap(); kick(); }, 140);
  }, { passive: false });

  /* keyboard and buttons */
  gal.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });
  if (prev) prev.addEventListener('click', () => go(-1));
  if (next) next.addEventListener('click', () => go(1));

  /* gentle auto-advance while the gallery is on screen and nobody is using it */
  if (AUTO && !RM) {
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { threshold: .35 }).observe(gal);
    gal.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hover = true; });
    gal.addEventListener('pointerleave', () => { hover = false; });
    setInterval(() => {
      if (!inView || hover || down || document.hidden || performance.now() < idleUntil) return;
      go(1, true);
    }, matchMedia('(max-width:639px)').matches ? 2600 : AUTO);   /* phones turn more often */
  }

  build();
  new ResizeObserver(build).observe(gal);
})();
