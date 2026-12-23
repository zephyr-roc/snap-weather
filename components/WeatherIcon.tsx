'use client';

import React, { useId } from 'react';

interface WeatherIconProps {
  skycon: string;
  size?: number;
  className?: string;
}

/**
 * 1:1 对标 iOS SF Symbols 彩色天气图标风格（Multi-color SVG）
 * 覆盖彩云天气全部 skycon 状态，自带柔和渐变与立体层次
 */
export function WeatherIcon({ skycon, size = 24, className = '' }: WeatherIconProps) {
  const uid = useId().replace(/:/g, '');
  const sunId = `sun-${uid}`;
  const sunGlowId = `glow-${uid}`;
  const cloudId = `cloud-${uid}`;
  const darkCloudId = `dcloud-${uid}`;
  const moonId = `moon-${uid}`;
  const boltId = `bolt-${uid}`;
  const rainId = `rain-${uid}`;

  const renderSun = (cx = 16, cy = 16, r = 6.2) => (
    <g>
      <circle cx={cx} cy={cy} r={r + 3.2} fill={`url(#${sunGlowId})`} />
      <circle cx={cx} cy={cy} r={r} fill={`url(#${sunId})`} />
    </g>
  );

  const renderMoon = (scale = 1, tx = 0, ty = 0) => (
    <g transform={`translate(${tx} ${ty}) scale(${scale})`}>
      <path
        d="M19.6 19.3A8.2 8.2 0 0 1 11.4 7.7a8.2 8.2 0 1 0 9.8 11.3c-.5.2-1 .3-1.6.3Z"
        fill={`url(#${moonId})`}
      />
      <circle cx="22.5" cy="9" r="1.15" fill="#fef3c7" opacity="0.9" />
      <circle cx="19.5" cy="6.2" r="0.7" fill="#e0f2fe" opacity="0.85" />
    </g>
  );

  const renderCloud = (dark = false, ty = 0, scale = 1, tx = 0) => (
    <path
      transform={`translate(${tx} ${ty}) scale(${scale})`}
      d="M9.2 21.8h12.6a4.4 4.4 0 0 0 .5-8.77 6.3 6.3 0 0 0-12.14-1.3A4.7 4.7 0 0 0 9.2 21.8Z"
      fill={`url(#${dark ? darkCloudId : cloudId})`}
    />
  );

  const renderRainDrops = (count: 1 | 2 | 3 | 4) => {
    const sets: Record<number, Array<[number, number, number]>> = {
      1: [[16, 22.8, 3.2]],
      2: [
        [13, 22.6, 3.4],
        [18.8, 22.6, 3.4],
      ],
      3: [
        [11.2, 22.4, 3.6],
        [16, 23.2, 4.1],
        [20.6, 22.4, 3.6],
      ],
      4: [
        [9.8, 22.2, 3.9],
        [13.8, 23.2, 4.4],
        [17.8, 22.2, 3.9],
        [21.6, 23.1, 4.2],
      ],
    };
    return (
      <g stroke={`url(#${rainId})`} strokeWidth="1.95" strokeLinecap="round">
        {sets[count].map(([x, y, len], i) => (
          <line key={i} x1={x} y1={y} x2={x - 1.3} y2={y + len} />
        ))}
      </g>
    );
  };

  const renderSnowDots = (count: 2 | 3 | 4) => {
    const sets: Record<number, Array<[number, number, number]>> = {
      2: [
        [13.2, 24.4, 1.5],
        [18.8, 24.4, 1.5],
      ],
      3: [
        [11.2, 24.2, 1.5],
        [16, 25.8, 1.6],
        [20.8, 24.2, 1.5],
      ],
      4: [
        [10.2, 24, 1.5],
        [14.2, 26, 1.55],
        [18, 24, 1.5],
        [21.8, 26, 1.55],
      ],
    };
    return (
      <g>
        {sets[count].map(([cx, cy, r], i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill="#e0f2fe" />
        ))}
      </g>
    );
  };

  const renderBody = () => {
    switch (skycon) {
      case 'CLEAR_DAY':
        return (
          <g>
            <g stroke="#ffd54f" strokeWidth="1.8" strokeLinecap="round" opacity="0.92">
              <line x1="16" y1="3.6" x2="16" y2="6.3" />
              <line x1="16" y1="25.7" x2="16" y2="28.4" />
              <line x1="3.6" y1="16" x2="6.3" y2="16" />
              <line x1="25.7" y1="16" x2="28.4" y2="16" />
              <line x1="7.2" y1="7.2" x2="9.1" y2="9.1" />
              <line x1="22.9" y1="22.9" x2="24.8" y2="24.8" />
              <line x1="24.8" y1="7.2" x2="22.9" y2="9.1" />
              <line x1="9.1" y1="22.9" x2="7.2" y2="24.8" />
            </g>
            {renderSun(16, 16, 6.7)}
          </g>
        );
      case 'CLEAR_NIGHT':
        return renderMoon(1.08, -1, 0);
      case 'PARTLY_CLOUDY_DAY':
        return (
          <g>
            {renderSun(19.6, 11.4, 5.1)}
            {renderCloud(false, 1.5, 0.94, -0.5)}
          </g>
        );
      case 'PARTLY_CLOUDY_NIGHT':
        return (
          <g>
            {renderMoon(0.82, 5.5, -2)}
            {renderCloud(false, 2, 0.92, -0.8)}
          </g>
        );
      case 'CLOUDY':
        return (
          <g>
            {renderCloud(true, -3.2, 0.78, 5.2)}
            {renderCloud(false, 1.4, 0.98, -1)}
          </g>
        );
      case 'LIGHT_RAIN':
        return (
          <g>
            {renderCloud(false, -1.6, 0.96, 0.4)}
            {renderRainDrops(2)}
          </g>
        );
      case 'MODERATE_RAIN':
        return (
          <g>
            {renderCloud(true, -1.8, 0.96, 0.4)}
            {renderRainDrops(3)}
          </g>
        );
      case 'HEAVY_RAIN':
      case 'STORM_RAIN':
        return (
          <g>
            {renderCloud(true, -2, 0.98, 0.2)}
            {renderRainDrops(4)}
          </g>
        );
      case 'THUNDER_SHOWER':
        return (
          <g>
            {renderCloud(true, -2.5, 0.98, 0.2)}
            <path
              d="M16.8 17.8h-3.4l-2 5.4h2.8l-1.4 5.2 5.7-6.8h-2.9l1.2-3.8Z"
              fill={`url(#${boltId})`}
            />
            {renderRainDrops(2)}
          </g>
        );
      case 'LIGHT_SNOW':
        return (
          <g>
            {renderCloud(false, -2, 0.96, 0.4)}
            {renderSnowDots(2)}
          </g>
        );
      case 'MODERATE_SNOW':
        return (
          <g>
            {renderCloud(false, -2.2, 0.96, 0.4)}
            {renderSnowDots(3)}
          </g>
        );
      case 'HEAVY_SNOW':
      case 'STORM_SNOW':
        return (
          <g>
            {renderCloud(true, -2.2, 0.98, 0.2)}
            {renderSnowDots(4)}
          </g>
        );
      case 'FOG':
        return (
          <g>
            {renderCloud(false, -4.5, 0.88, 1.8)}
            <g stroke="#e2ecf5" strokeWidth="2.1" strokeLinecap="round" opacity="0.88">
              <line x1="6.8" y1="19.5" x2="25.2" y2="19.5" />
              <line x1="9" y1="23.4" x2="23" y2="23.4" />
              <line x1="11.5" y1="27" x2="20.5" y2="27" opacity="0.68" />
            </g>
          </g>
        );
      case 'LIGHT_HAZE':
      case 'MODERATE_HAZE':
      case 'HEAVY_HAZE':
      case 'DUST':
      case 'SAND': {
        const tone = skycon === 'DUST' || skycon === 'SAND' ? '#e7c28a' : '#d6d3cd';
        return (
          <g>
            <circle cx="16" cy="12.5" r="5.2" fill={tone} opacity="0.85" />
            <g stroke={tone} strokeWidth="2.1" strokeLinecap="round">
              <line x1="5.8" y1="17.8" x2="26.2" y2="17.8" opacity="0.92" />
              <line x1="8" y1="22" x2="24" y2="22" opacity="0.8" />
              <line x1="10.8" y1="26" x2="21.2" y2="26" opacity="0.62" />
            </g>
          </g>
        );
      }
      case 'WIND':
        return (
          <g fill="none" strokeLinecap="round" strokeWidth="2.1">
            <path d="M5 12.6h14.6a2.8 2.8 0 1 0-2.6-3.8" stroke="#e0f2fe" />
            <path d="M6.5 17.6h17.8a2.7 2.7 0 1 1-2.5 3.7" stroke="#bae6fd" />
            <path d="M9.5 22.8h9.2a2.1 2.1 0 1 1-2 2.8" stroke="#7dd3fc" opacity="0.85" />
          </g>
        );
      default:
        return (
          <g>
            {renderSun(19.6, 11.4, 5.1)}
            {renderCloud(false, 1.5, 0.94, -0.5)}
          </g>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={`shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.22)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={sunId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff099" />
          <stop offset="52%" stopColor="#ffd03b" />
          <stop offset="100%" stopColor="#ff9f1a" />
        </linearGradient>
        <radialGradient id={sunGlowId} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#ffe57f" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffb300" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={cloudId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#dbeafe" />
        </linearGradient>
        <linearGradient id={darkCloudId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
        <linearGradient id={moonId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="100%" stopColor="#bfdbfe" />
        </linearGradient>
        <linearGradient id={boltId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id={rainId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#bae6fd" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      {renderBody()}
    </svg>
  );
}
