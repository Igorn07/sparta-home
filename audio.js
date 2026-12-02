// Спарта Home — Офлайн-синтезатор звуків (Web Audio API) та Screen Wake Lock для iPhone

window.SpartaAudio = (function () {
  let ctx = null;
  let soundEnabled = true;
  let wakeLock = null;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  // Викликати при першому тапі користувача (обов'язково для iOS Safari)
  function unlock() {
    const c = ensureContext();
    if (!c) return;
    try {
      const buf = c.createBuffer(1, 1, 22050);
      const src = c.createBufferSource();
      src.buffer = buf;
      src.connect(c.destination);
      src.start(0);
    } catch (_) {}
  }

  function setEnabled(val) {
    soundEnabled = Boolean(val);
  }

  function isEnabled() {
    return soundEnabled;
  }

  function playTone(freq, durationSec, type = 'sine', volume = 0.25, delaySec = 0) {
    if (!soundEnabled) return;
    const c = ensureContext();
    if (!c) return;
    try {
      const now = c.currentTime + delaySec;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch (_) {}
  }

  // 3-2-1 перед зміною фази
  function countdownBeep() {
    playTone(880, 0.11, 'triangle', 0.28, 0);
  }

  // Перехід на наступну вправу суперсету / початок роботи
  function switchBeep() {
    playTone(660, 0.12, 'triangle', 0.3, 0);
    playTone(1046.5, 0.2, 'triangle', 0.35, 0.13);
  }

  // Початок відпочинку між суперсетами
  function restBeep() {
    playTone(587.33, 0.14, 'sine', 0.28, 0);
    playTone(440, 0.22, 'sine', 0.25, 0.15);
  }

  // Завершення таймера відпочинку в силовому тренуванні
  function restDoneBeep() {
    playTone(784, 0.13, 'triangle', 0.32, 0);
    playTone(987.77, 0.18, 'triangle', 0.34, 0.15);
    if (navigator.vibrate) {
      try { navigator.vibrate([120, 60, 120]); } catch (_) {}
    }
  }

  // Фініш комплексу пресу або тренування
  function finishFanfare() {
    playTone(523.25, 0.16, 'triangle', 0.3, 0);
    playTone(659.25, 0.16, 'triangle', 0.3, 0.15);
    playTone(783.99, 0.16, 'triangle', 0.3, 0.3);
    playTone(1046.5, 0.38, 'triangle', 0.36, 0.45);
    if (navigator.vibrate) {
      try { navigator.vibrate([150, 80, 220]); } catch (_) {}
    }
  }

  // Screen Wake Lock, щоб екран iPhone не тухнув під час таймера
  async function acquireWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
    } catch (_) {}
  }

  function releaseWakeLock() {
    if (wakeLock) {
      wakeLock.release().catch(() => {});
      wakeLock = null;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && wakeLock !== null) {
      acquireWakeLock();
    }
  });

  return {
    unlock,
    setEnabled,
    isEnabled,
    countdownBeep,
    switchBeep,
    restBeep,
    restDoneBeep,
    finishFanfare,
    acquireWakeLock,
    releaseWakeLock
  };
})();
