import { useCallback, useEffect, useRef } from 'react';
import type React from 'react';

export const LONG_PRESS_MS = 320;
export const PRESS_FEEDBACK_DELAY_MS = 85;
export const MOVE_SLOP_PX = 10;

let lastInspectHandledAt = 0;

export function wasRecentWordInspect(windowMs = 450): boolean {
  return typeof performance !== 'undefined' && performance.now() - lastInspectHandledAt < windowMs;
}

export interface UseLongPressOptions {
  disabled?: boolean;
  hapticsEnabled?: boolean;
  onPressStartFeedback?: () => void;
  onPressCancelFeedback?: () => void;
  onInspect: (anchorEl: HTMLElement) => void;
}

export function useLongPress({
  disabled = false,
  hapticsEnabled = true,
  onPressStartFeedback,
  onPressCancelFeedback,
  onInspect,
}: UseLongPressOptions) {
  const timerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const pointerTypeRef = useRef<string>('touch');
  const triggeredRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const cancel = useCallback(() => {
    clearTimers();
    startPosRef.current = null;
    pointerIdRef.current = null;
    onPressCancelFeedback?.();
  }, [clearTimers, onPressCancelFeedback]);

  const fireInspect = useCallback(
    (el: HTMLElement, withHaptics: boolean) => {
      triggeredRef.current = true;
      lastInspectHandledAt = performance.now();
      if (withHaptics && hapticsEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(12);
        } catch {
          // Ignore browser policy errors
        }
      }
      onPressCancelFeedback?.();
      onInspect(el);
    },
    [onInspect, onPressCancelFeedback, hapticsEnabled]
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (disabled || !e.isPrimary) return;
      pointerTypeRef.current = e.pointerType;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      triggeredRef.current = false;
      pointerIdRef.current = e.pointerId;
      startPosRef.current = { x: e.clientX, y: e.clientY };

      const targetEl = e.currentTarget;

      feedbackTimerRef.current = window.setTimeout(() => {
        onPressStartFeedback?.();
      }, PRESS_FEEDBACK_DELAY_MS);

      timerRef.current = window.setTimeout(() => {
        clearTimers();
        fireInspect(targetEl, e.pointerType === 'touch');
      }, LONG_PRESS_MS);
    },
    [disabled, clearTimers, fireInspect, onPressStartFeedback]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (pointerIdRef.current !== e.pointerId || !startPosRef.current) return;
      const dx = e.clientX - startPosRef.current.x;
      const dy = e.clientY - startPosRef.current.y;
      if (Math.hypot(dx, dy) > MOVE_SLOP_PX) {
        cancel();
      }
    },
    [cancel]
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (pointerIdRef.current !== e.pointerId) return;
      cancel();
    },
    [cancel]
  );

  const onPointerCancel = useCallback(() => {
    cancel();
  }, [cancel]);

  const onContextMenu = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (disabled) return;
      e.preventDefault();
      e.stopPropagation();
      const fromTouch = pointerTypeRef.current === 'touch' && triggeredRef.current;
      if (!fromTouch && !triggeredRef.current) {
        cancel();
        fireInspect(e.currentTarget, false);
      }
    },
    [disabled, cancel, fireInspect]
  );

  const onClickCapture = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (disabled) return;
      if (e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        cancel();
        fireInspect(e.currentTarget, false);
        return;
      }
      if (triggeredRef.current) {
        e.preventDefault();
        e.stopPropagation();
        triggeredRef.current = false;
      }
    },
    [disabled, cancel, fireInspect]
  );

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onContextMenu,
    onClickCapture,
  };
}
