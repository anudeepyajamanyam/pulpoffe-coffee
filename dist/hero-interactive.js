/**
 * PULPOFFE — DYNAMIC FLOATING COFFEE BEAN ANIMATION & PARALLAX PHYSICS
 * Inspired by dynamic motion branding & Instagram reel animation:
 * - Floating 3D coffee beans with organic drift & gentle rotation
 * - Smooth cursor mouse parallax with inertia
 * - Warm atmospheric roast micro-particles
 */
(()=>{
  const canvas = document.getElementById('hero-beans-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0, height = 0, dpr = 1;
  let mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let isMouseActive = false;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.parentElement.offsetWidth;
    height = canvas.parentElement.offsetHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  // Mouse interaction
  window.addEventListener('mousemove', (e) => {
    isMouseActive = true;
    const nx = (e.clientX / window.innerWidth) * 2 - 1; // -1 to 1
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    mouse.targetX = nx;
    mouse.targetY = ny;
  });

  window.addEventListener('mouseleave', () => {
    mouse.targetX = 0;
    mouse.targetY = 0;
  });

  // Coffee Bean Drawing Routine (Procedural High-Detail Roasted Bean)
  function drawCoffeeBean(ctx, size, tone = '#4A2E1B') {
    ctx.save();
    
    // Outer shadow / glow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = size * 0.25;
    ctx.shadowOffsetX = size * 0.08;
    ctx.shadowOffsetY = size * 0.12;

    // Bean Main Body Gradient
    const grad = ctx.createLinearGradient(-size * 0.6, -size * 0.4, size * 0.6, size * 0.4);
    grad.addColorStop(0, '#6A4428');
    grad.addColorStop(0.35, '#422817');
    grad.addColorStop(0.7, '#2D190E');
    grad.addColorStop(1, '#1A0C06');

    ctx.fillStyle = grad;
    ctx.beginPath();
    // Organic rounded coffee bean oval
    const rx = size * 0.58;
    const ry = size * 0.38;
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Reset shadow for internal details
    ctx.shadowColor = 'transparent';

    // Highlight rim
    ctx.strokeStyle = 'rgba(212, 175, 122, 0.22)';
    ctx.lineWidth = size * 0.035;
    ctx.beginPath();
    ctx.ellipse(-size * 0.04, -size * 0.04, rx * 0.88, ry * 0.82, -0.05, Math.PI * 0.8, Math.PI * 1.8);
    ctx.stroke();

    // Central Crease (The characteristic S-curve crack of a roasted coffee bean)
    ctx.strokeStyle = '#120703';
    ctx.lineWidth = size * 0.07;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-rx * 0.75, ry * 0.08);
    ctx.bezierCurveTo(
      -rx * 0.25, -ry * 0.35,
      rx * 0.2, ry * 0.38,
      rx * 0.72, -ry * 0.05
    );
    ctx.stroke();

    // Crease inner warm glow line
    ctx.strokeStyle = 'rgba(196, 150, 94, 0.35)';
    ctx.lineWidth = size * 0.025;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.7, ry * 0.05);
    ctx.bezierCurveTo(
      -rx * 0.25, -ry * 0.32,
      rx * 0.2, ry * 0.35,
      rx * 0.68, -ry * 0.08
    );
    ctx.stroke();

    ctx.restore();
  }

  // Floating Beans Definitions (Configured across depth planes)
  const beans = [
    { x: 0.62, y: 0.22, baseSize: 42, depth: 0.7, speed: 0.6, rot: 0.4, rotSpeed: 0.15, phase: 0 },
    { x: 0.88, y: 0.35, baseSize: 58, depth: 1.0, speed: 0.8, rot: -0.6, rotSpeed: -0.2, phase: 1.8 },
    { x: 0.72, y: 0.68, baseSize: 48, depth: 0.85, speed: 0.7, rot: 1.2, rotSpeed: 0.18, phase: 3.2 },
    { x: 0.54, y: 0.82, baseSize: 36, depth: 0.5, speed: 0.5, rot: -1.1, rotSpeed: -0.12, phase: 4.5 },
    { x: 0.94, y: 0.78, baseSize: 50, depth: 0.9, speed: 0.75, rot: 0.8, rotSpeed: 0.16, phase: 2.4 },
    { x: 0.48, y: 0.15, baseSize: 32, depth: 0.4, speed: 0.45, rot: 2.1, rotSpeed: 0.1, phase: 5.1 },
  ];

  // Ambient Golden Sparks
  const sparks = Array.from({ length: 22 }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: 1 + Math.random() * 2.2,
    alpha: 0.2 + Math.random() * 0.5,
    speedY: 0.0003 + Math.random() * 0.0006,
    speedX: (Math.random() - 0.5) * 0.0002,
    seed: Math.random() * 10
  }));

  let startTime = performance.now();

  function animate(now) {
    const time = (now - startTime) * 0.001;

    // Inertial lerp for mouse parallax
    mouse.x += (mouse.targetX - mouse.x) * 0.05;
    mouse.y += (mouse.targetY - mouse.y) * 0.05;

    ctx.clearRect(0, 0, width, height);

    // Draw Ambient Gold Particles
    ctx.fillStyle = '#E2BA7D';
    for (let s of sparks) {
      s.y -= s.speedY;
      s.x += s.speedX + Math.sin(time + s.seed) * 0.0003;
      if (s.y < 0) { s.y = 1; s.x = Math.random(); }
      
      const px = s.x * width + mouse.x * 12;
      const py = s.y * height + mouse.y * 12;
      const pulsingAlpha = s.alpha * (0.6 + 0.4 * Math.sin(time * 2 + s.seed));

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, pulsingAlpha));
      ctx.beginPath();
      ctx.arc(px, py, s.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw Floating Coffee Beans
    for (let b of beans) {
      // Bobbing sine waves
      const floatY = Math.sin(time * b.speed + b.phase) * (14 * b.depth);
      const floatX = Math.cos(time * b.speed * 0.8 + b.phase) * (8 * b.depth);
      
      // Cursor parallax
      const parallaxX = mouse.x * (45 * b.depth);
      const parallaxY = mouse.y * (35 * b.depth);

      const posX = b.x * width + floatX + parallaxX;
      const posY = b.y * height + floatY + parallaxY;
      const currentRot = b.rot + Math.sin(time * b.rotSpeed + b.phase) * 0.25;

      ctx.save();
      ctx.translate(posX, posY);
      ctx.rotate(currentRot);
      ctx.globalAlpha = 0.4 + b.depth * 0.55;

      // Blur deeper beans for realistic depth of field
      if (b.depth < 0.6) {
        ctx.filter = 'blur(1.5px)';
      }

      drawCoffeeBean(ctx, b.baseSize);
      ctx.restore();
    }

    requestAnimationFrame(animate);
  }

  requestAnimationFrame(animate);

  // Mobile menu toggle
  const menu = document.getElementById('menu-toggle');
  const drawer = document.getElementById('mobile-menu');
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
