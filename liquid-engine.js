/* ============================================================
   KernelGhost-gif — Liquid Glass Fluid Spring Engine
   Zero-dependency, GPU-composited, sleeps at 0% CPU when idle.
   ============================================================ */

(function () {
  'use strict';

  if (window.__KG_LIQUID_ENGINE__) return;
  window.__KG_LIQUID_ENGINE__ = true;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---------- Unified Spring Scheduler (sleeps when idle) ----------
  const activeSprings = new Set();
  let rafId = 0;
  let lastTs = 0;
  let pageVisible = !document.hidden;

  class Spring {
    constructor(value, opts = {}) {
      this.value = value;
      this.target = value;
      this.velocity = 0;
      this.stiffness = opts.stiffness ?? 300;
      this.damping = opts.damping ?? 26;
      this.mass = opts.mass ?? 0.9;
      this.epsilon = opts.epsilon ?? 0.002;
      this.vEpsilon = opts.vEpsilon ?? 0.01;
      this.onUpdate = opts.onUpdate || (() => {});
    }

    set(target, instant = false) {
      this.target = target;
      if (instant || reducedMotion.matches) {
        this.value = target;
        this.velocity = 0;
        activeSprings.delete(this);
        this.onUpdate(this.value, 0);
        return;
      }
      if (Math.abs(this.value - target) < this.epsilon && Math.abs(this.velocity) < this.vEpsilon) {
        this.value = target;
        this.velocity = 0;
        activeSprings.delete(this);
        this.onUpdate(this.value, 0);
        return;
      }
      activeSprings.add(this);
      schedule();
    }

    step(dt) {
      const disp = this.value - this.target;
      const accel = (-this.stiffness * disp - this.damping * this.velocity) / this.mass;
      this.velocity += accel * dt;
      this.value += this.velocity * dt;

      if (Math.abs(this.value - this.target) < this.epsilon && Math.abs(this.velocity) < this.vEpsilon) {
        this.value = this.target;
        this.velocity = 0;
        activeSprings.delete(this);
      }
      this.onUpdate(this.value, this.velocity);
    }
  }

  function schedule() {
    if (!rafId && pageVisible && activeSprings.size > 0) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function tick(ts) {
    rafId = 0;
    const dt = lastTs ? clamp((ts - lastTs) / 1000, 0.001, 0.032) : 1 / 60;
    lastTs = ts;
    for (const s of [...activeSprings]) s.step(dt);
    if (activeSprings.size > 0) schedule();
    else lastTs = 0;
  }

  document.addEventListener('visibilitychange', () => {
    pageVisible = !document.hidden;
    if (!pageVisible && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      lastTs = 0;
    } else if (pageVisible && activeSprings.size > 0) {
      schedule();
    }
  });

  // ---------- 1. Floating Capsule Header Scrolled Depth ----------
  const capsule = document.querySelector('.header-capsule');
  if (capsule) {
    const onScroll = () => {
      capsule.classList.toggle('scrolled', window.scrollY > 24);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // ---------- 2. Spring-Driven Sliding Nav Glass Lens ----------
  const nav = document.getElementById('navLinks');
  const lens = document.getElementById('navLens');
  const navAnchors = nav ? Array.from(nav.querySelectorAll('a[data-nav]')) : [];

  if (nav && lens && navAnchors.length) {
    let currentX = 0;
    let currentW = 0;

    const applyLens = () => {
      // Subtle Apple-style velocity stretch during rapid glides
      const stretch = clamp(Math.abs(xSpring.velocity) * 0.012, 0, 10);
      lens.style.transform = `translate3d(${(currentX - stretch / 2).toFixed(2)}px, 0, 0)`;
      lens.style.width = `${Math.max(0, currentW + stretch).toFixed(2)}px`;
    };

    const xSpring = new Spring(0, {
      stiffness: 360,
      damping: 30,
      mass: 0.78,
      onUpdate: v => {
        currentX = v;
        applyLens();
      }
    });

    const wSpring = new Spring(0, {
      stiffness: 340,
      damping: 28,
      mass: 0.82,
      onUpdate: v => {
        currentW = v;
        applyLens();
      }
    });

    function moveLensTo(el, instant = false) {
      if (!el || window.innerWidth <= 720) return;
      const nr = nav.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      if (r.width === 0) return;
      xSpring.set(r.left - nr.left, instant);
      wSpring.set(r.width, instant);
      lens.classList.add('ready');
    }

    const activeAnchor = () => nav.querySelector('a.active') || navAnchors[0];

    // Initial snap
    requestAnimationFrame(() => moveLensTo(activeAnchor(), true));

    let hovered = null;
    navAnchors.forEach(a => {
      a.addEventListener('pointerenter', () => {
        hovered = a;
        moveLensTo(a);
      });
      a.addEventListener('focus', () => {
        hovered = a;
        moveLensTo(a);
      });
    });

    nav.addEventListener('pointerleave', () => {
      hovered = null;
      moveLensTo(activeAnchor());
    });

    // Follow scroll-spy active class changes smoothly
    const classObserver = new MutationObserver(() => {
      if (!hovered) {
        moveLensTo(activeAnchor());
      }
    });
    navAnchors.forEach(a => classObserver.observe(a, { attributes: true, attributeFilter: ['class'] }));

    window.addEventListener('resize', () => {
      moveLensTo(hovered || activeAnchor(), true);
    }, { passive: true });
  }

  // ---------- 3. Cursor Specular Sheen & Subtle 3D Optical Tilt ----------
  if (canHover) {
    const sheenTargets = () => document.querySelectorAll(
      '.glass-capsule, .glass-spotlight, .project-card, .bento-tile, .incident-card, .cdo-card, .arcade-card, .process-step, .cta-card'
    );

    const bindCard = el => {
      if (el.dataset.lgBound === '1') return;
      el.dataset.lgBound = '1';

      const isTiltable = el.classList.contains('stack-card') ||
        el.classList.contains('project-card') ||
        el.classList.contains('incident-card') ||
        el.classList.contains('cdo-card') ||
        el.classList.contains('process-step');

      if (!isTiltable) {
        el.addEventListener('pointermove', e => {
          const r = el.getBoundingClientRect();
          el.style.setProperty('--gx', `${((e.clientX - r.left) / r.width) * 100}%`);
          el.style.setProperty('--gy', `${((e.clientY - r.top) / r.height) * 100}%`);
        }, { passive: true });
        return;
      }

      const maxTilt = el.classList.contains('stack-card') ? 4.5 : 3.8;
      const rx = new Spring(0, { stiffness: 280, damping: 24, onUpdate: v => el.style.setProperty('--lg-rx', `${v.toFixed(3)}deg`) });
      const ry = new Spring(0, { stiffness: 280, damping: 24, onUpdate: v => el.style.setProperty('--lg-ry', `${v.toFixed(3)}deg`) });
      const lift = new Spring(0, { stiffness: 300, damping: 24, onUpdate: v => el.style.setProperty('--lg-lift', `${v.toFixed(2)}px`) });

      el.addEventListener('pointermove', e => {
        if (reducedMotion.matches) return;
        const r = el.getBoundingClientRect();
        const px = clamp((e.clientX - r.left) / r.width, 0, 1);
        const py = clamp((e.clientY - r.top) / r.height, 0, 1);
        el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
        el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
        ry.set((px - 0.5) * maxTilt * 2);
        rx.set((0.5 - py) * maxTilt * 2);
        lift.set(-3);
      }, { passive: true });

      el.addEventListener('pointerleave', () => {
        rx.set(0);
        ry.set(0);
        lift.set(0);
      });
    };

    sheenTargets().forEach(bindCard);

    // Watch projectGrid for re-rendered filtered cards
    const projectGrid = document.getElementById('projectGrid');
    if (projectGrid) {
      new MutationObserver(() => {
        projectGrid.querySelectorAll('.project-card').forEach(bindCard);
      }).observe(projectGrid, { childList: true });
    }

    // ---------- 4. Magnetic Primary Buttons ----------
    document.querySelectorAll('.btn-primary, .header-cta').forEach(btn => {
      const tx = new Spring(0, { stiffness: 340, damping: 22 });
      const ty = new Spring(0, { stiffness: 340, damping: 22 });
      const update = () => {
        btn.style.transform = `translate3d(${tx.value.toFixed(2)}px, ${ty.value.toFixed(2)}px, 0)`;
      };
      tx.onUpdate = update;
      ty.onUpdate = update;

      btn.addEventListener('pointermove', e => {
        if (reducedMotion.matches) return;
        const r = btn.getBoundingClientRect();
        tx.set(clamp((e.clientX - (r.left + r.width / 2)) * 0.14, -7, 7));
        ty.set(clamp((e.clientY - (r.top + r.height / 2)) * 0.18, -5, 5));
      }, { passive: true });

      btn.addEventListener('pointerleave', () => {
        tx.set(0);
        ty.set(0);
      });
    });
  }

  // Expose lightweight runtime status for debugging
  window.KGLiquidRuntime = Object.freeze({
    engine: 'fluid-spring-v1',
    get activeSprings() { return activeSprings.size; }
  });

  // ---------- 5. Subtle Scroll-Linked Spatial Parallax (Hero Stack Card) ----------
  const heroVisual = document.querySelector('.hero-visual');
  if (heroVisual && !reducedMotion.matches) {
    let ticking = false;
    const updateParallax = () => {
      ticking = false;
      const y = window.scrollY;
      if (y < 900) {
        heroVisual.style.transform = `translate3d(0, ${(y * 0.08).toFixed(1)}px, 0)`;
      }
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateParallax);
      }
    }, { passive: true });
  }
})();
