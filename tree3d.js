// ============================================================================
// AMAZON GREEN — 3D Topographic Sliced Digital Tree & Spade Motion Engine
// Replaces Spade's 3D sliced coin with a 3D CAD/Contour Amazonian Sumaúma Tree
// ============================================================================

class DigitalTree3D {
  constructor(canvasId, options = {}) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.variant = options.variant || 'hero'; // 'hero' | 'scanner'
    this.slices = [];
    this.angleY = options.initialAngle || 0.4;
    this.angleX = 0.24;
    this.targetTiltX = 0.24;
    this.targetTiltZ = 0;
    this.tiltZ = 0;
    this.scrollBoost = 0;
    this.pulsePhase = 0;
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.buildTreeGeometry();
    this.bindEvents();
    this.resize();
    this.animate();
  }

  // Builds 58 horizontal & canopy cross-section contour slices of a Sumaúma tree
  buildTreeGeometry() {
    this.slices = [];
    const totalLevels = 54;

    for (let i = 0; i < totalLevels; i++) {
      const t = i / (totalLevels - 1); // 0.0 (roots) -> 1.0 (top crown)
      const y = (0.5 - t) * 2.15; // in 3D model units (-1.075 to +1.075, negative Y is up on screen if inverted, let's make y positive = UP)
      const elevation = (t - 0.48) * 2.15; // -1.03 (roots) to +1.12 (crown top)

      if (t < 0.52) {
        // ROOTS & SAPOPEMAS (0..0.18) -> SCULPTED TRUNK (0.18..0.52)
        const rootFactor = Math.max(0, (0.20 - t) / 0.20);
        const trunkTaper = 0.14 + 0.09 * (1 - t / 0.52);
        const baseR = trunkTaper + Math.pow(rootFactor, 1.7) * 0.42;
        const finAmp = Math.pow(rootFactor, 1.4) * 0.24 + 0.018;
        const twist = t * 2.6;

        this.slices.push({
          elevation,
          levelIndex: i,
          t,
          kind: rootFactor > 0.15 ? 'roots' : 'trunk',
          points: this.sampleFlutedLoop(0, 0, baseR, finAmp, 5, twist, 56)
        });
      } else if (t < 0.66) {
        // PRIMARY BOUGHS SPLITTING INTO 3 BRANCHES
        const bt = (t - 0.52) / 0.14; // 0 -> 1
        const spread = bt * 0.44;
        const branchR = 0.115 * (1 - bt * 0.28);
        for (let b = 0; b < 3; b++) {
          const theta = (b * Math.PI * 2) / 3 + bt * 0.35;
          const cx = Math.cos(theta) * spread;
          const cz = Math.sin(theta) * spread;
          this.slices.push({
            elevation,
            levelIndex: i,
            t,
            kind: 'branch',
            points: this.sampleFlutedLoop(cx, cz, branchR, 0.014, 4, theta, 32)
          });
        }
      } else {
        // AMAZONIAN UMBRELLA CROWN CANOPY (Sumaúma / Castanheira layered dome)
        const ct = (t - 0.66) / 0.34; // 0 (lower crown) -> 1 (crown apex)
        // Dome profile: wide umbrella around ct = 0.35, tapering cleanly to apex
        const domeProfile = Math.sin(Math.pow(ct, 0.72) * Math.PI);
        const mainRadius = 0.20 + domeProfile * 0.78;
        const lobeAmp = 0.06 + domeProfile * 0.11;
        const twist = ct * 1.9;

        // Central canopy contour plate
        this.slices.push({
          elevation,
          levelIndex: i,
          t,
          kind: 'canopy',
          isHighlight: (i % 7 === 0),
          points: this.sampleCanopyLoop(0, 0, mainRadius, lobeAmp, twist, 68)
        });

        // Sub-canopy satellite foliage pads on mid levels for rich 3D depth
        if (ct > 0.12 && ct < 0.72 && i % 2 === 0) {
          const satSpread = mainRadius * 0.62;
          const satR = mainRadius * 0.38;
          for (let s = 0; s < 2; s++) {
            const phi = s * Math.PI + ct * 2.2;
            this.slices.push({
              elevation: elevation - 0.015,
              levelIndex: i,
              t,
              kind: 'canopy-sub',
              isHighlight: (i % 6 === 0 && s === 0),
              points: this.sampleFlutedLoop(
                Math.cos(phi) * satSpread,
                Math.sin(phi) * satSpread,
                satR,
                0.035,
                5,
                phi,
                36
              )
            });
          }
        }
      }
    }
  }

  sampleFlutedLoop(cx, cz, baseR, amp,lobes, phase, segments) {
    const pts = [];
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const flute = Math.pow(0.5 + 0.5 * Math.cos(lobes * a + phase), 1.6);
      const r = baseR + amp * flute;
      pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
    }
    return pts;
  }

  sampleCanopyLoop(cx, cz, baseR, amp, phase, segments) {
    const pts = [];
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const organic =
        0.55 * Math.cos(5 * a + phase) +
        0.30 * Math.sin(3 * a - phase * 0.7) +
        0.15 * Math.cos(8 * a + phase * 1.3);
      const r = baseR + amp * organic;
      pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
    }
    return pts;
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    let lastScrollY = window.scrollY;
    window.addEventListener('scroll', () => {
      const dy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      this.scrollBoost = Math.max(-0.045, Math.min(0.045, dy * 0.0012));
    }, { passive: true });

    const parent = this.canvas.parentElement || this.canvas;
    parent.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
      this.targetTiltX = 0.24 + ny * 0.18;
      this.targetTiltZ = nx * 0.12;
    });

    parent.addEventListener('mouseleave', () => {
      this.targetTiltX = 0.24;
      this.targetTiltZ = 0;
    });
  }

  resize() {
    if (!this.canvas) return;
    const parent = this.canvas.parentElement;
    if (!parent || parent.clientWidth === 0 || parent.clientHeight === 0) return;
    this.width = parent.clientWidth;
    this.height = parent.clientHeight;
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  project(x, y, z, cosY, sinY, cosX, sinX, cosZ, sinZ, scale, cx, cy) {
    // Rotate around Y (turntable spin)
    const rx1 = x * cosY - z * sinY;
    const rz1 = x * sinY + z * cosY;
    const ry1 = y;

    // Slight Z tilt from cursor
    const rx2 = rx1 * cosZ - ry1 * sinZ;
    const ry2 = rx1 * sinZ + ry1 * cosZ;

    // Rotate around X (isometric/topographic camera pitch)
    const ry3 = ry2 * cosX - rz1 * sinX;
    const rz3 = ry2 * sinX + rz1 * cosX;

    const fov = 3.8;
    const persp = fov / (fov + rz3 * 0.45);
    return {
      sx: cx + rx2 * scale * persp,
      sy: cy - ry3 * scale * persp,
      depth: rz3
    };
  }

  animate() {
    if (!this.canvas) return;
    if (this.canvas.offsetParent === null || this.width === 0 || this.height === 0) {
      requestAnimationFrame(() => this.animate());
      return;
    }
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.clearRect(0, 0, w, h);

    // Smoothly interpolate angles & sap pulse
    this.angleY += 0.0055 + this.scrollBoost;
    this.scrollBoost *= 0.90;
    this.angleX += (this.targetTiltX - this.angleX) * 0.07;
    this.tiltZ += (this.targetTiltZ - this.tiltZ) * 0.07;
    this.pulsePhase = (this.pulsePhase + 0.012) % 1;

    const cosY = Math.cos(this.angleY);
    const sinY = Math.sin(this.angleY);
    const cosX = Math.cos(this.angleX);
    const sinX = Math.sin(this.angleX);
    const cosZ = Math.cos(this.tiltZ);
    const sinZ = Math.sin(this.tiltZ);

    const scale = Math.min(w, h) * (this.variant === 'scanner' ? 0.37 : 0.39);
    const cx = w * 0.5;
    const cy = h * 0.53;

    // Subtle ground coordinate ring beneath roots
    ctx.save();
    ctx.beginPath();
    for (let a = 0; a <= 64; a++) {
      const ang = (a / 64) * Math.PI * 2;
      const p = this.project(
        Math.cos(ang) * 0.92,
        -1.05,
        Math.sin(ang) * 0.92,
        cosY, sinY, cosX, sinX, cosZ, sinZ, scale, cx, cy
      );
      if (a === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    }
    ctx.strokeStyle = 'rgba(22, 38, 20, 0.16)';
    ctx.setLineDash([3, 5]);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Project all slices and sort back-to-front (Painter's Algorithm)
    const projectedSlices = this.slices.map(slice => {
      // Gentle organic canopy breathing
      const breath = slice.kind.startsWith('canopy')
        ? 1 + Math.sin(this.angleY * 2 + slice.t * 5) * 0.018
        : 1;

      let depthSum = 0;
      const poly = slice.points.map(pt => {
        const p = this.project(
          pt.x * breath,
          slice.elevation,
          pt.z * breath,
          cosY, sinY, cosX, sinX, cosZ, sinZ, scale, cx, cy
        );
        depthSum += p.depth;
        return p;
      });

      return {
        slice,
        poly,
        avgDepth: depthSum / poly.length - slice.elevation * 0.18
      };
    });

    // Sort furthest (largest depth) first so front slices cleanly occlude rear slices
    projectedSlices.sort((a, b) => b.avgDepth - a.avgDepth);

    for (let i = 0; i < projectedSlices.length; i++) {
      const { slice, poly } = projectedSlices[i];
      if (!poly.length) continue;

      ctx.beginPath();
      ctx.moveTo(poly[0].sx, poly[0].sy);
      for (let k = 1; k < poly.length; k++) {
        ctx.lineTo(poly[k].sx, poly[k].sy);
      }
      ctx.closePath();

      // Rising chlorophyll pulse wave from roots -> crown
      const distToPulse = Math.abs(slice.t - this.pulsePhase);
      const isPulsing = distToPulse < 0.045;

      if (isPulsing) {
        ctx.fillStyle = '#E7F7C8';
        ctx.strokeStyle = '#162614';
        ctx.lineWidth = 1.45;
      } else if (slice.isHighlight) {
        ctx.fillStyle = this.variant === 'scanner' ? '#FFFFFF' : '#F4F7EE';
        ctx.strokeStyle = '#162614';
        ctx.lineWidth = 1.25;
      } else if (slice.kind === 'trunk' || slice.kind === 'roots' || slice.kind === 'branch') {
        ctx.fillStyle = this.variant === 'scanner' ? '#FAFBF7' : '#F4F7EE';
        ctx.strokeStyle = '#162614';
        ctx.lineWidth = 1.15;
      } else {
        ctx.fillStyle = this.variant === 'scanner' ? '#FFFFFF' : '#FAFDF6';
        ctx.strokeStyle = '#182913';
        ctx.lineWidth = 1.05;
      }

      ctx.fill();
      ctx.stroke();

      // Electric lime inner highlight rim on pulsed/accent slices
      if (isPulsing || slice.isHighlight) {
        ctx.save();
        ctx.strokeStyle = 'rgba(156, 232, 90, 0.85)';
        ctx.lineWidth = isPulsing ? 1.8 : 0.9;
        ctx.stroke();
        ctx.restore();
      }
    }

    requestAnimationFrame(() => this.animate());
  }
}

// ============================================================================
// SPADE SCROLL REVEAL & ODOMETER NUMBER COUNTER ENGINE
// ============================================================================
class SpadeMotion {
  static initScrollReveals() {
    const revealEls = document.querySelectorAll('[data-reveal]');
    if (!revealEls.length) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          // Trigger any child count-up numbers once
          entry.target.querySelectorAll('[data-count]').forEach(el => {
            if (!el.dataset.counted) {
              el.dataset.counted = 'true';
              SpadeMotion.animateValue(el);
            }
          });
        }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -40px 0px' });

    revealEls.forEach(el => observer.observe(el));
  }

  static animateValue(el) {
    const target = parseFloat(el.dataset.count || '0');
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    const duration = 1100;
    const start = performance.now();

    const step = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = target * eased;
      const formatted = decimals > 0
        ? current.toFixed(decimals)
        : Math.round(current).toLocaleString('pt-BR');
      el.textContent = `${prefix}${formatted}${suffix}`;
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

window.DigitalTree3D = DigitalTree3D;
window.SpadeMotion = SpadeMotion;
