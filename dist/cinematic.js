/* SinghRJ Transport — cinematic interactions (vanilla, dependency-free) */
(() => {
  'use strict';
  /* If opened by double-clicking the file (file://), root-relative URLs like /img/x.jpg can't resolve. Point them at ./public */
  if (location.protocol === 'file:') {
    const fix = u => (u && u[0] === '/' && u[1] !== '/') ? 'public' + u : u;
    document.querySelectorAll('[src],[href]').forEach(el => {
      ['src', 'href'].forEach(a => { const v = el.getAttribute(a); if (v && v[0] === '/' && v[1] !== '/') el.setAttribute(a, fix(v)); });
    });
    document.querySelectorAll('[style*="url(/"]').forEach(el => { el.setAttribute('style', el.getAttribute('style').replace(/url\(\/(?!\/)/g, 'url(public/')); });
    window.__fixUrl = fix;
  }
  const U = u => (window.__fixUrl ? window.__fixUrl(u) : u);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const isMobile = () => innerWidth < 768;

  /* ---------- Header ---------- */
  const header = $('#header');
  const onScrollHeader = () => header.classList.toggle('is-scrolled', scrollY > 40);
  addEventListener('scroll', onScrollHeader, { passive: true }); onScrollHeader();

  /* ---------- Mobile menu ---------- */
  const menu = $('#mobile-menu'), openBtn = $('#open-menu'), closeBtn = $('#close-menu');
  const setMenu = open => {
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    openBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  };
  openBtn?.addEventListener('click', () => setMenu(true));
  closeBtn?.addEventListener('click', () => setMenu(false));
  $$('#mobile-menu a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- Hero: scroll-scrubbed HD footage + chapters ---------- */
  const hero = $('#hero'), hv = $('#hero-video'), loader = $('#hero-loader');
  const htrack = $('#hero-track'), hbar = $('#hero-bar'), cue = $('#scroll-cue');
  const chaps = $$('.chap', hero);
  const dotsEl = $('#hero-dots');
  const sceneChaps = chaps.filter(c => +c.dataset.from > 0);
  const dots = sceneChaps.map((c, i) => { const d = document.createElement('span'); d.textContent = '0' + (i + 1); dotsEl.appendChild(d); return d; });
  let loaderGone = false;
  const hideLoader = () => { if (loaderGone) return; loaderGone = true; loader.classList.add('is-done'); };
  const poster = $('.hero__poster');
  if (poster?.complete) setTimeout(hideLoader, 400);
  else if (poster) poster.addEventListener('load', () => setTimeout(hideLoader, 300));
  setTimeout(hideLoader, 2500);

  hv.muted = true; hv.pause();
  let hReady = false, hSeeking = false;
  const setHeroSource = () => {
    const src = U(isMobile() ? hv.dataset.srcMobile : hv.dataset.srcDesktop);
    if (hv.getAttribute('src') === src) return;
    hReady = false; hSeeking = false;
    hero.classList.remove('is-playing');
    hv.src = src;
    hv.load();
  };
  hv.addEventListener('loadedmetadata', () => { hReady = true; });
  hv.addEventListener('loadeddata', () => { hero.classList.add('is-playing'); hideLoader(); });
  hv.addEventListener('seeked', () => { hSeeking = false; hero.classList.add('is-playing'); });
  hv.addEventListener('error', () => hero.classList.remove('is-playing')); // poster stays as fallback
  setHeroSource();
  addEventListener('resize', setHeroSource, { passive: true });

  // headline holds briefly before the footage starts moving
  const HOLD = 0.06;
  const DUR = () => (hv.duration && isFinite(hv.duration)) ? hv.duration : 10;
  const warp = p => p < HOLD ? (p / HOLD) * 0.35 : 0.35 + (p - HOLD) / (1 - HOLD) * (DUR() - 0.4);
  let hCur = 0, hOn = true;
  const hProgress = () => { const r = htrack.getBoundingClientRect(); return Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))); };
  const setChap = t => {
    chaps.forEach(c => {
      const on = t >= +c.dataset.from && t < +c.dataset.to;
      c.classList.toggle('is-active', on);
      c.classList.toggle('is-past', t >= +c.dataset.to);
    });
    sceneChaps.forEach((c, i) => { dots[i].classList.toggle('is-on', t >= +c.dataset.from && t < +c.dataset.to); dots[i].classList.toggle('is-done', t >= +c.dataset.to); });
  };
  {
    new IntersectionObserver(([e]) => { hOn = e.isIntersecting; }, { rootMargin: '150px' }).observe(htrack);
    (function hLoop() {
      if (hOn) {
        const target = hProgress(); hCur += (target - hCur) * (reduce ? 1 : 0.14); if (Math.abs(target - hCur) < 0.0004) hCur = target;
        const t = Math.min(DUR() - 0.04, warp(hCur));
        if (hReady && !hSeeking && Math.abs(hv.currentTime - t) > 0.02) { hSeeking = true; hv.currentTime = t; }
        hbar.style.transform = `scaleY(${hCur})`;
        setChap(t);
        cue.classList.toggle('is-hidden', hCur > 0.02);
      }
      requestAnimationFrame(hLoop);
    })();
  }

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    io.unobserve(e.target);
  }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('[data-reveal]').forEach((el, i) => {
    // stagger siblings
    const sibs = el.parentElement ? $$(':scope > [data-reveal]', el.parentElement) : [];
    el.style.setProperty('--rd', (Math.max(0, sibs.indexOf(el)) * 0.09) + 's');
    io.observe(el);
  });

  /* ---------- Count-up (real figures only: values come from markup) ---------- */
  const countIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    countIO.unobserve(e.target);
    const el = e.target, end = +el.dataset.count;
    if (reduce) { el.textContent = end; return; }
    const t0 = performance.now(), dur = 1600;
    const tick = t => { const p = Math.min(1, (t - t0) / dur); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4))); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }), { threshold: 0.6 });
  $$('[data-count]').forEach(el => countIO.observe(el));

  /* ---------- 3D tilt cards ---------- */
  if (fine && !reduce) {
    $$('.tilt').forEach(el => {
      let raf = 0;
      el.addEventListener('pointermove', e => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          const r = el.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          el.classList.add('is-tilting');
          el.style.transform = `perspective(1000px) rotateX(${(0.5 - y) * 9}deg) rotateY(${(x - 0.5) * 11}deg) translateY(-6px)`;
          el.style.setProperty('--mx', x * 100 + '%'); el.style.setProperty('--my', y * 100 + '%');
        });
      });
      el.addEventListener('pointerleave', () => { cancelAnimationFrame(raf); el.classList.remove('is-tilting'); el.style.transform = ''; });
    });
  }

  /* ---------- About image parallax ---------- */
  const pimg = $('[data-parallax-img]');
  if (pimg && !reduce) {
    const upd = () => {
      const r = pimg.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      const p = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      pimg.style.setProperty('--py', (-p * 50 - 20) + 'px');
    };
    addEventListener('scroll', upd, { passive: true }); upd();
  }

  /* ---------- Journey: scroll-scrubbed real footage ---------- */
  const track = $('.journey__track'), jv = $('#journey-video'), bar = $('#journey-bar');
  const steps = $$('.step', track);
  if (track && jv) {
    let target = 0, cur = 0, ready = false, ticking = false, seeking = false;
    jv.muted = true; jv.pause();
    const setJourneySource = () => {
      const src = U(isMobile() ? jv.dataset.srcMobile : jv.dataset.srcDesktop);
      if (jv.getAttribute('src') === src) return;
      ready = false; seeking = false;
      jv.src = src;
      jv.load();
    };
    jv.addEventListener('loadedmetadata', () => { ready = true; });
    jv.addEventListener('error', () => { jv.style.display = 'none'; });
    jv.addEventListener('loadeddata', () => { jv.style.display = ''; });
    setJourneySource();
    addEventListener('resize', setJourneySource, { passive: true });
    const progress = () => {
      const r = track.getBoundingClientRect();
      return Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
    };
    const setSteps = p => {
      const idx = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.9999));
      steps.forEach((s, i) => { s.classList.toggle('is-active', i === idx); s.classList.toggle('is-done', i < idx); });
    };
    jv.addEventListener('seeked', () => { seeking = false; });
    // only run the loop while the section is near the viewport
    let running = false;
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !running) { running = true; requestAnimationFrame(function again() { if (!running) return; loopOnce(); requestAnimationFrame(again); }); }
      else if (!e.isIntersecting) running = false;
    }, { rootMargin: '100px' }).observe(track);
    const loopOnce = () => {
      target = progress(); cur += (target - cur) * 0.12; if (Math.abs(target - cur) < 0.0004) cur = target;
      bar.style.transform = `scaleX(${cur})`; setSteps(cur);
      if (ready && jv.duration && !seeking) {
        const t = Math.min(jv.duration - 0.05, cur * jv.duration);
        if (Math.abs(jv.currentTime - t) > 0.03) { seeking = true; jv.currentTime = t; }
      }
    };
  } else if (jv) { jv.style.display = 'none'; }

  /* ---------- Marquee: duplicate for seamless left-to-right loop ---------- */
  function setupMarquee() {
    const mt = $('#reviews-track');
    if (!mt || reduce) return;
    const originals = $$(':scope > .review', mt);
    if (!originals.length) return;
    originals.forEach(n => { const clone = n.cloneNode(true); clone.setAttribute('aria-hidden', 'true'); mt.appendChild(clone); });
    mt.style.animation = 'marquee-ltr 40s linear infinite';
  }

  /* ---------- Hero mouse parallax (desktop only) ---------- */
  if (fine && !reduce) {
    const copy = $('.hero__copy');
    hero.addEventListener('pointermove', e => { if (!copy.classList.contains('is-active')) return;
      const x = (e.clientX / innerWidth - .5), y = (e.clientY / innerHeight - .5);
      copy.style.transform = `translate3d(${x * -8}px,${y * -6}px,0)`;
    });
  }

  /* ---------- Add review popup ---------- */
  const openReviewBtn = $('#open-review-popup');
  const popup = $('#review-popup');
  const closeReviewBtn = $('#close-review-popup');
  const reviewForm = $('#review-form');
  const reviewError = $('#review-error');
  const reviewSuccess = $('#review-success');
  const reviewsError = $('#reviews-error');
  const ratingInput = $('input[name="rating"]', reviewForm);
  const ratingError = $('#rating-error');
  const starRating = $('#star-rating');
  const ratingValue = $('#rating-value');
  const starButtons = $$('#star-rating button');
  let selectedRating = '';

  const renderRating = rating => {
    starButtons.forEach(button => {
      const value = Number(button.value);
      button.classList.toggle('is-filled', value <= rating);
      button.setAttribute('aria-checked', String(value === Number(selectedRating)));
      button.tabIndex = value === Number(selectedRating || 1) ? 0 : -1;
    });
  };
  const setRating = rating => {
    selectedRating = String(rating);
    ratingInput.value = selectedRating;
    ratingValue.textContent = `${rating} out of 5`;
    ratingError.hidden = true;
    renderRating(rating);
  };

  const openPopup = () => { reviewSuccess.hidden = true; popup.hidden = false; };
  const closePopup = () => {
    popup.hidden = true;
    reviewForm.reset();
    ratingInput.value = '';
    ratingError.hidden = true;
    reviewError.hidden = true;
    selectedRating = '';
    ratingValue.textContent = 'Choose a rating';
    renderRating(0);
  };
  addEventListener('keydown', event => { if (event.key === 'Escape' && !popup.hidden) closePopup(); });
  openReviewBtn?.addEventListener('click', openPopup);
  closeReviewBtn?.addEventListener('click', closePopup);
  popup?.addEventListener('click', event => { if (event.target === popup) closePopup(); });

  starRating?.addEventListener('pointerleave', () => renderRating(Number(selectedRating)));
  starRating?.addEventListener('focusout', event => {
    if (!starRating.contains(event.relatedTarget)) renderRating(Number(selectedRating));
  });

  starButtons.forEach((button, index) => {
    button.addEventListener('pointerenter', () => renderRating(Number(button.value)));
    button.addEventListener('focus', () => renderRating(Number(button.value)));
    button.addEventListener('click', () => {
      setRating(button.value);
    });
    button.addEventListener('keydown', event => {
      let nextIndex = index;
      if (event.key === 'ArrowRight' || event.key === 'ArrowUp') nextIndex = Math.min(index + 1, starButtons.length - 1);
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') nextIndex = Math.max(index - 1, 0);
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = starButtons.length - 1;
      else return;
      event.preventDefault();
      starButtons[nextIndex].focus();
      setRating(starButtons[nextIndex].value);
    });
  });

  async function loadPublicReviews() {
    const track = $('#reviews-track');
    if (!track) return;
    try {
      const response = await fetch('/api/reviews/public');
      if (!response.ok) throw new Error('Reviews could not be loaded. Please try again later.');
      const { items } = await response.json();
      track.replaceChildren();
      reviewsError.hidden = true;
      if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'review-empty';
        empty.textContent = 'No published reviews yet. Be the first to share your experience.';
        track.append(empty);
        return;
      }
      items.forEach(review => {
        const card = document.createElement('article');
        card.className = 'review';
        const stars = document.createElement('div');
        stars.className = 'stars';
        stars.setAttribute('aria-label', `${review.rating} out of 5 stars`);
        stars.textContent = '★'.repeat(Math.floor(review.rating)) + (review.rating % 1 ? '½' : '');
        const text = document.createElement('p');
        text.textContent = review.text;
        const footer = document.createElement('footer');
        const name = document.createElement('strong');
        name.textContent = review.name;
        const location = document.createElement('small');
        location.textContent = review.location;
        footer.append(name, location);
        card.append(stars, text);
        if (review.highlight) {
          const highlight = document.createElement('span');
          highlight.className = 'review-highlight';
          highlight.textContent = review.highlight;
          card.append(highlight);
        }
        card.append(footer);
        track.append(card);
      });
      setupMarquee();
    } catch (error) {
      console.error('Failed to load reviews', error);
      reviewsError.textContent = error.message || 'Reviews could not be loaded. Please try again later.';
      reviewsError.hidden = false;
    }
  }

  reviewForm?.addEventListener('submit', async event => {
    event.preventDefault();
    reviewError.hidden = true;
    reviewSuccess.hidden = true;
    if (!selectedRating) { ratingError.hidden = false; return; }
    const submit = reviewForm.querySelector('button[type="submit"]');
    const originalText = submit.textContent;
    submit.disabled = true;
    submit.textContent = 'Submitting…';
    try {
      const formData = new FormData(reviewForm);
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: String(formData.get('name') || '').trim(),
          location: String(formData.get('location') || '').trim(),
          rating: selectedRating,
          text: String(formData.get('text') || '').trim(),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not submit review.');
      closePopup();
      reviewSuccess.textContent = 'Thanks for your review. It has been sent to the team for approval before it appears on the website.';
      reviewSuccess.hidden = false;
    } catch (error) {
      reviewError.textContent = error.message || 'Could not connect to the server.';
      reviewError.hidden = false;
    } finally {
      submit.disabled = false;
      submit.textContent = originalText;
    }
  });

  loadPublicReviews();
})();
