/* ===== about.js: reveal + scroll/mouse depth for the About poster ===== */
(() => {
  const sec = document.getElementById('about');
  if (!sec || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const title = sec.querySelector('.title'), cut = sec.querySelector('.cut');

  sec.querySelectorAll('.txt p, .facts div').forEach((el, i) => el.style.setProperty('--i', i));
  sec.classList.add('anim');

  let on = false, mx = 0, x = 0, y = 0;
  new IntersectionObserver(([e]) => { if (e.isIntersecting) sec.classList.add('in'); }, { threshold: .12 }).observe(sec);
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !on) { on = true; requestAnimationFrame(tick); } else if (!e.isIntersecting) on = false; }).observe(sec);

  sec.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mx = e.clientX / innerWidth - .5; });

  function tick() {
    if (!on) return;
    const r = sec.getBoundingClientRect();
    const p = Math.max(-1, Math.min(1, r.top / innerHeight));    /* 1 = just entering, 0 = at the top */
    y += (p - y) * .08; x += (mx - x) * .06;
    /* name and portrait move at different speeds, which gives depth */
    title.style.translate = (-x * 24).toFixed(1) + 'px ' + (-y * 60).toFixed(1) + 'px';
    cut.style.translate = (x * 18).toFixed(1) + 'px ' + (y * 70).toFixed(1) + 'px';
    requestAnimationFrame(tick);
  }
})();
