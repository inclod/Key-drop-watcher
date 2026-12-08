export type HapticPattern = 'tap' | 'toggle' | 'success' | 'alert';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 12,
  toggle: 18,
  success: [14, 36, 22],
  alert: [28, 45, 28],
};

export function triggerHaptic(pattern: HapticPattern, enabled: boolean): void {
  if (!enabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(PATTERNS[pattern]);
  } catch {
    // Ignore vibration errors on restricted devices
  }
}
