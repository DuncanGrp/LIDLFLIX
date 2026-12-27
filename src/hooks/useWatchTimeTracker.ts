import { useEffect } from 'react';
import { useAccount } from '../context/AccountContext';
import { addWatchTimeSeconds } from '../services/firebaseReferrals';

const FLUSH_EVERY_SECONDS = 30;

/**
 * Counts seconds spent actively watching and periodically flushes them to the
 * user's referral state. Watching more hours unlocks more and better referral keys.
 */
export function useWatchTimeTracker(isPlaying: boolean): void {
  const { user } = useAccount();
  const canTrack = Boolean(user && (user.emailVerified || user.isKeyAccount));
  const uid = user?.uid || '';

  useEffect(() => {
    if (!canTrack || !uid || !isPlaying) return;

    let pending = 0;
    const flush = () => {
      if (pending < 1) return;
      const delta = pending;
      pending = 0;
      void addWatchTimeSeconds(delta).catch(() => {
        // Non-fatal: watch time will catch up on the next flush
      });
    };

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      pending += 1;
      if (pending >= FLUSH_EVERY_SECONDS) {
        flush();
      }
    }, 1000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flush();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flush);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [canTrack, isPlaying, uid]);
}
