// Спарта Home — Локальне сховище Фото-прогресу (IndexedDB + PIN + Камера з трафаретом + До/Після + Таймлапс)

window.SpartaPhotos = (function () {
  const DB_NAME = 'sparta_photos_v1';
  const STORE_NAME = 'photos';
  const PIN_KEY = 'sparta_photo_pin_v1';

  const POSES = [
    { id: 'front', label: 'Прямо' },
    { id: 'side', label: 'Бочком ¾' },
    { id: 'back', label: 'Спина' }
  ];

  // Напівпрозорі трафарети для дзеркальної зйомки в однаковій позі (viewBox 300×400)
  const STENCILS = {
    front: `
      <svg class="stencil-svg" viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <line x1="150" y1="18" x2="150" y2="388" stroke="rgba(245,158,11,0.32)" stroke-width="1.2" stroke-dasharray="5 5"/>
        <line x1="65" y1="68" x2="235" y2="68" stroke="rgba(245,158,11,0.28)" stroke-width="1.2" stroke-dasharray="4 4"/>
        <line x1="48" y1="126" x2="252" y2="126" stroke="rgba(56,189,248,0.35)" stroke-width="1.4" stroke-dasharray="4 4"/>
        <!-- Голова -->
        <ellipse cx="150" cy="68" rx="26" ry="33" fill="none" stroke="rgba(248,250,252,0.58)" stroke-width="2" stroke-dasharray="6 4"/>
        <!-- Шия та плечі -->
        <path d="M135,98 L132,114 Q92,118 68,136 Q52,158 46,216 L54,284 Q66,288 74,274 L82,208 L92,168 L104,248 L102,380 M165,98 L168,114 Q208,118 232,136 Q248,158 254,216 L246,284 Q234,288 226,274 L218,208 L208,168 L196,248 L198,380"
          fill="none" stroke="rgba(245,158,11,0.68)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Контур грудей та пресу -->
        <path d="M108,164 Q130,178 150,168 Q170,178 192,164" fill="none" stroke="rgba(248,250,252,0.28)" stroke-width="1.4" stroke-dasharray="4 4"/>
        <text x="150" y="388" text-anchor="middle" fill="rgba(245,158,11,0.78)" font-size="11" font-weight="700">ПЛЕЧІ НА ЛІНІЇ · ПРЯМО</text>
      </svg>
    `,
    side: `
      <svg class="stencil-svg" viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <line x1="150" y1="18" x2="150" y2="388" stroke="rgba(245,158,11,0.32)" stroke-width="1.2" stroke-dasharray="5 5"/>
        <line x1="75" y1="68" x2="225" y2="68" stroke="rgba(245,158,11,0.28)" stroke-width="1.2" stroke-dasharray="4 4"/>
        <line x1="60" y1="126" x2="240" y2="126" stroke="rgba(56,189,248,0.35)" stroke-width="1.4" stroke-dasharray="4 4"/>
        <!-- Голова у 3/4 -->
        <ellipse cx="144" cy="68" rx="24" ry="32" fill="none" stroke="rgba(248,250,252,0.58)" stroke-width="2" stroke-dasharray="6 4"/>
        <!-- Напівоберт: груди вперед, спина по дузі, ближня рука -->
        <path d="M132,98 L128,114 Q96,120 88,144 L86,216 L96,290 L102,380 M158,98 L164,114 Q198,120 212,146 Q220,174 206,204 Q194,234 196,266 L190,380"
          fill="none" stroke="rgba(245,158,11,0.68)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M110,144 Q126,184 116,240 L122,288" fill="none" stroke="rgba(248,250,252,0.42)" stroke-width="1.8" stroke-dasharray="5 4"/>
        <text x="150" y="388" text-anchor="middle" fill="rgba(245,158,11,0.78)" font-size="11" font-weight="700">НАПІВОБЕРТ ¾ · ОДНАКОВА ПОЗА</text>
      </svg>
    `,
    back: `
      <svg class="stencil-svg" viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <line x1="150" y1="18" x2="150" y2="388" stroke="rgba(245,158,11,0.32)" stroke-width="1.2" stroke-dasharray="5 5"/>
        <line x1="65" y1="68" x2="235" y2="68" stroke="rgba(245,158,11,0.28)" stroke-width="1.2" stroke-dasharray="4 4"/>
        <line x1="45" y1="126" x2="255" y2="126" stroke="rgba(56,189,248,0.35)" stroke-width="1.4" stroke-dasharray="4 4"/>
        <!-- Потилиця -->
        <ellipse cx="150" cy="68" rx="25" ry="31" fill="none" stroke="rgba(248,250,252,0.58)" stroke-width="2" stroke-dasharray="6 4"/>
        <!-- Широка спина V-подібно -->
        <path d="M134,96 L128,112 Q86,116 62,138 Q48,162 46,216 L58,280 L76,274 L86,204 L96,174 L112,248 L108,380 M166,96 L172,112 Q214,116 238,138 Q252,162 254,216 L242,280 L224,274 L214,204 L204,174 L188,248 L192,380"
          fill="none" stroke="rgba(245,158,11,0.68)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="150" y="388" text-anchor="middle" fill="rgba(245,158,11,0.78)" font-size="11" font-weight="700">СПИНА · ПЛЕЧІ РІВНО</text>
      </svg>
    `
  };

  let dbPromise = null;
  let unlockedInSession = false;
  let contextGetter = () => ({ week: 1, weightKg: null });

  // Стан галереї / порівняння
  let cachedPhotos = [];
  let activePose = 'front';
  let activeViewMode = 'compare'; // 'compare' | 'timelapse' | 'grid'
  let compareLeftId = null;
  let compareRightId = null;
  let sliderPct = 50;
  let timelapseIndex = 0;
  let timelapseTimerId = null;

  // Стан живої камери
  let camStream = null;
  let camFacing = 'environment'; // 'environment' | 'user'
  let camPose = 'front';
  let camTimerSec = 3;
  let camShowStencil = true;
  let camShowOnion = true;
  let camCountdownId = null;
  let camCountdownLeft = 0;
  let camCapturedDataUrl = null;

  // --- Утиліти ---
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._tid);
    el._tid = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  // --- IndexedDB ---
  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB не підтримується'));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('DB open error'));
    });
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
    return dbPromise;
  }

  async function listPhotos() {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result || []).slice().sort((a, b) => a.createdAt - b.createdAt);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function savePhoto(rec) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(rec);
      tx.oncomplete = () => resolve(rec);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function deletePhoto(id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getPhotoCount() {
    try {
      const all = await listPhotos();
      return all.length;
    } catch (_) {
      return 0;
    }
  }

  // --- PIN-код (хешування + модальна клавіатура) ---
  async function hashPin(pin) {
    const input = `sparta_pin_salt_2026_${pin}`;
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      try {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      } catch (_) {}
    }
    let h = 2166136261;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `fnv_${(h >>> 0).toString(16)}`;
  }

  function hasPin() {
    try {
      return Boolean(localStorage.getItem(PIN_KEY));
    } catch (_) {
      return false;
    }
  }

  function isUnlocked() {
    return !hasPin() || unlockedInSession;
  }

  function lock() {
    unlockedInSession = false;
    stopTimelapse();
    const vault = document.getElementById('photo-vault-overlay');
    if (vault && !vault.classList.contains('hidden')) {
      closeVault();
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      stopCameraStream();
      if (hasPin()) {
        lock();
      }
    }
  });

  function showPinModal(mode, onSuccess) {
    // mode: 'unlock' | 'set' | 'change' | 'remove'
    const ov = document.getElementById('modal-overlay');
    const content = document.getElementById('modal-content');
    if (!ov || !content) return;

    let entered = '';
    let stage = mode === 'set' ? 'new1' : mode === 'change' ? 'verify_old' : mode === 'remove' ? 'verify_remove' : 'unlock';
    let firstNewPin = '';

    function getTitle() {
      if (stage === 'unlock') return '🔒 Введи PIN для Фото-прогресу';
      if (stage === 'verify_old') return 'Введи поточний PIN';
      if (stage === 'verify_remove') return 'Введи PIN для вимкнення';
      if (stage === 'new1') return 'Придумай 4-значний PIN';
      return 'Повтори новий PIN';
    }

    function renderKeypad(errorMsg = '') {
      const dots = [0, 1, 2, 3].map(i => `<span class="pin-dot ${i < entered.length ? 'filled' : ''}"></span>`).join('');
      content.innerHTML = `
        <div class="between" style="margin-bottom:8px;">
          <strong style="font-size:16px;">${esc(getTitle())}</strong>
          <button class="btn btn--ghost btn--sm" id="btn-pin-cancel" type="button">✕</button>
        </div>
        <p class="muted" style="text-align:center; margin:0 0 12px; min-height:18px; color:${errorMsg ? 'var(--crimson)' : 'var(--muted)'};">
          ${esc(errorMsg || 'Твої фото зберігаються лише на цьому пристрої')}
        </p>
        <div class="pin-dots ${errorMsg ? 'pin-shake' : ''}">${dots}</div>
        <div class="pin-pad">
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => {
            if (!k) return '<div></div>';
            return `<button class="pin-key" data-pin-key="${k}" type="button">${k}</button>`;
          }).join('')}
        </div>
      `;

      document.getElementById('btn-pin-cancel').onclick = () => {
        ov.classList.add('hidden');
        ov.setAttribute('aria-hidden', 'true');
      };

      content.querySelectorAll('[data-pin-key]').forEach(btn => {
        btn.onclick = async () => {
          const k = btn.dataset.pinKey;
          if (k === '⌫') {
            entered = entered.slice(0, -1);
            renderKeypad();
            return;
          }
          if (entered.length >= 4) return;
          entered += k;
          renderKeypad();

          if (entered.length === 4) {
            const code = entered;
            entered = '';
            await handleFourDigits(code);
          }
        };
      });
    }

    async function handleFourDigits(code) {
      const hashed = await hashPin(code);
      const stored = localStorage.getItem(PIN_KEY);

      if (stage === 'unlock' || stage === 'verify_old' || stage === 'verify_remove') {
        if (hashed !== stored) {
          renderKeypad('Невірний PIN — спробуй ще');
          return;
        }
        if (stage === 'unlock') {
          unlockedInSession = true;
          ov.classList.add('hidden');
          ov.setAttribute('aria-hidden', 'true');
          if (onSuccess) onSuccess();
        } else if (stage === 'verify_old') {
          stage = 'new1';
          renderKeypad();
        } else if (stage === 'verify_remove') {
          localStorage.removeItem(PIN_KEY);
          unlockedInSession = true;
          ov.classList.add('hidden');
          ov.setAttribute('aria-hidden', 'true');
          toast('PIN-код вимкнено');
          if (onSuccess) onSuccess();
        }
        return;
      }

      if (stage === 'new1') {
        firstNewPin = code;
        stage = 'new2';
        renderKeypad();
        return;
      }

      if (stage === 'new2') {
        if (code !== firstNewPin) {
          firstNewPin = '';
          stage = 'new1';
          renderKeypad('Коди не збіглися — задай ще раз');
          return;
        }
        localStorage.setItem(PIN_KEY, hashed);
        unlockedInSession = true;
        ov.classList.add('hidden');
        ov.setAttribute('aria-hidden', 'true');
        toast('PIN-код збережено!');
        if (onSuccess) onSuccess();
      }
    }

    ov.classList.remove('hidden');
    ov.setAttribute('aria-hidden', 'false');
    renderKeypad();
  }

  function showPinSettingsSheet() {
    const ov = document.getElementById('modal-overlay');
    const content = document.getElementById('modal-content');
    if (!ov || !content) return;
    const enabled = hasPin();
    content.innerHTML = `
      <div class="between" style="margin-bottom:10px;">
        <h3 class="card-title">Захист Фото-прогресу</h3>
        <button class="btn btn--ghost btn--sm" id="btn-close-pin-sheet" type="button">✕</button>
      </div>
      <p class="muted" style="margin:0 0 12px;">
        ${enabled ? 'PIN-код увімкнено. Розділ автоматично блокується при згортанні додатку.' : 'Задай 4-значний PIN, щоб фото не можна було відкрити випадково.'}
      </p>
      <div class="stack">
        ${enabled ? `
          <button class="btn btn--gold btn--full" id="btn-pin-change" type="button">🔄 Змінити PIN-код</button>
          <button class="btn btn--ghost btn--full" id="btn-pin-lock-now" type="button">🔒 Заблокувати зараз</button>
          <button class="btn btn--outline btn--full" id="btn-pin-remove" type="button" style="color:var(--crimson);">🗑️ Вимкнути PIN-код</button>
        ` : `
          <button class="btn btn--gold btn--full" id="btn-pin-enable" type="button">🔒 Встановити 4-значний PIN</button>
        `}
      </div>
    `;
    ov.classList.remove('hidden');
    ov.setAttribute('aria-hidden', 'false');

    document.getElementById('btn-close-pin-sheet').onclick = () => {
      ov.classList.add('hidden');
      ov.setAttribute('aria-hidden', 'true');
    };
    if (enabled) {
      document.getElementById('btn-pin-change').onclick = () => showPinModal('change', () => renderVault());
      document.getElementById('btn-pin-lock-now').onclick = () => {
        ov.classList.add('hidden');
        ov.setAttribute('aria-hidden', 'true');
        lock();
        toast('Фото-прогрес заблоковано');
      };
      document.getElementById('btn-pin-remove').onclick = () => showPinModal('remove', () => renderVault());
    } else {
      document.getElementById('btn-pin-enable').onclick = () => showPinModal('set', () => renderVault());
    }
  }

  // --- Стиснення фото в JPEG (макс 1080px, ~150-240 КБ) ---
  function compressImageSource(source, mirror = false) {
    const srcW = source.videoWidth || source.naturalWidth || source.width;
    const srcH = source.videoHeight || source.naturalHeight || source.height;
    const maxDim = 1080;
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.82);
  }

  function handleGalleryUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        try {
          const dataUrl = compressImageSource(img, false);
          await storeNewPhoto(activePose, dataUrl);
          toast('Фото додано у Фото-прогрес!');
          await refreshVault();
        } catch (_) {
          toast('Не вдалося зберегти фото');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function storeNewPhoto(pose, dataUrl) {
    const ctx = contextGetter ? contextGetter() : { week: 1, weightKg: null };
    const rec = {
      id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: todayStr(),
      createdAt: Date.now(),
      pose,
      week: ctx.week || 1,
      weightKg: ctx.weightKg || null,
      dataUrl
    };
    await savePhoto(rec);
    activePose = pose;
    compareRightId = rec.id;
    return rec;
  }

  // --- Експорт / Імпорт фото ---
  async function exportPhotosJson() {
    const all = await listPhotos();
    const blob = new Blob([JSON.stringify({ version: 1, photos: all })], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sparta-photos-backup-${todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Експортовано ${all.length} фото`);
  }

  function importPhotosJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list = Array.isArray(parsed.photos) ? parsed.photos : [];
        let added = 0;
        for (const p of list) {
          if (p && p.id && p.dataUrl && p.pose) {
            await savePhoto(p);
            added++;
          }
        }
        toast(`Імпортовано фото: ${added}`);
        await refreshVault();
      } catch (_) {
        toast('Помилка читання файлу бекапу фото');
      }
    };
    reader.readAsText(file);
  }

  // --- Головний вхід у Сейф Фото ---
  function openVault(ctxFn) {
    if (ctxFn) contextGetter = ctxFn;
    if (!isUnlocked()) {
      showPinModal('unlock', () => launchVault());
    } else {
      launchVault();
    }
  }

  function openQuickCamera(ctxFn) {
    if (ctxFn) contextGetter = ctxFn;
    if (!isUnlocked()) {
      showPinModal('unlock', () => openCamera(activePose));
    } else {
      openCamera(activePose);
    }
  }

  async function launchVault() {
    const screen = document.getElementById('photo-vault-overlay');
    if (!screen) return;
    screen.classList.remove('hidden');
    screen.setAttribute('aria-hidden', 'false');
    await refreshVault();
  }

  async function refreshVault() {
    try {
      cachedPhotos = await listPhotos();
    } catch (_) {
      cachedPhotos = [];
    }
    const posePhotos = cachedPhotos.filter(p => p.pose === activePose);
    if (posePhotos.length > 0) {
      if (!posePhotos.some(p => p.id === compareLeftId)) {
        compareLeftId = posePhotos[0].id;
      }
      if (!posePhotos.some(p => p.id === compareRightId)) {
        compareRightId = posePhotos[posePhotos.length - 1].id;
      }
      if (timelapseIndex >= posePhotos.length) {
        timelapseIndex = posePhotos.length - 1;
      }
    }
    renderVault();
  }

  function closeVault() {
    stopTimelapse();
    const screen = document.getElementById('photo-vault-overlay');
    if (screen) {
      screen.classList.add('hidden');
      screen.setAttribute('aria-hidden', 'true');
      screen.innerHTML = '';
    }
  }

  function stopTimelapse() {
    if (timelapseTimerId) {
      clearInterval(timelapseTimerId);
      timelapseTimerId = null;
    }
  }

  function formatPhotoTag(p) {
    const w = p.weightKg ? ` · ${p.weightKg} кг` : '';
    return `${p.date} · Т${p.week || 1}${w}`;
  }

  function renderVault() {
    const screen = document.getElementById('photo-vault-overlay');
    if (!screen || screen.classList.contains('hidden')) return;

    const posePhotos = cachedPhotos.filter(p => p.pose === activePose);
    const pinActive = hasPin();

    const poseTabsHtml = POSES.map(ps => {
      const cnt = cachedPhotos.filter(p => p.pose === ps.id).length;
      return `
        <button class="seg-btn ${activePose === ps.id ? 'active' : ''}" data-vault-pose="${ps.id}" type="button">
          ${esc(ps.label)} (${cnt})
        </button>
      `;
    }).join('');

    let bodyHtml = '';
    if (posePhotos.length === 0) {
      bodyHtml = `
        <div class="card" style="text-align:center;">
          <div style="width:180px; margin:0 auto 10px; opacity:0.85;">${STENCILS[activePose]}</div>
          <h3 class="card-title">Поки немає фото для ракурсу «${esc(POSES.find(p => p.id === activePose).label)}»</h3>
          <p class="muted">Зроби перше фото з трафаретом перед дзеркалом — надалі минулий знімок підкладатиметься прозорою тінню, щоб пози збігалися міліметр у міліметр.</p>
        </div>
      `;
    } else {
      const modeTabs = `
        <div class="seg-row seg-row--3">
          <button class="seg-btn ${activeViewMode === 'compare' ? 'active' : ''}" data-vault-mode="compare" type="button">↔ До / Після</button>
          <button class="seg-btn ${activeViewMode === 'timelapse' ? 'active' : ''}" data-vault-mode="timelapse" type="button">🎞️ Таймлапс</button>
          <button class="seg-btn ${activeViewMode === 'grid' ? 'active' : ''}" data-vault-mode="grid" type="button">🗂️ Галерея</button>
        </div>
      `;

      let stageHtml = '';
      if (activeViewMode === 'compare') {
        const leftP = posePhotos.find(p => p.id === compareLeftId) || posePhotos[0];
        const rightP = posePhotos.find(p => p.id === compareRightId) || posePhotos[posePhotos.length - 1];
        const optsLeft = posePhotos.map((p, idx) => `<option value="${esc(p.id)}" ${p.id === leftP.id ? 'selected' : ''}>#${idx + 1} · ${esc(formatPhotoTag(p))}</option>`).join('');
        const optsRight = posePhotos.map((p, idx) => `<option value="${esc(p.id)}" ${p.id === rightP.id ? 'selected' : ''}>#${idx + 1} · ${esc(formatPhotoTag(p))}</option>`).join('');

        stageHtml = `
          <div class="row">
            <select id="sel-ba-left" class="load-select" aria-label="Фото До">${optsLeft}</select>
            <select id="sel-ba-right" class="load-select" aria-label="Фото Після">${optsRight}</select>
          </div>
          <div id="ba-stage" class="photo-stage ba-stage">
            <img class="ba-img" src="${rightP.dataUrl}" alt="Після">
            <img id="ba-top-img" class="ba-img ba-img--top" src="${leftP.dataUrl}" alt="До" style="clip-path: inset(0 ${100 - sliderPct}% 0 0);">
            <div id="ba-divider" class="ba-divider" style="left:${sliderPct}%;">
              <div class="ba-handle">↔</div>
            </div>
            <span class="ba-tag ba-tag--left">ДО: ${esc(leftP.date)}</span>
            <span class="ba-tag ba-tag--right">ПІСЛЯ: ${esc(rightP.date)}</span>
          </div>
          <div class="muted" style="text-align:center; font-size:12px;">Тягни вертикальну лінію пальцем вліво або вправо</div>
        `;
      } else if (activeViewMode === 'timelapse') {
        const curP = posePhotos[Math.min(timelapseIndex, posePhotos.length - 1)];
        stageHtml = `
          <div class="photo-stage">
            <img id="tl-img" class="ba-img" src="${curP.dataUrl}" alt="Таймлапс">
            <span id="tl-tag" class="ba-tag ba-tag--left">${esc(formatPhotoTag(curP))}</span>
            <span id="tl-counter" class="ba-tag ba-tag--right">${timelapseIndex + 1} / ${posePhotos.length}</span>
          </div>
          <input id="tl-range" type="range" min="0" max="${Math.max(0, posePhotos.length - 1)}" value="${timelapseIndex}" style="width:100%; accent-color:var(--gold);">
          <button id="btn-tl-play" class="btn ${timelapseTimerId ? 'btn--crimson' : 'btn--ghost'} btn--full btn--sm" type="button">
            ${timelapseTimerId ? '⏸ Зупинити авто-показ' : '▶ Авто-показ трансформації'}
          </button>
        `;
      } else {
        stageHtml = `
          <div class="photo-grid">
            ${posePhotos.slice().reverse().map(p => `
              <div class="photo-thumb-card">
                <img src="${p.dataUrl}" alt="${esc(p.date)}" class="photo-thumb-img">
                <div class="photo-thumb-meta">
                  <div style="font-size:11.5px; font-weight:700;">${esc(p.date)}</div>
                  <div class="muted" style="font-size:11px;">Т${p.week || 1}${p.weightKg ? ` · ${p.weightKg} кг` : ''}</div>
                  <div class="row" style="margin-top:6px;">
                    <a class="btn btn--ghost btn--sm" style="flex:1; text-decoration:none;" href="${p.dataUrl}" download="sparta-${esc(p.pose)}-${esc(p.date)}.jpg">💾</a>
                    <button class="btn btn--ghost btn--sm" style="flex:1; color:var(--crimson);" data-del-photo="${esc(p.id)}" type="button">🗑️</button>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="row" style="margin-top:6px;">
            <button id="btn-export-photos" class="btn btn--ghost btn--sm" style="flex:1;" type="button">📤 Бекап фото</button>
            <label class="btn btn--ghost btn--sm" style="flex:1; text-align:center;">
              📥 Імпорт фото
              <input id="input-import-photos" type="file" accept="application/json" style="display:none;">
            </label>
          </div>
        `;
      }

      bodyHtml = `${modeTabs}${stageHtml}`;
    }

    screen.innerHTML = `
      <header class="runner-header">
        <button class="btn btn--ghost btn--sm" id="btn-close-vault" type="button">✕ Закрити</button>
        <strong>📷 Фото-прогрес</strong>
        <button class="btn btn--ghost btn--sm" id="btn-vault-pin" type="button">${pinActive ? '🔒 PIN' : '🔓 PIN'}</button>
      </header>
      <div class="runner-body">
        <div class="muted" style="text-align:center; font-size:11.5px;">
          🔒 100% локально у пам’яті iPhone · нікуди не завантажується
        </div>
        <div class="seg-row seg-row--3">${poseTabsHtml}</div>
        <div class="row">
          <button id="btn-open-cam" class="btn btn--gold" style="flex:1.4;" type="button">📸 Камера з трафаретом</button>
          <label class="btn btn--ghost" style="flex:1; text-align:center;">
            🖼️ З Галереї
            <input id="input-photo-gallery" type="file" accept="image/*" style="display:none;">
          </label>
        </div>
        ${bodyHtml}
      </div>
    `;

    bindVaultEvents(posePhotos);
  }

  function bindVaultEvents(posePhotos) {
    document.getElementById('btn-close-vault').onclick = closeVault;
    document.getElementById('btn-vault-pin').onclick = showPinSettingsSheet;
    document.getElementById('btn-open-cam').onclick = () => openCamera(activePose);

    const galInp = document.getElementById('input-photo-gallery');
    if (galInp) {
      galInp.onchange = e => handleGalleryUpload(e.target.files && e.target.files[0]);
    }

    document.querySelectorAll('[data-vault-pose]').forEach(b => {
      b.onclick = () => {
        stopTimelapse();
        activePose = b.dataset.vaultPose;
        refreshVault();
      };
    });

    document.querySelectorAll('[data-vault-mode]').forEach(b => {
      b.onclick = () => {
        stopTimelapse();
        activeViewMode = b.dataset.vaultMode;
        renderVault();
      };
    });

    // До/Після
    const selL = document.getElementById('sel-ba-left');
    const selR = document.getElementById('sel-ba-right');
    if (selL) selL.onchange = () => { compareLeftId = selL.value; renderVault(); };
    if (selR) selR.onchange = () => { compareRightId = selR.value; renderVault(); };

    const stage = document.getElementById('ba-stage');
    if (stage) {
      const updateSlider = clientX => {
        const rect = stage.getBoundingClientRect();
        sliderPct = Math.max(2, Math.min(98, ((clientX - rect.left) / rect.width) * 100));
        const topImg = document.getElementById('ba-top-img');
        const div = document.getElementById('ba-divider');
        if (topImg) topImg.style.clipPath = `inset(0 ${(100 - sliderPct).toFixed(1)}% 0 0)`;
        if (div) div.style.left = `${sliderPct.toFixed(1)}%`;
      };
      let dragging = false;
      stage.addEventListener('pointerdown', e => {
        dragging = true;
        stage.setPointerCapture(e.pointerId);
        updateSlider(e.clientX);
      });
      stage.addEventListener('pointermove', e => {
        if (dragging) updateSlider(e.clientX);
      });
      stage.addEventListener('pointerup', () => { dragging = false; });
      stage.addEventListener('pointercancel', () => { dragging = false; });
    }

    // Таймлапс
    const range = document.getElementById('tl-range');
    if (range) {
      range.oninput = () => {
        timelapseIndex = Number(range.value);
        const cur = posePhotos[timelapseIndex];
        if (!cur) return;
        const img = document.getElementById('tl-img');
        const tag = document.getElementById('tl-tag');
        const cnt = document.getElementById('tl-counter');
        if (img) img.src = cur.dataUrl;
        if (tag) tag.textContent = formatPhotoTag(cur);
        if (cnt) cnt.textContent = `${timelapseIndex + 1} / ${posePhotos.length}`;
      };
    }

    const playBtn = document.getElementById('btn-tl-play');
    if (playBtn) {
      playBtn.onclick = () => {
        if (timelapseTimerId) {
          stopTimelapse();
          renderVault();
          return;
        }
        if (posePhotos.length < 2) {
          toast('Потрібно мінімум 2 фото для таймлапсу');
          return;
        }
        timelapseTimerId = setInterval(() => {
          timelapseIndex = (timelapseIndex + 1) % posePhotos.length;
          const r = document.getElementById('tl-range');
          if (r) {
            r.value = String(timelapseIndex);
            r.dispatchEvent(new Event('input'));
          }
        }, 700);
        renderVault();
      };
    }

    // Галерея
    document.querySelectorAll('[data-del-photo]').forEach(b => {
      b.onclick = async () => {
        if (!confirm('Видалити це фото назавжди?')) return;
        await deletePhoto(b.dataset.delPhoto);
        toast('Фото видалено');
        await refreshVault();
      };
    });

    const expBtn = document.getElementById('btn-export-photos');
    if (expBtn) expBtn.onclick = exportPhotosJson;
    const impInp = document.getElementById('input-import-photos');
    if (impInp) impInp.onchange = e => importPhotosJson(e.target.files && e.target.files[0]);
  }

  // --- Жива Камера з трафаретом та тінню минулого фото ---
  async function openCamera(pose = 'front') {
    camPose = pose;
    camCapturedDataUrl = null;
    camCountdownLeft = 0;
    clearInterval(camCountdownId);

    try {
      cachedPhotos = await listPhotos();
    } catch (_) {
      cachedPhotos = [];
    }

    const screen = document.getElementById('camera-overlay');
    if (!screen) return;
    screen.classList.remove('hidden');
    screen.setAttribute('aria-hidden', 'false');

    renderCameraUI();
    await startCameraStream();
  }

  function stopCameraStream() {
    clearInterval(camCountdownId);
    camCountdownId = null;
    camCountdownLeft = 0;
    if (camStream) {
      camStream.getTracks().forEach(t => t.stop());
      camStream = null;
    }
  }

  function closeCamera() {
    stopCameraStream();
    const screen = document.getElementById('camera-overlay');
    if (screen) {
      screen.classList.add('hidden');
      screen.setAttribute('aria-hidden', 'true');
      screen.innerHTML = '';
    }
  }

  async function startCameraStream() {
    stopCameraStream();
    const errEl = document.getElementById('cam-error');
    const videoEl = document.getElementById('cam-video');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (errEl) errEl.classList.remove('hidden');
      return;
    }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: camFacing,
          width: { ideal: 1080 },
          height: { ideal: 1440 }
        },
        audio: false
      });
      if (videoEl) {
        videoEl.srcObject = camStream;
        await videoEl.play().catch(() => {});
      }
      if (errEl) errEl.classList.add('hidden');
    } catch (_) {
      if (errEl) errEl.classList.remove('hidden');
    }
  }

  function renderCameraUI() {
    const screen = document.getElementById('camera-overlay');
    if (!screen) return;

    const latestForPose = cachedPhotos.filter(p => p.pose === camPose).slice(-1)[0] || null;

    if (camCapturedDataUrl) {
      screen.innerHTML = `
        <header class="runner-header">
          <button class="btn btn--ghost btn--sm" id="btn-cam-close" type="button">✕ Закрити</button>
          <strong>Перевірка знімка</strong>
          <span></span>
        </header>
        <div class="runner-body" style="justify-content:space-between;">
          <div class="photo-stage">
            <img class="ba-img" src="${camCapturedDataUrl}" alt="Знімок">
          </div>
          <div class="row">
            <button id="btn-cam-retake" class="btn btn--ghost" style="flex:1;" type="button">↺ Перезняти</button>
            <button id="btn-cam-save" class="btn btn--emerald" style="flex:1.4;" type="button">✓ Зберегти фото</button>
          </div>
        </div>
      `;
      document.getElementById('btn-cam-close').onclick = closeCamera;
      document.getElementById('btn-cam-retake').onclick = () => openCamera(camPose);
      document.getElementById('btn-cam-save').onclick = async () => {
        await storeNewPhoto(camPose, camCapturedDataUrl);
        closeCamera();
        toast('Фото збережено у Фото-прогрес!');
        await launchVault();
      };
      return;
    }

    screen.innerHTML = `
      <header class="runner-header">
        <button class="btn btn--ghost btn--sm" id="btn-cam-close" type="button">✕ Закрити</button>
        <strong>📸 Зйомка пози</strong>
        <button class="btn btn--ghost btn--sm" id="btn-cam-flip" type="button">🔄 ${camFacing === 'environment' ? 'Задня' : 'Фронт.'}</button>
      </header>
      <div class="runner-body" style="gap:10px; padding-bottom:20px;">
        <div class="seg-row seg-row--3">
          ${POSES.map(ps => `
            <button class="seg-btn ${camPose === ps.id ? 'active' : ''}" data-cam-pose="${ps.id}" type="button">${esc(ps.label)}</button>
          `).join('')}
        </div>

        <div class="cam-viewport">
          <video id="cam-video" class="cam-video ${camFacing === 'user' ? 'mirrored' : ''}" playsinline autoplay muted></video>
          ${camShowOnion && latestForPose ? `<img id="cam-onion" class="cam-onion" src="${latestForPose.dataUrl}" alt="">` : ''}
          <div id="cam-stencil-layer" class="cam-stencil ${camShowStencil ? '' : 'hidden'}">${STENCILS[camPose]}</div>
          <div id="cam-countdown" class="cam-countdown hidden"></div>
          <div id="cam-flash" class="cam-flash hidden"></div>
          <div id="cam-error" class="cam-error hidden">
            <p class="muted" style="margin:0 0 10px;">Немає доступу до камери або вона заблокована в Safari.</p>
            <label class="btn btn--gold btn--sm">
              🖼️ Додати з Галереї
              <input id="input-cam-fallback" type="file" accept="image/*" style="display:none;">
            </label>
          </div>
        </div>

        <div class="between">
          <div class="row">
            ${[0, 3, 5].map(sec => `
              <button class="btn btn--sm ${camTimerSec === sec ? 'btn--gold' : 'btn--ghost'}" data-cam-timer="${sec}" type="button">
                ${sec === 0 ? 'Миттєво' : `${sec} с`}
              </button>
            `).join('')}
          </div>
          <div class="row">
            <button class="btn btn--sm ${camShowStencil ? 'btn--sky' : 'btn--ghost'}" id="btn-cam-stencil" type="button">👤 Контур</button>
            <button class="btn btn--sm ${camShowOnion && latestForPose ? 'btn--sky' : 'btn--ghost'}" id="btn-cam-onion" type="button" ${latestForPose ? '' : 'disabled'}>👻 Тінь</button>
          </div>
        </div>

        <div style="display:flex; justify-content:center; padding-top:4px;">
          <button id="btn-shutter" class="shutter-btn" type="button" aria-label="Зробити фото"></button>
        </div>
      </div>
    `;

    bindCameraEvents();
  }

  function bindCameraEvents() {
    document.getElementById('btn-cam-close').onclick = closeCamera;
    document.getElementById('btn-cam-flip').onclick = async () => {
      camFacing = camFacing === 'environment' ? 'user' : 'environment';
      const v = document.getElementById('cam-video');
      if (v) v.classList.toggle('mirrored', camFacing === 'user');
      const flipBtn = document.getElementById('btn-cam-flip');
      if (flipBtn) flipBtn.textContent = `🔄 ${camFacing === 'environment' ? 'Задня' : 'Фронт.'}`;
      await startCameraStream();
    };

    document.querySelectorAll('[data-cam-pose]').forEach(b => {
      b.onclick = () => {
        camPose = b.dataset.camPose;
        const stencil = document.getElementById('cam-stencil-layer');
        if (stencil) stencil.innerHTML = STENCILS[camPose];
        document.querySelectorAll('[data-cam-pose]').forEach(x => x.classList.toggle('active', x.dataset.camPose === camPose));
        const latest = cachedPhotos.filter(p => p.pose === camPose).slice(-1)[0] || null;
        const onion = document.getElementById('cam-onion');
        if (latest && onion) {
          onion.src = latest.dataUrl;
        } else if (latest && !onion && camShowOnion) {
          const vp = document.querySelector('.cam-viewport');
          if (vp) {
            const img = document.createElement('img');
            img.id = 'cam-onion';
            img.className = 'cam-onion';
            img.src = latest.dataUrl;
            vp.insertBefore(img, document.getElementById('cam-stencil-layer'));
          }
        } else if (!latest && onion) {
          onion.remove();
        }
        const onionBtn = document.getElementById('btn-cam-onion');
        if (onionBtn) onionBtn.disabled = !latest;
      };
    });

    document.querySelectorAll('[data-cam-timer]').forEach(b => {
      b.onclick = () => {
        camTimerSec = Number(b.dataset.camTimer);
        document.querySelectorAll('[data-cam-timer]').forEach(x => {
          const active = Number(x.dataset.camTimer) === camTimerSec;
          x.className = `btn btn--sm ${active ? 'btn--gold' : 'btn--ghost'}`;
        });
      };
    });

    document.getElementById('btn-cam-stencil').onclick = () => {
      camShowStencil = !camShowStencil;
      const layer = document.getElementById('cam-stencil-layer');
      if (layer) layer.classList.toggle('hidden', !camShowStencil);
      document.getElementById('btn-cam-stencil').className = `btn btn--sm ${camShowStencil ? 'btn--sky' : 'btn--ghost'}`;
    };

    const onionBtn = document.getElementById('btn-cam-onion');
    if (onionBtn) {
      onionBtn.onclick = () => {
        camShowOnion = !camShowOnion;
        const onion = document.getElementById('cam-onion');
        if (onion) onion.classList.toggle('hidden', !camShowOnion);
        onionBtn.className = `btn btn--sm ${camShowOnion ? 'btn--sky' : 'btn--ghost'}`;
      };
    }

    const fallback = document.getElementById('input-cam-fallback');
    if (fallback) {
      fallback.onchange = async e => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        closeCamera();
        activePose = camPose;
        await handleGalleryUpload(f);
        await launchVault();
      };
    }

    document.getElementById('btn-shutter').onclick = () => {
      if (window.SpartaAudio) window.SpartaAudio.unlock();
      if (camCountdownId) return; // вже йде відлік
      if (camTimerSec === 0) {
        snapVideoFrame();
        return;
      }
      camCountdownLeft = camTimerSec;
      const cdEl = document.getElementById('cam-countdown');
      if (cdEl) {
        cdEl.textContent = String(camCountdownLeft);
        cdEl.classList.remove('hidden');
      }
      if (window.SpartaAudio) window.SpartaAudio.countdownBeep();

      camCountdownId = setInterval(() => {
        camCountdownLeft--;
        if (camCountdownLeft <= 0) {
          clearInterval(camCountdownId);
          camCountdownId = null;
          if (cdEl) cdEl.classList.add('hidden');
          snapVideoFrame();
        } else {
          if (cdEl) cdEl.textContent = String(camCountdownLeft);
          if (window.SpartaAudio) window.SpartaAudio.countdownBeep();
        }
      }, 1000);
    };
  }

  function snapVideoFrame() {
    const videoEl = document.getElementById('cam-video');
    if (!videoEl || !videoEl.videoWidth) {
      toast('Камера ще не готова');
      return;
    }
    if (window.SpartaAudio) window.SpartaAudio.switchBeep();
    const flash = document.getElementById('cam-flash');
    if (flash) {
      flash.classList.remove('hidden');
      setTimeout(() => flash.classList.add('hidden'), 150);
    }
    camCapturedDataUrl = compressImageSource(videoEl, camFacing === 'user');
    stopCameraStream();
    renderCameraUI();
  }

  return {
    hasPin,
    isUnlocked,
    lock,
    getPhotoCount,
    openVault,
    openQuickCamera
  };
})();
