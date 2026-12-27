/**
 * Fire TV / Android TV remote navigation shim.
 *
 * Only active inside the native Android (Capacitor) app, so the website is unaffected.
 * - D-pad arrows move a visible focus ring between interactive elements (spatial navigation)
 * - OK / Enter activates the focused element
 * - On player pages the arrows keep the app's own seek / volume shortcuts; the remote
 *   MENU button brings up the player HUD and moves focus into its controls
 * - The remote BACK button asks __lidlflixTvBack() to drop HUD focus before navigating back
 */

type Direction = 'up' | 'down' | 'left' | 'right';

const INTERACTIVE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  'video[controls]',
  'audio[controls]',
  '[role="button"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

// Text-entry controls keep their native arrow-key behaviour
const EDITABLE_SELECTOR = [
  'input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]):not([type="range"])',
  'textarea',
  'select',
  '[contenteditable="true"]',
].join(',');

const FOCUS_CLASS = 'tv-focus-ring';

const PLAYER_ROUTE_PATTERN = /^#\/(watch\/|bodycams\/watch\/)/;

function isNativeAndroidApp(): boolean {
  try {
    const cap = (window as unknown as {Capacitor?: {isNativePlatform?: () => boolean; getPlatform?: () => string}})
      .Capacitor;
    if (!cap) return false;
    if (typeof cap.getPlatform === 'function') {
      return cap.getPlatform() === 'android';
    }
    return typeof cap.isNativePlatform === 'function' ? cap.isNativePlatform() : false;
  } catch {
    return false;
  }
}

function isPlayerRoute(): boolean {
  return PLAYER_ROUTE_PATTERN.test(window.location.hash || '');
}

function isEditableTarget(target: Element | null): boolean {
  return Boolean(target && target.closest(EDITABLE_SELECTOR));
}

function isInteractive(el: Element | null): el is HTMLElement {
  return Boolean(el && el !== document.body && el instanceof HTMLElement && el.matches(INTERACTIVE_SELECTOR));
}

// ---------------------------------------------------------------------------
// Visibility helpers (memoised per navigation pass to keep TV key handling fast)
// ---------------------------------------------------------------------------

let visibilityCache = new Map<Element, boolean>();

function resetVisibilityCache(): void {
  visibilityCache = new Map();
}

function isNodeVisible(node: Element | null): boolean {
  if (!node || node === document.documentElement || node === document.body) return true;
  const cached = visibilityCache.get(node);
  if (cached !== undefined) return cached;

  let visible = isNodeVisible(node.parentElement);
  if (visible) {
    const el = node as HTMLElement;
    if (el.hidden) {
      visible = false;
    } else {
      const cs = window.getComputedStyle(el);
      visible =
        cs.display !== 'none' &&
        cs.visibility !== 'hidden' &&
        cs.visibility !== 'collapse' &&
        parseFloat(cs.opacity || '1') >= 0.05;
    }
  }
  visibilityCache.set(node, visible);
  return visible;
}

function hasUsableRect(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  return rect.width >= 4 && rect.height >= 4 && Number.isFinite(rect.left) && Number.isFinite(rect.top);
}

/** Checks that the element is actually the top-most thing at its centre (skips elements behind modals). */
function isTopMostAtCentre(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const left = Math.max(rect.left, 1);
  const right = Math.min(rect.right, vw - 1);
  const top = Math.max(rect.top, 1);
  const bottom = Math.min(rect.bottom, vh - 1);

  // Off-screen (e.g. items in a horizontal rail awaiting scrollIntoView): trust visibility checks.
  if (right - left < 2 || bottom - top < 2) return true;

  const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
  return Boolean(hit && (hit === el || el.contains(hit)));
}

function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;
  if (!hasUsableRect(el)) return false;
  if (!isNodeVisible(el)) return false;
  const ownPointerEvents = window.getComputedStyle(el).pointerEvents;
  if (ownPointerEvents === 'none') return false;
  return true;
}

// ---------------------------------------------------------------------------
// Focusable candidate discovery
// ---------------------------------------------------------------------------

/**
 * Some clickable surfaces in the app are divs with `cursor-pointer` rather than
 * buttons. Upgrade them to focusable controls so the remote can reach them.
 */
function upgradeClickableElements(): void {
  const clickables = document.querySelectorAll<HTMLElement>(
    '[class*="cursor-pointer"], [onclick]'
  );
  clickables.forEach((el) => {
    if (el.matches(INTERACTIVE_SELECTOR)) return;
    if (el.closest('button, a[href], [role="button"]')) return;
    if (el.querySelector('button, a[href], input, select, textarea, [role="button"]')) return;
    const tag = el.tagName;
    if (tag !== 'DIV' && tag !== 'SPAN' && tag !== 'LI' && tag !== 'IMG' && tag !== 'ARTICLE' && tag !== 'SECTION') {
      return;
    }
    el.setAttribute('tabindex', '0');
    if (!el.getAttribute('role')) el.setAttribute('role', 'button');
    el.dataset.tvFocusable = '1';
  });
}

function getCandidates(): HTMLElement[] {
  resetVisibilityCache();
  upgradeClickableElements();
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(INTERACTIVE_SELECTOR));
  return nodes.filter((el) => isElementVisible(el) && isTopMostAtCentre(el));
}

// ---------------------------------------------------------------------------
// Spatial navigation
// ---------------------------------------------------------------------------

function focusElement(el: HTMLElement): void {
  el.focus({preventScroll: true});
  try {
    el.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'smooth'});
  } catch {
    el.scrollIntoView();
  }
}

function pickInitialCandidate(candidates: HTMLElement[]): HTMLElement | null {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const onScreen = candidates.filter((el) => {
    const r = el.getBoundingClientRect();
    return r.right > 0 && r.bottom > 0 && r.left < vw && r.top < vh;
  });
  const pool = onScreen.length ? onScreen : candidates;
  const sorted = [...pool].sort((a, b) => {
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    const rowDiff = Math.round(ra.top / 80) - Math.round(rb.top / 80);
    if (rowDiff !== 0) return rowDiff;
    return ra.left - rb.left;
  });
  return sorted[0] || null;
}

function pickBottomCandidate(candidates: HTMLElement[]): HTMLElement | null {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const onScreen = candidates.filter((el) => {
    const r = el.getBoundingClientRect();
    return r.right > 0 && r.bottom > 0 && r.left < vw && r.top < vh;
  });
  const pool = onScreen.length ? onScreen : candidates;
  const sorted = [...pool].sort((a, b) => {
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    const rowDiff = Math.round(rb.bottom / 80) - Math.round(ra.bottom / 80);
    if (rowDiff !== 0) return rowDiff;
    return ra.left - rb.left;
  });
  return sorted[0] || null;
}

function findNextCandidate(
  current: HTMLElement,
  candidates: HTMLElement[],
  dir: Direction
): HTMLElement | null {
  const cr = current.getBoundingClientRect();
  const ccx = cr.left + cr.width / 2;
  const ccy = cr.top + cr.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const el of candidates) {
    if (el === current || el.contains(current) || current.contains(el)) continue;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = cx - ccx;
    const dy = cy - ccy;

    let primary = 0;
    let perp = 0;
    let maxPerp = 0;

    if (dir === 'right') {
      if (dx <= 1) continue;
      primary = dx;
      perp = Math.abs(dy);
      maxPerp = Math.max(cr.height, r.height) * 3 + 80;
    } else if (dir === 'left') {
      if (dx >= -1) continue;
      primary = -dx;
      perp = Math.abs(dy);
      maxPerp = Math.max(cr.height, r.height) * 3 + 80;
    } else if (dir === 'down') {
      if (dy <= 1) continue;
      primary = dy;
      perp = Math.abs(dx);
      maxPerp = Math.max(cr.width, r.width) * 2.5 + 120;
    } else {
      if (dy >= -1) continue;
      primary = -dy;
      perp = Math.abs(dx);
      maxPerp = Math.max(cr.width, r.width) * 2.5 + 120;
    }

    if (perp > maxPerp) continue;

    const score = primary + perp * 3;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best;
}

function moveFromCurrent(dir: Direction): boolean {
  const candidates = getCandidates();
  if (!candidates.length) return false;

  const active = document.activeElement;
  if (!isInteractive(active) || !candidates.includes(active)) {
    return false;
  }

  const next = findNextCandidate(active, candidates, dir);
  if (next) {
    focusElement(next);
    return true;
  }
  return false;
}

function moveFromBody(dir: Direction): boolean {
  const candidates = getCandidates();
  if (!candidates.length) return false;
  const initial = pickInitialCandidate(candidates);
  if (!initial) return false;
  focusElement(initial);
  return true;
}

// ---------------------------------------------------------------------------
// Activation helpers
// ---------------------------------------------------------------------------

function activateElement(el: HTMLElement): void {
  el.click();
}

function dispatchSyntheticKey(key: string): void {
  const down = new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true});
  (down as unknown as {__lidlflixSynthetic?: boolean}).__lidlflixSynthetic = true;
  window.dispatchEvent(down);
  const up = new KeyboardEvent('keyup', {key, bubbles: true, cancelable: true});
  (up as unknown as {__lidlflixSynthetic?: boolean}).__lidlflixSynthetic = true;
  window.dispatchEvent(up);
}

/** Nudges the player surface with a synthetic mousemove so the HUD auto-show logic fires. */
function wakePlayerControls(): void {
  const cx = Math.round(window.innerWidth / 2);
  const cy = Math.round(window.innerHeight / 2);
  const target = document.elementFromPoint(cx, cy) || document.body;
  const bubble = {bubbles: true, cancelable: true, clientX: cx, clientY: cy, view: window};
  target.dispatchEvent(new MouseEvent('mousemove', bubble));
  target.dispatchEvent(new MouseEvent('pointermove', bubble));
}

// ---------------------------------------------------------------------------
// Key handling
// ---------------------------------------------------------------------------

function directionForKey(key: string): Direction | null {
  if (key === 'ArrowUp') return 'up';
  if (key === 'ArrowDown') return 'down';
  if (key === 'ArrowLeft') return 'left';
  if (key === 'ArrowRight') return 'right';
  return null;
}

function consumeEvent(e: KeyboardEvent): void {
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation();
}

function onKeyDown(e: KeyboardEvent): void {
  if ((e as unknown as {__lidlflixSynthetic?: boolean}).__lidlflixSynthetic) return;

  const key = e.key;
  const dir = directionForKey(key);
  const isEnter = key === 'Enter';
  const isMenuKey = key === 'ContextMenu';

  const target = e.target instanceof Element ? e.target : null;
  const editing = isEditableTarget(target);

  // Inside text fields: left/right move the text cursor, up/down can leave the field.
  if (editing && !(key === 'ArrowUp' || key === 'ArrowDown')) return;

  if (isMenuKey) {
    consumeEvent(e);
    if (isPlayerRoute()) {
      wakePlayerControls();
      window.setTimeout(() => {
        const active = document.activeElement;
        if (isInteractive(active) && isElementVisible(active)) return;
        const candidates = getCandidates();
        const targetEl = pickBottomCandidate(candidates);
        if (targetEl) focusElement(targetEl);
      }, 160);
    }
    return;
  }

  if (isPlayerRoute()) {
    if (dir) {
      const active = document.activeElement;
      const activeInteractive = isInteractive(active);
      if (!activeInteractive) {
        // Let the player's built-in shortcuts handle seek (left/right) and volume (up/down)
        return;
      }
      resetVisibilityCache();
      if (!isElementVisible(active)) {
        active.blur();
        return;
      }
      if (moveFromCurrent(dir)) {
        consumeEvent(e);
        wakePlayerControls();
      }
      return;
    }

    if (isEnter) {
      const active = document.activeElement;
      if (isInteractive(active)) {
        resetVisibilityCache();
        if (isElementVisible(active)) {
          consumeEvent(e);
          activateElement(active);
          wakePlayerControls();
          return;
        }
        active.blur();
      }
      // No control focused: OK toggles play/pause via the player's Space shortcut
      consumeEvent(e);
      dispatchSyntheticKey(' ');
    }
    return;
  }

  // Browse / menu pages ------------------------------------------------------
  if (dir) {
    const active = document.activeElement;
    if (isInteractive(active)) {
      resetVisibilityCache();
      if (!isElementVisible(active)) {
        active.blur();
        return;
      }
      if (moveFromCurrent(dir)) {
        consumeEvent(e);
      }
      return;
    }
    if (moveFromBody(dir)) {
      consumeEvent(e);
    }
    return;
  }

  if (isEnter) {
    const active = document.activeElement;
    if (isInteractive(active)) {
      resetVisibilityCache();
      if (isElementVisible(active)) {
        consumeEvent(e);
        activateElement(active);
        return;
      }
      active.blur();
    }
    if (moveFromBody('down')) {
      consumeEvent(e);
    }
  }
}

// ---------------------------------------------------------------------------
// Install
// ---------------------------------------------------------------------------

function installFocusRingStyles(): void {
  if (document.getElementById('tv-focus-ring-styles')) return;
  const style = document.createElement('style');
  style.id = 'tv-focus-ring-styles';
  style.textContent = `
    .${FOCUS_CLASS} {
      outline: 4px solid #FFD100 !important;
      outline-offset: 3px !important;
      box-shadow: 0 0 0 2px rgba(9, 11, 16, 0.9), 0 0 26px rgba(255, 209, 0, 0.55) !important;
      border-radius: 8px;
    }
  `;
  document.head.appendChild(style);
}

function installNativeBackHandler(): void {
  (window as unknown as {__lidlflixTvBack?: () => boolean}).__lidlflixTvBack = () => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || active === document.body) return false;
    if (isEditableTarget(active)) {
      active.blur();
      return true;
    }
    if (isPlayerRoute() && isInteractive(active)) {
      // First BACK dismisses HUD navigation so arrows go back to playback shortcuts
      active.blur();
      return true;
    }
    return false;
  };
}

function activateTvNavigation(): void {
  installFocusRingStyles();
  installNativeBackHandler();

  document.addEventListener(
    'focusin',
    (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement) || target === document.body) return;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
        return;
      }
      target.classList.add(FOCUS_CLASS);
    },
    true
  );

  document.addEventListener(
    'focusout',
    (e) => {
      const target = e.target;
      if (target instanceof HTMLElement) {
        target.classList.remove(FOCUS_CLASS);
      }
    },
    true
  );

  window.addEventListener('keydown', onKeyDown, true);
}

export function installTvNavigation(): void {
  // The Capacitor bridge may be injected slightly after the app bundle starts,
  // so poll briefly until the native platform is detectable.
  let attempts = 0;
  const tryInstall = () => {
    if ((window as unknown as {__lidlflixTvInstalled?: boolean}).__lidlflixTvInstalled) return;
    if (!isNativeAndroidApp()) {
      attempts += 1;
      if (attempts < 40) {
        window.setTimeout(tryInstall, 250);
      }
      return;
    }
    (window as unknown as {__lidlflixTvInstalled?: boolean}).__lidlflixTvInstalled = true;
    activateTvNavigation();
  };
  tryInstall();
}
