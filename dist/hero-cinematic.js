/**
 * PULPOFFE — REAL COFFEE BEAN FALL, MERGE & ROTATION SEQUENCE
 * 
 * 1. Single authentic photographic bean falls with gravity physics,
 *    impact bounce, and contact shockwave ripple.
 * 2. Bean locks 100% seamlessly into its twin position on the bean heap.
 * 3. Once settled, the background seamlessly transitions into the continuous
 *    rotating turntable cinematography of roasted coffee beans.
 * 4. Replay interaction smoothly resets the sequence anytime.
 */
(()=>{
  const container = document.getElementById('hero-stage-container');
  const stage = document.getElementById('bean-landing-stage');
  const beanImg = document.getElementById('real-falling-bean');
  const video = document.getElementById('hero-video');
  const bgLayer = document.getElementById('hero-bg');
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
  let animTimeout4 = null;

  function updateBeanPosition() {
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (!cw || !ch) return;

    const imgAspect = IMG_W / IMG_H; // ~1.8957
    const containerAspect = cw / ch;

    let renderW, renderH, offsetX, offsetY;

    if (containerAspect > imgAspect) {
      // Container is wider than image aspect ratio: cover width, center vertically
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

  function runFallAndRotateSequence() {
    clearTimeout(animTimeout1);
    clearTimeout(animTimeout2);
    clearTimeout(animTimeout3);
    clearTimeout(animTimeout4);

    // Reset video rotation state
    if (video) {
      video.classList.remove('playing');
    }

    // Reset still background and bean overlay
    if (bgLayer) {
      bgLayer.classList.remove('css-rotating', 'rotating-out');
    }
    stage.classList.remove('rotating-out', 'dropping', 'rippling', 'settled');
    void stage.offsetWidth; // Force CSS reflow

    // Phase 1: Real photographic bean drops under gravity (120ms)
    animTimeout1 = setTimeout(() => {
      stage.classList.add('dropping');
    }, 120);

    // Phase 2: Ground impact, micro-bounce, and shockwave ripple (1000ms)
    animTimeout2 = setTimeout(() => {
      stage.classList.add('rippling');
    }, 1000);

    // Phase 3: Seamless pixel lock into the background image (1350ms)
    animTimeout3 = setTimeout(() => {
      stage.classList.add('settled');
    }, 1350);

    // Phase 4: Smooth transition into continuous rotating coffee beans (1450ms)
    animTimeout4 = setTimeout(() => {
      if (video) {
        try {
          video.muted = true;
          video.currentTime = 0;
          const p = video.play();
          if (p && typeof p.then === 'function') {
            p.then(() => {
              video.classList.add('playing');
              if (bgLayer) bgLayer.classList.add('rotating-out');
              stage.classList.add('rotating-out');
            }).catch(() => {
              if (bgLayer) bgLayer.classList.add('css-rotating');
            });
          } else {
            video.classList.add('playing');
            if (bgLayer) bgLayer.classList.add('rotating-out');
            stage.classList.add('rotating-out');
          }
        } catch (e) {
          if (bgLayer) bgLayer.classList.add('css-rotating');
        }
      } else if (bgLayer) {
        bgLayer.classList.add('css-rotating');
      }
    }, 1450);
  }

  // Recalculate bean geometry on window resize
  window.addEventListener('resize', updateBeanPosition, { passive: true });
  updateBeanPosition();

  // Start sequence once DOM/layout is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      updateBeanPosition();
      runFallAndRotateSequence();
    }, { once: true });
  } else {
    runFallAndRotateSequence();
  }

  // Replay drop button
  if (replayBtn) {
    replayBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      runFallAndRotateSequence();
    });
  }

  // Clicking on background coffee bean field replays the sequence
  container.addEventListener('click', (e) => {
    if (e.target.closest('a') || e.target.closest('button')) return;
    runFallAndRotateSequence();
  });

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
