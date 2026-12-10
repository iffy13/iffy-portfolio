/* Iffy Studio lab: small UI helpers (smooth scroll, word masks, rotating word, review loader) */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var UI = window.UI = { calm: calm };
  gsap.registerPlugin(ScrollTrigger);

  UI.lenis = function () {
    if (calm || !window.Lenis) return null;
    var L = new Lenis({ lerp: .09 }); UI.L = L;
    L.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { L.raf(t * 1000); }); gsap.ticker.lagSmoothing(0);
    return L;
  };

  /* wrap every word of an element in a mask: returns the inner <i> elements */
  UI.words = function (el) {
    var txt = el.textContent.trim().split(/\s+/); el.setAttribute('aria-label', el.textContent.trim()); el.innerHTML = '';
    return txt.map(function (w, k) {
      var s = document.createElement('span'); s.className = 'w'; s.setAttribute('aria-hidden', 'true');
      var i = document.createElement('i'); i.textContent = w; s.appendChild(i); el.appendChild(s);
      if (k < txt.length - 1) el.appendChild(document.createTextNode(' '));
      return i;
    });
  };
  /* words rise when the element scrolls into view */
  UI.rise = function (el, o) {
    o = o || {}; var w = UI.words(el); if (calm) return w;
    gsap.set(w, { yPercent: 118 });
    ScrollTrigger.create({ trigger: el, start: o.start || 'top 88%', once: true, onEnter: function () { gsap.to(w, { yPercent: 0, duration: o.dur || 1.1, ease: 'expo.out', stagger: o.stagger || .06 }); } });
    return w;
  };
  /* a rotating word like the live site's hero */
  UI.rotator = function (el, list, o) {
    o = o || {}; var ix = 0; if (calm) { el.textContent = list[0]; return; }
    el.textContent = list[0];
    setInterval(function () {
      if (document.hidden || scrollY > innerHeight) return; ix = (ix + 1) % list.length;
      gsap.timeline().to(el, { yPercent: -115, duration: .45, ease: 'power2.in' }).add(function () { el.textContent = list[ix]; if (o.onSet) o.onSet(list[ix]); }).set(el, { yPercent: 115 }).to(el, { yPercent: 0, duration: .7, ease: 'expo.out' });
    }, o.every || 2800);
  };
  UI.reviews = function () { return fetch('../data/reviews.json').then(function (r) { return r.json(); }); };
  UI.wa = 'https://wa.me/2348075889359?text=Hi%20Iffy%2C%20I%27d%20like%20to%20discuss%20my%20project.';
})();
