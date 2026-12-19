import React from 'react';

const WINTER_FLAKES = [
  { left: '4%', duration: '13s', delay: '0s', size: '0.85rem', symbol: '❄', color: 'rgba(255, 240, 246, 0.72)' },
  { left: '12%', duration: '10.5s', delay: '2.2s', size: '0.65rem', symbol: '✦', color: 'rgba(249, 168, 212, 0.65)' },
  { left: '21%', duration: '15s', delay: '1s', size: '1.05rem', symbol: '❄', color: 'rgba(186, 230, 253, 0.62)' },
  { left: '31%', duration: '11s', delay: '4.5s', size: '0.7rem', symbol: '·', color: 'rgba(255, 245, 250, 0.85)' },
  { left: '40%', duration: '14s', delay: '0.6s', size: '0.9rem', symbol: '❄', color: 'rgba(251, 207, 232, 0.62)' },
  { left: '52%', duration: '9.5s', delay: '3.1s', size: '0.6rem', symbol: '✦', color: 'rgba(216, 180, 254, 0.6)' },
  { left: '61%', duration: '13.5s', delay: '1.8s', size: '1rem', symbol: '❄', color: 'rgba(255, 245, 250, 0.68)' },
  { left: '72%', duration: '11.5s', delay: '5s', size: '0.65rem', symbol: '·', color: 'rgba(186, 230, 253, 0.78)' },
  { left: '81%', duration: '14.5s', delay: '2.6s', size: '0.95rem', symbol: '❄', color: 'rgba(249, 168, 212, 0.58)' },
  { left: '90%', duration: '10.8s', delay: '0.9s', size: '0.7rem', symbol: '✦', color: 'rgba(255, 240, 246, 0.7)' },
  { left: '96%', duration: '12.5s', delay: '3.8s', size: '0.8rem', symbol: '❄', color: 'rgba(216, 180, 254, 0.55)' },
];

export function WinterThemeSnow() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-[5]"
    >
      {WINTER_FLAKES.map((flake, idx) => (
        <span
          key={idx}
          className="winter-flake"
          style={{
            left: flake.left,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
            fontSize: flake.size,
            color: flake.color,
          }}
        >
          {flake.symbol}
        </span>
      ))}
    </div>
  );
}
