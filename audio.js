// Спарта Home — Офлайн-аудіо рушій для iPhone (HTML5 WAV + navigator.audioSession + Web Audio fallback) та Wake Lock

window.SpartaAudio = (function () {
  const SAMPLE_RATE = 22050;
  let ctx = null;
  let soundEnabled = true;
  let wakeLock = null;
  let player = null;
  let cues = null;

  // Генератор 16-бітного моно PCM WAV у пам'яті (100% офлайн, пробиває обмеження Web Audio на iOS Safari/PWA)
  function buildWavBuffer(segments) {
    let totalSamples = 0;
    const segSamples = segments.map(seg => {
      const count = Math.max(1, Math.round(seg.dur * SAMPLE_RATE));
      totalSamples += count;
      return { ...seg, count };
    });

    const dataSize = totalSamples * 2;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    function writeStr(offset, str) {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    }

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM
    view.setUint16(20, 1, true);  // Linear PCM
    view.setUint16(22, 1, true);  // Mono
    view.setUint32(24, SAMPLE_RATE, true);
    view.setUint32(28, SAMPLE_RATE * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    let cursor = 44;
    const attack = Math.round(0.012 * SAMPLE_RATE);
    const release = Math.round(0.025 * SAMPLE_RATE);

    for (const seg of segSamples) {
      const freq = seg.freq || 0;
      const amp = seg.vol == null ? 0.85 : seg.vol;
      for (let i = 0; i < seg.count; i++) {
        let sample = 0;
        if (freq > 0 && amp > 0) {
          let env = 1;
          if (i < attack) env = i / attack;
          else if (i > seg.count - release) env = Math.max(0, (seg.count - i) / release);
          const t = i / SAMPLE_RATE;
          // Чистий синус + легка 2-га гармоніка для кращої чутності на динаміку iPhone
          const wave = 0.82 * Math.sin(2 * Math.PI * freq * t) + 0.18 * Math.sin(4 * Math.PI * freq * t);
          sample = Math.max(-1, Math.min(1, wave * amp * env));
        }
        view.setInt16(cursor, Math.round(sample * 32767), true);
        cursor += 2;
      }
    }
    return buffer;
  }

  function buildWavBlobUrl(segments) {
    const buf = buildWavBuffer(segments);
    const blob = new Blob([buf], { type: 'audio/wav' });
    return URL.createObjectURL(blob);
  }

  function ensureCues() {
    if (cues || typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
      return cues;
    }
    cues = {
      silent: buildWavBlobUrl([{ freq: 0, dur: 0.05, vol: 0 }]),
      countdown: buildWavBlobUrl([{ freq: 980, dur: 0.14, vol: 0.85 }]),
      switch: buildWavBlobUrl([
        { freq: 740, dur: 0.12, vol: 0.85 },
        { freq: 0, dur: 0.03, vol: 0 },
        { freq: 1175, dur: 0.22, vol: 0.9 }
      ]),
      rest: buildWavBlobUrl([
        { freq: 587.33, dur: 0.14, vol: 0.82 },
        { freq: 0, dur: 0.03, vol: 0 },
        { freq: 392, dur: 0.24, vol: 0.8 }
      ]),
      restDone: buildWavBlobUrl([
        { freq: 784, dur: 0.12, vol: 0.85 },
        { freq: 0, dur: 0.03, vol: 0 },
        { freq: 1046.5, dur: 0.12, vol: 0.88 },
        { freq: 0, dur: 0.03, vol: 0 },
        { freq: 1318.5, dur: 0.24, vol: 0.92 }
      ]),
      finish: buildWavBlobUrl([
        { freq: 523.25, dur: 0.14, vol: 0.82 },
        { freq: 0, dur: 0.03, vol: 0 },
        { freq: 659.25, dur: 0.14, vol: 0.85 },
        { freq: 0, dur: 0.03, vol: 0 },
        { freq: 783.99, dur: 0.14, vol: 0.88 },
        { freq: 0, dur: 0.03, vol: 0 },
        { freq: 1046.5, dur: 0.34, vol: 0.92 }
      ]),
      test: buildWavBlobUrl([{ freq: 880, dur: 0.14, vol: 0.85 }])
    };
    return cues;
  }

  function ensurePlayer() {
    if (!player && typeof Audio !== 'undefined') {
      player = new Audio();
      player.setAttribute('playsinline', '');
      player.preload = 'auto';
      player.volume = 1.0;
    }
    return player;
  }

  function ensureContext() {
    if (typeof window === 'undefined') return null;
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

  // Викликати при першому тапі користувача (обов'язково для iOS Safari/PWA)
  function unlock() {
    if (typeof navigator !== 'undefined' && navigator.audioSession) {
      try { navigator.audioSession.type = 'playback'; } catch (_) {}
    }

    const c = ensureContext();
    if (c) {
      try {
        const buf = c.createBuffer(1, 1, 22050);
        const src = c.createBufferSource();
        src.buffer = buf;
        src.connect(c.destination);
        src.start(0);
      } catch (_) {}
    }

    const p = ensurePlayer();
    const map = ensureCues();
    if (p && map && map.silent) {
      try {
        if (p.paused) {
          p.src = map.silent;
          p.currentTime = 0;
          const res = p.play();
          if (res && typeof res.then === 'function') {
            res.then(() => {
              p.pause();
              p.currentTime = 0;
            }).catch(() => {});
          }
        }
      } catch (_) {}
    }
  }

  function setEnabled(val) {
    soundEnabled = Boolean(val);
  }

  function isEnabled() {
    return soundEnabled;
  }

  function playTone(freq, durationSec, type = 'triangle', volume = 0.75, delaySec = 0) {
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
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch (_) {}
  }

  function playFallbackSpecs(specs) {
    let offset = 0;
    for (const s of specs) {
      if (s.freq > 0) {
        playTone(s.freq, s.dur, 'triangle', 0.75, offset);
      }
      offset += s.dur + 0.03;
    }
  }

  function playCue(name, fallbackSpecs) {
    if (!soundEnabled) return;
    if (typeof navigator !== 'undefined' && navigator.audioSession) {
      try { navigator.audioSession.type = 'playback'; } catch (_) {}
    }

    const p = ensurePlayer();
    const map = ensureCues();
    if (p && map && map[name]) {
      try {
        p.pause();
        p.src = map[name];
        p.currentTime = 0;
        p.volume = 1.0;
        const res = p.play();
        if (res && typeof res.catch === 'function') {
          res.catch(() => playFallbackSpecs(fallbackSpecs));
        }
        return;
      } catch (_) {}
    }
    playFallbackSpecs(fallbackSpecs);
  }

  // 3-2-1 перед зміною фази
  function countdownBeep() {
    playCue('countdown', [{ freq: 980, dur: 0.14 }]);
  }

  // Перехід на наступну вправу суперсету / початок роботи
  function switchBeep() {
    playCue('switch', [{ freq: 740, dur: 0.12 }, { freq: 1175, dur: 0.22 }]);
  }

  // Початок відпочинку між суперсетами
  function restBeep() {
    playCue('rest', [{ freq: 587.33, dur: 0.14 }, { freq: 392, dur: 0.24 }]);
  }

  // Завершення таймера відпочинку в силовому тренуванні
  function restDoneBeep() {
    playCue('restDone', [{ freq: 784, dur: 0.12 }, { freq: 1046.5, dur: 0.12 }, { freq: 1318.5, dur: 0.24 }]);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate([120, 60, 120]); } catch (_) {}
    }
  }

  // Фініш комплексу пресу або тренування
  function finishFanfare() {
    playCue('finish', [
      { freq: 523.25, dur: 0.14 },
      { freq: 659.25, dur: 0.14 },
      { freq: 783.99, dur: 0.14 },
      { freq: 1046.5, dur: 0.34 }
    ]);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate([150, 80, 220]); } catch (_) {}
    }
  }

  // Підтвердження увімкнення звуку
  function testBeep() {
    playCue('test', [{ freq: 880, dur: 0.14 }]);
  }

  // Screen Wake Lock, щоб екран iPhone не тухнув під час таймера
  async function acquireWakeLock() {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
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

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && wakeLock !== null) {
        acquireWakeLock();
      }
    });
  }

  return {
    unlock,
    setEnabled,
    isEnabled,
    countdownBeep,
    switchBeep,
    restBeep,
    restDoneBeep,
    finishFanfare,
    testBeep,
    acquireWakeLock,
    releaseWakeLock,
    _buildWavBuffer: buildWavBuffer
  };
})();
