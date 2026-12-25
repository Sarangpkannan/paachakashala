import { useEffect, useState } from 'react';

export type DeviceClass = 'mobile' | 'tablet' | 'desktop';
export type OrientationKind = 'landscape' | 'portrait';

export interface ViewportState {
  width: number;
  height: number;
  aspect: number;
  orientation: OrientationKind;
  deviceClass: DeviceClass;
  isTouch: boolean;
  isNativeFullscreen: boolean;
  isImmersiveFallback: boolean;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
}

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
};

type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

let immersiveFallbackActive = false;
const fallbackListeners = new Set<() => void>();

function notifyFallbackListeners() {
  fallbackListeners.forEach((fn) => fn());
}

export function isNativeFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDoc;
  const el = (document.getElementById('root') ?? document.documentElement) as FullscreenEl;
  return Boolean(
    (doc.fullscreenEnabled || doc.webkitFullscreenEnabled) &&
      (el.requestFullscreen || el.webkitRequestFullscreen)
  );
}

export function getNativeFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDoc;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export function isFullscreenActive(): boolean {
  return Boolean(getNativeFullscreenElement()) || immersiveFallbackActive;
}

async function tryLockLandscape(): Promise<void> {
  try {
    const orientation = screen?.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
    }
  } catch {
    // Orientation lock is unsupported on iOS Safari, many desktop browsers, or non-fullscreen contexts
  }
}

function tryUnlockOrientation(): void {
  try {
    const orientation = screen?.orientation as ScreenOrientation & {
      unlock?: () => void;
    };
    if (orientation && typeof orientation.unlock === 'function') {
      orientation.unlock();
    }
  } catch {
    // Ignore
  }
}

function triggerViewportRecalc(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event('resize'));
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  setTimeout(() => window.dispatchEvent(new Event('resize')), 180);
}

export async function enterImmersiveFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const target = (document.getElementById('root') ?? document.documentElement) as FullscreenEl;

  if (isNativeFullscreenSupported()) {
    try {
      if (target.requestFullscreen) {
        await target.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } else if (target.webkitRequestFullscreen) {
        await target.webkitRequestFullscreen();
      }
      await tryLockLandscape();
      triggerViewportRecalc();
      return true;
    } catch {
      // Fall through to immersive fallback if browser rejects fullscreen
    }
  }

  // Graceful immersive fallback (e.g., iOS Safari or restricted webviews)
  immersiveFallbackActive = true;
  document.documentElement.classList.add('immersive-fallback');
  try {
    window.scrollTo(0, 1);
  } catch {
    // Ignore
  }
  notifyFallbackListeners();
  triggerViewportRecalc();
  return true;
}

export async function exitImmersiveFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  const doc = document as FullscreenDoc;

  if (getNativeFullscreenElement()) {
    try {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    } catch {
      // Ignore
    }
  }

  tryUnlockOrientation();

  if (immersiveFallbackActive) {
    immersiveFallbackActive = false;
    document.documentElement.classList.remove('immersive-fallback');
    notifyFallbackListeners();
  }

  triggerViewportRecalc();
}

export async function toggleImmersiveFullscreen(): Promise<boolean> {
  if (isFullscreenActive()) {
    await exitImmersiveFullscreen();
    return false;
  }
  return enterImmersiveFullscreen();
}

function readViewportState(): ViewportState {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 720,
      aspect: 16 / 9,
      orientation: 'landscape',
      deviceClass: 'desktop',
      isTouch: false,
      isNativeFullscreen: false,
      isImmersiveFallback: false,
      isFullscreen: false,
      fullscreenSupported: false,
    };
  }

  const vv = window.visualViewport;
  const width = Math.round(vv?.width ?? window.innerWidth);
  const height = Math.round(vv?.height ?? window.innerHeight);
  const aspect = height > 0 ? width / height : 1.77;
  const orientation: OrientationKind = width >= height ? 'landscape' : 'portrait';

  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const isTouch = coarse || (hasTouch && Math.min(width, height) <= 1024);

  const minDim = Math.min(width, height);
  const maxDim = Math.max(width, height);
  let deviceClass: DeviceClass = 'desktop';
  if (isTouch) {
    deviceClass = minDim <= 560 && maxDim <= 960 ? 'mobile' : 'tablet';
  } else if (maxDim <= 920) {
    deviceClass = 'mobile';
  }

  const isNativeFs = Boolean(getNativeFullscreenElement());
  const isFallback = immersiveFallbackActive;

  return {
    width,
    height,
    aspect,
    orientation,
    deviceClass,
    isTouch,
    isNativeFullscreen: isNativeFs,
    isImmersiveFallback: isFallback,
    isFullscreen: isNativeFs || isFallback,
    fullscreenSupported: isNativeFullscreenSupported(),
  };
}

export function useViewportState(): ViewportState {
  const [state, setState] = useState<ViewportState>(readViewportState);

  useEffect(() => {
    const update = () => setState(readViewportState());

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    document.addEventListener('fullscreenchange', update);
    document.addEventListener('webkitfullscreenchange', update);
    fallbackListeners.add(update);

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
      document.removeEventListener('fullscreenchange', update);
      document.removeEventListener('webkitfullscreenchange', update);
      fallbackListeners.delete(update);
    };
  }, []);

  return state;
}
