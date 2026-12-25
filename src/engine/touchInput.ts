/**
 * Zero-rerender shared input bridge for mobile virtual joystick, touch-look,
 * jump trigger, and active FPS interaction target.
 */
export const mobileInput = {
  moveX: 0, // -1..1
  moveZ: 0, // -1..1 (forward positive)
  lookDeltaX: 0,
  lookDeltaY: 0,
  jumpRequested: false,
  sprinting: false,
  currentTargetId: null as string | null,
};

export function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const narrow = window.innerWidth <= 920;
  return coarse || (hasTouch && narrow);
}
