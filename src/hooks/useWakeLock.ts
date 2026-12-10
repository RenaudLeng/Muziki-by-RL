import {useEffect, useRef} from 'react';

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

/**
 * Keeps the device screen (and Bluetooth audio playback on mobile/tablet) awake
 * while active, automatically re-acquiring the lock if the tab returns to foreground.
 */
export function useWakeLock(active: boolean): void {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    if (!active) {
      if (sentinelRef.current) {
        void sentinelRef.current.release().catch(() => {
          // Ignore release failure
        });
        sentinelRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const acquire = async () => {
      if (cancelled || typeof document === 'undefined' || document.visibilityState !== 'visible') {
        return;
      }
      const nav = navigator as unknown as NavigatorWithWakeLock;
      if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
        return;
      }
      if (sentinelRef.current && !sentinelRef.current.released) {
        return;
      }
      try {
        const lock = await nav.wakeLock.request('screen');
        if (cancelled) {
          void lock.release().catch(() => {});
          return;
        }
        sentinelRef.current = lock;
      } catch {
        // WakeLock may be unavailable in low-battery mode or restricted embed frames
      }
    };

    void acquire();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (sentinelRef.current) {
        void sentinelRef.current.release().catch(() => {
          // Ignore release failure
        });
        sentinelRef.current = null;
      }
    };
  }, [active]);
}
