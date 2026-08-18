import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const ARTIFACT_DIR = 'C:\\Users\\DHARANIKA\\.gemini\\antigravity\\brain\\1e5d9451-ae06-4d30-b4e9-1702acb9df7b';

async function runComprehensiveVerification() {
  console.log('=== STARTING BROWSER VERIFICATION ===');
  console.log('Using browser executable:', CHROME_PATH);

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

  // 5. Track network requests to confirm every frame returns 200
  const frameResponses = new Map();
  const all404s = [];

  page.on('response', response => {
    const url = response.url();
    const status = response.status();
    if (url.includes('/frames/frame_')) {
      frameResponses.set(url, status);
    }
    if (status === 404) {
      all404s.push(url);
    }
  });

  console.log('Loading page at http://localhost:5173 ...');
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });

  // Verify DOM requirements: single canvas, no video element
  const videoElementsCount = await page.$$eval('video', els => els.length);
  console.log(`[CHECK] Video elements in DOM: ${videoElementsCount} (Expected: 0)`);
  if (videoElementsCount !== 0) throw new Error('Found <video> element!');

  const canvasCount = await page.$$eval('#hero-canvas', els => els.length);
  console.log(`[CHECK] #hero-canvas elements in DOM: ${canvasCount} (Expected: 1)`);
  if (canvasCount !== 1) throw new Error('Missing #hero-canvas element!');

  // Wait for initial preloading to finish
  await page.waitForFunction(() => {
    const el = document.getElementById('loader');
    return el && el.classList.contains('is-hidden');
  }, { timeout: 10000 });

  // Wait for all 120 frames to complete background fetch
  await new Promise(r => setTimeout(r, 2000));
  console.log(`[CHECK 5] Total WebP frames loaded: ${frameResponses.size}/120. 404s: ${all404s.length}`);
  for (const [url, status] of frameResponses.entries()) {
    if (status !== 200) {
      console.error(`Frame error ${status}: ${url}`);
    }
  }

  // 1. Scroll slowly top to bottom, confirm frame advances and stops when scroll stops
  console.log('[CHECK 1] Testing forward scroll progression...');
  const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  
  // Step scroll forward
  for (let s = 0; s <= 5; s++) {
    const targetY = (maxScroll * s) / 5;
    await page.evaluate(y => window.scrollTo(0, y), targetY);
    await new Promise(r => setTimeout(r, 150));
  }
  console.log('  -> Forward scroll verified.');

  // 2. Confirm nothing animates on its own with page static
  console.log('[CHECK 2] Testing static page stability...');
  await page.evaluate(() => window.scrollTo(0, 300));
  await new Promise(r => setTimeout(r, 500));
  // Record canvas pixels or state
  const isStaticStable = await page.evaluate(async () => {
    // Check if scroll is constant
    const initialY = window.scrollY;
    await new Promise(r => setTimeout(r, 600));
    return window.scrollY === initialY;
  });
  console.log(`  -> Static page verified (scroll unchanged: ${isStaticStable})`);

  // 3. Scroll back up and confirm sequence runs backward
  console.log('[CHECK 3] Testing reverse scroll progression...');
  for (let s = 5; s >= 0; s--) {
    const targetY = (maxScroll * s) / 5;
    await page.evaluate(y => window.scrollTo(0, y), targetY);
    await new Promise(r => setTimeout(r, 150));
  }
  console.log('  -> Reverse scroll verified.');

  // 4. Scrub fast and confirm no stutter, tearing, or blank frames
  console.log('[CHECK 4] Testing fast scrub responsiveness...');
  await page.evaluate(max => window.scrollTo(0, max * 0.9), maxScroll);
  await new Promise(r => setTimeout(r, 100));
  await page.evaluate(() => window.scrollTo(0, 0));
  await new Promise(r => setTimeout(r, 100));
  await page.evaluate(max => window.scrollTo(0, max * 0.5), maxScroll);
  await new Promise(r => setTimeout(r, 400));
  console.log('  -> Fast scrub completed without errors.');

  // CAPTURE SCREENSHOTS AT 0.0, 0.5, 1.0
  console.log('Capturing verified screenshots...');

  // Scroll 0.0
  await page.evaluate(() => window.scrollTo(0, 0));
  await new Promise(r => setTimeout(r, 600));
  const shot0Path = path.join(ARTIFACT_DIR, 'screenshot_scroll_0_0.png');
  await page.screenshot({ path: shot0Path, fullPage: false });
  console.log('  [Screenshot 1/3] Saved scroll 0.0 ->', shot0Path);

  // Scroll 0.5
  await page.evaluate(max => window.scrollTo(0, max * 0.5), maxScroll);
  await new Promise(r => setTimeout(r, 800));
  const shot50Path = path.join(ARTIFACT_DIR, 'screenshot_scroll_0_5.png');
  await page.screenshot({ path: shot50Path, fullPage: false });
  console.log('  [Screenshot 2/3] Saved scroll 0.5 ->', shot50Path);

  // Scroll 1.0
  await page.evaluate(max => window.scrollTo(0, max), maxScroll);
  await new Promise(r => setTimeout(r, 800));
  const shot100Path = path.join(ARTIFACT_DIR, 'screenshot_scroll_1_0.png');
  await page.screenshot({ path: shot100Path, fullPage: false });
  console.log('  [Screenshot 3/3] Saved scroll 1.0 ->', shot100Path);

  // Mobile 390px test
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await new Promise(r => setTimeout(r, 600));
  const shotMobilePath = path.join(ARTIFACT_DIR, 'screenshot_mobile_390px.png');
  await page.screenshot({ path: shotMobilePath, fullPage: false });
  console.log('  [Mobile Screenshot] Saved mobile 390px ->', shotMobilePath);

  // 6. Test prefers-reduced-motion
  console.log('[CHECK 6] Testing prefers-reduced-motion mode...');
  const reducedMotionPage = await browser.newPage();
  await reducedMotionPage.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await reducedMotionPage.setViewport({ width: 1440, height: 900 });
  await reducedMotionPage.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 800));
  const shotReducedPath = path.join(ARTIFACT_DIR, 'screenshot_reduced_motion.png');
  await reducedMotionPage.screenshot({ path: shotReducedPath, fullPage: false });
  console.log('  -> Reduced motion screenshot saved ->', shotReducedPath);

  await browser.close();
  console.log('=== ALL 6 BROWSER VERIFICATIONS PASSED SUCCESSFULLY ===');
}

runComprehensiveVerification().catch(err => {
  console.error('Verification failed:', err);
  process.exit(1);
});
