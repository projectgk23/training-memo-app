import { useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
  addEventListener?(type: string, listener: () => void): void;
}

/**
 * Screen Wake Lock API でトレーニング / EMOM 中の画面自動消灯を防ぐ。
 * 非対応ブラウザでは安全に no-op となる。
 */
export function useWakeLock(active: boolean): { isLocked: boolean; isSupported: boolean } {
  const isSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator && typeof (navigator as Navigator & { wakeLock?: { request?: unknown } }).wakeLock?.request === 'function';
  const [isLocked, setIsLocked] = useState(false);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    if (!isSupported) return;

    let cancelled = false;

    const acquire = async () => {
      if (!active || cancelled) return;
      try {
        const nav = navigator as Navigator & {
          wakeLock: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
        };
        const sentinel = await nav.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release();
          return;
        }
        sentinelRef.current = sentinel;
        setIsLocked(true);
        sentinel.addEventListener?.('release', () => {
          setIsLocked(false);
        });
      } catch {
        setIsLocked(false);
      }
    };

    const release = async () => {
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (current && !current.released) {
        try {
          await current.release();
        } catch {
          // 既に解放済みなら無視
        }
      }
      setIsLocked(false);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && active) {
        void acquire();
      }
    };

    if (active) {
      void acquire();
      document.addEventListener('visibilitychange', handleVisibilityChange);
    } else {
      void release();
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void release();
    };
  }, [active, isSupported]);

  return { isLocked, isSupported };
}
