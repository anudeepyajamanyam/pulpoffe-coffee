/**
 * PULPOFFE — CINEMATIC COFFEE SEED FALL, SPLIT & ZOOM-OUT SEQUENCE
 * 
 * 1. Macro angle of coffee background
 * 2. Ripe coffee cherry falls from top with gravity & soft bounce
 * 3. Cherry splits open, revealing the single-origin bean inside
 * 4. Camera zooms out smoothly into the complete light-mode hero layout
 */
(()=>{
  const container = document.getElementById('hero-stage-container');
  const overlay = document.getElementById('cinematic-overlay');
  const seedStage = document.getElementById('seed-stage');
  const skipBtn = document.getElementById('skip-intro-btn');
  const menu = document.getElementById('menu-toggle');
  const drawer = document.getElementById('mobile-menu');

  if (!container || !overlay || !seedStage) return;

  let isFinished = false;

  function finishAnimation() {
    if (isFinished) return;
    isFinished = true;
    container.classList.remove('macro-zoomed');
    container.classList.add('hero-settled');
    overlay.classList.add('finished');
  }

  // Skip button click
  if (skipBtn) {
    skipBtn.addEventListener('click', finishAnimation);
  }

  // Animation Sequence Timeline
  // Step 1: Start in macro zoom state
  container.classList.add('macro-zoomed');

  // Step 2 (100ms): Seed falls from top and lands with physical bounce
  setTimeout(() => {
    if (isFinished) return;
    seedStage.classList.add('landed');
  }, 120);

  // Step 3 (850ms): Cherry opens/splits revealing the inner coffee bean
  setTimeout(() => {
    if (isFinished) return;
    seedStage.classList.add('opened');
  }, 850);

  // Step 4 (1800ms): Camera zooms out from macro angle to full hero view
  setTimeout(() => {
    if (isFinished) return;
    container.classList.remove('macro-zoomed');
    container.classList.add('hero-settled');
  }, 1800);

  // Step 5 (2500ms): Complete sequence, smoothly fade out seed overlay
  setTimeout(() => {
    finishAnimation();
  }, 2500);

  // Mobile navigation drawer toggle
  if (menu && drawer) {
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
