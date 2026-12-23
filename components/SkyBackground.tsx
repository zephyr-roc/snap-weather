'use client';

import React, { useEffect, useRef } from 'react';
import type { WeatherCategory } from '@/types/weather';

interface SkyBackgroundProps {
  gradient: string;
  category: WeatherCategory;
  rainIntensity: number; // mm/h 0..1+
}

interface Drop {
  x: number;
  y: number;
  len: number;
  speed: number;
  depth: number; // 0..1
  opacity: number;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  drift: number;
  phase: number;
  opacity: number;
}

export function SkyBackground({ gradient, category, rainIntensity }: SkyBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const flashOverlayRef = useRef<HTMLDivElement | null>(null);
  // Safari can sample the document itself beyond the fixed layer. Match the last sky stop.
  const horizon = gradient.match(/(#[\da-f]{6})\s+100%\)$/i)?.[1];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReduced = motionQuery.matches;
    // CSS owns the sky size. The visible window can be shorter when the URL bar expands.
    let width = Math.max(1, canvas.clientWidth);
    let height = Math.max(1, canvas.clientHeight);
    const sizeBitmap = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(width * dpr);
      canvas.height = Math.ceil(height * dpr);
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    };
    sizeBitmap();

    const isRain = category === 'rain' || category === 'thunder';
    const isThunder = category === 'thunder';
    const isSnow = category === 'snow';
    const isNightClear = category === 'clear-night' || category === 'partly-cloudy-night';

    // 根据降水强度动态调节雨丝密度
    const intensityScale = Math.min(1.6, Math.max(0.65, rainIntensity > 0.03 ? 0.8 + rainIntensity * 1.4 : 0.75));
    const dropCount = isRain ? Math.round((width < 640 ? 75 : 130) * intensityScale) : 0;
    const drops: Drop[] = Array.from({ length: dropCount }, () => {
      const depth = Math.random();
      return {
        x: Math.random() * (width + 200) - 100,
        y: Math.random() * height,
        len: 12 + depth * 22,
        speed: (10 + depth * 12) * (isThunder ? 1.25 : 1),
        depth,
        opacity: 0.14 + depth * 0.28,
      };
    });

    const flakeCount = isSnow ? (width < 640 ? 55 : 95) : 0;
    const flakes: Flake[] = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.1 + Math.random() * 2.6,
      speedY: 0.6 + Math.random() * 1.35,
      drift: (Math.random() - 0.5) * 0.45,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.35 + Math.random() * 0.55,
    }));

    const stars = isNightClear
      ? Array.from({ length: width < 640 ? 32 : 58 }, () => ({
          x: Math.random() * width,
          y: Math.random() * height * 0.65,
          r: 0.6 + Math.random() * 1.4,
          phase: Math.random() * Math.PI * 2,
        }))
      : [];

    let rafId = 0;
    let isHidden = document.hidden;
    let lightningTimer = isThunder ? 2400 + Math.random() * 3200 : 0;
    let lightningAlpha = 0;
    let lastTime = performance.now();

    const redraw = () => {
      cancelAnimationFrame(rafId);
      isHidden = document.hidden;
      prefersReduced = motionQuery.matches;
      if (!isHidden) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(render);
      }
    };

    const setLightningPulse = (val: number) => {
      document.documentElement.style.setProperty('--lightning-pulse', val.toFixed(3));
      if (flashOverlayRef.current) {
        flashOverlayRef.current.style.opacity = (val * 0.28).toFixed(3);
      }
    };

    const render = (now: number) => {
      const dt = Math.min(48, now - lastTime);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      // 晴夜闪烁星点
      if (isNightClear && stars.length > 0) {
        for (const s of stars) {
          const twinkle = 0.45 + 0.55 * Math.sin(now * 0.0012 + s.phase);
          ctx.fillStyle = `rgba(255, 255, 255, ${twinkle * 0.65})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 雨天多层景深斜落雨丝
      if (isRain && drops.length > 0) {
        ctx.lineCap = 'round';
        const windSlope = isThunder ? -0.26 : -0.14;
        for (const d of drops) {
          ctx.strokeStyle = `rgba(210, 234, 255, ${d.opacity})`;
          ctx.lineWidth = 0.7 + d.depth * 1.1;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + d.len * windSlope, d.y + d.len);
          ctx.stroke();

          if (!prefersReduced) {
            const step = d.speed * (dt / 16.67);
            d.y += step;
            d.x += step * windSlope * 0.9;
            if (d.y > height + 30) {
              d.y = -30 - Math.random() * 80;
              d.x = Math.random() * (width + 180) - 60;
            }
          }
        }
      }

      // 雪天轻柔飘落雪花
      if (isSnow && flakes.length > 0) {
        for (const f of flakes) {
          ctx.fillStyle = `rgba(245, 250, 255, ${f.opacity})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();

          if (!prefersReduced) {
            const step = dt / 16.67;
            f.y += f.speedY * step;
            f.x += (f.drift + Math.sin(now * 0.001 + f.phase) * 0.35) * step;
            if (f.y > height + 10) {
              f.y = -12;
              f.x = Math.random() * width;
            }
            if (f.x > width + 10) f.x = -10;
            if (f.x < -10) f.x = width + 10;
          }
        }
      }

      // 雷暴偶发闪电脉冲（同步驱动玻璃边缘光晕 --lightning-pulse）
      if (isThunder && !prefersReduced) {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          lightningAlpha = 1;
          lightningTimer = 4200 + Math.random() * 5200;
        }
        if (lightningAlpha > 0.01) {
          lightningAlpha *= Math.pow(0.84, dt / 16.67);
          setLightningPulse(lightningAlpha);
        } else {
          setLightningPulse(0);
        }
      } else {
        setLightningPulse(0);
      }

      if (!prefersReduced && !isHidden) {
        rafId = requestAnimationFrame(render);
      }
    };

    const observer = new ResizeObserver(() => {
      const nextWidth = canvas.clientWidth;
      const nextHeight = canvas.clientHeight;
      if (!nextWidth || !nextHeight || (width === nextWidth && height === nextHeight)) return;
      // Keep particles spread across the sky immediately after a rotation.
      for (const particle of [...drops, ...flakes, ...stars]) {
        particle.x *= nextWidth / width;
        particle.y *= nextHeight / height;
      }
      width = nextWidth;
      height = nextHeight;
      sizeBitmap();
      redraw();
    });
    observer.observe(canvas);
    document.addEventListener('visibilitychange', redraw);
    motionQuery.addEventListener('change', redraw);
    redraw();

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      document.removeEventListener('visibilitychange', redraw);
      motionQuery.removeEventListener('change', redraw);
      setLightningPulse(0);
    };
  }, [category, rainIntensity]);

  return (
    <div
      className="weather-sky pointer-events-none z-0 overflow-hidden transition-[background] duration-1000 ease-out"
      style={{ background: gradient }}
      aria-hidden="true"
    >
      {horizon && <style>{`:root{--sky-horizon:${horizon}}`}</style>}
      {/* 晴天柔和日光光晕 / 夜间氛围光 */}
      {category === 'clear-day' && (
        <>
          <div
            className="animate-drift-slow absolute -right-24 -top-28 h-[420px] w-[420px] rounded-full opacity-55 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(255,244,190,0.85) 0%, rgba(255,214,102,0.35) 45%, transparent 72%)',
            }}
          />
          <div
            className="animate-drift-slow-alt absolute -left-24 top-1/4 h-[340px] w-[520px] rounded-full opacity-25 blur-3xl"
            style={{
              background: 'radial-gradient(ellipse, rgba(255,255,255,0.65) 0%, transparent 70%)',
            }}
          />
        </>
      )}

      {(category === 'partly-cloudy-day' || category === 'cloudy' || category === 'fog') && (
        <>
          <div
            className="animate-drift-slow absolute -left-1/4 top-10 h-64 w-[90%] rounded-full opacity-25 blur-3xl"
            style={{
              background: 'radial-gradient(ellipse, rgba(255,255,255,0.55) 0%, transparent 72%)',
            }}
          />
          <div
            className="animate-drift-slow-alt absolute -right-1/4 top-1/3 h-72 w-[80%] rounded-full opacity-20 blur-3xl"
            style={{
              background: 'radial-gradient(ellipse, rgba(235,244,255,0.5) 0%, transparent 70%)',
            }}
          />
        </>
      )}

      {(category === 'rain' || category === 'thunder') && (
        <div
          className="absolute inset-x-0 bottom-0 h-64 opacity-40"
          style={{
            background:
              'linear-gradient(180deg, transparent 0%, rgba(160, 200, 235, 0.14) 70%, rgba(190, 220, 245, 0.22) 100%)',
          }}
        />
      )}

      {/* Canvas 实时气象粒子层 */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* 雷暴闪电微光层 */}
      <div
        ref={flashOverlayRef}
        className="absolute inset-0 bg-sky-100 opacity-0 transition-opacity duration-75"
      />
    </div>
  );
}
