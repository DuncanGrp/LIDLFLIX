import React from 'react';

const SNOWFLAKES = [
  { left: '5%', duration: '11s', delay: '0s', size: '0.9rem' },
  { left: '15%', duration: '8s', delay: '2s', size: '0.7rem' },
  { left: '25%', duration: '14s', delay: '1s', size: '1.2rem' },
  { left: '35%', duration: '9s', delay: '4s', size: '0.8rem' },
  { left: '45%', duration: '12s', delay: '0.5s', size: '1rem' },
  { left: '55%', duration: '10s', delay: '3s', size: '0.6rem' },
  { left: '65%', duration: '13s', delay: '1.5s', size: '1.1rem' },
  { left: '75%', duration: '7.5s', delay: '2.5s', size: '0.9rem' },
  { left: '85%', duration: '11.5s', delay: '3.5s', size: '1.3rem' },
  { left: '95%', duration: '9.5s', delay: '0.8s', size: '0.7rem' },
];

export function Snowflakes() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-50">
      {SNOWFLAKES.map((flake, idx) => (
        <span
          key={idx}
          className="snowflake"
          style={{
            left: flake.left,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
            fontSize: flake.size,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
}
