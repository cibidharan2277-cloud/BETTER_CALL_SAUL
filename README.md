# Saul Goodman, Attorney at Law

A high-performance, scroll-scrubbed web experience built with vanilla HTML, CSS, JavaScript, and Vite.

## Features
- **Scroll-Scrubbed Canvas Engine**: 120-frame WebP sequence rendered onto a single full-bleed `<canvas>` with DPR backing store and zero `<video>` tags.
- **Fluid rAF Interpolation**: RequestAnimationFrame smoothing (`smoothed += (target - smoothed) * 0.12`) with object-cover sub-pixel math.
- **Neo-Grotesque Aesthetic**: Plus Jakarta Sans typography, deep `#0a0a0a` background, and strictly isolated `#c81e28` crimson accent.
- **Frosted Glass & Directional Scrims**: Backdrop blur material with dynamic linear gradient scrims.
- **Staggered Intersection Reveals**: Lightweight IntersectionObserver animations.
- **Responsive & Accessible**: Mobile-optimized layouts at 390px+, minimum 44px touch targets, focus rings, and full `prefers-reduced-motion` support.

## Getting Started

### Install Dependencies
```bash
npm install
```

### Run Dev Server
```bash
npm run dev
```

### Production Build
```bash
npm run build
```
