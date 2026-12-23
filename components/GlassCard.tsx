'use client';

import React from 'react';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  tint?: string;
  interactive?: boolean;
  children: React.ReactNode;
}

export function GlassCard({
  tint,
  interactive = false,
  className = '',
  style,
  children,
  ...rest
}: GlassCardProps) {
  return (
    <div
      className={`liquid-glass rounded-[22px] ${
        interactive ? 'liquid-glass-interactive' : ''
      } ${className}`}
      style={{
        backgroundColor: tint ?? 'rgba(18, 36, 62, 0.28)',
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}
