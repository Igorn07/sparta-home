// Спарта Home — Головна логіка PWA-додатку (версія 1.0)

(function () {
  const DATA = window.SPARTA_DATA;
  const ILLUS = window.SpartaIllustrations;
  const AUDIO = window.SpartaAudio;

  const APP_VERSION = 'v1.6';
  const STORAGE_KEY = 'sparta_home_v1';

  const DEFAULT_STATE = {
    currentWeek: 1,
    cycleCount: 1,
    creatineLog: {},
    workoutHistory: [],
    exerciseRecords: {},
    bodyWeightLog: [],
    inProgressStrength: {},
    settings: {
      soundEnabled: true,
      defaultRestSec: 90,
      absPreset: 'standard',
      creatineTime: '09:00',
      workoutTime: '18:00'
    }
  };

  let state = loadState();
  let activeTab = 'today';
  let selectedDayIndex = new Date().getDay();
  let calendarOffsetMonths = 0;

  // Стан активного силового тренування
  let activeStrength = null;
  let strengthInterval = null;
  let restInterval = null;
  let restSecondsLeft = 0;
  let restSecondsTotal = 0;

  // Стан активного інтерактивного таймера (Прес або Скакалка)
  let activeTimer = null;
  let timerTickId = null;

  // --- Утиліти ---
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function dateKey(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      const today = dateKey();
      const rawDrafts = parsed.inProgressStrength && typeof parsed.inProgressStrength === 'object'
        ? parsed.inProgressStrength
        : {};
      const cleanDrafts = {};
      Object.keys(rawDrafts).forEach(k => {
        if (rawDrafts[k] && rawDrafts[k].date === today) {
          cleanDrafts[k] = rawDrafts[k];
        }
      });
      return {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        inProgressStrength: cleanDrafts,
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) }
      };
    } catch (_) {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._tid);
    el._tid = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function updateHeader() {
    const wk = DATA.WEEKS[state.currentWeek] || DATA.WEEKS[1];
    const sub = document.getElementById('topbar-subtitle');
    if (sub) sub.textContent = `Тиждень ${wk.num} (${wk.shortTitle}) · Цикл ${state.cycleCount}`;
    const sndBtn = document.getElementById('btn-sound-global');
    if (sndBtn) {
      AUDIO.setEnabled(state.settings.soundEnabled);
      sndBtn.textContent = state.settings.soundEnabled ? '🔊' : '🔇';
    }
  }

  // --- Стрік креатину ---
  function getCreatineStreak() {
    let streak = 0;
    const cursor = new Date();
    // Якщо сьогодні ще не відмічено, перевіряємо з учора, чи триває серія
    if (!state.creatineLog[dateKey(cursor)]) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (state.creatineLog[dateKey(cursor)]) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function toggleCreatineToday() {
    AUDIO.unlock();
    const today = dateKey();
    if (state.creatineLog[today]) {
      delete state.creatineLog[today];
      showToast('Відмітку креатину за сьогодні знято');
    } else {
      state.creatineLog[today] = true;
      AUDIO.switchBeep();
      showToast('Креатин 5 г за сьогодні відмічено!');
    }
    saveState();
    renderMain();
  }

  // --- Перевірка прогресії вправ ---
  function getProgressionHint(ex) {
    const rec = state.exerciseRecords[ex.id];
    if (!rec || !rec.sets || !rec.sets.length) return null;
    const topRep = ex.repRange[1];
    const allHitTop = rec.sets.every(s => s.reps >= topRep);
    if (allHitTop) {
      return `У минулому тренуванні ти закрив усі підходи по ${topRep}+. Час додати обтяжувачі (+0.5 / +2 кг) або сповільнити темп 4×1!`;
    }
    return null;
  }

  function formatPrevRecord(ex) {
    const rec = state.exerciseRecords[ex.id];
    if (!rec || !rec.sets || !rec.sets.length) return 'Перший запис — зафіксуй старт';
    const summary = rec.sets.map(s => s.reps).join('/');
    const load = rec.sets[0].load || ex.defaultLoad;
    return `Минулого разу (${rec.date}): ${load} · ${summary} повт.`;
  }

  function isDoneOnDate(dKey, kind, targetId) {
    return state.workoutHistory.some(h => h.date === dKey && h.kind === kind && (!targetId || h.workoutId === targetId));
  }

  // --- Рендеринг головних вкладок ---
  function renderMain() {
    updateHeader();
    const container = document.getElementById('main-view');
    if (!container) return;

    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === activeTab);
    });

    if (activeTab === 'today') container.innerHTML = renderTodayView();
    else if (activeTab === 'abs') container.innerHTML = renderAbsTabView();
    else if (activeTab === 'program') container.innerHTML = renderProgramView();
    else if (activeTab === 'progress') container.innerHTML = renderProgressView();

    bindMainEvents();
  }

  function renderTodayView() {
    const today = new Date();
    const todayKey = dateKey(today);
    const todayIdx = today.getDay();
    const sched = DATA.WEEK_SCHEDULE.find(s => s.dayIndex === selectedDayIndex) || DATA.WEEK_SCHEDULE[0];
    const wk = DATA.WEEKS[state.currentWeek];
    const creatineDone = Boolean(state.creatineLog[todayKey]);
    const streak = getCreatineStreak();

    // 7 днів для стрічки креатину (останні 7 днів)
    const last7 = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const k = dateKey(d);
      const lbl = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][d.getDay()];
      last7.push({ lbl, done: Boolean(state.creatineLog[k]) });
    }

    const dayStripHtml = DATA.WEEK_SCHEDULE.map(d => {
      const isSelected = d.dayIndex === selectedDayIndex;
      const isToday = d.dayIndex === todayIdx;
      return `
        <button class="day-pill ${isSelected ? 'selected' : ''} ${isToday ? 'is-today' : ''}" data-select-day="${d.dayIndex}" type="button">
          <span>${d.short}</span>
          <div class="day-dots">
            ${d.strengthId ? '<span class="dot dot--gold"></span>' : ''}
            ${d.absId ? '<span class="dot dot--crimson"></span>' : ''}
          </div>
        </button>
      `;
    }).join('');

    // Картка силового тренування
    let strengthHtml = '';
    if (sched.strengthId) {
      const sw = DATA.STRENGTH_WORKOUTS[sched.strengthId];
      const doneToday = isDoneOnDate(todayKey, 'strength', sw.id);
      const draft = getTodayDraft(sw.id);
      const draftProg = draft ? countDraftProgress(sw, draft) : null;
      const statusBadge = draft
        ? `<span class="badge badge--gold">⏳ В процесі · ${draftProg.doneExercises}/${draftProg.totalExercises} вправ (${draftProg.doneSets}/${draftProg.totalSets} підх.)</span>`
        : (doneToday ? '<span class="badge badge--emerald">✓ Виконано</span>' : '');
      const btnLabel = draft
        ? '▶ Продовжити тренування'
        : (doneToday ? 'Повторити тренування' : '▶ Почати силове тренування');

      strengthHtml = `
        <div class="card card--gold">
          <div class="card-head">
            <div>
              <span class="badge badge--gold">🏋️ Силове · ~${sw.durationMin} хв</span>
              <h2 class="card-title" style="margin-top:6px;">${esc(sw.title)}</h2>
              <p class="card-sub">${esc(sw.focus)}</p>
            </div>
            ${statusBadge}
          </div>
          <div class="muted" style="margin-bottom:8px;">
            <b>Режим тижня ${wk.num}:</b> ${esc(wk.rule)}
          </div>
          <div class="mini-ex-list">
            ${sw.exercises.map((ex, i) => {
              const dSets = draft && draft.sets && draft.sets[ex.id];
              const dDone = dSets ? dSets.filter(s => s.done).length : 0;
              const dTotal = dSets ? dSets.length : ex.sets;
              const exStatus = draft
                ? (dDone === dTotal ? '<span class="badge badge--emerald">✓</span>' : (dDone > 0 ? `<span class="badge badge--gold">${dDone}/${dTotal}</span>` : ''))
                : '';
              return `
              <div class="mini-ex-item">
                ${ILLUS.getExerciseSvg(ex.svgId, 'sm')}
                <div class="mini-ex-info">
                  <div class="mini-ex-name">${wk.useSupersets ? `${ex.supersetGroup}${i % 2 === 0 ? '1' : '2'} · ` : `${i + 1}. `}${esc(ex.name)}</div>
                  <div class="mini-ex-meta">${ex.sets} × ${ex.repRange[0]}–${ex.repRange[1]} · ${esc(ex.defaultLoad)}</div>
                </div>
                ${exStatus}
                <button class="btn btn--ghost btn--sm" data-show-ex="${sw.id}:${ex.id}" type="button">?</button>
              </div>
              `;
            }).join('')}
          </div>
          <button class="btn btn--gold btn--full" data-start-strength="${sw.id}" type="button">
            ${btnLabel}
          </button>
        </div>
      `;
    } else {
      strengthHtml = `
        <div class="card">
          <div class="card-head">
            <div>
              <span class="badge badge--muted">🛋️ Силовий відпочинок</span>
              <h2 class="card-title" style="margin-top:6px;">${esc(sched.name)} — відновлення м’язів</h2>
              <p class="card-sub">${esc(sched.note)}</p>
            </div>
          </div>
          <p class="muted" style="margin:0;">М’язи ростуть під час відпочинку. Випий креатин, добери білок і зроби короткий блок пресу за графіком.</p>
        </div>
      `;
    }

    // Картка пресу
    let absHtml = '';
    if (sched.absId) {
      const ab = DATA.ABS_WORKOUTS[sched.absId];
      const preset = DATA.ABS_PRESETS[state.settings.absPreset] || DATA.ABS_PRESETS.standard;
      const doneAbs = isDoneOnDate(todayKey, 'abs', ab.id);
      absHtml = `
        <div class="card card--crimson">
          <div class="card-head">
            <div>
              <span class="badge badge--crimson">⏱️ Інтерактивний Прес · ${preset.totalLabel}</span>
              <h2 class="card-title" style="margin-top:6px;">${esc(ab.title)}</h2>
              <p class="card-sub">${esc(ab.subtitle)}</p>
            </div>
            ${doneAbs ? '<span class="badge badge--emerald">✓ Виконано</span>' : ''}
          </div>
          <div class="mini-ex-list">
            ${ab.exercises.map((ex, i) => `
              <div class="mini-ex-item">
                ${ILLUS.getExerciseSvg(ex.svgId, 'sm')}
                <div class="mini-ex-info">
                  <div class="mini-ex-name">${i + 1}. ${esc(ex.name)}</div>
                  <div class="mini-ex-meta">${esc(ex.zone)} · ${preset.workSec} с робота</div>
                </div>
              </div>
            `).join('')}
          </div>
          <button class="btn btn--crimson btn--full" data-start-abs="${ab.id}" type="button">
            ▶ Запустити таймер пресу (3 суперсети)
          </button>
        </div>
      `;
    }

    // Суботня опціональна скакалка
    let optHtml = '';
    if (sched.optionalId === 'jumprope') {
      const jr = DATA.JUMPROPE_WORKOUT;
      optHtml = `
        <div class="card card--sky">
          <div class="card-head">
            <div>
              <span class="badge badge--sky">⚡ Опціонально · 10 хв</span>
              <h2 class="card-title" style="margin-top:6px;">${esc(jr.title)}</h2>
              <p class="card-sub">${esc(jr.subtitle)}</p>
            </div>
          </div>
          <button class="btn btn--sky btn--full" data-start-jumprope="1" type="button">▶ Запустити таймер скакалки</button>
        </div>
      `;
    }

    return `
      <!-- Стрічка днів тижня -->
      <div class="day-strip">${dayStripHtml}</div>

      <!-- Щоденний креатин -->
      <div class="card ${creatineDone ? 'card--emerald' : ''}">
        <div class="creatine-row">
          <div>
            <div class="row">
              <span style="font-size:20px;">💊</span>
              <strong>Креатин 5 г щодня</strong>
              <span class="badge badge--emerald">🔥 ${streak} дн.</span>
            </div>
            <div class="muted" style="margin-top:2px;">Вода ~2.5–3 л · Навіть у дні відпочинку</div>
          </div>
          <button class="btn btn--sm ${creatineDone ? 'btn--emerald' : 'btn--ghost'}" id="btn-toggle-creatine" type="button">
            ${creatineDone ? '✓ Випито' : 'Відмітити'}
          </button>
        </div>
        <div class="creatine-week-dots">
          ${last7.map(d => `<div class="c-day ${d.done ? 'done' : ''}">${d.lbl}${d.done ? ' ✓' : ''}</div>`).join('')}
        </div>
      </div>

      ${strengthHtml}
      ${absHtml}
      ${optHtml}
    `;
  }

  function renderAbsTabView() {
    const preset = DATA.ABS_PRESETS[state.settings.absPreset] || DATA.ABS_PRESETS.standard;
    const presetButtons = Object.values(DATA.ABS_PRESETS).map(p => `
      <button class="seg-btn seg-btn--crimson ${state.settings.absPreset === p.id ? 'active' : ''}" data-abs-preset="${p.id}" type="button">
        ${esc(p.label)}
      </button>
    `).join('');

    const cards = Object.values(DATA.ABS_WORKOUTS).map(ab => `
      <div class="card card--crimson">
        <div class="card-head">
          <div>
            <span class="badge badge--crimson">${esc(ab.daysLabel)}</span>
            <h3 class="card-title" style="margin-top:6px;">${esc(ab.title)}</h3>
            <p class="card-sub">${esc(ab.subtitle)}</p>
          </div>
        </div>
        <div class="mini-ex-list">
          ${ab.exercises.map((ex, i) => `
            <div class="mini-ex-item">
              ${ILLUS.getExerciseSvg(ex.svgId, 'sm')}
              <div class="mini-ex-info">
                <div class="mini-ex-name">${i + 1}. ${esc(ex.name)}</div>
                <div class="mini-ex-meta">${esc(ex.cue)}</div>
              </div>
            </div>
          `).join('')}
        </div>
        <button class="btn btn--crimson btn--full" data-start-abs="${ab.id}" type="button">
          ▶ Старт (${preset.totalLabel})
        </button>
      </div>
    `).join('');

    return `
      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Інтерактивний таймер пресу</h2>
            <p class="card-sub">3 суперсети по 4 вправи підряд · без пауз усередині суперсету, ${preset.restBetweenSupersetsSec} с відпочинку між раундами.</p>
          </div>
        </div>
        <div class="seg-row seg-row--3">${presetButtons}</div>
      </div>
      ${cards}
      <div class="card card--sky">
        <div class="card-head">
          <div>
            <h3 class="card-title">${esc(DATA.JUMPROPE_WORKOUT.title)}</h3>
            <p class="card-sub">${esc(DATA.JUMPROPE_WORKOUT.cue)}</p>
          </div>
        </div>
        <button class="btn btn--sky btn--full" data-start-jumprope="1" type="button">▶ Запустити інтервальну скакалку</button>
      </div>
    `;
  }

  function renderProgramView() {
    const weekButtons = [1, 2, 3, 4].map(n => `
      <button class="seg-btn ${state.currentWeek === n ? 'active' : ''}" data-set-week="${n}" type="button">
        Тижд. ${n}
      </button>
    `).join('');

    const wk = DATA.WEEKS[state.currentWeek];

    const daysHtml = DATA.WEEK_SCHEDULE.map(d => {
      const sw = d.strengthId ? DATA.STRENGTH_WORKOUTS[d.strengthId] : null;
      const ab = d.absId ? DATA.ABS_WORKOUTS[d.absId] : null;
      return `
        <div class="card">
          <div class="between">
            <div>
              <strong>${esc(d.name)}</strong>
              <div class="muted">${esc(d.note)}</div>
            </div>
            <div class="row">
              ${sw ? `<button class="btn btn--gold btn--sm" data-start-strength="${sw.id}" type="button">${getTodayDraft(sw.id) ? 'Продовжити' : 'Силове'}</button>` : ''}
              ${ab ? `<button class="btn btn--crimson btn--sm" data-start-abs="${ab.id}" type="button">Прес ${ab.code}</button>` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="card card--gold">
        <div class="card-head">
          <div>
            <span class="badge badge--gold">${esc(wk.badge)}</span>
            <h2 class="card-title" style="margin-top:6px;">${esc(wk.title)}</h2>
            <p class="card-sub">${esc(wk.description)}</p>
          </div>
        </div>
        <div class="seg-row">${weekButtons}</div>
        <div class="muted" style="margin-top:10px;">💡 ${esc(wk.extraLoadHint)}</div>
      </div>

      <div class="stack">${daysHtml}</div>

      <div class="card">
        <h3 class="card-title">Інвентар у програмі</h3>
        <p class="card-sub">Підібрано рівно під твоє домашнє спорядження</p>
        <div class="divider"></div>
        <div class="muted">
          • <b>Турнік і бруси:</b> база для спини, грудей і рук<br>
          • <b>Гантелі 2×10 кг:</b> плечі, біцепс/трицепс, тяги та одноногі вправи<br>
          • <b>Обтяжувачі (2×0.5 кг і 2×2 кг):</b> точний крок навантаження (+1 / +4 / +5 кг) на ноги й зап’ястя<br>
          • <b>Мат:</b> жим гантелей, сідничний місток і всі 4 комплекси пресу<br>
          • <b>Кистьовий еспандер для руки:</b> добивання передпліч та сили хвату для турніка
        </div>
      </div>
    `;
  }

  function renderProgressView() {
    const totalStrength = state.workoutHistory.filter(h => h.kind === 'strength').length;
    const totalAbs = state.workoutHistory.filter(h => h.kind === 'abs').length;
    const streak = getCreatineStreak();

    // Місячний календар
    const base = new Date();
    base.setDate(1);
    base.setMonth(base.getMonth() + calendarOffsetMonths);
    const year = base.getFullYear();
    const month = base.getMonth();
    const monthName = base.toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' });
    const firstDayOffset = (base.getDay() + 6) % 7; // Пн = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayKey = dateKey();

    let calCells = '';
    for (let i = 0; i < firstDayOffset; i++) {
      calCells += '<div class="cal-cell is-empty"></div>';
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const k = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const hasStrength = state.workoutHistory.some(h => h.date === k && h.kind === 'strength');
      const hasAbs = state.workoutHistory.some(h => h.date === k && h.kind === 'abs');
      const hasCreatine = Boolean(state.creatineLog[k]);
      calCells += `
        <div class="cal-cell ${k === todayKey ? 'is-today' : ''}">
          <span>${day}</span>
          <div class="day-dots">
            ${hasStrength ? '<span class="dot dot--gold"></span>' : ''}
            ${hasAbs ? '<span class="dot dot--crimson"></span>' : ''}
            ${hasCreatine ? '<span class="dot dot--emerald"></span>' : ''}
          </div>
        </div>
      `;
    }

    // Графіки по ключових вправах
    const tracked = [
      { id: 'pullups', label: 'Підтягування (макс повт.)' },
      { id: 'dips_chest', label: 'Бруси на груди (макс повт.)' },
      { id: 'bulgarian_split', label: 'Болгарські присідання (макс повт.)' },
      { id: 'floor_press_band', label: 'Жим гантелей на маті (макс повт.)' }
    ];

    const chartsHtml = tracked.map(t => {
      const pts = [];
      state.workoutHistory
        .filter(h => h.kind === 'strength' && h.exercises && h.exercises[t.id])
        .slice(-10)
        .forEach(h => {
          const maxReps = Math.max(...h.exercises[t.id].map(s => s.reps || 0));
          pts.push({ date: h.date.slice(5), val: maxReps });
        });

      return `
        <div class="mini-ex-item" style="flex-direction:column; align-items:stretch;">
          <div class="between">
            <strong style="font-size:13px;">${esc(t.label)}</strong>
            <span class="badge badge--gold">${pts.length ? pts[pts.length - 1].val + ' повт.' : 'Немає даних'}</span>
          </div>
          ${pts.length >= 2 ? renderSparkline(pts) : '<div class="muted" style="font-size:12px;">Після 2+ тренувань тут з’явиться графік росту.</div>'}
        </div>
      `;
    }).join('');

    const lastWeight = state.bodyWeightLog.length ? state.bodyWeightLog[state.bodyWeightLog.length - 1] : null;
    const ng = DATA.NUTRITION_GUIDE;

    return `
      <div class="stat-grid">
        <div class="stat-box">
          <div class="stat-num">${totalStrength}</div>
          <div class="stat-lbl">Силових</div>
        </div>
        <div class="stat-box">
          <div class="stat-num" style="color:var(--crimson);">${totalAbs}</div>
          <div class="stat-lbl">Прес-сесій</div>
        </div>
        <div class="stat-box">
          <div class="stat-num" style="color:var(--emerald);">${streak}</div>
          <div class="stat-lbl">Стрік креатину</div>
        </div>
      </div>

      <!-- Фото-прогрес (приватний локальний сейф) -->
      <div class="card card--gold">
        <div class="card-head">
          <div>
            <div class="row">
              <span class="badge badge--gold" id="photo-count-badge">📷 … фото</span>
              <span class="badge ${window.SpartaPhotos && window.SpartaPhotos.hasPin() ? 'badge--emerald' : 'badge--muted'}">
                ${window.SpartaPhotos && window.SpartaPhotos.hasPin() ? '🔒 PIN увімкнено' : '🔓 Без PIN'}
              </span>
            </div>
            <h3 class="card-title" style="margin-top:6px;">Фото-прогрес</h3>
            <p class="card-sub">Зйомка з трафаретом пози, тінню минулого фото та порівнянням До/Після. Зберігається тільки на твоєму iPhone.</p>
          </div>
        </div>
        <div class="row">
          <button id="btn-open-photo-vault" class="btn btn--gold" style="flex:1.4;" type="button">📷 Відкрити фото-прогрес</button>
          <button id="btn-quick-photo" class="btn btn--ghost" style="flex:1;" type="button">📸 Швидке фото</button>
        </div>
      </div>

      <!-- Календар -->
      <div class="card">
        <div class="between">
          <button class="btn btn--ghost btn--sm" data-cal-nav="-1" type="button">◀</button>
          <strong style="text-transform:capitalize;">${esc(monthName)}</strong>
          <button class="btn btn--ghost btn--sm" data-cal-nav="1" type="button">▶</button>
        </div>
        <div class="cal-grid">
          <div class="cal-head">Пн</div><div class="cal-head">Вт</div><div class="cal-head">Ср</div>
          <div class="cal-head">Чт</div><div class="cal-head">Пт</div><div class="cal-head">Сб</div><div class="cal-head">Нд</div>
          ${calCells}
        </div>
        <div class="row" style="margin-top:10px; justify-content:center; gap:14px; font-size:11.5px;" class="muted">
          <span class="row"><span class="dot dot--gold"></span> Силове</span>
          <span class="row"><span class="dot dot--crimson"></span> Прес</span>
          <span class="row"><span class="dot dot--emerald"></span> Креатин</span>
        </div>
      </div>

      <!-- Графіки прогресу -->
      <div class="card">
        <h3 class="card-title">Ріст результатів</h3>
        <div class="mini-ex-list">${chartsHtml}</div>
      </div>

      <!-- Вага тіла -->
      <div class="card">
        <div class="between">
          <div>
            <h3 class="card-title">Вага тіла</h3>
            <div class="muted">${lastWeight ? `Остання: ${lastWeight.kg} кг (${lastWeight.date})` : 'Поки не записано'}</div>
          </div>
          <div class="row">
            <input id="weight-input" class="input" type="number" step="0.1" placeholder="кг" style="width:84px;">
            <button id="btn-save-weight" class="btn btn--gold btn--sm" type="button">Зберегти</button>
          </div>
        </div>
      </div>

      <!-- Шпаргалка: Маса + Креатин -->
      <div class="card">
        <h3 class="card-title">Маса + Креатин (із твого гайду)</h3>
        <p class="card-sub">${esc(ng.rule)}</p>
        <div class="divider"></div>
        <div class="stack muted">
          <div><b>💊 Креатин:</b> ${ng.creatine.map(c => esc(c)).join(' ')}</div>
          <div><b>🥩 Білки:</b> ${ng.proteins.map(esc).join(' · ')}</div>
          <div><b>🍚 Складні вуглеводи:</b> ${ng.carbs.map(esc).join(' · ')}</div>
          <div><b>🥑 Корисні жири:</b> ${ng.fats.map(esc).join(' · ')}</div>
        </div>
      </div>

      <!-- Експорт нагадувань та бекап -->
      <div class="card">
        <h3 class="card-title">Нагадування iPhone та Бекап</h3>
        <div class="stack" style="margin-top:10px;">
          <button id="btn-open-ics" class="btn btn--gold btn--full" type="button">📅 Створити нагадування для Календаря iPhone (.ics)</button>
          <button id="btn-open-settings-2" class="btn btn--ghost btn--full" type="button">💾 Експорт / Імпорт даних (JSON)</button>
        </div>
      </div>
    `;
  }

  function renderSparkline(pts) {
    const w = 280;
    const h = 54;
    const pad = 8;
    const vals = pts.map(p => p.val);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = Math.max(1, max - min);
    const coords = pts.map((p, idx) => {
      const x = pad + (idx / (pts.length - 1)) * (w - pad * 2);
      const y = h - pad - ((p.val - min) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    return `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%; height:54px; margin-top:6px;">
        <polyline fill="none" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${coords}"/>
      </svg>
    `;
  }

  // --- Чернетка силового тренування (Пауза і продовження в той самий день) ---
  function getDraftKey(workoutId) {
    return `${dateKey()}_${workoutId}`;
  }

  function getTodayDraft(workoutId) {
    const map = state.inProgressStrength || {};
    const d = map[getDraftKey(workoutId)];
    return d && d.date === dateKey() ? d : null;
  }

  function countDraftProgress(sw, draftOrSets) {
    const setsMap = draftOrSets && draftOrSets.sets ? draftOrSets.sets : draftOrSets;
    let doneSets = 0;
    let totalSets = 0;
    let doneExercises = 0;
    sw.exercises.forEach(ex => {
      const list = (setsMap && setsMap[ex.id]) || [];
      totalSets += list.length || ex.sets;
      const doneCount = list.filter(s => s.done).length;
      doneSets += doneCount;
      if (list.length > 0 && doneCount === list.length) {
        doneExercises++;
      }
    });
    return {
      doneSets,
      totalSets,
      doneExercises,
      totalExercises: sw.exercises.length
    };
  }

  function saveStrengthDraft() {
    if (!activeStrength) return;
    const sw = activeStrength.workout;
    const key = getDraftKey(sw.id);
    if (!state.inProgressStrength) state.inProgressStrength = {};

    const prog = countDraftProgress(sw, activeStrength.sets);
    const anyWarmup = Object.values(activeStrength.warmupDone || {}).some(Boolean);
    if (prog.doneSets > 0 || anyWarmup) {
      state.inProgressStrength[key] = {
        workoutId: sw.id,
        date: dateKey(),
        elapsedSec: activeStrength.elapsedSec,
        warmupOpen: activeStrength.warmupOpen,
        warmupDone: activeStrength.warmupDone,
        sets: activeStrength.sets,
        updatedAt: Date.now()
      };
    } else {
      delete state.inProgressStrength[key];
    }
    saveState();
  }

  // --- Силове тренування (Runner) ---
  function startStrengthWorkout(workoutId, forceFresh = false) {
    AUDIO.unlock();
    AUDIO.acquireWakeLock();
    const sw = DATA.STRENGTH_WORKOUTS[workoutId];
    if (!sw) return;

    const existingDraft = !forceFresh ? getTodayDraft(workoutId) : null;
    const exState = {};
    sw.exercises.forEach(ex => {
      const prev = state.exerciseRecords[ex.id];
      const draftSets = existingDraft && existingDraft.sets && existingDraft.sets[ex.id];
      const sets = [];
      for (let i = 0; i < ex.sets; i++) {
        const ds = draftSets && draftSets[i];
        const prevSet = prev && prev.sets && prev.sets[i];
        sets.push({
          load: ds ? ds.load : (prevSet ? prevSet.load : ex.defaultLoad),
          reps: ds ? ds.reps : (prevSet ? prevSet.reps : ex.repRange[0]),
          done: ds ? Boolean(ds.done) : false
        });
      }
      exState[ex.id] = sets;
    });

    const baseElapsedSec = existingDraft ? (existingDraft.elapsedSec || 0) : 0;

    activeStrength = {
      workout: sw,
      baseElapsedSec,
      resumedAt: Date.now(),
      elapsedSec: baseElapsedSec,
      warmupOpen: existingDraft ? Boolean(existingDraft.warmupOpen) : true,
      warmupDone: existingDraft && existingDraft.warmupDone ? { ...existingDraft.warmupDone } : {},
      sets: exState,
      expandedTech: {}
    };

    clearInterval(strengthInterval);
    strengthInterval = setInterval(() => {
      if (!activeStrength) return;
      activeStrength.elapsedSec = activeStrength.baseElapsedSec + Math.floor((Date.now() - activeStrength.resumedAt) / 1000);
      const el = document.getElementById('strength-elapsed');
      if (el) el.textContent = formatSec(activeStrength.elapsedSec);
    }, 1000);

    renderStrengthRunner();
  }

  function renderStrengthRunner() {
    const screen = document.getElementById('strength-runner');
    if (!screen || !activeStrength) return;
    screen.classList.remove('hidden');
    screen.setAttribute('aria-hidden', 'false');

    const sw = activeStrength.workout;
    const wk = DATA.WEEKS[state.currentWeek];

    const warmupHtml = `
      <div class="card">
        <div class="between" data-toggle-warmup="1" style="cursor:pointer;">
          <strong>🔥 Розминка (4 хв)</strong>
          <span class="muted">${activeStrength.warmupOpen ? 'Згорнути ▲' : 'Відкрити ▼'}</span>
        </div>
        ${activeStrength.warmupOpen ? `
          <div class="stack" style="margin-top:10px;">
            ${DATA.WARMUP_ITEMS.map(w => `
              <label class="checklist-item">
                <input type="checkbox" data-warmup-id="${w.id}" ${activeStrength.warmupDone[w.id] ? 'checked' : ''}>
                <span>${esc(w.text)}</span>
              </label>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;

    const exCardsHtml = sw.exercises.map((ex, idx) => {
      const sets = activeStrength.sets[ex.id];
      const allDone = sets.every(s => s.done);
      const hint = getProgressionHint(ex);
      const techOpen = Boolean(activeStrength.expandedTech[ex.id]);

      const setRowsHtml = sets.map((s, sIdx) => {
        const opts = Array.from(new Set([s.load, ...ex.loadPresets]));
        return `
          <div class="set-row ${s.done ? 'done' : ''}">
            <div class="set-num">#${sIdx + 1}</div>
            <select class="load-select" data-set-load="${ex.id}:${sIdx}">
              ${opts.map(o => `<option value="${esc(o)}" ${o === s.load ? 'selected' : ''}>${esc(o)}</option>`).join('')}
            </select>
            <div class="stepper">
              <button class="step-btn" data-step="${ex.id}:${sIdx}:-1" type="button">−</button>
              <span class="step-val">${s.reps}</span>
              <button class="step-btn" data-step="${ex.id}:${sIdx}:1" type="button">+</button>
            </div>
            <button class="check-btn" data-toggle-set="${ex.id}:${sIdx}" type="button">${s.done ? '✓' : '○'}</button>
          </div>
        `;
      }).join('');

      return `
        <div class="ex-card ${allDone ? 'is-complete' : ''}">
          <div class="ex-card-top">
            ${ILLUS.getExerciseSvg(ex.svgId, 'md')}
            <div class="ex-card-head">
              <div class="row" style="justify-content:space-between;">
                <span class="badge badge--muted">${wk.useSupersets ? `Суперсет ${ex.supersetGroup}` : `Вправа ${idx + 1}/${sw.exercises.length}`}</span>
                <button class="btn btn--ghost btn--sm" data-toggle-tech="${ex.id}" type="button">${techOpen ? 'Сховати' : 'Техніка'}</button>
              </div>
              <h3 class="ex-card-title" style="margin-top:4px;">${esc(ex.name)}</h3>
              <div class="ex-card-meta">Ціль: ${ex.sets} × ${ex.repRange[0]}–${ex.repRange[1]} · Відпочинок ${ex.restSec} с</div>
              <div class="prev-hint">${esc(formatPrevRecord(ex))}</div>
            </div>
          </div>

          ${hint ? `<div class="prog-hint">⬆️ ${esc(hint)}</div>` : ''}

          ${techOpen ? `
            <div class="card" style="background:var(--bg); padding:10px 12px;">
              <div class="muted"><b>Снаряд:</b> ${esc(ex.equipment)}</div>
              <div class="muted" style="margin-top:4px;"><b>Вихідне положення:</b> ${esc(ex.startPos)}</div>
              <div class="muted" style="margin-top:4px;"><b>Виконання:</b> ${esc(ex.execution)}</div>
              <div class="muted" style="margin-top:4px;"><b>Порада:</b> ${esc(ex.tip)}</div>
              <div class="muted" style="margin-top:4px;"><b>Заміна:</b> ${esc(ex.alt)}</div>
            </div>
          ` : ''}

          <div class="sets-list">${setRowsHtml}</div>
        </div>
      `;
    }).join('');

    screen.innerHTML = `
      <header class="runner-header">
        <button class="btn btn--ghost btn--sm" id="btn-pause-strength" type="button">← Доробити пізніше</button>
        <div style="text-align:center;">
          <div style="font-weight:800; font-size:14px;">${esc(sw.shortTitle)}</div>
          <div id="strength-elapsed" style="font-size:12px; color:var(--gold); font-variant-numeric:tabular-nums;">${formatSec(activeStrength.elapsedSec)}</div>
        </div>
        <button class="btn btn--emerald btn--sm" id="btn-finish-strength" type="button">✓ Завершити</button>
      </header>
      <div class="runner-body">
        ${warmupHtml}
        ${exCardsHtml}
        <button class="btn btn--gold btn--full" id="btn-pause-strength-bottom" type="button">⏸ Зберегти й доробити пізніше</button>
        <button class="btn btn--emerald btn--full" id="btn-finish-strength-bottom" type="button">✓ Завершити все тренування</button>
        <button class="btn btn--outline btn--full btn--sm" id="btn-reset-strength-draft" type="button" style="color:var(--muted);">↺ Скинути й почати заново</button>
      </div>
      <div id="rest-bar-slot"></div>
    `;

    bindStrengthEvents();
    renderRestBar();
  }

  function renderRestBar() {
    const slot = document.getElementById('rest-bar-slot');
    if (!slot) return;
    if (restSecondsLeft <= 0) {
      slot.innerHTML = '';
      return;
    }
    slot.innerHTML = `
      <div class="rest-bar">
        <div>
          <div style="font-size:11px; color:var(--muted); font-weight:700;">ВІДПОЧИНОК</div>
          <div id="rest-time-val" class="rest-time">${formatSec(restSecondsLeft)}</div>
        </div>
        <div class="row">
          <button class="btn btn--ghost btn--sm" data-rest-adj="-15" type="button">−15 с</button>
          <button class="btn btn--ghost btn--sm" data-rest-adj="15" type="button">+15 с</button>
          <button class="btn btn--sky btn--sm" data-rest-skip="1" type="button">Пропустити</button>
        </div>
      </div>
    `;
    slot.querySelectorAll('[data-rest-adj]').forEach(b => {
      b.onclick = () => {
        restSecondsLeft = Math.max(5, restSecondsLeft + Number(b.dataset.restAdj));
        updateRestBarTick();
      };
    });
    const skipRest = slot.querySelector('[data-rest-skip]');
    if (skipRest) {
      skipRest.onclick = () => {
        clearInterval(restInterval);
        restSecondsLeft = 0;
        renderRestBar();
      };
    }
  }

  function updateRestBarTick() {
    const el = document.getElementById('rest-time-val');
    if (el) {
      el.textContent = formatSec(restSecondsLeft);
    } else {
      renderRestBar();
    }
  }

  function startRestTimer(sec) {
    clearInterval(restInterval);
    restSecondsTotal = sec;
    restSecondsLeft = sec;
    renderRestBar();
    restInterval = setInterval(() => {
      restSecondsLeft--;
      if (restSecondsLeft > 0 && restSecondsLeft <= 3) {
        AUDIO.countdownBeep();
      }
      if (restSecondsLeft <= 0) {
        clearInterval(restInterval);
        restSecondsLeft = 0;
        AUDIO.restDoneBeep();
        showToast('Відпочинок завершено — до роботи!');
        renderRestBar();
      } else {
        updateRestBarTick();
      }
    }, 1000);
  }

  function pauseAndExitStrength() {
    if (!activeStrength) return;
    saveStrengthDraft();
    const sw = activeStrength.workout;
    const prog = countDraftProgress(sw, activeStrength.sets);
    closeStrengthRunner();
    renderMain();
    if (prog.doneSets > 0) {
      showToast(`Прогрес збережено (${prog.doneExercises}/${prog.totalExercises} вправ). Повертайся пізніше сьогодні!`);
    }
  }

  function commitFinishedStrengthWorkout() {
    if (!activeStrength) return;
    const sw = activeStrength.workout;
    const today = dateKey();
    const savedEx = {};

    sw.exercises.forEach(ex => {
      const doneSets = activeStrength.sets[ex.id].filter(s => s.done);
      if (doneSets.length > 0) {
        savedEx[ex.id] = doneSets.map(s => ({ load: s.load, reps: s.reps }));
        state.exerciseRecords[ex.id] = {
          date: today,
          sets: savedEx[ex.id]
        };
      }
    });

    state.workoutHistory.push({
      id: `str_${Date.now()}`,
      date: today,
      kind: 'strength',
      workoutId: sw.id,
      title: sw.title,
      week: state.currentWeek,
      durationSec: activeStrength.elapsedSec,
      exercises: savedEx
    });
    if (state.inProgressStrength) {
      delete state.inProgressStrength[getDraftKey(sw.id)];
    }
    saveState();
    AUDIO.finishFanfare();
    const dur = formatSec(activeStrength.elapsedSec);
    closeStrengthRunner();
    showToast(`Тренування «${sw.shortTitle}» збережено (${dur})!`);
    renderMain();
  }

  function finishStrengthWorkout() {
    if (!activeStrength) return;
    const sw = activeStrength.workout;
    const prog = countDraftProgress(sw, activeStrength.sets);

    if (prog.doneSets === 0) {
      if (!confirm('Жодного підходу ще не відмічено. Вийти без збереження?')) return;
      if (state.inProgressStrength) delete state.inProgressStrength[getDraftKey(sw.id)];
      saveState();
      closeStrengthRunner();
      return;
    }

    if (prog.doneExercises < prog.totalExercises) {
      openModal(`
        <div class="between" style="margin-bottom:8px;">
          <h3 class="card-title">Зроблено ${prog.doneExercises} з ${prog.totalExercises} вправ (${prog.doneSets}/${prog.totalSets} підх.)</h3>
          <button class="btn btn--ghost btn--sm" id="btn-guard-close" type="button">✕</button>
        </div>
        <p class="muted" style="margin:0 0 14px;">Якщо плануєш доробити решту пізніше сьогодні — збережи прогрес, і всі галочки залишаться на місці.</p>
        <div class="stack">
          <button class="btn btn--gold btn--full" id="btn-guard-pause" type="button">⏸ Зберегти й доробити пізніше</button>
          <button class="btn btn--emerald btn--full" id="btn-guard-finish" type="button">✓ Все одно завершити зараз</button>
          <button class="btn btn--ghost btn--full" id="btn-guard-back" type="button">Повернутися до тренування</button>
        </div>
      `);
      document.getElementById('btn-guard-close').onclick = closeModal;
      document.getElementById('btn-guard-back').onclick = closeModal;
      document.getElementById('btn-guard-pause').onclick = () => {
        closeModal();
        pauseAndExitStrength();
      };
      document.getElementById('btn-guard-finish').onclick = () => {
        closeModal();
        commitFinishedStrengthWorkout();
      };
      return;
    }

    commitFinishedStrengthWorkout();
  }

  function closeStrengthRunner() {
    clearInterval(strengthInterval);
    clearInterval(restInterval);
    restSecondsLeft = 0;
    activeStrength = null;
    AUDIO.releaseWakeLock();
    const screen = document.getElementById('strength-runner');
    if (screen) {
      screen.classList.add('hidden');
      screen.setAttribute('aria-hidden', 'true');
      screen.innerHTML = '';
    }
  }

  // --- Інтерактивний таймер пресу / скакалки ---
  function startAbTimer(absId) {
    AUDIO.unlock();
    AUDIO.acquireWakeLock();
    const ab = DATA.ABS_WORKOUTS[absId];
    const preset = DATA.ABS_PRESETS[state.settings.absPreset] || DATA.ABS_PRESETS.standard;
    if (!ab) return;

    const steps = [];
    steps.push({
      type: 'prep',
      label: 'Приготуйся на мат',
      round: 1,
      totalRounds: preset.rounds,
      duration: preset.prepSec,
      exercise: ab.exercises[0]
    });

    for (let r = 1; r <= preset.rounds; r++) {
      ab.exercises.forEach((ex, i) => {
        steps.push({
          type: 'work',
          label: `Суперсет ${r} / ${preset.rounds} · Вправа ${i + 1}/4`,
          round: r,
          totalRounds: preset.rounds,
          duration: preset.workSec,
          exercise: ex
        });
      });
      if (r < preset.rounds) {
        steps.push({
          type: 'rest',
          label: `Відпочинок після суперсету ${r}`,
          round: r,
          totalRounds: preset.rounds,
          duration: preset.restBetweenSupersetsSec,
          exercise: ab.exercises[0]
        });
      }
    }

    launchIntervalRunner({
      kind: 'abs',
      workoutId: ab.id,
      title: ab.title,
      steps
    });
  }

  function startJumpRopeTimer() {
    AUDIO.unlock();
    AUDIO.acquireWakeLock();
    const jr = DATA.JUMPROPE_WORKOUT;
    const exObj = { name: jr.title, zone: 'Кардіо + литки', cue: jr.cue, svgId: jr.svgId };
    const steps = [{ type: 'prep', label: 'Візьми скакалку', round: 1, totalRounds: jr.rounds, duration: jr.prepSec, exercise: exObj }];
    for (let r = 1; r <= jr.rounds; r++) {
      steps.push({ type: 'work', label: `Раунд ${r} / ${jr.rounds}`, round: r, totalRounds: jr.rounds, duration: jr.workSec, exercise: exObj });
      if (r < jr.rounds) {
        steps.push({ type: 'rest', label: `Відпочинок ${r} / ${jr.rounds}`, round: r, totalRounds: jr.rounds, duration: jr.restSec, exercise: exObj });
      }
    }
    launchIntervalRunner({
      kind: 'jumprope',
      workoutId: jr.id,
      title: jr.title,
      steps
    });
  }

  function launchIntervalRunner(cfg) {
    const totalDuration = cfg.steps.reduce((acc, s) => acc + s.duration, 0);
    activeTimer = {
      ...cfg,
      stepIndex: 0,
      secLeft: cfg.steps[0].duration,
      paused: false,
      done: false,
      totalDuration,
      elapsed: 0
    };

    const screen = document.getElementById('interval-runner');
    if (screen) screen.classList.remove('is-paused');

    clearInterval(timerTickId);
    timerTickId = setInterval(tickIntervalTimer, 1000);
    renderIntervalRunner();
  }

  function tickIntervalTimer() {
    if (!activeTimer || activeTimer.paused || activeTimer.done) return;

    activeTimer.secLeft--;
    activeTimer.elapsed++;

    if (activeTimer.secLeft > 0 && activeTimer.secLeft <= 3) {
      AUDIO.countdownBeep();
    }

    if (activeTimer.secLeft <= 0) {
      activeTimer.stepIndex++;
      if (activeTimer.stepIndex >= activeTimer.steps.length) {
        activeTimer.done = true;
        clearInterval(timerTickId);
        AUDIO.finishFanfare();
        AUDIO.releaseWakeLock();

        state.workoutHistory.push({
          id: `${activeTimer.kind}_${Date.now()}`,
          date: dateKey(),
          kind: activeTimer.kind,
          workoutId: activeTimer.workoutId,
          title: activeTimer.title,
          week: state.currentWeek,
          durationSec: activeTimer.totalDuration
        });
        saveState();
      } else {
        const nextStep = activeTimer.steps[activeTimer.stepIndex];
        activeTimer.secLeft = nextStep.duration;
        if (nextStep.type === 'work') AUDIO.switchBeep();
        else if (nextStep.type === 'rest') AUDIO.restBeep();
      }
      renderIntervalRunner();
      return;
    }

    updateIntervalTickUI();
  }

  function updateIntervalTickUI() {
    if (!activeTimer) return;
    const step = activeTimer.steps[activeTimer.stepIndex];
    if (!step) return;

    const totalEl = document.getElementById('timer-total-left');
    if (totalEl) {
      totalEl.textContent = `Залишилось усього: ${formatSec(Math.max(0, activeTimer.totalDuration - activeTimer.elapsed))}`;
    }

    const secEl = document.getElementById('timer-seconds');
    if (secEl) {
      secEl.textContent = String(activeTimer.secLeft);
    }

    const ringEl = document.getElementById('timer-ring-fg');
    if (ringEl) {
      const radius = 92;
      const circ = 2 * Math.PI * radius;
      const pct = step.duration > 0 ? activeTimer.secLeft / step.duration : 0;
      const offset = circ * (1 - pct);
      ringEl.setAttribute('stroke-dashoffset', offset.toFixed(2));
    }
  }

  function renderIntervalRunner() {
    const screen = document.getElementById('interval-runner');
    if (!screen || !activeTimer) return;
    screen.classList.remove('hidden');
    screen.classList.toggle('is-paused', Boolean(activeTimer.paused));
    screen.setAttribute('aria-hidden', 'false');

    if (activeTimer.done) {
      screen.classList.remove('is-paused');
      screen.innerHTML = `
        <header class="runner-header">
          <span></span>
          <strong>${esc(activeTimer.title)}</strong>
          <span></span>
        </header>
        <div class="timer-stage" style="justify-content:center;">
          <span class="timer-phase-pill phase--done">Місію виконано!</span>
          <div style="font-size:64px; margin:10px 0;">🏆</div>
          <h2 style="margin:0;">${esc(activeTimer.title)} завершено!</h2>
          <p class="muted">Час роботи: ${formatSec(activeTimer.totalDuration)} · Результат записано у твій календар прогресу.</p>
          <button class="btn btn--emerald btn--full" id="btn-close-timer-done" type="button" style="max-width:320px;">Повернутися</button>
        </div>
      `;
      document.getElementById('btn-close-timer-done').onclick = () => {
        closeIntervalRunner();
        renderMain();
      };
      return;
    }

    const step = activeTimer.steps[activeTimer.stepIndex];
    const nextStep = activeTimer.steps[activeTimer.stepIndex + 1];
    const pct = step.duration > 0 ? activeTimer.secLeft / step.duration : 0;
    const radius = 92;
    const circ = 2 * Math.PI * radius;
    const offset = circ * (1 - pct);

    const phaseClass = step.type === 'work' ? 'phase--work' : step.type === 'rest' ? 'phase--rest' : 'phase--prep';
    const ringColor = step.type === 'work' ? '#EF4444' : step.type === 'rest' ? '#38BDF8' : '#F59E0B';
    const phaseName = step.type === 'work' ? 'Робота' : step.type === 'rest' ? 'Відпочинок' : 'Старт';

    screen.innerHTML = `
      <header class="runner-header">
        <button class="btn btn--ghost btn--sm" id="btn-exit-timer" type="button">✕ Вийти</button>
        <div style="text-align:center;">
          <div style="font-size:13px; font-weight:800;">${esc(activeTimer.title)}</div>
          <div id="timer-total-left" style="font-size:11.5px; color:var(--muted);">Залишилось усього: ${formatSec(Math.max(0, activeTimer.totalDuration - activeTimer.elapsed))}</div>
        </div>
        <button class="icon-btn" id="btn-timer-mute" type="button">${state.settings.soundEnabled ? '🔊' : '🔇'}</button>
      </header>

      <div class="timer-stage">
        <div>
          <span class="timer-phase-pill ${phaseClass}">${phaseName} · ${esc(step.label)}</span>
        </div>

        <div class="ring-wrap">
          <svg class="ring-svg" viewBox="0 0 210 210">
            <circle class="ring-bg" cx="105" cy="105" r="${radius}"/>
            <circle id="timer-ring-fg" class="ring-fg" cx="105" cy="105" r="${radius}" stroke="${ringColor}"
              stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"/>
          </svg>
          <div class="ring-center">
            <div id="timer-seconds" class="ring-seconds">${activeTimer.secLeft}</div>
            <div class="ring-sub">${step.type === 'rest' ? 'Віднови дихання' : esc(step.exercise.zone)}</div>
          </div>
        </div>

        <div id="timer-svg-wrap" style="width:100%;">
          ${ILLUS.getExerciseSvg(step.exercise.svgId, 'lg')}
          <h2 style="margin:8px 0 4px; font-size:20px;">
            ${step.type === 'rest' ? 'Готуйся до наступного раунду' : esc(step.exercise.name)}
          </h2>
          <p class="muted" style="margin:0; font-size:12.5px;">
            ${step.type === 'rest' ? `Далі: ${esc(nextStep ? nextStep.exercise.name : '')}` : esc(step.exercise.cue)}
          </p>
        </div>

        ${nextStep ? `
          <div class="next-bar">
            <div>
              <div style="font-size:11px; color:var(--muted); font-weight:700;">ДАЛІ ЗА ПЛАНОМ</div>
              <div style="font-size:14px; font-weight:700;">${nextStep.type === 'rest' ? `Відпочинок ${nextStep.duration} с` : esc(nextStep.exercise.name)}</div>
            </div>
            <span class="badge badge--muted">${nextStep.duration} с</span>
          </div>
        ` : ''}

        <div class="timer-controls">
          <button class="btn btn--ghost" id="btn-timer-restart" type="button">↺ Спочатку</button>
          <button class="btn ${activeTimer.paused ? 'btn--emerald' : 'btn--gold'}" id="btn-timer-pause" type="button">
            ${activeTimer.paused ? '▶ Далі' : '⏸ Пауза'}
          </button>
          <button class="btn btn--ghost" id="btn-timer-skip" type="button">Далі ⏭</button>
        </div>
      </div>
    `;

    document.getElementById('btn-exit-timer').onclick = () => {
      if (activeTimer.elapsed > 5 && !confirm('Перервати таймер?')) return;
      closeIntervalRunner();
    };
    document.getElementById('btn-timer-mute').onclick = () => {
      AUDIO.unlock();
      state.settings.soundEnabled = !state.settings.soundEnabled;
      saveState();
      updateHeader();
      if (state.settings.soundEnabled) AUDIO.testBeep();
      const muteBtn = document.getElementById('btn-timer-mute');
      if (muteBtn) muteBtn.textContent = state.settings.soundEnabled ? '🔊' : '🔇';
    };
    document.getElementById('btn-timer-pause').onclick = () => {
      AUDIO.unlock();
      activeTimer.paused = !activeTimer.paused;
      screen.classList.toggle('is-paused', activeTimer.paused);
      const pauseBtn = document.getElementById('btn-timer-pause');
      if (pauseBtn) {
        pauseBtn.className = `btn ${activeTimer.paused ? 'btn--emerald' : 'btn--gold'}`;
        pauseBtn.textContent = activeTimer.paused ? '▶ Далі' : '⏸ Пауза';
      }
    };
    document.getElementById('btn-timer-skip').onclick = () => {
      AUDIO.unlock();
      activeTimer.secLeft = 1;
      tickIntervalTimer();
    };
    document.getElementById('btn-timer-restart').onclick = () => {
      AUDIO.unlock();
      launchIntervalRunner({
        kind: activeTimer.kind,
        workoutId: activeTimer.workoutId,
        title: activeTimer.title,
        steps: activeTimer.steps
      });
    };
  }

  function closeIntervalRunner() {
    clearInterval(timerTickId);
    activeTimer = null;
    AUDIO.releaseWakeLock();
    const screen = document.getElementById('interval-runner');
    if (screen) {
      screen.classList.add('hidden');
      screen.setAttribute('aria-hidden', 'true');
      screen.innerHTML = '';
    }
  }

  // --- Модальні вікна (Техніка, Налаштування, Бекап, .ics) ---
  function openModal(html) {
    const ov = document.getElementById('modal-overlay');
    const content = document.getElementById('modal-content');
    if (!ov || !content) return;
    content.innerHTML = html;
    ov.classList.remove('hidden');
    ov.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    const ov = document.getElementById('modal-overlay');
    if (!ov) return;
    ov.classList.add('hidden');
    ov.setAttribute('aria-hidden', 'true');
  }

  function showExerciseModal(workoutId, exId) {
    const sw = DATA.STRENGTH_WORKOUTS[workoutId];
    const ex = sw && sw.exercises.find(e => e.id === exId);
    if (!ex) return;

    openModal(`
      <div class="between" style="margin-bottom:10px;">
        <h3 class="card-title">${esc(ex.name)}</h3>
        <button class="btn btn--ghost btn--sm" id="btn-close-modal" type="button">✕</button>
      </div>
      ${ILLUS.getExerciseSvg(ex.svgId, 'lg')}
      <div class="stack" style="margin-top:14px;">
        <div><span class="badge badge--gold">${esc(ex.muscles)}</span></div>
        <div class="muted"><b>Снаряд:</b> ${esc(ex.equipment)}</div>
        <div class="muted"><b>Вихідне положення:</b> ${esc(ex.startPos)}</div>
        <div class="muted"><b>Виконання:</b> ${esc(ex.execution)}</div>
        <div class="muted"><b>Порада:</b> ${esc(ex.tip)}</div>
        <div class="muted"><b>Заміна:</b> ${esc(ex.alt)}</div>
      </div>
    `);
    document.getElementById('btn-close-modal').onclick = closeModal;
  }

  function showSettingsModal() {
    openModal(`
      <div class="between" style="margin-bottom:12px;">
        <h3 class="card-title">Налаштування та Бекап</h3>
        <button class="btn btn--ghost btn--sm" id="btn-close-modal" type="button">✕</button>
      </div>
      <div class="stack">
        <div class="card" style="background:var(--bg);">
          <strong>Поточний тиждень циклу</strong>
          <div class="seg-row" style="margin-top:8px;">
            ${[1, 2, 3, 4].map(n => `
              <button class="seg-btn ${state.currentWeek === n ? 'active' : ''}" data-modal-week="${n}" type="button">Тижд. ${n}</button>
            `).join('')}
          </div>
        </div>

        <div class="card" style="background:var(--bg);">
          <strong>Нагадування для Календаря iPhone (.ics)</strong>
          <p class="muted" style="margin:4px 0 10px;">Генерує календарні події: щоденний креатин + 4 силові + 4 преси на тиждень.</p>
          <div class="row" style="margin-bottom:8px;">
            <label style="flex:1; font-size:12px;">Креатин:
              <input id="ics-creatine-time" class="input" type="time" value="${esc(state.settings.creatineTime)}">
            </label>
            <label style="flex:1; font-size:12px;">Тренування:
              <input id="ics-workout-time" class="input" type="time" value="${esc(state.settings.workoutTime)}">
            </label>
          </div>
          <button id="btn-download-ics" class="btn btn--gold btn--full btn--sm" type="button">📥 Завантажити sparta-reminders.ics</button>
        </div>

        <div class="card" style="background:var(--bg);">
          <strong>Бекап даних (JSON)</strong>
          <p class="muted" style="margin:4px 0 10px;">Збережи історію тренувань і рекордів у файл або перенеси на інший пристрій.</p>
          <div class="row">
            <button id="btn-export-json" class="btn btn--ghost btn--sm" style="flex:1;" type="button">📤 Експорт JSON</button>
            <label class="btn btn--ghost btn--sm" style="flex:1; text-align:center;">
              📥 Імпорт JSON
              <input id="input-import-json" type="file" accept="application/json" style="display:none;">
            </label>
          </div>
        </div>

        <div class="card" style="background:var(--bg);">
          <div class="between">
            <div>
              <strong>Версія додатку: ${APP_VERSION}</strong>
              <div class="muted" style="font-size:12px;">Твої тренування, креатин і фото залишаються на місці при оновленні.</div>
            </div>
            <button id="btn-check-update" class="btn btn--ghost btn--sm" type="button">🔄 Оновити</button>
          </div>
        </div>
      </div>
    `);

    document.getElementById('btn-close-modal').onclick = closeModal;
    document.querySelectorAll('[data-modal-week]').forEach(b => {
      b.onclick = () => {
        state.currentWeek = Number(b.dataset.modalWeek);
        saveState();
        closeModal();
        renderMain();
        showToast(`Обрано Тиждень ${state.currentWeek}`);
      };
    });
    document.getElementById('btn-download-ics').onclick = downloadIcsFile;
    document.getElementById('btn-export-json').onclick = exportJsonBackup;
    document.getElementById('input-import-json').onchange = importJsonBackup;
    const chkUpd = document.getElementById('btn-check-update');
    if (chkUpd) {
      chkUpd.onclick = async () => {
        if ('serviceWorker' in navigator) {
          try {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) await reg.update();
          } catch (_) {}
        }
        window.location.reload();
      };
    }
  }

  function downloadIcsFile() {
    const cTime = document.getElementById('ics-creatine-time').value || '09:00';
    const wTime = document.getElementById('ics-workout-time').value || '18:00';
    state.settings.creatineTime = cTime;
    state.settings.workoutTime = wTime;
    saveState();

    const [cH, cM] = cTime.split(':');
    const [wH, wM] = wTime.split(':');

    const pad = n => String(n).padStart(2, '0');
    const formatDt = (d, h, m) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(h)}${pad(m)}00`;

    const events = [];
    const now = new Date();

    // Щоденне повторюване нагадування про креатин
    events.push([
      'BEGIN:VEVENT',
      `UID:sparta-creatine-${Date.now()}@spartahome`,
      `DTSTART:${formatDt(now, cH, cM)}`,
      `DTEND:${formatDt(now, cH, Math.min(59, Number(cM) + 5))}`,
      'RRULE:FREQ=DAILY;COUNT=60',
      'SUMMARY:💊 Креатин 5 г + вода (Спарта Home)',
      'DESCRIPTION:Щоденний прийом креатину 5 г для росту сили й відновлення.',
      'BEGIN:VALARM',
      'TRIGGER:-PT0M',
      'ACTION:DISPLAY',
      'DESCRIPTION:Час випити креатин 5 г!',
      'END:VALARM',
      'END:VEVENT'
    ].join('\r\n'));

    // Розклад тренувань на найближчі 28 днів
    for (let i = 0; i < 28; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const sched = DATA.WEEK_SCHEDULE.find(s => s.dayIndex === d.getDay());
      if (!sched || (!sched.strengthId && !sched.absId)) continue;
      events.push([
        'BEGIN:VEVENT',
        `UID:sparta-trn-${i}-${Date.now()}@spartahome`,
        `DTSTART:${formatDt(d, wH, wM)}`,
        `DTEND:${formatDt(d, Math.min(23, Number(wH) + 1), wM)}`,
        `SUMMARY:🛡️ Спарта Home: ${sched.note}`,
        'DESCRIPTION:Відкрий додаток Спарта Home на екрані iPhone.',
        'BEGIN:VALARM',
        'TRIGGER:-PT15M',
        'ACTION:DISPLAY',
        `DESCRIPTION:Через 15 хв тренування: ${sched.note}`,
        'END:VALARM',
        'END:VEVENT'
      ].join('\r\n'));
    }

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Sparta Home//UA',
      'CALSCALE:GREGORIAN',
      ...events,
      'END:VCALENDAR'
    ].join('\r\n');

    triggerDownload(ics, 'sparta-reminders.ics', 'text/calendar;charset=utf-8');
    showToast('Файл .ics створено! Відкрий його на iPhone.');
  }

  function exportJsonBackup() {
    triggerDownload(JSON.stringify(state, null, 2), `sparta-backup-${dateKey()}.json`, 'application/json');
    showToast('Бекап JSON збережено');
  }

  function importJsonBackup(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object' || !parsed.settings) {
          throw new Error('Невірний формат файлу');
        }
        state = {
          ...structuredClone(DEFAULT_STATE),
          ...parsed,
          settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) }
        };
        saveState();
        closeModal();
        renderMain();
        showToast('Бекап успішно відновлено!');
      } catch (_) {
        showToast('Помилка читання JSON-бекапу');
      }
    };
    reader.readAsText(file);
  }

  function triggerDownload(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // --- Прив’язка подій ---
  function bindMainEvents() {
    document.querySelectorAll('[data-select-day]').forEach(b => {
      b.onclick = () => {
        selectedDayIndex = Number(b.dataset.selectDay);
        renderMain();
      };
    });

    const creatBtn = document.getElementById('btn-toggle-creatine');
    if (creatBtn) creatBtn.onclick = toggleCreatineToday;

    document.querySelectorAll('[data-start-strength]').forEach(b => {
      b.onclick = () => startStrengthWorkout(b.dataset.startStrength);
    });

    document.querySelectorAll('[data-start-abs]').forEach(b => {
      b.onclick = () => startAbTimer(b.dataset.startAbs);
    });

    document.querySelectorAll('[data-start-jumprope]').forEach(b => {
      b.onclick = () => startJumpRopeTimer();
    });

    document.querySelectorAll('[data-show-ex]').forEach(b => {
      b.onclick = () => {
        const [wId, exId] = b.dataset.showEx.split(':');
        showExerciseModal(wId, exId);
      };
    });

    document.querySelectorAll('[data-abs-preset]').forEach(b => {
      b.onclick = () => {
        state.settings.absPreset = b.dataset.absPreset;
        saveState();
        renderMain();
      };
    });

    document.querySelectorAll('[data-set-week]').forEach(b => {
      b.onclick = () => {
        state.currentWeek = Number(b.dataset.setWeek);
        saveState();
        renderMain();
      };
    });

    document.querySelectorAll('[data-cal-nav]').forEach(b => {
      b.onclick = () => {
        calendarOffsetMonths += Number(b.dataset.calNav);
        renderMain();
      };
    });

    const saveW = document.getElementById('btn-save-weight');
    if (saveW) {
      saveW.onclick = () => {
        const inp = document.getElementById('weight-input');
        const val = parseFloat(inp && inp.value);
        if (!val || val < 35 || val > 200) {
          showToast('Вкажи коректну вагу (35–200 кг)');
          return;
        }
        state.bodyWeightLog.push({ date: dateKey(), kg: Number(val.toFixed(1)) });
        saveState();
        renderMain();
        showToast(`Вагу ${val.toFixed(1)} кг збережено`);
      };
    }

    const openIcs = document.getElementById('btn-open-ics');
    if (openIcs) openIcs.onclick = showSettingsModal;
    const openSet2 = document.getElementById('btn-open-settings-2');
    if (openSet2) openSet2.onclick = showSettingsModal;

    const photoCtx = () => {
      const lw = state.bodyWeightLog.length ? state.bodyWeightLog[state.bodyWeightLog.length - 1] : null;
      return { week: state.currentWeek, weightKg: lw ? lw.kg : null };
    };
    const openVaultBtn = document.getElementById('btn-open-photo-vault');
    if (openVaultBtn && window.SpartaPhotos) {
      openVaultBtn.onclick = () => window.SpartaPhotos.openVault(photoCtx);
    }
    const quickPhotoBtn = document.getElementById('btn-quick-photo');
    if (quickPhotoBtn && window.SpartaPhotos) {
      quickPhotoBtn.onclick = () => window.SpartaPhotos.openQuickCamera(photoCtx);
    }
    const badgeEl = document.getElementById('photo-count-badge');
    if (badgeEl && window.SpartaPhotos) {
      window.SpartaPhotos.getPhotoCount().then(cnt => {
        badgeEl.textContent = `📷 ${cnt} фото`;
      }).catch(() => {});
    }
  }

  function bindStrengthEvents() {
    document.getElementById('btn-pause-strength').onclick = pauseAndExitStrength;
    const pauseBottom = document.getElementById('btn-pause-strength-bottom');
    if (pauseBottom) pauseBottom.onclick = pauseAndExitStrength;
    document.getElementById('btn-finish-strength').onclick = finishStrengthWorkout;
    document.getElementById('btn-finish-strength-bottom').onclick = finishStrengthWorkout;

    const resetBtn = document.getElementById('btn-reset-strength-draft');
    if (resetBtn) {
      resetBtn.onclick = () => {
        if (!activeStrength) return;
        if (!confirm('Скинути поточний прогрес цього тренування і почати заново?')) return;
        const id = activeStrength.workout.id;
        if (state.inProgressStrength) delete state.inProgressStrength[getDraftKey(id)];
        saveState();
        startStrengthWorkout(id, true);
      };
    }

    const warmTog = document.querySelector('[data-toggle-warmup]');
    if (warmTog) {
      warmTog.onclick = () => {
        activeStrength.warmupOpen = !activeStrength.warmupOpen;
        renderStrengthRunner();
      };
    }

    document.querySelectorAll('[data-warmup-id]').forEach(cb => {
      cb.onchange = () => {
        activeStrength.warmupDone[cb.dataset.warmupId] = cb.checked;
        saveStrengthDraft();
      };
    });

    document.querySelectorAll('[data-toggle-tech]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.toggleTech;
        activeStrength.expandedTech[id] = !activeStrength.expandedTech[id];
        renderStrengthRunner();
      };
    });

    document.querySelectorAll('[data-set-load]').forEach(sel => {
      sel.onchange = () => {
        const [exId, idx] = sel.dataset.setLoad.split(':');
        activeStrength.sets[exId][Number(idx)].load = sel.value;
        saveStrengthDraft();
      };
    });

    document.querySelectorAll('[data-step]').forEach(b => {
      b.onclick = () => {
        const [exId, idx, delta] = b.dataset.step.split(':');
        const setObj = activeStrength.sets[exId][Number(idx)];
        setObj.reps = Math.max(1, Math.min(100, setObj.reps + Number(delta)));
        saveStrengthDraft();
        renderStrengthRunner();
      };
    });

    document.querySelectorAll('[data-toggle-set]').forEach(b => {
      b.onclick = () => {
        AUDIO.unlock();
        const [exId, idx] = b.dataset.toggleSet.split(':');
        const setObj = activeStrength.sets[exId][Number(idx)];
        setObj.done = !setObj.done;
        saveStrengthDraft();
        if (setObj.done) {
          const ex = activeStrength.workout.exercises.find(e => e.id === exId);
          renderStrengthRunner();
          startRestTimer(ex ? ex.restSec : state.settings.defaultRestSec);
        } else {
          renderStrengthRunner();
        }
      };
    });
  }

  // --- Ініціалізація ---
  function init() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.onclick = () => {
        if (activeTab === 'progress' && btn.dataset.tab !== 'progress' && window.SpartaPhotos && window.SpartaPhotos.hasPin()) {
          window.SpartaPhotos.lock();
        }
        activeTab = btn.dataset.tab;
        renderMain();
      };
    });

    document.getElementById('btn-sound-global').onclick = () => {
      AUDIO.unlock();
      state.settings.soundEnabled = !state.settings.soundEnabled;
      saveState();
      updateHeader();
      if (state.settings.soundEnabled) AUDIO.testBeep();
      showToast(state.settings.soundEnabled ? 'Звук увімкнено' : 'Звук вимкнено');
    };

    document.getElementById('btn-open-settings').onclick = showSettingsModal;

    document.getElementById('modal-overlay').onclick = e => {
      if (e.target.id === 'modal-overlay') closeModal();
    };

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && activeStrength) {
        saveStrengthDraft();
      }
    });
    window.addEventListener('pagehide', () => {
      if (activeStrength) saveStrengthDraft();
    });

    if ('serviceWorker' in navigator) {
      let swRefreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (swRefreshing || activeStrength || activeTimer) return;
        swRefreshing = true;
        window.location.reload();
      });
      navigator.serviceWorker.register('./sw.js').then(reg => {
        reg.update().catch(() => {});
      }).catch(() => {});
    }

    renderMain();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
