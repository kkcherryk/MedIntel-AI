import { useEffect, useRef } from "react";

// Rotating particle double-helix drawn on a canvas. Purely decorative.
// Respects prefers-reduced-motion (draws one still frame) and pauses on its
// own when the tab is hidden (requestAnimationFrame stops firing).

const STOPS = [
  [56, 189, 248],  // sky
  [96, 165, 250],  // blue
  [167, 139, 250], // violet
  [232, 121, 249], // magenta
];

function colorAt(u) {
  const x = Math.min(0.999, Math.max(0, u)) * (STOPS.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  const a = STOPS[i], b = STOPS[i + 1];
  return [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * f));
}

function rand(seed) {
  // small deterministic PRNG so the cloud looks the same on every mount
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildParticles(steps) {
  const r = rand(42);
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const u = i / (steps - 1);
    // the helix "breaks apart" towards the ends, like dust coming off it
    const edge = Math.pow(Math.abs(u - 0.5) * 2, 2.2);
    for (const strand of [0, 1]) {
      pts.push({ u, strand, dx: 0, dy: 0, dz: 0, size: 3, core: true });
      const cloud = 5 + Math.round(edge * 10);
      for (let k = 0; k < cloud; k++) {
        const spread = 0.18 + edge * 1.1;
        pts.push({
          u: u + (r() - 0.5) * 0.01,
          strand,
          dx: (r() - 0.5) * spread,
          dy: (r() - 0.5) * spread * 0.9,
          dz: (r() - 0.5) * spread,
          size: 0.8 + r() * 2,
          core: false,
        });
      }
    }
    // base-pair rungs
    if (i % 4 === 0) {
      for (let k = 1; k < 11; k++) {
        pts.push({ u, strand: 2, t: k / 11, dx: 0, dy: 0, dz: 0, size: 1.5, core: false });
      }
    }
  }
  const dust = Array.from({ length: 70 }, () => ({
    x: r(), y: r(), z: r(), size: 0.5 + r() * 1.4, speed: 0.004 + r() * 0.012, u: r(),
  }));
  return { pts, dust };
}

export default function DnaHelix({
  className = "",
  cx = 0.5,          // helix centre as a fraction of the canvas width…
  cxWide,            // …and on screens >= 1024px wide, if given
  cy = 0.5,
  tilt = -0.42,      // radians; tilts the helix axis like a diagonal strand
  turns = 2.4,
  speed = 0.35,      // radians per second
  intensity = 1,     // overall opacity multiplier
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    const { pts, dust } = buildParticles(170);
    const colors = Array.from({ length: 101 }, (_, i) => colorAt(i / 100));
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let w = 0, h = 0, dpr = 1, raf = 0, last = performance.now(), t = 0.6;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width; h = rect.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) draw();
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      const centerX = (cxWide !== undefined && w >= 1024 ? cxWide : cx) * w;
      const centerY = cy * h;
      const L = Math.hypot(w, h) * 0.95;
      const R = Math.max(70, Math.min(w, h) * 0.19);
      const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
      const proj = (x, y, z) => {
        const s = 1 + z / (R * 4.5);
        const px = x * s, py = y;
        return [centerX + px * cosT - py * sinT, centerY + px * sinT + py * cosT, s, z];
      };

      ctx.globalCompositeOperation = "lighter";

      // floating dust in the background
      for (const d of dust) {
        const y = ((d.y - t * d.speed * 0.6) % 1 + 1) % 1;
        const [r, g, b] = colors[Math.round(d.u * 100)];
        ctx.fillStyle = `rgba(${r},${g},${b},${0.4 * intensity})`;
        ctx.fillRect(d.x * w, y * h, d.size, d.size);
      }

      for (const p of pts) {
        const y = (p.u - 0.5) * L;
        const theta = p.u * turns * Math.PI * 2 + t;
        let x, z;
        if (p.strand === 2) {
          const ax = R * Math.cos(theta), az = R * Math.sin(theta);
          const bx = -ax, bz = -az;
          x = ax + (bx - ax) * p.t;
          z = az + (bz - az) * p.t;
        } else {
          const th = theta + (p.strand ? Math.PI : 0);
          x = R * Math.cos(th) + p.dx * R;
          z = R * Math.sin(th) + p.dz * R;
        }
        const [X, Y, s, depth] = proj(x, y + p.dy * R, z);
        if (X < -20 || X > w + 20 || Y < -20 || Y > h + 20) continue;
        const near = (depth / R + 1) / 2; // 0 far .. 1 near
        const alpha = (p.strand === 2 ? 0.4 : p.core ? 0.95 : 0.6) * (0.35 + 0.65 * near) * intensity;
        const [r, g, b] = colors[Math.round(Math.min(1, Math.max(0, p.u)) * 100)];
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
        const size = p.size * s;
        if (p.core) {
          // soft glow around the backbone
          ctx.fillStyle = `rgba(${r},${g},${b},${alpha * 0.12})`;
          ctx.beginPath();
          ctx.arc(X, Y, size * 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
        }
        if (size > 1.6) {
          ctx.beginPath();
          ctx.arc(X, Y, size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(X, Y, size, size);
        }
      }
      ctx.globalCompositeOperation = "source-over";
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt * speed;
      draw();
      raf = requestAnimationFrame(frame);
    }

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    if (!reduced) raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [cx, cxWide, cy, tilt, turns, speed, intensity]);

  return <canvas ref={canvasRef} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
