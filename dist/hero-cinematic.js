/**
 * PULPOFFE — HERO BACKGROUND & MOBILE MENU INIT
 * Plays the roasted-bean turntable backdrop directly without the seed-drop intro.
 */
(() => {
  const video = document.getElementById('hero-video');
  const bgLayer = document.getElementById('hero-bg');
  const menu = document.getElementById('menu-toggle');
  const drawer = document.getElementById('mobile-menu');

  function startBackdrop() {
    if (video) {
      try {
        video.muted = true;
        const p = video.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            video.classList.add('playing');
            if (bgLayer) bgLayer.classList.add('rotating-out');
          }).catch(() => {
            if (bgLayer) bgLayer.classList.add('css-rotating');
          });
        } else {
          video.classList.add('playing');
          if (bgLayer) bgLayer.classList.add('rotating-out');
        }
      } catch {
        if (bgLayer) bgLayer.classList.add('css-rotating');
      }
    } else if (bgLayer) {
      bgLayer.classList.add('css-rotating');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startBackdrop, { once: true });
  } else {
    startBackdrop();
  }

  // Mobile navigation drawer toggle (guarded against duplicate binding with shop.js / feedback.js)
  if (menu && drawer && !menu._pulpoffeNavBound) {
    menu._pulpoffeNavBound = true;
    menu.addEventListener('click', () => {
      const open = menu.getAttribute('aria-expanded') === 'true';
      menu.setAttribute('aria-expanded', String(!open));
      drawer.hidden = open;
    });
    drawer.addEventListener('click', (e) => {
      if (e.target.closest('a')) {
        menu.setAttribute('aria-expanded', 'false');
        drawer.hidden = true;
      }
    });
  }
})();
