// Спарта Home — Двофазна анімована векторна бібліотека техніки вправ (39 унікальних ілюстрацій, 100% офлайн)

window.SpartaIllustrations = (function () {
  const C = {
    body: '#CBD5E1',
    bodyMuted: '#94A3B8',
    accent: '#F59E0B',
    accentHot: '#EF4444',
    gear: '#38BDF8',
    mat: '#1E293B',
    floor: '#334155'
  };

  function wrapSvg(inner, size = 'md') {
    return `<svg class="ex-svg ex-svg--${size}" viewBox="0 0 160 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
  }

  function floorLine(y = 104) {
    return `<line x1="12" y1="${y}" x2="148" y2="${y}" stroke="${C.floor}" stroke-width="2" stroke-linecap="round"/>`;
  }

  function matRect(x = 20, y = 98, w = 120) {
    return `<rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="${C.mat}" stroke="${C.floor}" stroke-width="1"/>`;
  }

  function dumbbell(x, y, rot = 0) {
    return `<g transform="translate(${x},${y}) rotate(${rot})">
      <rect x="-9" y="-1.5" width="18" height="3" rx="1" fill="${C.gear}"/>
      <rect x="-11" y="-5" width="4" height="10" rx="1.5" fill="${C.accent}"/>
      <rect x="7" y="-5" width="4" height="10" rx="1.5" fill="${C.accent}"/>
    </g>`;
  }

  function stick(pts) {
    // pts: { head:[x,y], sh:[x,y], hip:[x,y], elb:[x,y], hand:[x,y], elb2?, hand2?, knee:[x,y], foot:[x,y], knee2?, foot2?, hot?: 'sh'|'hip'|'core'|'arms'|'legs'|'chest'|'back' }
    const h = pts.head;
    const s = pts.sh;
    const hp = pts.hip;
    const hot = pts.hot || '';
    const torsoColor = (hot === 'back' || hot === 'chest' || hot === 'core') ? C.accent : C.body;
    const armColor = (hot === 'arms' || hot === 'sh') ? C.accent : C.body;
    const legColor = (hot === 'legs') ? C.accent : C.body;

    let out = '';
    // Back arm & back leg first
    if (pts.elb2 && pts.hand2) {
      out += `<polyline points="${s[0]},${s[1]} ${pts.elb2[0]},${pts.elb2[1]} ${pts.hand2[0]},${pts.hand2[1]}" fill="none" stroke="${C.bodyMuted}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    if (pts.knee2 && pts.foot2) {
      out += `<polyline points="${hp[0]},${hp[1]} ${pts.knee2[0]},${pts.knee2[1]} ${pts.foot2[0]},${pts.foot2[1]}" fill="none" stroke="${C.bodyMuted}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    // Front leg
    out += `<polyline points="${hp[0]},${hp[1]} ${pts.knee[0]},${pts.knee[1]} ${pts.foot[0]},${pts.foot[1]}" fill="none" stroke="${legColor}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    // Torso
    out += `<line x1="${s[0]}" y1="${s[1]}" x2="${hp[0]}" y2="${hp[1]}" stroke="${torsoColor}" stroke-width="7" stroke-linecap="round"/>`;
    // Head
    out += `<circle cx="${h[0]}" cy="${h[1]}" r="7.5" fill="${C.body}"/>`;
    // Front arm
    out += `<polyline points="${s[0]},${s[1]} ${pts.elb[0]},${pts.elb[1]} ${pts.hand[0]},${pts.hand[1]}" fill="none" stroke="${armColor}" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>`;
    // Target muscle highlight pulse dot
    if (hot === 'core') {
      const mx = (s[0] + hp[0]) / 2;
      const my = (s[1] + hp[1]) / 2;
      out += `<circle cx="${mx}" cy="${my}" r="5" fill="${C.accentHot}" opacity="0.85"/>`;
    } else if (hot === 'chest') {
      out += `<circle cx="${s[0] + 3}" cy="${s[1] + 5}" r="4.5" fill="${C.accentHot}" opacity="0.85"/>`;
    } else if (hot === 'back') {
      out += `<circle cx="${s[0] - 2}" cy="${s[1] + 6}" r="4.5" fill="${C.accentHot}" opacity="0.85"/>`;
    } else if (hot === 'sh') {
      out += `<circle cx="${s[0]}" cy="${s[1]}" r="5" fill="${C.accentHot}" opacity="0.85"/>`;
    }
    return out;
  }

  function twoPhase(bg, poseA, poseB, fg = '') {
    return `${bg}<g opacity="0.14">${poseA}</g><g class="pose-a">${poseA}</g><g class="pose-b">${poseB}</g>${fg}`;
  }

  const SVGS = {
    // 1. Підтягування середнім/широким хватом
    pullups: () => twoPhase(
      `<line x1="25" y1="16" x2="135" y2="16" stroke="${C.gear}" stroke-width="4" stroke-linecap="round"/>` +
      `<line x1="30" y1="16" x2="30" y2="112" stroke="${C.floor}" stroke-width="3"/>` +
      `<line x1="130" y1="16" x2="130" y2="112" stroke="${C.floor}" stroke-width="3"/>`,
      stick({ head:[80,44], sh:[80,55], hip:[80,82], elb:[58,34], hand:[62,16], elb2:[102,34], hand2:[98,16], knee:[78,98], foot:[76,110], hot:'back' }),
      stick({ head:[80,20], sh:[80,32], hip:[80,58], elb:[54,40], hand:[62,16], elb2:[106,40], hand2:[98,16], knee:[78,76], foot:[74,90], hot:'back' })
    ),

    // 2. Підтягування зворотним хватом
    chinups: () => twoPhase(
      `<line x1="25" y1="16" x2="135" y2="16" stroke="${C.gear}" stroke-width="4" stroke-linecap="round"/>` +
      `<circle cx="72" cy="16" r="3" fill="${C.accent}"/><circle cx="88" cy="16" r="3" fill="${C.accent}"/>`,
      stick({ head:[80,44], sh:[80,55], hip:[80,82], elb:[70,35], hand:[72,16], elb2:[90,35], hand2:[88,16], knee:[80,98], foot:[82,110], hot:'arms' }),
      stick({ head:[80,19], sh:[80,31], hip:[80,58], elb:[66,42], hand:[72,16], elb2:[94,42], hand2:[88,16], knee:[80,76], foot:[84,90], hot:'arms' })
    ),

    // 3. Віджимання на брусах (акцент груди)
    dips_chest: () => twoPhase(
      floorLine(108) +
      `<line x1="48" y1="54" x2="112" y2="54" stroke="${C.gear}" stroke-width="4" stroke-linecap="round"/>` +
      `<line x1="52" y1="54" x2="52" y2="108" stroke="${C.floor}" stroke-width="3"/>` +
      `<line x1="108" y1="54" x2="108" y2="108" stroke="${C.floor}" stroke-width="3"/>`,
      stick({ head:[88,20], sh:[82,32], hip:[74,58], elb:[76,44], hand:[78,54], knee:[66,76], foot:[58,86], hot:'chest' }),
      stick({ head:[94,38], sh:[86,48], hip:[72,72], elb:[64,46], hand:[78,54], knee:[64,88], foot:[54,96], hot:'chest' })
    ),

    // 4. Бруси на трицепс
    dips_triceps: () => twoPhase(
      floorLine(108) +
      `<line x1="50" y1="54" x2="110" y2="54" stroke="${C.gear}" stroke-width="4" stroke-linecap="round"/>` +
      `<line x1="54" y1="54" x2="54" y2="108" stroke="${C.floor}" stroke-width="3"/>` +
      `<line x1="106" y1="54" x2="106" y2="108" stroke="${C.floor}" stroke-width="3"/>`,
      stick({ head:[80,18], sh:[80,30], hip:[80,58], elb:[80,43], hand:[80,54], knee:[80,78], foot:[80,94], hot:'arms' }),
      stick({ head:[80,36], sh:[80,48], hip:[80,76], elb:[66,46], hand:[80,54], knee:[78,92], foot:[74,102], hot:'arms' })
    ),

    // 5. Тяга гантелі в нахилі
    db_row: () => twoPhase(
      floorLine(106) + `<rect x="34" y="64" width="24" height="42" rx="3" fill="${C.mat}" stroke="${C.floor}"/>`,
      stick({ head:[58,42], sh:[68,48], hip:[104,54], elb:[46,60], hand:[44,64], elb2:[72,72], hand2:[74,88], knee:[106,80], foot:[106,104], knee2:[92,82], foot2:[88,104], hot:'back' }) + dumbbell(74, 92),
      stick({ head:[58,42], sh:[68,48], hip:[104,54], elb:[46,60], hand:[44,64], elb2:[82,42], hand2:[80,62], knee:[106,80], foot:[106,104], knee2:[92,82], foot2:[88,104], hot:'back' }) + dumbbell(80, 66)
    ),

    // 6. Жим гантелей на плечі
    db_shoulder_press: () => twoPhase(
      floorLine(106),
      stick({ head:[80,26], sh:[80,38], hip:[80,68], elb:[62,46], hand:[62,30], elb2:[98,46], hand2:[98,30], knee:[74,88], foot:[72,104], knee2:[86,88], foot2:[88,104], hot:'sh' }) + dumbbell(62, 28) + dumbbell(98, 28),
      stick({ head:[80,26], sh:[80,38], hip:[80,68], elb:[68,24], hand:[70,12], elb2:[92,24], hand2:[90,12], knee:[74,88], foot:[72,104], knee2:[86,88], foot2:[88,104], hot:'sh' }) + dumbbell(70, 10) + dumbbell(90, 10)
    ),

    // 7. Махи гантелями в сторони
    db_lateral_raise: () => twoPhase(
      floorLine(106),
      stick({ head:[80,22], sh:[80,34], hip:[80,66], elb:[68,52], hand:[66,68], elb2:[92,52], hand2:[94,68], knee:[74,86], foot:[72,104], knee2:[86,86], foot2:[88,104], hot:'sh' }) + dumbbell(65, 70, 90) + dumbbell(95, 70, 90),
      stick({ head:[80,22], sh:[80,34], hip:[80,66], elb:[54,36], hand:[36,36], elb2:[106,36], hand2:[124,36], knee:[74,86], foot:[72,104], knee2:[86,86], foot2:[88,104], hot:'sh' }) + dumbbell(34, 36) + dumbbell(126, 36)
    ),

    // 8. Згинання рук на біцепс
    db_bicep_curl: () => twoPhase(
      floorLine(106),
      stick({ head:[78,22], sh:[78,34], hip:[78,66], elb:[78,52], hand:[82,68], knee:[76,86], foot:[76,104], knee2:[84,86], foot2:[86,104], hot:'arms' }) + dumbbell(84, 71),
      stick({ head:[78,22], sh:[78,34], hip:[78,66], elb:[78,52], hand:[94,36], knee:[76,86], foot:[76,104], knee2:[84,86], foot2:[86,104], hot:'arms' }) + dumbbell(96, 34, -20)
    ),

    // 9. Болгарські спліт-присідання
    bulgarian_split: () => twoPhase(
      floorLine(106) + `<rect x="20" y="76" width="24" height="30" rx="3" fill="${C.mat}" stroke="${C.floor}"/>`,
      stick({ head:[92,26], sh:[90,38], hip:[84,66], elb:[88,54], hand:[90,68], knee:[98,84], foot:[98,104], knee2:[62,76], foot2:[36,76], hot:'legs' }) + dumbbell(90, 72),
      stick({ head:[88,42], sh:[86,52], hip:[80,78], elb:[84,68], hand:[86,82], knee:[102,80], foot:[98,104], knee2:[58,94], foot2:[36,76], hot:'legs' }) + dumbbell(86, 86)
    ),

    // 10. Румунська тяга
    rdl_db: () => twoPhase(
      floorLine(106),
      stick({ head:[74,22], sh:[74,34], hip:[74,66], elb:[76,52], hand:[78,68], knee:[76,86], foot:[76,104], hot:'legs' }) + dumbbell(80, 70),
      stick({ head:[104,40], sh:[94,46], hip:[64,62], elb:[92,66], hand:[92,84], knee:[70,84], foot:[74,104], hot:'legs' }) + dumbbell(92, 86)
    ),

    // 11. Випади назад
    reverse_lunge: () => twoPhase(
      floorLine(106),
      stick({ head:[80,22], sh:[80,34], hip:[80,66], elb:[80,52], hand:[82,68], knee:[80,86], foot:[80,104], hot:'legs' }) + dumbbell(82, 70),
      stick({ head:[82,36], sh:[82,48], hip:[80,74], elb:[82,64], hand:[82,78], knee:[104,78], foot:[104,104], knee2:[60,96], foot2:[44,104], hot:'legs' }) + dumbbell(82, 82)
    ),

    // 12. Сідничний місток на одній нозі
    single_glute_bridge: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[32,90], sh:[44,94], hip:[76,94], elb:[54,96], hand:[74,94], knee:[102,74], foot:[110,98], knee2:[92,70], foot2:[108,54], hot:'legs' }) + dumbbell(74, 88),
      stick({ head:[32,90], sh:[44,94], hip:[76,74], elb:[54,96], hand:[74,74], knee:[102,68], foot:[110,98], knee2:[92,50], foot2:[108,34], hot:'legs' }) + dumbbell(74, 68)
    ),

    // 13. Підйоми на носки на одній нозі
    calf_raise: () => twoPhase(
      floorLine(106) + `<rect x="66" y="98" width="28" height="8" rx="2" fill="${C.mat}" stroke="${C.floor}"/>`,
      stick({ head:[80,22], sh:[80,34], hip:[80,64], elb:[80,50], hand:[82,66], knee:[80,84], foot:[80,102], knee2:[70,84], foot2:[64,86], hot:'legs' }) + dumbbell(84, 68),
      stick({ head:[80,15], sh:[80,27], hip:[80,57], elb:[80,43], hand:[82,59], knee:[80,77], foot:[80,96], knee2:[70,77], foot2:[64,79], hot:'legs' }) + dumbbell(84, 61)
    ),

    // 14. Жим гантелей лежачи на маті + резинка
    floor_press: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[32,88], sh:[46,92], hip:[84,94], elb:[46,96], hand:[48,80], knee:[108,74], foot:[118,98], hot:'chest' }) + dumbbell(48, 76),
      stick({ head:[32,88], sh:[46,92], hip:[84,94], elb:[48,74], hand:[48,54], knee:[108,74], foot:[118,98], hot:'chest' }) + dumbbell(48, 50)
    ),

    // 15. Розведення гантелей у нахилі (задні дельти)
    rear_delt_fly: () => twoPhase(
      floorLine(106),
      stick({ head:[106,42], sh:[94,46], hip:[64,58], elb:[94,64], hand:[94,80], knee:[70,82], foot:[74,104], hot:'sh' }) + dumbbell(94, 83),
      stick({ head:[106,42], sh:[94,46], hip:[64,58], elb:[82,36], hand:[68,30], knee:[70,82], foot:[74,104], hot:'sh' }) + dumbbell(66, 28)
    ),

    // 16. Армійські віджимання (Pike)
    pike_pushups: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[100,72], sh:[94,64], hip:[66,34], elb:[100,80], hand:[104,98], knee:[48,68], foot:[36,98], hot:'sh' }),
      stick({ head:[108,90], sh:[96,78], hip:[66,38], elb:[86,86], hand:[104,98], knee:[48,70], foot:[36,98], hot:'sh' })
    ),

    // 17. Молотки
    hammer_curls: () => twoPhase(
      floorLine(106),
      stick({ head:[78,22], sh:[78,34], hip:[78,66], elb:[78,52], hand:[80,68], knee:[76,86], foot:[76,104], hot:'arms' }) + dumbbell(82, 70, 90),
      stick({ head:[78,22], sh:[78,34], hip:[78,66], elb:[78,52], hand:[92,38], knee:[76,86], foot:[76,104], hot:'arms' }) + dumbbell(94, 36, 90)
    ),

    // 18. Румунська тяга на одній нозі
    single_leg_rdl: () => twoPhase(
      floorLine(106),
      stick({ head:[78,22], sh:[78,34], hip:[78,64], elb:[80,50], hand:[82,66], knee:[78,84], foot:[78,104], knee2:[72,86], foot2:[70,102], hot:'legs' }) + dumbbell(82, 68),
      stick({ head:[116,52], sh:[102,54], hip:[74,60], elb:[102,72], hand:[102,88], knee:[76,82], foot:[78,104], knee2:[50,58], foot2:[26,56], hot:'legs' }) + dumbbell(102, 90)
    ),

    // 19. Присідання з гантелями + резинка
    squat_band: () => twoPhase(
      floorLine(106),
      stick({ head:[80,22], sh:[80,34], hip:[80,64], elb:[72,46], hand:[78,36], knee:[82,84], foot:[82,104], hot:'legs' }) + dumbbell(78, 34),
      stick({ head:[88,42], sh:[82,52], hip:[64,76], elb:[78,60], hand:[84,48], knee:[96,78], foot:[84,104], hot:'legs' }) + dumbbell(84, 46)
    ),

    // 20. Випади вбік
    side_lunge: () => twoPhase(
      floorLine(106),
      stick({ head:[80,22], sh:[80,34], hip:[80,64], elb:[74,50], hand:[74,66], elb2:[86,50], hand2:[86,66], knee:[74,84], foot:[74,104], knee2:[86,84], foot2:[86,104], hot:'legs' }) + dumbbell(72, 68) + dumbbell(88, 68),
      stick({ head:[62,40], sh:[62,52], hip:[62,76], elb:[54,66], hand:[52,78], elb2:[70,66], hand2:[72,78], knee:[48,80], foot:[48,104], knee2:[88,90], foot2:[114,104], hot:'legs' }) + dumbbell(52, 80) + dumbbell(72, 80)
    ),

    // 21. Біцепс стегна лежачи на маті
    hamstring_curl: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[34,88], sh:[48,92], hip:[82,94], elb:[40,94], hand:[28,94], knee:[108,94], foot:[134,94], hot:'legs' }),
      stick({ head:[34,88], sh:[48,92], hip:[82,94], elb:[40,94], hand:[28,94], knee:[108,94], foot:[92,68], hot:'legs' })
    ),

    // 22. Вибухові підйоми на носки
    explosive_calves: () => twoPhase(
      floorLine(106),
      stick({ head:[80,24], sh:[80,36], hip:[80,66], elb:[76,50], hand:[74,64], knee:[80,86], foot:[82,104], hot:'legs' }),
      stick({ head:[80,14], sh:[80,26], hip:[80,56], elb:[76,40], hand:[74,54], knee:[80,76], foot:[82,94], hot:'legs' })
    ),

    // === ПРЕС (16 ВПРАВ) ===
    // 23. Скручування
    abs_crunches: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[36,90], sh:[50,94], hip:[82,94], elb:[44,82], hand:[36,84], knee:[104,74], foot:[118,98], hot:'core' }),
      stick({ head:[58,68], sh:[66,76], hip:[82,94], elb:[66,64], hand:[58,64], knee:[104,74], foot:[118,98], hot:'core' })
    ),

    // 24. Торкання носків
    abs_toe_touches: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[36,90], sh:[50,94], hip:[84,94], elb:[60,78], hand:[70,66], knee:[90,68], foot:[92,40], hot:'core' }),
      stick({ head:[56,66], sh:[64,74], hip:[84,94], elb:[78,56], hand:[90,42], knee:[90,68], foot:[92,40], hot:'core' })
    ),

    // 25. Косі скручування
    abs_oblique: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[36,90], sh:[50,94], hip:[82,94], elb:[44,82], hand:[36,84], knee:[100,74], foot:[114,98], hot:'core' }),
      stick({ head:[58,68], sh:[66,76], hip:[82,94], elb:[76,68], hand:[62,64], knee:[86,68], foot:[96,86], knee2:[108,76], foot2:[120,98], hot:'core' })
    ),

    // 26. Слайд-скручування
    abs_slide: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[36,90], sh:[50,94], hip:[82,94], elb:[64,90], hand:[80,86], knee:[104,74], foot:[118,98], hot:'core' }),
      stick({ head:[58,68], sh:[66,76], hip:[82,94], elb:[86,74], hand:[104,72], knee:[104,74], foot:[118,98], hot:'core' })
    ),

    // 27. Коліна в планці
    abs_plank_knees: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[118,62], sh:[106,66], hip:[64,74], elb:[106,82], hand:[106,98], knee:[46,86], foot:[30,98], hot:'core' }),
      stick({ head:[118,62], sh:[106,66], hip:[64,72], elb:[106,82], hand:[106,98], knee:[90,82], foot:[82,90], knee2:[46,86], foot2:[30,98], hot:'core' })
    ),

    // 28. Велосипед
    abs_bicycle: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[44,74], sh:[56,82], hip:[82,92], elb:[54,70], hand:[44,70], knee:[94,74], foot:[104,84], knee2:[108,86], foot2:[132,82], hot:'core' }),
      stick({ head:[48,72], sh:[60,80], hip:[82,92], elb:[76,72], hand:[50,68], knee:[110,86], foot:[134,82], knee2:[88,72], foot2:[96,82], hot:'core' })
    ),

    // 29. Кругові перекати
    abs_circle_rolls: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[34,90], sh:[48,94], hip:[82,94], elb:[56,96], hand:[72,96], knee:[106,82], foot:[128,72], hot:'core' }),
      stick({ head:[34,90], sh:[48,94], hip:[82,94], elb:[56,96], hand:[72,96], knee:[96,68], foot:[112,48], hot:'core' }),
      `<ellipse cx="120" cy="60" rx="16" ry="18" fill="none" stroke="${C.gear}" stroke-width="2" stroke-dasharray="4 3"/>` +
      `<polyline points="116,38 122,42 117,46" fill="none" stroke="${C.gear}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
    ),

    // 30. Павук-планка
    abs_spider_plank: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[118,64], sh:[106,68], hip:[64,74], elb:[106,84], hand:[106,98], knee:[46,86], foot:[30,98], hot:'core' }),
      stick({ head:[118,64], sh:[106,68], hip:[64,74], elb:[106,84], hand:[106,98], knee:[96,76], foot:[82,92], knee2:[46,86], foot2:[30,98], hot:'core' }),
      `<path d="M46,82 Q72,66 96,74" fill="none" stroke="${C.gear}" stroke-width="2" stroke-dasharray="3 3"/>` +
      `<polyline points="91,70 97,74 92,78" fill="none" stroke="${C.gear}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
    ),

    // 31. Гібридне скручування
    abs_hybrid: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[34,90], sh:[48,94], hip:[82,94], elb:[40,86], hand:[28,88], knee:[108,92], foot:[134,88], hot:'core' }),
      stick({ head:[58,66], sh:[66,76], hip:[82,94], elb:[76,68], hand:[86,66], knee:[88,68], foot:[98,84], hot:'core' })
    ),

    // 32. Вертикальний маятник
    abs_pendulum: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[34,90], sh:[48,94], hip:[82,94], elb:[56,96], hand:[72,96], knee:[86,66], foot:[88,40], knee2:[108,88], foot2:[132,86], hot:'core' }),
      stick({ head:[34,90], sh:[48,94], hip:[82,94], elb:[56,96], hand:[72,96], knee:[108,88], foot:[132,86], knee2:[86,66], foot2:[88,40], hot:'core' })
    ),

    // 33. Хрест-випади (прес)
    abs_cross_lunges: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[34,90], sh:[48,94], hip:[82,94], elb:[34,88], hand:[22,86], knee:[108,92], foot:[134,90], hot:'core' }),
      stick({ head:[56,66], sh:[64,74], hip:[82,94], elb:[78,56], hand:[94,42], knee:[90,68], foot:[96,42], knee2:[108,92], foot2:[132,90], hot:'core' })
    ),

    // 34. Діагональ пульсації
    abs_diagonal_pulse: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[50,74], sh:[58,82], hip:[82,94], elb:[70,74], hand:[82,66], knee:[104,74], foot:[118,98], hot:'core' }),
      stick({ head:[58,64], sh:[66,72], hip:[82,94], elb:[80,62], hand:[94,54], knee:[104,74], foot:[118,98], hot:'core' })
    ),

    // 35. Подвійні скручування
    abs_double: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[36,90], sh:[50,94], hip:[82,94], elb:[44,82], hand:[36,84], knee:[104,78], foot:[120,92], hot:'core' }),
      stick({ head:[58,68], sh:[66,76], hip:[80,88], elb:[76,68], hand:[66,64], knee:[86,68], foot:[100,82], hot:'core' })
    ),

    // 36. Метелик
    abs_butterfly: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[34,90], sh:[48,94], hip:[82,94], elb:[54,84], hand:[64,76], knee:[100,88], foot:[114,98], hot:'core' }),
      stick({ head:[62,56], sh:[68,68], hip:[82,94], elb:[86,68], hand:[104,76], knee:[100,88], foot:[114,98], hot:'core' })
    ),

    // 37. Бічні повороти (Russian twist)
    abs_twist: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[56,52], sh:[62,64], hip:[78,92], elb:[70,74], hand:[84,74], knee:[100,76], foot:[118,86], hot:'core' }),
      stick({ head:[56,52], sh:[62,64], hip:[78,92], elb:[56,74], hand:[44,74], knee:[100,76], foot:[118,86], hot:'core' }),
      `<path d="M42,66 Q64,58 86,66" fill="none" stroke="${C.gear}" stroke-width="2" stroke-dasharray="3 3"/>` +
      `<polyline points="46,62 41,66 47,69" fill="none" stroke="${C.gear}" stroke-width="2" stroke-linecap="round"/>` +
      `<polyline points="82,62 87,66 81,69" fill="none" stroke="${C.gear}" stroke-width="2" stroke-linecap="round"/>`
    ),

    // 38. Перехресна планка
    abs_cross_plank: () => twoPhase(
      matRect(20, 98, 120) + floorLine(104),
      stick({ head:[118,62], sh:[106,66], hip:[64,74], elb:[106,82], hand:[106,98], knee:[46,86], foot:[30,98], hot:'core' }),
      stick({ head:[118,62], sh:[106,66], hip:[64,72], elb:[106,82], hand:[106,98], knee:[94,84], foot:[80,92], knee2:[46,86], foot2:[30,98], hot:'core' }),
      `<path d="M46,84 Q70,78 96,82" fill="none" stroke="${C.gear}" stroke-width="2" stroke-dasharray="3 3"/>` +
      `<polyline points="91,78 97,82 91,86" fill="none" stroke="${C.gear}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
    ),

    // 39. Скакалка
    jumprope: () => twoPhase(
      floorLine(106),
      `<path d="M54,58 Q80,108 106,58" fill="none" stroke="${C.gear}" stroke-width="2" stroke-dasharray="3 2"/>` +
      stick({ head:[80,22], sh:[80,34], hip:[80,64], elb:[64,48], hand:[54,58], elb2:[96,48], hand2:[106,58], knee:[78,84], foot:[78,104], hot:'legs' }),
      `<path d="M54,52 Q80,2 106,52" fill="none" stroke="${C.gear}" stroke-width="2" stroke-dasharray="3 2"/>` +
      stick({ head:[80,14], sh:[80,26], hip:[80,56], elb:[64,40], hand:[54,52], elb2:[96,40], hand2:[106,52], knee:[78,76], foot:[78,94], hot:'legs' })
    )
  };

  function getExerciseSvg(svgId, size = 'md') {
    const fn = SVGS[svgId];
    if (!fn) {
      return wrapSvg(stick({ head:[80,24], sh:[80,36], hip:[80,66], elb:[66,48], hand:[62,62], knee:[76,86], foot:[76,104], hot:'core' }), size);
    }
    return wrapSvg(fn(), size);
  }

  function hasIllustration(svgId) {
    return typeof SVGS[svgId] === 'function';
  }

  return {
    getExerciseSvg,
    hasIllustration,
    ids: Object.keys(SVGS)
  };
})();
