import { useEffect, useRef } from "react";
import { Icon } from "./AppShell";

// Page header built on a real photograph with slow camera motion (Ken Burns)
// and an optional live overlay: a sweeping laser for the scanner, a heartbeat
// line for beds. All motion is CSS (index.css) and switches off for
// reduced-motion users.

const SHADES = {
  navy: "from-[#0b1736] via-[#0b1736]/75",
  blood: "from-[#16070a] via-[#16070a]/70",
};

function ScanEffect() {
  return (
    <div className="absolute inset-y-0 right-0 w-[60%] overflow-hidden pointer-events-none" aria-hidden="true">
      <div className="scan-sweep absolute inset-y-0 w-[3px] bg-sky-200/90 shadow-[0_0_24px_10px_rgba(56,189,248,0.45)]" />
    </div>
  );
}

// Fine red specks and a few out-of-focus cells drifting with the flow
// (down and to the right), layered over the blood photo.
function BloodFlowEffect() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    let w = 0, h = 0, raf = 0, last = performance.now();
    const specks = Array.from({ length: 90 }, () => ({
      x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.8,
      v: 0.03 + Math.random() * 0.07, a: 0.35 + Math.random() * 0.5,
    }));
    const cells = Array.from({ length: 5 }, () => ({
      x: Math.random(), y: Math.random(), r: 14 + Math.random() * 22,
      v: 0.02 + Math.random() * 0.025, rot: Math.random() * Math.PI,
    }));
    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width; h = rect.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      // blurred foreground cells
      ctx.filter = "blur(6px)";
      for (const c of cells) {
        c.x += c.v * dt; c.y += c.v * 0.55 * dt; c.rot += 0.2 * dt;
        if (c.x > 1.1 || c.y > 1.15) { c.x = 0.3 + Math.random() * 0.5; c.y = -0.15; }
        ctx.save();
        ctx.translate(c.x * w, c.y * h);
        ctx.rotate(c.rot);
        ctx.scale(1, 0.55);
        const g = ctx.createRadialGradient(0, 0, c.r * 0.2, 0, 0, c.r);
        g.addColorStop(0, "rgba(120,0,12,0.55)");
        g.addColorStop(0.75, "rgba(200,20,32,0.55)");
        g.addColorStop(1, "rgba(200,20,32,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, c.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.filter = "none";
      // fine plasma specks
      for (const p of specks) {
        p.x += p.v * dt; p.y += p.v * 0.6 * dt;
        if (p.x > 1.02 || p.y > 1.02) { p.x = 0.25 + Math.random() * 0.75; p.y = -0.02; }
        ctx.fillStyle = `rgba(255,${60 + p.r * 30},${70 + p.r * 20},${p.a})`;
        ctx.beginPath(); ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    }
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" />;
}

function PulseEffect() {
  return (
    <svg className="absolute right-0 bottom-3 w-[60%] h-16 pointer-events-none opacity-80" viewBox="0 0 600 60"
      preserveAspectRatio="none" aria-hidden="true">
      <polyline
        className="pulse-trace"
        points="0,34 120,34 135,34 145,22 155,34 175,34 185,6 195,56 205,30 215,34 330,34 345,34 355,22 365,34 385,34 395,6 405,56 415,30 425,34 600,34"
        fill="none" stroke="#7dd3fc" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round"
      />
    </svg>
  );
}

export default function PhotoBanner({
  image, alt = "", eyebrow, icon, title, subtitle, children,
  motion = "zoom",        // "zoom" | "pan"
  placement = "full",     // "full" | "right" (for smaller photos)
  position = "center",    // object-position of the photo
  shade = "navy",
  effect = null,          // null | "scan" | "pulse" | "blood"
}) {
  const imgMotion = motion === "pan" ? "banner-pan" : "banner-zoom";
  return (
    <div className="relative overflow-hidden rounded-2xl h-[240px] sm:h-[260px] mb-6 shadow-card bg-[#0b1736]">
      <img
        src={image} alt={alt}
        className={`absolute inset-y-0 h-full object-cover ${imgMotion} ${placement === "right" ? "right-0 w-full sm:w-[62%] banner-fade-left" : "inset-x-0 w-full"}`}
        style={{ objectPosition: position }}
      />
      <div className={`absolute inset-0 bg-gradient-to-r ${SHADES[shade] || SHADES.navy} via-35% to-transparent to-75%`} />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/35 to-transparent" />
      {effect === "scan" && <ScanEffect />}
      {effect === "pulse" && <PulseEffect />}
      {effect === "blood" && <BloodFlowEffect />}

      <div className="relative h-full flex flex-col justify-end p-6 sm:p-8 max-w-xl text-white">
        {eyebrow && (
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-sky-200">
            {icon && <Icon name={icon} size={14} />}
            {eyebrow}
          </div>
        )}
        <h1 className="mt-2 text-[26px] sm:text-[30px] leading-tight font-bold tracking-tight drop-shadow">{title}</h1>
        {subtitle && <p className="text-sm text-white/80 mt-1 drop-shadow">{subtitle}</p>}
        {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  );
}

// Glassy stat chip for use inside a banner.
export function BannerChip({ tone = "plain", children }) {
  const tones = {
    plain: "bg-white/15 ring-white/25 text-white",
    alert: "bg-rose-500/35 ring-rose-300/50 text-white",
    warn: "bg-amber-400/30 ring-amber-200/50 text-white",
  };
  return (
    <span className={`rounded-full ring-1 backdrop-blur px-3 py-1 text-xs font-semibold ${tones[tone]}`}>{children}</span>
  );
}
