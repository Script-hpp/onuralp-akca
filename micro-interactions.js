// ---------------------------------------------------------------------------
// Global micro-interactions — loaded on every page/route of the site
// ---------------------------------------------------------------------------
// A thin, deliberately sparse layer: custom cursor (dot + lagging follower),
// magnetic pull on buttons (fill-sweep itself is plain CSS), and a subtle 3D
// tilt-to-cursor on a couple of image/card surfaces. Vanilla JS, no GSAP
// dependency of its own — runs the same way whether or not a given page
// happens to load GSAP too. Disabled outright on touch/coarse-pointer
// devices and prefers-reduced-motion; each piece degrades to "just do
// nothing" if its target elements aren't present on a given page.
(function initMicroInteractions() {
  const coarsePointer = window.matchMedia && matchMedia('(hover: none), (pointer: coarse)').matches;
  const reducedMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (coarsePointer || reducedMotion) return;

  initCustomCursor();
  // .primary everywhere, plus every hero CTA on project detail pages
  // (including the plain "Back to Projects" secondary link).
  initMagneticButtons('.neo-btn.primary, .project-hero .neo-btn', 0.25);
  initTilt('.work-card-cover', 7);
  initTilt('.about-shape', 6);
  initTilt('.gallery-media img', 6);

  // -------------------------------------------------------------------------
  // Custom cursor — small dot tracks exactly, a larger follower lags behind
  // via manual lerp on a rAF loop (the one piece here that genuinely needs a
  // continuous loop; magnetic/tilt only need to react to mousemove itself).
  // -------------------------------------------------------------------------
  function initCustomCursor() {
    const dot = document.createElement('div');
    dot.className = 'custom-cursor-dot';
    dot.setAttribute('aria-hidden', 'true');

    const follower = document.createElement('div');
    follower.className = 'custom-cursor-follower';
    follower.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'custom-cursor-label';
    follower.appendChild(label);

    document.body.append(dot, follower);
    document.documentElement.classList.add('has-custom-cursor');

    let mouseX = -100;
    let mouseY = -100;
    let followerX = -100;
    let followerY = -100;
    let hasMoved = false;

    window.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!hasMoved) {
        hasMoved = true;
        followerX = mouseX;
        followerY = mouseY;
      }
      dot.style.transform = `translate(${mouseX}px, ${mouseY}px)`;
    });

    (function tick() {
      followerX += (mouseX - followerX) * 0.15;
      followerY += (mouseY - followerY) * 0.15;
      follower.style.transform = `translate(${followerX}px, ${followerY}px)`;
      requestAnimationFrame(tick);
    })();

    const hoverSelector = 'a, button, .work-card, input, textarea, [data-cursor-label]';

    document.addEventListener('mouseover', (e) => {
      const target = e.target.closest(hoverSelector);
      if (!target) return;
      follower.classList.add('is-active');
      const customLabel = target.getAttribute('data-cursor-label');
      if (customLabel) {
        label.textContent = customLabel;
        follower.classList.add('has-label');
      }
    });

    document.addEventListener('mouseout', (e) => {
      const target = e.target.closest(hoverSelector);
      if (!target) return;
      follower.classList.remove('is-active', 'has-label');
      label.textContent = '';
    });
  }

  // -------------------------------------------------------------------------
  // Magnetic pull — CSS transition on the element itself smooths every
  // mousemove-driven translate() update, so no manual lerp/rAF needed here.
  // -------------------------------------------------------------------------
  function initMagneticButtons(selector, strength) {
    document.querySelectorAll(selector).forEach((el) => {
      el.addEventListener('mousemove', (e) => {
        const rect = el.getBoundingClientRect();
        const dx = e.clientX - (rect.left + rect.width / 2);
        const dy = e.clientY - (rect.top + rect.height / 2);
        el.style.transform = `translate(${dx * strength}px, ${dy * strength}px)`;
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = '';
      });
    });
  }

  // -------------------------------------------------------------------------
  // Tilt — small rotateX/rotateY toward the cursor, clamped to maxDeg.
  // -------------------------------------------------------------------------
  function initTilt(selector, maxDeg) {
    document.querySelectorAll(selector).forEach((el) => {
      const parent = el.parentElement;
      if (parent) parent.style.perspective = '700px';

      el.addEventListener('mousemove', (e) => {
        const rect = el.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rotateY = (px - 0.5) * maxDeg * 2;
        const rotateX = (0.5 - py) * maxDeg * 2;
        el.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = '';
      });
    });
  }
})();
