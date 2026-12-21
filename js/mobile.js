/* ===== mobile.js: small motion on phones only ===== */
(() => {
  if (!matchMedia('(max-width:639px)').matches || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(list => {
    let n = 0;
    list.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.style.transitionDelay = (n++ * 70) + 'ms';    /* items arriving together follow each other */
      e.target.classList.add('seen');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.head h2, .head p, .skills > div, .gal, .cap .bar, .contact .cta, .contact .links li')
    .forEach(el => { el.classList.add('rise'); io.observe(el); });
})();
