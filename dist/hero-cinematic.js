/**
 * PULPOFFE — REAL COFFEE BEAN FALL & MERGE SEQUENCE
 * 
 * Extracts exact geometry of the roasted bean in hero-poster-user.jpg
 * and animates a real photographic bean falling with gravitational physics,
 * landing with an impact bounce and shockwave ripple, then locking 100%
 * seamlessly into its twin position in the background photo.
 */
(()=>{
  const container = document.getElementById('hero-stage-container');
  const stage = document.getElementById('bean-landing-stage');
  const beanImg = document.getElementById('real-falling-bean');
  const replayBtn = document.getElementById('replay-bean-btn');
  const menu = document.getElementById('menu-toggle');
  const drawer = document.getElementById('mobile-menu');

  if (!container || !stage || !beanImg) return;

  // Exact coordinates of the extracted focal bean in hero-poster-user.jpg (800 x 422)
  // Crop origin: (544, 198), Center: (580, 233), Dimensions: (70, 70)
  const IMG_W = 800;
  const IMG_H = 422;
  const BEAN_CX = 580;
  const BEAN_CY = 233;
  const BEAN_CROP_W = 70;
  const BEAN_CROP_H = 70;

  let animTimeout1 = null;
  let animTimeout2 = null;
  let animTimeout3 = null;

  function updateBeanPosition() {
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (!cw || !ch) return;

    const imgAspect = IMG_W / IMG_H; // ~1.8957
    const containerAspect = cw / ch;

    let renderW, renderH, offsetX, offsetY;

    if (containerAspect > imgAspect) {
      // Container is wider than the image: cover width, center vertically
      renderW = cw;
      renderH = cw / imgAspect;
      offsetX = 0;
      offsetY = (ch - renderH) / 2;
    } else {
      // Container is taller: cover height, pin to right
      renderH = ch;
      renderW = ch * imgAspect;
      offsetX = cw - renderW; // right-aligned
      offsetY = 0;
    }

    const targetX = offsetX + (renderW * (BEAN_CX / IMG_W));
    const targetY = offsetY + (renderH * (BEAN_CY / IMG_H));
    const beanW = renderW * (BEAN_CROP_W / IMG_W);
    const beanH = renderH * (BEAN_CROP_H / IMG_H);

    stage.style.left = `${Math.round(targetX - (beanW / 2))}px`;
    stage.style.top = `${Math.round(targetY - (beanH / 2))}px`;
    stage.style.width = `${Math.round(beanW)}px`;
    stage.style.height = `${Math.round(beanH)}px`;
  }

  function runFallAnimation() {
    clearTimeout(animTimeout1);
    clearTimeout(animTimeout2);
    clearTimeout(animTimeout3);

    // Reset all animation states
    stage.classList.remove('dropping', 'rippling', 'settled');
    void stage.offsetWidth; // Force CSS reflow

    // Step 1: Initiate gravity fall
    animTimeout1 = setTimeout(() => {
      stage.classList.add('dropping');
    }, 120);

    // Step 2: Impact shockwave ripple at moment of ground contact
    animTimeout2 = setTimeout(() => {
      stage.classList.add('rippling');
    }, 1000);

    // Step 3: Settle perfectly into the background photo
    animTimeout3 = setTimeout(() => {
      stage.classList.add('settled');
    }, 1350);
  }

  // Recalculate on window resize
  window.addEventListener('resize', updateBeanPosition, { passive: true });
  updateBeanPosition();

  // Run on page load
  if (document.readyState === 'complete') {
    runFallAnimation();
  } else {
    window.addEventListener('load', () => {
      updateBeanPosition();
      runFallAnimation();
    });
  }

  // Also initial kick
  runFallAnimation();

  // Replay button listener
  if (replayBtn) {
    replayBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      runFallAnimation();
    });
  }

  // Clicking on background coffee bean field replays the drop
  container.addEventListener('click', (e) => {
    if (e.target.closest('a') || e.target.closest('button')) return;
    runFallAnimation();
  });

  // Mobile drawer navigation toggle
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
