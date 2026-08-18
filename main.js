/**
 * Saul Goodman, Attorney at Law
 * Scroll-Scrubbed Canvas Engine & UI Controller
 */

(function () {
  'use strict';

  const FRAME_COUNT = 120;
  const MIN_FRAMES_TO_START = 20;
  const LERP_FACTOR = 0.12;

  // DOM elements
  const canvas = document.getElementById('hero-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const loader = document.getElementById('loader');
  const loaderBar = document.getElementById('loader-bar');

  // State
  const images = new Array(FRAME_COUNT);
  let loadedCount = 0;
  let isReady = false;
  let targetProgress = 0;
  let smoothedProgress = 0;
  let lastRenderedIndex = -1;
  let animationFrameId = null;

  // Reduced motion preference
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /**
   * Format 1-based index to zero-padded 3-digit filename string: e.g. 1 -> "001"
   */
  function getFrameSrc(index) {
    const padded = String(index).padStart(3, '0');
    return `/frames/frame_${padded}.webp`;
  }

  /**
   * Resize canvas backing store to min(devicePixelRatio, 2)
   */
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    const displayWidth = Math.round(width * dpr);
    const displayHeight = Math.round(height * dpr);

    if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
      canvas.width = displayWidth;
      canvas.height = displayHeight;
      // Force re-render on next frame or immediately
      if (lastRenderedIndex >= 0 && images[lastRenderedIndex] && images[lastRenderedIndex].complete) {
        drawFrame(lastRenderedIndex);
      }
    }
  }

  /**
   * Draw image with object-cover calculation (scale to max, center crop)
   */
  function drawFrame(index) {
    let img = images[index];

    // Graceful fallback to nearest loaded frame if specific frame is still loading
    if (!img || !img.complete || img.naturalWidth === 0) {
      if (lastRenderedIndex >= 0 && images[lastRenderedIndex] && images[lastRenderedIndex].complete) {
        img = images[lastRenderedIndex];
      } else {
        // Find closest loaded frame
        for (let i = 0; i < FRAME_COUNT; i++) {
          const checkIdx = (index + i < FRAME_COUNT) ? index + i : index - i;
          if (checkIdx >= 0 && checkIdx < FRAME_COUNT && images[checkIdx] && images[checkIdx].complete && images[checkIdx].naturalWidth > 0) {
            img = images[checkIdx];
            break;
          }
        }
      }
    }

    if (!img || !img.complete || img.naturalWidth === 0) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;

    // Object-cover math
    const scale = Math.max(cw / iw, ch / ih);
    const renderW = Math.round(iw * scale);
    const renderH = Math.round(ih * scale);
    const offsetX = Math.round((cw - renderW) / 2);
    const offsetY = Math.round((ch - renderH) / 2);

    ctx.drawImage(img, offsetX, offsetY, renderW, renderH);
    lastRenderedIndex = index;
  }

  /**
   * Compute normalized scroll progress: scrollY / (scrollHeight - innerHeight)
   */
  function computeProgress() {
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) return 0;
    return Math.min(Math.max(scrollY / maxScroll, 0), 1);
  }

  /**
   * Passive scroll handler
   */
  function onScroll() {
    targetProgress = computeProgress();
    updateHeroFade();
  }

  /**
   * Smoothly fade hero copy out as user scrolls through the hero wrapper
   */
  function updateHeroFade() {
    if (prefersReducedMotion) return;
    const heroWrapper = document.querySelector('.hero-wrapper');
    const heroContent = document.querySelector('.hero-content');
    if (!heroWrapper || !heroContent) return;

    const heroRect = heroWrapper.getBoundingClientRect();
    const heroHeight = heroWrapper.offsetHeight - window.innerHeight;
    if (heroHeight > 0) {
      const heroScrolled = Math.max(0, -heroRect.top);
      // Begin fade after 20% scroll, fully faded by 60% of hero wrapper
      const fadeProgress = Math.min(Math.max((heroScrolled - (heroHeight * 0.15)) / (heroHeight * 0.45), 0), 1);
      heroContent.style.opacity = (1 - fadeProgress).toFixed(3);
      heroContent.style.transform = `translateY(-${(fadeProgress * 32).toFixed(1)}px)`;
      heroContent.style.pointerEvents = fadeProgress > 0.85 ? 'none' : 'auto';
    }
  }

  /**
   * requestAnimationFrame loop
   */
  function renderLoop() {
    // Lerp smoothing: smoothed += (target - smoothed) * 0.12
    smoothedProgress += (targetProgress - smoothedProgress) * LERP_FACTOR;

    // Map to frame index [0, FRAME_COUNT - 1]
    const targetIndex = Math.min(
      Math.max(Math.round(smoothedProgress * (FRAME_COUNT - 1)), 0),
      FRAME_COUNT - 1
    );

    // Only redraw when index changes
    if (targetIndex !== lastRenderedIndex) {
      drawFrame(targetIndex);
    }

    animationFrameId = requestAnimationFrame(renderLoop);
  }

  /**
   * Initialize and Preload Images
   */
  function initPreloading() {
    for (let i = 0; i < FRAME_COUNT; i++) {
      const img = new Image();
      img.src = getFrameSrc(i + 1);

      img.onload = () => {
        loadedCount++;
        const percent = Math.min(Math.round((loadedCount / FRAME_COUNT) * 100), 100);
        if (loaderBar) {
          loaderBar.style.width = `${percent}%`;
        }

        // Once at least 20 frames are ready, begin rendering
        if (!isReady && loadedCount >= MIN_FRAMES_TO_START) {
          isReady = true;
          if (loader) {
            loader.classList.add('is-hidden');
          }

          resizeCanvas();
          targetProgress = computeProgress();
          smoothedProgress = targetProgress;

          if (prefersReducedMotion) {
            // Under prefers-reduced-motion, draw frame 1 once and skip the rAF loop entirely
            drawFrame(0);
          } else {
            drawFrame(Math.round(smoothedProgress * (FRAME_COUNT - 1)));
            renderLoop();
          }
        }
      };

      img.onerror = () => {
        console.error(`Failed to load frame: ${img.src}`);
        loadedCount++;
      };

      images[i] = img;
    }
  }

  /**
   * Setup Intersection Observer for element reveals
   */
  function initReveals() {
    if (prefersReducedMotion) {
      // In reduced motion, reveal everything immediately
      document.querySelectorAll('[data-reveal]').forEach((el) => {
        el.classList.add('is-revealed');
      });
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            obs.unobserve(entry.target); // Reveal once, then unobserve
          }
        });
      },
      {
        threshold: 0.25,
        rootMargin: '0px 0px -10% 0px',
      }
    );

    document.querySelectorAll('[data-reveal]').forEach((el) => {
      observer.observe(el);
    });
  }

  /**
   * Event Listeners
   */
  window.addEventListener('scroll', onScroll, { passive: true });

  window.addEventListener('resize', () => {
    resizeCanvas();
    targetProgress = computeProgress();
  }, { passive: true });

  let initialized = false;
  function start() {
    if (initialized) return;
    initialized = true;
    resizeCanvas();
    initPreloading();
    initReveals();
  }

  // Start preloading and reveals on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
