import React from 'react';

const PRIDE_SPECKS = [
  { left: '5%', duration: '14s', delay: '0s', size: '0.78rem', symbol: '✦', color: 'rgba(253, 164, 175, 0.68)' },
  { left: '14%', duration: '11.5s', delay: '2.1s', size: '0.62rem', symbol: '◆', color: 'rgba(253, 186, 116, 0.65)' },
  { left: '24%', duration: '15.5s', delay: '0.9s', size: '0.85rem', symbol: '✦', color: 'rgba(253, 224, 71, 0.62)' },
  { left: '34%', duration: '12s', delay: '4.2s', size: '0.68rem', symbol: '·', color: 'rgba(110, 231, 183, 0.78)' },
  { left: '44%', duration: '14.5s', delay: '1.4s', size: '0.78rem', symbol: '✦', color: 'rgba(125, 211, 252, 0.66)' },
  { left: '54%', duration: '10.2s', delay: '3.0s', size: '0.62rem', symbol: '◆', color: 'rgba(196, 181, 253, 0.68)' },
  { left: '63%', duration: '13.8s', delay: '1.7s', size: '0.86rem', symbol: '✦', color: 'rgba(249, 168, 212, 0.64)' },
  { left: '73%', duration: '11.8s', delay: '4.8s', size: '0.65rem', symbol: '·', color: 'rgba(253, 224, 71, 0.75)' },
  { left: '82%', duration: '15s', delay: '2.5s', size: '0.82rem', symbol: '✦', color: 'rgba(110, 231, 183, 0.64)' },
  { left: '91%', duration: '11.2s', delay: '0.8s', size: '0.68rem', symbol: '◆', color: 'rgba(147, 197, 253, 0.66)' },
  { left: '96%', duration: '13s', delay: '3.6s', size: '0.76rem', symbol: '✦', color: 'rgba(196, 181, 253, 0.62)' },
];

export function LgbtqThemeParticles() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-[5]"
    >
      {PRIDE_SPECKS.map((speck, idx) => (
        <span
          key={idx}
          className="lgbtq-speck"
          style={{
            left: speck.left,
            animationDuration: speck.duration,
            animationDelay: speck.delay,
            fontSize: speck.size,
            color: speck.color,
          }}
        >
          {speck.symbol}
        </span>
      ))}
    </div>
  );
}
