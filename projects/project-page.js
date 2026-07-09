// ---------------------------------------------------------------------------
// Project detail page template — section animations
// ---------------------------------------------------------------------------
// Loaded after script.js on every /projects/*.html page, reusing the exact
// same `motion` foundation (GSAP plugins, matchMedia breakpoints, Lenis<->
// ScrollTrigger sync) script.js already set up — no page-local motion setup.
// Every animated element has a CSS-safe default (fully visible, no clip/
// mask) so no-JS and reduced-motion visitors always get complete, static
// content; each function below only *hides then reveals* when active.
(function initProjectPageTemplate() {
  if (typeof motion === 'undefined' || !motion) return;
  if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;

  const whenFontsReady = document.fonts && document.fonts.ready
    ? document.fonts.ready
    : Promise.resolve();

  whenFontsReady.then(() => {
    initHero();
    initFeaturesLine();
    initGalleryReveal();
    initChallenges();
  });

  // -------------------------------------------------------------------------
  // Project hero — category fade-in, SplitText title char-stagger, light
  // parallax on hero media if present. CTAs' magnetic hover is handled by
  // micro-interactions.js (.neo-btn selector), not duplicated here.
  // -------------------------------------------------------------------------
  function initHero() {
    const title = document.querySelector('.project-title');
    const category = document.querySelector('.project-category');
    if (!title) return;

    motion.mm.add(motion.breakpoints, (context) => {
      if (context.conditions.reduced) return;

      const tl = gsap.timeline();

      if (category) {
        gsap.set(category, { opacity: 0 });
        tl.to(category, { opacity: 1, duration: 0.4, ease: 'power1.out' });
      }

      const split = SplitText.create(title, { type: 'chars', charsClass: 'char' });
      gsap.set(split.chars, { opacity: 0, yPercent: 40 });
      tl.to(split.chars, {
        opacity: 1,
        yPercent: 0,
        duration: 0.5,
        stagger: 0.02,
        ease: 'power2.out'
      }, category ? '-=0.15' : 0);

      const media = document.querySelector('.project-hero-media');
      let mediaParallax = null;
      if (media) {
        mediaParallax = gsap.to(media, {
          yPercent: context.conditions.isMobile ? 6 : 12,
          ease: 'none',
          scrollTrigger: {
            trigger: '.project-hero',
            start: 'top top',
            end: 'bottom top',
            scrub: 1
          }
        });
      }

      return () => {
        tl.kill();
        if (mediaParallax && mediaParallax.scrollTrigger) mediaParallax.scrollTrigger.kill();
        if (mediaParallax) mediaParallax.kill();
      };
    });
  }

  // -------------------------------------------------------------------------
  // KEY FEATURES — a dim static line (.features-line-track, pure CSS,
  // always visible — this is the reduced-motion end-state) gets an accent
  // SVG line drawn over it via DrawSVG as the section scrolls through view.
  // Each feature staggers in: label slides from the side, title/text/
  // bullets fade up from below. Adapts to any feature count.
  // -------------------------------------------------------------------------
  function initFeaturesLine() {
    const wrap = document.querySelector('.features-line-wrap');
    const svg = document.querySelector('.features-line-svg');
    const path = document.querySelector('.features-line-path');
    const items = gsap.utils.toArray('.feature-item');
    if (!wrap || !items.length) return;

    motion.mm.add(motion.breakpoints, (context) => {
      if (context.conditions.reduced) return;

      let pathTween = null;
      if (svg && path) {
        const height = wrap.offsetHeight;
        svg.setAttribute('viewBox', `0 0 24 ${height}`);
        svg.setAttribute('height', height);
        path.setAttribute('d', `M1,0 L1,${height}`);
        gsap.set(path, { drawSVG: '0%' });

        pathTween = gsap.to(path, {
          drawSVG: '100%',
          ease: 'none',
          scrollTrigger: {
            trigger: wrap,
            start: 'top 75%',
            end: 'bottom 60%',
            scrub: 1
          }
        });
      }

      const itemTweens = items.map((item) => {
        const label = item.querySelector('.feature-label');
        const rest = [item.querySelector('.feature-title'), item.querySelector('.feature-text'), item.querySelector('.feature-bullets')].filter(Boolean);

        gsap.set(label, { opacity: 0, x: -16 });
        gsap.set(rest, { opacity: 0, y: 16 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: item,
            start: 'top 82%',
            toggleActions: 'play none none none'
          }
        });
        tl.to(label, { opacity: 1, x: 0, duration: 0.4, ease: 'power2.out' })
          .to(rest, { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out' }, '-=0.25');

        return tl;
      });

      return () => {
        if (pathTween) {
          if (pathTween.scrollTrigger) pathTween.scrollTrigger.kill();
          pathTween.kill();
        }
        itemTweens.forEach((tl) => {
          if (tl.scrollTrigger) tl.scrollTrigger.kill();
          tl.kill();
        });
      };
    });
  }

  // -------------------------------------------------------------------------
  // GALLERY — clip-path wipe + subtle scale-in per item, staggered by
  // position in the grid. Videos autoplay only once in view (muted/loop,
  // paused when scrolled away); tilt/zoom on hover is handled by
  // micro-interactions.js.
  // -------------------------------------------------------------------------
  function initGalleryReveal() {
    const items = gsap.utils.toArray('.gallery-item');
    if (!items.length) return;

    motion.mm.add(motion.breakpoints, (context) => {
      if (context.conditions.reduced) return;

      gsap.set(items, { clipPath: 'inset(15% 0 15% 0)', opacity: 0, scale: 0.96 });

      const tweens = items.map((item, i) =>
        gsap.to(item, {
          clipPath: 'inset(0% 0% 0% 0%)',
          opacity: 1,
          scale: 1,
          duration: 0.6,
          delay: (i % 3) * 0.08,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: item,
            start: 'top 85%',
            toggleActions: 'play none none none'
          }
        })
      );

      return () => {
        tweens.forEach((t) => {
          if (t.scrollTrigger) t.scrollTrigger.kill();
          t.kill();
        });
      };
    });

    // Video autoplay-in-view is independent of reduced-motion (it's content
    // playback, not a scroll effect) — muted+loop, so it stays unobtrusive.
    const videos = document.querySelectorAll('.gallery-media video');
    if (videos.length && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.play().catch(() => {});
          } else {
            entry.target.pause();
          }
        });
      }, { threshold: 0.4 });
      videos.forEach((v) => io.observe(v));
    }
  }

  // -------------------------------------------------------------------------
  // CHALLENGES — problem is always visible; the solution is masked
  // (overflow-hidden wrapper + translateY) until the card scrolls into
  // view. Status badge is data-driven via [data-status]: "solved" stamps in
  // with a quick elastic scale+rotate "impact"; anything else (e.g.
  // "endured") just fades in calmly, no triumphant stamp. Works across
  // multiple .challenges-section groups on the same page.
  // -------------------------------------------------------------------------
  function initChallenges() {
    const cards = gsap.utils.toArray('.challenge-card');
    if (!cards.length) return;

    motion.mm.add(motion.breakpoints, (context) => {
      if (context.conditions.reduced) return;

      const tweens = cards.map((card) => {
        const solution = card.querySelector('.challenge-solution');
        const badge = card.querySelector('.challenge-status');
        const isSolved = card.getAttribute('data-status') === 'solved';

        gsap.set(solution, { yPercent: 100 });
        if (badge) {
          gsap.set(badge, isSolved
            ? { opacity: 0, scale: 1.6, rotate: -8 }
            : { opacity: 0 });
        }

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: card,
            start: 'top 80%',
            toggleActions: 'play none none none'
          }
        });

        tl.to(solution, { yPercent: 0, duration: 0.55, ease: 'power3.out' });

        if (badge) {
          tl.to(badge, isSolved
            ? { opacity: 1, scale: 1, rotate: 0, duration: 0.4, ease: 'back.out(2.5)' }
            : { opacity: 1, duration: 0.6, ease: 'power1.out' },
          '-=0.2');
        }

        return tl;
      });

      return () => {
        tweens.forEach((tl) => {
          if (tl.scrollTrigger) tl.scrollTrigger.kill();
          tl.kill();
        });
      };
    });
  }
})();

// ---------------------------------------------------------------------------
// Gallery — click to enlarge
// ---------------------------------------------------------------------------
// .gallery-media crops every tile to a fixed 16:10 frame via object-fit:
// cover, so with a small gallery (sometimes just one or two images) there's
// no way to see them uncropped or bigger. Independent of the `motion`/GSAP
// gating above so it still works even if those fail to load.
(function initGalleryLightbox() {
  const images = document.querySelectorAll('.gallery-media img');
  if (!images.length) return;

  const overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <button type="button" class="lightbox-close" aria-label="Close">&times;</button>
    <img class="lightbox-img" alt="">
  `;
  document.body.appendChild(overlay);

  const lightboxImg = overlay.querySelector('.lightbox-img');
  const closeBtn = overlay.querySelector('.lightbox-close');
  let lastFocused = null;

  function open(image) {
    lastFocused = document.activeElement;
    lightboxImg.src = image.currentSrc || image.src;
    lightboxImg.alt = image.alt || '';
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  }

  function close() {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocused) lastFocused.focus();
  }

  images.forEach((image) => {
    image.addEventListener('click', () => open(image));
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('is-open')) close();
  });
})();
