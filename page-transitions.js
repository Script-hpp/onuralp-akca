// ---------------------------------------------------------------------------
// Page transitions — loaded on every page/route of the site
// ---------------------------------------------------------------------------
// Preferred: the native Cross-Document View Transitions API (Chromium 126+).
// That path is pure CSS (`@view-transition` + the ::view-transition-old/new
// (root) keyframes in style.css) — this script does nothing to orchestrate
// it, only refreshes ScrollTrigger (where present) once the incoming page is
// actually revealed.
//
// Fallback (browsers without cross-document view-transition support, e.g.
// Firefox/Safari today): intercepts same-origin internal link clicks, plays
// a quick accent overlay wipe-in, then navigates for real; on arrival, wipes
// the overlay back out. The four project-detail pages include a small
// blocking inline script in <head> (mirroring index.html's own
// intro-pending pattern) that pre-covers the page with the overlay before
// first paint, so there's no flash of unwiped content — this script only
// removes it.
(function initPageTransitions() {
  const html = document.documentElement;
  // 'onpagereveal' is the accurate feature check for cross-document View
  // Transitions specifically — 'startViewTransition' in document only tells
  // you same-document transitions are supported, which arrived earlier.
  const supportsCrossDocumentViewTransitions = 'onpagereveal' in window;

  function reducedMotion() {
    return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function refreshScrollTrigger() {
    if (window.ScrollTrigger) {
      requestAnimationFrame(() => window.ScrollTrigger.refresh());
    }
  }

  // Reset scroll on genuine forward navigations; leave the browser's own
  // scroll restoration alone for back/forward so that still behaves as
  // users expect.
  try {
    const navEntry = performance.getEntriesByType('navigation')[0];
    const isBackForward = navEntry && navEntry.type === 'back_forward';
    if (history.scrollRestoration) {
      history.scrollRestoration = isBackForward ? 'auto' : 'manual';
    }
    if (!isBackForward) {
      window.scrollTo(0, 0);
    }
  } catch (e) {}

  function getOverlay() {
    let overlay = document.querySelector('.page-transition-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'page-transition-overlay';
      overlay.setAttribute('aria-hidden', 'true');
      document.body.appendChild(overlay);
    }
    return overlay;
  }

  function isInternalNavigable(link) {
    if (!link || !link.getAttribute('href')) return false;
    if (link.target && link.target !== '_self') return false;
    if (link.hasAttribute('download')) return false;
    let url;
    try {
      url = new URL(link.href, window.location.href);
    } catch (e) {
      return false;
    }
    if (url.origin !== window.location.origin) return false;
    // Pure same-page hash navigation — no document is actually changing,
    // let the browser/Lenis handle the anchor scroll as normal.
    if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) {
      return false;
    }
    return true;
  }

  if (supportsCrossDocumentViewTransitions) {
    window.addEventListener('pagereveal', refreshScrollTrigger);
    refreshScrollTrigger();
    return; // CSS handles the whole transition; nothing left to orchestrate.
  }

  // --- Fallback for browsers without cross-document View Transitions ---

  // Arrival: wipe the pre-covered overlay away. html.page-transition-pending
  // is only ever added by the project pages' blocking inline script (and
  // only when this same feature-detection said "no native support"), so
  // this naturally no-ops on index.html, which has its own reveal system.
  if (html.classList.contains('page-transition-pending') && !reducedMotion()) {
    const overlay = getOverlay();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        overlay.classList.remove('is-wiping-in');
        overlay.classList.add('is-wiping-out');
      });
    });
  }

  // Departure: wipe in, then perform the real navigation.
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest('a[href]');
    if (!isInternalNavigable(link)) return;
    if (reducedMotion()) return; // let the browser navigate normally, no wipe

    e.preventDefault();
    const destination = link.href;
    const overlay = getOverlay();
    overlay.classList.remove('is-wiping-out');
    overlay.classList.add('is-wiping-in');
    window.setTimeout(() => {
      window.location.href = destination;
    }, 380);
  });

  refreshScrollTrigger();
})();
