/**
 * Web Audio API を用いたオフライン完結のタイマー通知音 + バイブレーション
 */

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** ユーザー操作イベント内で呼ぶことで iOS/Android の AudioContext ロックを解除する */
export function unlockAudio(): void {
  getAudioContext();
}

function playTone(
  frequency: number,
  durationSec: number,
  options?: { delaySec?: number; volume?: number; type?: OscillatorType },
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const startAt = ctx.currentTime + (options?.delaySec ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = options?.type ?? 'sine';
  osc.frequency.setValueAtTime(frequency, startAt);

  const vol = options?.volume ?? 0.25;
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(vol, startAt + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + durationSec + 0.02);
}

export function triggerVibration(pattern: number | number[], enabled: boolean): void {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // 端末非対応や権限制限時は無視
    }
  }
}

/** 残り 3・2・1 秒の短い予告ビープ */
export function playCountdownBeep(soundEnabled: boolean, vibrationEnabled: boolean): void {
  if (soundEnabled) {
    playTone(660, 0.1, { volume: 0.2, type: 'triangle' });
  }
  triggerVibration(40, vibrationEnabled);
}

/** ラウンド開始 / インターバル終了の明確な合図 */
export function playStartSignal(soundEnabled: boolean, vibrationEnabled: boolean): void {
  if (soundEnabled) {
    playTone(987.77, 0.22, { volume: 0.3, type: 'triangle' });
  }
  triggerVibration([120, 60, 120], vibrationEnabled);
}

/** EMOM / インターバル完全終了のファンファーレ */
export function playFinishSignal(soundEnabled: boolean, vibrationEnabled: boolean): void {
  if (soundEnabled) {
    playTone(587.33, 0.14, { delaySec: 0, volume: 0.26, type: 'triangle' });
    playTone(783.99, 0.14, { delaySec: 0.16, volume: 0.28, type: 'triangle' });
    playTone(1174.66, 0.32, { delaySec: 0.32, volume: 0.32, type: 'triangle' });
  }
  triggerVibration([180, 80, 180, 80, 260], vibrationEnabled);
}

/** 自己ベスト（PR）更新時の祝福サウンド＆バイブ */
export function playPrCelebration(soundEnabled: boolean, vibrationEnabled: boolean): void {
  if (soundEnabled) {
    playTone(523.25, 0.1, { delaySec: 0, volume: 0.24, type: 'triangle' });
    playTone(659.25, 0.1, { delaySec: 0.09, volume: 0.26, type: 'triangle' });
    playTone(783.99, 0.12, { delaySec: 0.18, volume: 0.28, type: 'triangle' });
    playTone(1046.5, 0.35, { delaySec: 0.28, volume: 0.34, type: 'triangle' });
  }
  triggerVibration([90, 50, 90, 50, 220], vibrationEnabled);
}
