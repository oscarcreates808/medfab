/**
 * MedFab App Controller
 * Connects SM-2 spaced repetition, animated Canvas mining/fab scene,
 * Web Audio chimes, Skills, Bank, AI Compute Rack, Collection Log, and CSV/TSV import.
 */
(() => {
  'use strict';

  const DATA = window.MEDFAB_DATA;
  const SAVE_KEY = 'medfab_save_v1';

  // ── Audio Synth (zero external assets) ──
  let audioCtx = null;
  function ensureAudio() {
    if (!state.sound) return null;
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, dur = 0.09, type = 'triangle', gainPeak = 0.08, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function playSfx(kind) {
    if (!state.sound) return;
    if (kind === 'flip') {
      playTone(320, 0.055, 'sine', 0.04);
    } else if (kind === 'miss') {
      playTone(185, 0.12, 'sawtooth', 0.045);
      playTone(150, 0.14, 'sawtooth', 0.035, 0.06);
    } else if (kind === 'strike') {
      playTone(540, 0.07, 'triangle', 0.075);
      playTone(810, 0.09, 'sine', 0.055, 0.035);
    } else if (kind === 'rare') {
      playTone(523.25, 0.14, 'triangle', 0.08, 0);
      playTone(659.25, 0.14, 'triangle', 0.08, 0.07);
      playTone(783.99, 0.16, 'triangle', 0.08, 0.14);
      playTone(1046.5, 0.28, 'sine', 0.09, 0.21);
    } else if (kind === 'levelup') {
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        playTone(f, i === 4 ? 0.36 : 0.14, 'triangle', 0.09, i * 0.075);
      });
    } else if (kind === 'craft') {
      playTone(260, 0.08, 'square', 0.04, 0);
      playTone(390, 0.1, 'triangle', 0.07, 0.06);
      playTone(585, 0.16, 'sine', 0.08, 0.13);
    }
  }

  // ── State Management ──
  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function createFreshState() {
    const skillsXp = {};
    DATA.SKILLS.forEach(s => { skillsXp[s.id] = 0; });
    const bank = {};
    DATA.ITEMS.forEach(i => { bank[i.id] = 0; });
    return {
      version: 1,
      skillsXp,
      bank,
      rack: Array(8).fill(null), // 8 GPU slots
      collectionLog: {},         // itemId -> timestamp
      customCards: [],
      cardProgress: {},          // cardId -> SM-2 progress
      activeNode: 'copper_vein',
      activeSkillFilter: 'all',
      dailyGoal: 20,
      dailyDate: todayKey(),
      dailyCount: 0,
      dayStreak: 0,
      lastGoalDate: null,
      sessionStreak: 0,
      bestStreak: 0,
      totalReviews: 0,
      sound: true,
      recentLoot: []
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createFreshState();
      const parsed = JSON.parse(raw);
      const fresh = createFreshState();
      const merged = {
        ...fresh,
        ...parsed,
        skillsXp: { ...fresh.skillsXp, ...(parsed.skillsXp || {}) },
        bank: { ...fresh.bank, ...(parsed.bank || {}) },
        rack: Array.isArray(parsed.rack) ? parsed.rack.slice(0, 8) : fresh.rack,
        collectionLog: { ...(parsed.collectionLog || {}) },
        customCards: Array.isArray(parsed.customCards) ? parsed.customCards : [],
        cardProgress: { ...(parsed.cardProgress || {}) },
        recentLoot: Array.isArray(parsed.recentLoot) ? parsed.recentLoot.slice(0, 12) : []
      };
      while (merged.rack.length < 8) merged.rack.push(null);
      if (merged.dailyDate !== todayKey()) {
        merged.dailyDate = todayKey();
        merged.dailyCount = 0;
      }
      return merged;
    } catch {
      return createFreshState();
    }
  }

  let state = loadState();
  let practiceAhead = false;
  let currentCard = null;
  let answerRevealed = false;
  let sessionCredit = {}; // anti-spam: cardId -> count graded this session

  function saveState() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }

  function allCards() {
    return [...window.MEDFAB_STARTER_CARDS, ...state.customCards];
  }

  function totalLevel() {
    return DATA.SKILLS.reduce((sum, s) => sum + DATA.getLevelForXp(state.skillsXp[s.id] || 0), 0);
  }

  function totalXp() {
    return DATA.SKILLS.reduce((sum, s) => sum + (state.skillsXp[s.id] || 0), 0);
  }

  function rackTflops() {
    return state.rack.reduce((sum, gpuId) => {
      if (!gpuId) return sum;
      return sum + (DATA.ITEM_MAP[gpuId]?.tflops || 0);
    }, 0);
  }

  function getDueCards(skillFilter = 'all') {
    const now = Date.now();
    const cards = allCards().filter(c => skillFilter === 'all' || c.skill === skillFilter);
    const due = cards.filter(c => {
      const p = state.cardProgress[c.id];
      return !p || !p.dueAt || p.dueAt <= now;
    });
    // Prioritize learning retries, then due reviews, then new cards (shuffled softly)
    due.sort((a, b) => {
      const pa = state.cardProgress[a.id];
      const pb = state.cardProgress[b.id];
      const ra = !pa ? 2 : pa.state === 'learning' ? 0 : 1;
      const rb = !pb ? 2 : pb.state === 'learning' ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return (pa?.dueAt || 0) - (pb?.dueAt || 0);
    });
    return due;
  }

  function pickNextCard() {
    const due = getDueCards(state.activeSkillFilter);
    if (due.length > 0) {
      practiceAhead = false;
      return due[0];
    }
    if (practiceAhead) {
      const pool = allCards().filter(c => state.activeSkillFilter === 'all' || c.skill === state.activeSkillFilter);
      if (pool.length === 0) return null;
      pool.sort((a, b) => (state.cardProgress[a.id]?.dueAt || 0) - (state.cardProgress[b.id]?.dueAt || 0));
      return pool[Math.floor(Math.random() * Math.min(pool.length, 4))];
    }
    return null;
  }

  // ── DOM References ──
  const $ = (id) => document.getElementById(id);

  // ── Toast & Floating Popups ──
  function showToast(msg, kind = 'gold') {
    const host = $('toast-host');
    const el = document.createElement('div');
    el.className = `toast ${kind === 'rare' ? 'rare' : ''}`;
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 2950);
  }

  function spawnFloat(text, color = '#f5d27a', offsetX = 0) {
    const layer = $('floating-layer');
    const el = document.createElement('div');
    el.className = 'float-pop';
    el.textContent = text;
    el.style.color = color;
    el.style.setProperty('--dx', `calc(-50% + ${offsetX}px)`);
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }

  // ── Animated Canvas Scene (OSRS Mining / Silicon Litho) ──
  const canvas = $('scene-canvas');
  const ctx = canvas.getContext('2d');
  const particles = [];
  let swingAnim = 0;      // 1 -> 0 sharp strike impulse
  let flashAlpha = 0;
  let animTime = 0;

  function triggerStrike(color, burst = 14) {
    swingAnim = 1;
    flashAlpha = 0.35;
    const cx = canvas.width * 0.52;
    const cy = canvas.height * 0.58;
    for (let i = 0; i < burst; i++) {
      const ang = -Math.PI * (0.1 + Math.random() * 0.8);
      const spd = 1.6 + Math.random() * 4.4;
      particles.push({
        x: cx + (Math.random() - 0.5) * 28,
        y: cy + (Math.random() - 0.5) * 16,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        size: 2.5 + Math.random() * 4,
        life: 1,
        color: Math.random() < 0.25 ? '#fff3cc' : color
      });
    }
  }

  function drawScene() {
    animTime += 0.025;
    swingAnim = Math.max(0, swingAnim - 0.055);
    flashAlpha = Math.max(0, flashAlpha - 0.03);

    const w = canvas.width;
    const h = canvas.height;
    const node = DATA.NODE_MAP[state.activeNode] || DATA.NODES[0];

    // Backdrop gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    if (node.id === 'cleanroom_fab') {
      bg.addColorStop(0, '#0e1720');
      bg.addColorStop(1, '#101923');
    } else {
      bg.addColorStop(0, '#14171d');
      bg.addColorStop(1, '#101216');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Horizon / bench floor
    ctx.fillStyle = '#1b2029';
    ctx.fillRect(0, h - 34, w, 34);
    ctx.strokeStyle = '#2d3442';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h - 34);
    ctx.lineTo(w, h - 34);
    ctx.stroke();

    // Soft ambient radial glow behind target node
    const glow = ctx.createRadialGradient(w * 0.52, h * 0.56, 8, w * 0.52, h * 0.56, 130);
    glow.addColorStop(0, `${node.accent}33`);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Tiny background ore pillars or cleanroom columns
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let i = 0; i < 6; i++) {
      const bx = 46 + i * 112;
      ctx.fillRect(bx, 22, 18, h - 56);
    }

    const shakeX = swingAnim > 0.2 ? Math.sin(animTime * 48) * swingAnim * 4 : 0;
    const cx = w * 0.52 + shakeX;
    const cy = h * 0.6;

    // Draw target node
    if (node.id === 'cleanroom_fab') {
      // 300mm Silicon Wafer + Die Grid
      ctx.save();
      ctx.translate(cx, cy - 2);
      ctx.fillStyle = '#1e2c3a';
      ctx.strokeStyle = '#7fd7e8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 12, 62, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Die grid shimmer
      ctx.strokeStyle = `rgba(127,215,232,${0.32 + Math.sin(animTime * 2) * 0.14})`;
      ctx.lineWidth = 1;
      for (let gx = -38; gx <= 38; gx += 15) {
        ctx.beginPath();
        ctx.moveTo(gx, -4);
        ctx.lineTo(gx, 26);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-48, 8);
      ctx.lineTo(48, 8);
      ctx.moveTo(-42, 18);
      ctx.lineTo(42, 18);
      ctx.stroke();

      // EUV Litho Laser beam
      const beamAlpha = answerRevealed ? 0.85 : 0.35 + Math.sin(animTime * 4) * 0.12;
      const beamX = Math.sin(animTime * (answerRevealed ? 4.5 : 1.4)) * 28;
      ctx.strokeStyle = swingAnim > 0 ? '#ffffff' : `rgba(94, 194, 214, ${beamAlpha})`;
      ctx.lineWidth = swingAnim > 0 ? 5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(beamX * 0.4, -76);
      ctx.lineTo(beamX, 10);
      ctx.stroke();
      ctx.restore();
    } else {
      // Stylized OSRS Rock / Ore Vein with gleaming mineral facets
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#2a2e36';
      ctx.strokeStyle = '#3f4552';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-66, 22);
      ctx.lineTo(-52, -22);
      ctx.lineTo(-14, -42);
      ctx.lineTo(28, -36);
      ctx.lineTo(60, -8);
      ctx.lineTo(68, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Shaded facet
      ctx.fillStyle = '#20242b';
      ctx.beginPath();
      ctx.moveTo(28, -36);
      ctx.lineTo(60, -8);
      ctx.lineTo(68, 22);
      ctx.lineTo(8, 22);
      ctx.lineTo(4, -12);
      ctx.closePath();
      ctx.fill();

      // Gleaming ore seams
      const shimmer = 0.78 + Math.sin(animTime * 3.2) * 0.22;
      ctx.globalAlpha = Math.min(1, shimmer + flashAlpha);
      ctx.fillStyle = node.accent;
      const seams = [
        [[-36, -6], [-18, -18], [-10, -4], [-26, 8]],
        [[4, -26], [22, -22], [18, -6], [2, -10]],
        [[26, -2], [44, 4], [38, 16], [20, 12]],
        [[-14, 6], [6, 4], [2, 16], [-18, 15]]
      ];
      seams.forEach(poly => {
        ctx.beginPath();
        poly.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();

      // Animated Pickaxe
      ctx.save();
      const pivotX = w * 0.37;
      const pivotY = h * 0.62;
      ctx.translate(pivotX, pivotY);
      const idleAngle = -0.35 + Math.sin(animTime * 2.2) * 0.08 + (answerRevealed ? -0.22 : 0);
      const strikeAngle = swingAnim > 0 ? Math.sin(swingAnim * Math.PI) * 1.15 : 0;
      ctx.rotate(idleAngle + strikeAngle);

      // Handle
      ctx.fillStyle = '#a47548';
      ctx.fillRect(-5, -56, 10, 68);
      // Metal head
      ctx.fillStyle = node.tier >= 3 ? '#f5d27a' : '#cfd6e2';
      ctx.beginPath();
      ctx.moveTo(-26, -50);
      ctx.quadraticCurveTo(0, -68, 30, -46);
      ctx.lineTo(24, -38);
      ctx.quadraticCurveTo(0, -54, -20, -42);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Impact flash
    if (flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255, 240, 195, ${flashAlpha * 0.4})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.16;
      p.life -= 0.028;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    requestAnimationFrame(drawScene);
  }

  // ── Rendering Functions ──
  function renderTopbar() {
    $('total-level').textContent = totalLevel();
    $('session-streak').textContent = state.sessionStreak;
    $('rack-tflops-badge').textContent = `${rackTflops().toLocaleString()} TFLOPS`;
    const btn = $('sound-toggle');
    btn.classList.toggle('muted-off', !state.sound);
    $('sound-icon').textContent = state.sound ? '♪' : '✕';
  }

  function renderNodeSwitcher() {
    const node = DATA.NODE_MAP[state.activeNode] || DATA.NODES[0];
    $('scene-tier-label').textContent = `TIER ${node.tier} NODE`;
    $('scene-node-name').textContent = node.name;

    const tl = totalLevel();
    const wrap = $('node-switcher');
    wrap.innerHTML = '';
    DATA.NODES.forEach(n => {
      const unlocked = tl >= n.reqTotalLevel;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `node-chip ${state.activeNode === n.id ? 'active' : ''}`;
      b.disabled = !unlocked;
      b.textContent = unlocked ? n.name.split(' ')[0] : `Lv.${n.reqTotalLevel}`;
      b.title = unlocked ? `${n.name} (${n.xpMult}x XP)` : `Unlocks at Total Level ${n.reqTotalLevel}`;
      b.addEventListener('click', () => {
        state.activeNode = n.id;
        saveState();
        renderNodeSwitcher();
      });
      wrap.appendChild(b);
    });
  }

  function renderDailyStrip() {
    const pct = Math.min(100, (state.dailyCount / Math.max(1, state.dailyGoal)) * 100);
    $('daily-label').innerHTML = `Daily Grind: <strong>${state.dailyCount} / ${state.dailyGoal}</strong>`;
    $('daily-progress-fill').style.width = `${pct}%`;
    const dueCount = getDueCards(state.activeSkillFilter).length;
    $('due-count-label').textContent = `${dueCount} due`;
  }

  function renderSkillFilterStrip() {
    const strip = $('skill-filter-strip');
    strip.innerHTML = '';
    const allDue = getDueCards('all').length;

    const makePill = (id, label, count) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `filter-pill ${state.activeSkillFilter === id ? 'active' : ''}`;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', state.activeSkillFilter === id ? 'true' : 'false');
      b.innerHTML = `<span>${label}</span><span class="pill-count">${count}</span>`;
      b.addEventListener('click', () => {
        state.activeSkillFilter = id;
        practiceAhead = false;
        saveState();
        renderSkillFilterStrip();
        loadNextCard();
        renderDailyStrip();
      });
      return b;
    };

    strip.appendChild(makePill('all', 'All Systems', allDue));
    DATA.STUDY_SKILLS.forEach(s => {
      const c = getDueCards(s.id).length;
      strip.appendChild(makePill(s.id, `${s.symbol} ${s.short}`, c));
    });
  }

  function loadNextCard() {
    currentCard = pickNextCard();
    answerRevealed = false;
    const panel = $('study-card');
    const empty = $('queue-empty');

    if (!currentCard) {
      panel.classList.add('hidden');
      empty.classList.remove('hidden');
      const totalInFilter = allCards().filter(c => state.activeSkillFilter === 'all' || c.skill === state.activeSkillFilter).length;
      $('empty-desc').textContent = totalInFilter === 0
        ? 'No cards in this system yet. Add one in the Decks tab!'
        : `All ${totalInFilter} cards in this view are caught up. Craft GPUs in the Fab Lab or practice ahead!`;
      return;
    }

    panel.classList.remove('hidden');
    empty.classList.add('hidden');

    const skill = DATA.SKILL_MAP[currentCard.skill] || DATA.STUDY_SKILLS[0];
    const prog = state.cardProgress[currentCard.id] || DATA.defaultProgress();
    const lvl = DATA.getLevelForXp(state.skillsXp[skill.id] || 0);

    $('card-skill-symbol').textContent = skill.symbol;
    $('card-skill-symbol').style.color = skill.color;
    $('card-skill-name').textContent = skill.name;
    $('card-skill-lvl').textContent = `Lv. ${lvl}`;

    const chip = $('card-state-chip');
    chip.className = `state-chip ${prog.state}`;
    chip.textContent = practiceAhead ? 'BONUS' : prog.state.toUpperCase();

    $('card-ease-hint').textContent = `Ease ${prog.ease.toFixed(2)}`;
    $('card-question').textContent = currentCard.front;
    $('card-answer').textContent = currentCard.back;

    if (currentCard.pearl && currentCard.pearl.trim()) {
      $('card-pearl-box').classList.remove('hidden');
      $('card-pearl-text').textContent = currentCard.pearl;
    } else {
      $('card-pearl-box').classList.add('hidden');
    }

    $('card-answer-wrap').classList.add('hidden');
    $('reveal-btn').classList.remove('hidden');
    $('rating-grid').classList.add('hidden');

    const previews = DATA.previewIntervals(prog);
    $('int-1').textContent = previews[1];
    $('int-2').textContent = previews[2];
    $('int-3').textContent = previews[3];
    $('int-4').textContent = previews[4];
  }

  function revealAnswer() {
    if (!currentCard || answerRevealed) return;
    answerRevealed = true;
    playSfx('flip');
    $('card-answer-wrap').classList.remove('hidden');
    $('reveal-btn').classList.add('hidden');
    $('rating-grid').classList.remove('hidden');
  }

  function gradeCard(rating) {
    if (!currentCard || !answerRevealed) return;
    const card = currentCard;
    const skill = DATA.SKILL_MAP[card.skill] || DATA.STUDY_SKILLS[0];
    const node = DATA.NODE_MAP[state.activeNode] || DATA.NODES[0];
    const prevProg = state.cardProgress[card.id];
    const { next, justMatured } = DATA.computeNextSrs(prevProg, rating);

    const beforeLvl = DATA.getLevelForXp(state.skillsXp[skill.id] || 0);
    const beforeTotalLvl = totalLevel();

    // Anti-spam check: cap full XP/drop credit per card per session
    sessionCredit[card.id] = (sessionCredit[card.id] || 0) + 1;
    const isFreshCredit = sessionCredit[card.id] <= 2 && !practiceAhead;
    const xpFactor = isFreshCredit ? 1 : 0.4;

    // Base XP by honest rating
    const baseMap = { 1: 14, 2: 28, 3: 38, 4: 40 };
    const streakBonus = Math.min(0.35, state.sessionStreak * 0.025);
    const gainedXp = Math.max(6, Math.round(baseMap[rating] * node.xpMult * (1 + streakBonus) * xpFactor));

    state.cardProgress[card.id] = next;
    state.skillsXp[skill.id] = (state.skillsXp[skill.id] || 0) + gainedXp;
    state.totalReviews += 1;

    // Daily goal & streaks
    if (rating === 1) {
      state.sessionStreak = 0;
    } else {
      state.sessionStreak += 1;
      if (state.sessionStreak > state.bestStreak) state.bestStreak = state.sessionStreak;
    }
    state.dailyCount += 1;
    if (state.dailyCount === state.dailyGoal) {
      if (state.lastGoalDate !== todayKey()) {
        state.dayStreak += 1;
        state.lastGoalDate = todayKey();
        showToast(`Daily Grind Complete! +3 Gold Ore bonus!`, 'rare');
        state.bank.gold_ore = (state.bank.gold_ore || 0) + 3;
      }
    }

    // Loot rolls
    const lootSummary = [];
    if (rating === 1) {
      // Missed card gives salvage silica — keeps learning momentum positive
      state.bank.silica = (state.bank.silica || 0) + 1;
      lootSummary.push(`+1 Silica`);
      playSfx('miss');
      triggerStrike('#df6b61', 8);
      spawnFloat(`+${gainedXp} ${skill.short} XP (Calibration)`, '#f0958d', 0);
    } else {
      const drop = DATA.rollDrop(node);
      state.bank[drop.item] = (state.bank[drop.item] || 0) + drop.qty;
      const itemObj = DATA.ITEM_MAP[drop.item];
      lootSummary.push(`+${drop.qty} ${itemObj.name}`);

      // Bonus roll for matured card!
      if (justMatured) {
        state.bank.gold_ore = (state.bank.gold_ore || 0) + 2;
        state.bank.rare_earth = (state.bank.rare_earth || 0) + 1;
        lootSummary.push('+2 Gold Ore', '+1 Rare Earth');
        showToast(`HIGH-YIELD VEIN! Card matured (+2 Gold, +1 Rare Earth)`, 'rare');
        playSfx('rare');
        triggerStrike('#f5d27a', 26);
      } else {
        playSfx('strike');
        triggerStrike(node.accent, rating === 4 ? 18 : 13);
      }

      spawnFloat(`+${gainedXp} ${skill.short} XP`, skill.color, -32);
      spawnFloat(`+${drop.qty} ${itemObj.name}`, itemObj.color, 44);
    }

    // Passive Collection Log rolls
    rollCollectionLog(card, rating, justMatured);

    // Check skill level up
    const afterLvl = DATA.getLevelForXp(state.skillsXp[skill.id]);
    if (afterLvl > beforeLvl) {
      playSfx('levelup');
      showToast(`LEVEL UP! ${skill.name} reached Lv. ${afterLvl}!`, 'gold');
    }

    // Check new node unlocks
    const afterTotalLvl = totalLevel();
    DATA.NODES.forEach(n => {
      if (beforeTotalLvl < n.reqTotalLevel && afterTotalLvl >= n.reqTotalLevel) {
        showToast(`Unlocked ${n.name} node!`, 'rare');
      }
    });

    // Ticker entry
    state.recentLoot.unshift(`+${gainedXp} ${skill.short} XP · ${lootSummary.join(' · ')}`);
    state.recentLoot = state.recentLoot.slice(0, 10);

    // Subtle card pulse
    const panel = $('study-card');
    panel.classList.remove('strike');
    void panel.offsetWidth;
    panel.classList.add('strike');

    saveState();
    renderAll();
    loadNextCard();
  }

  function rollCollectionLog(card, rating, justMatured) {
    DATA.COLLECTION_LOG.forEach(entry => {
      if (state.collectionLog[entry.id]) return;
      let eligible = true;
      if (entry.id === 'gold_nugget') eligible = rating >= 3;
      if (entry.id === 'faultfree_wafer') eligible = rating >= 2 && !practiceAhead;
      if (entry.id === 'golden_pipette') eligible = card.skill === 'pharm' || card.skill === 'biochem';
      if (entry.id === 'diamond_die') eligible = justMatured;
      if (!eligible) return;

      const prob = entry.id === 'diamond_die' && justMatured ? 0.35 : entry.prob;
      if (Math.random() < prob) {
        state.collectionLog[entry.id] = Date.now();
        playSfx('rare');
        showToast(`COLLECTION LOG: ${entry.name}!`, 'rare');
      }
    });
  }

  function renderLootTicker() {
    const wrap = $('loot-ticker-items');
    if (!state.recentLoot.length) {
      wrap.innerHTML = `<span class="muted">Grade a card to swing the pickaxe and roll your first drop.</span>`;
      return;
    }
    wrap.innerHTML = state.recentLoot
      .map(txt => `<span class="ticker-chip">${escapeHtml(txt)}</span>`)
      .join('');
  }

  function renderSkillsTab() {
    const tl = totalLevel();
    $('skills-total-level').textContent = `${tl} / ${DATA.SKILLS.length * 99}`;
    $('skills-total-xp').textContent = `${totalXp().toLocaleString()} Total XP`;

    const grid = $('skills-grid');
    grid.innerHTML = '';

    DATA.SKILLS.forEach(s => {
      const xp = state.skillsXp[s.id] || 0;
      const p = DATA.getLevelProgress(xp);
      const due = s.craftOnly ? 0 : getDueCards(s.id).length;

      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'skill-tile';
      tile.innerHTML = `
        <div class="skill-top">
          <span class="skill-glyph" style="color:${s.color}">${s.symbol}</span>
          <span class="skill-lvl" style="color:${s.color}">${p.level}</span>
        </div>
        <div class="skill-name">${s.name}</div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${p.pct}%; background:${s.color}"></div>
        </div>
        <div class="skill-meta mono">
          <span>${xp.toLocaleString()} XP</span>
          <span>${s.craftOnly ? 'Lab' : `${due} due`}</span>
        </div>
      `;
      tile.addEventListener('click', () => {
        if (s.craftOnly) {
          switchTab('fab');
        } else {
          state.activeSkillFilter = s.id;
          practiceAhead = false;
          switchTab('grind');
          renderSkillFilterStrip();
          loadNextCard();
          renderDailyStrip();
        }
      });
      grid.appendChild(tile);
    });

    const matureCount = Object.values(state.cardProgress).filter(p => p.state === 'mature').length;
    $('stat-total-reviews').textContent = state.totalReviews.toLocaleString();
    $('stat-mature-cards').textContent = matureCount;
    $('stat-best-streak').textContent = state.bestStreak;
    $('stat-day-streak').textContent = state.dayStreak;
  }

  function canCraft(recipe) {
    const fabLvl = DATA.getLevelForXp(state.skillsXp.fabcraft || 0);
    if (fabLvl < recipe.reqFab) return false;
    return Object.entries(recipe.inputs).every(([itemId, need]) => (state.bank[itemId] || 0) >= need);
  }

  function craftRecipe(recipe) {
    if (!canCraft(recipe)) return;
    Object.entries(recipe.inputs).forEach(([itemId, need]) => {
      state.bank[itemId] = (state.bank[itemId] || 0) - need;
    });

    const outItem = DATA.ITEM_MAP[recipe.output];
    const beforeFab = DATA.getLevelForXp(state.skillsXp.fabcraft || 0);
    state.skillsXp.fabcraft = (state.skillsXp.fabcraft || 0) + recipe.fabXp;
    const afterFab = DATA.getLevelForXp(state.skillsXp.fabcraft);

    let slottedMsg = '';
    if (recipe.isGpu) {
      // Auto-slot into empty slot or upgrade lowest-TFLOPS GPU in rack!
      const emptyIdx = state.rack.findIndex(slot => !slot);
      if (emptyIdx !== -1) {
        state.rack[emptyIdx] = recipe.output;
        slottedMsg = ` Slotted into Bay ${emptyIdx + 1}!`;
      } else {
        let minIdx = 0;
        let minTf = Infinity;
        state.rack.forEach((gid, idx) => {
          const tf = DATA.ITEM_MAP[gid]?.tflops || 0;
          if (tf < minTf) { minTf = tf; minIdx = idx; }
        });
        if (outItem.tflops > minTf) {
          const replaced = state.rack[minIdx];
          state.bank[replaced] = (state.bank[replaced] || 0) + 1;
          state.rack[minIdx] = recipe.output;
          slottedMsg = ` Upgraded Bay ${minIdx + 1}!`;
        } else {
          state.bank[recipe.output] = (state.bank[recipe.output] || 0) + 1;
        }
      }
      playSfx('rare');
    } else {
      state.bank[recipe.output] = (state.bank[recipe.output] || 0) + recipe.qty;
      playSfx('craft');
    }

    showToast(`Crafted ${outItem.name}! +${recipe.fabXp} Fabcraft XP.${slottedMsg}`, recipe.isGpu ? 'rare' : 'gold');
    if (afterFab > beforeFab) {
      playSfx('levelup');
      showToast(`LEVEL UP! Fabcraft reached Lv. ${afterFab}!`, 'gold');
    }

    saveState();
    renderAll();
  }

  function renderFabTab() {
    const tf = rackTflops();
    $('rack-tflops-big').textContent = tf.toLocaleString();
    const filledCount = state.rack.filter(Boolean).length;
    $('rack-caption').textContent = filledCount === 0
      ? 'Craft GPUs below to populate your 8-slot AI diagnostics rack.'
      : `${filledCount} / 8 bays active · Powering virtual diagnostics at ${tf.toLocaleString()} TFLOPS.`;

    const rackEl = $('rack-slots');
    rackEl.innerHTML = '';
    state.rack.forEach((gpuId, idx) => {
      const slot = document.createElement('div');
      if (gpuId) {
        const g = DATA.ITEM_MAP[gpuId];
        slot.className = 'rack-slot filled';
        slot.style.setProperty('--slot-color', g.color);
        slot.title = `Bay ${idx + 1}: ${g.name} (${g.tflops} TFLOPS)`;
        slot.innerHTML = `<span class="rack-slot-icon" style="color:${g.color}">${g.icon}</span><span class="rack-slot-label">${g.tflops}TF</span>`;
      } else {
        slot.className = 'rack-slot';
        slot.innerHTML = `<span class="rack-slot-icon">▢</span><span class="rack-slot-label">Bay ${idx + 1}</span>`;
      }
      rackEl.appendChild(slot);
    });

    // Bank
    let totalCount = 0;
    const bankGrid = $('bank-grid');
    bankGrid.innerHTML = '';
    DATA.ITEMS.forEach(item => {
      const qty = state.bank[item.id] || 0;
      totalCount += qty;
      const el = document.createElement('div');
      el.className = `bank-slot ${qty === 0 ? 'empty' : ''}`;
      el.innerHTML = `
        <span class="bank-icon" style="color:${item.color}">${item.icon}</span>
        <div class="bank-info">
          <div class="bank-name">${item.name}</div>
          <div class="bank-qty">${qty}</div>
        </div>
      `;
      bankGrid.appendChild(el);
    });
    $('bank-total-items').textContent = `${totalCount.toLocaleString()} items`;

    // Recipes
    const fabLvl = DATA.getLevelForXp(state.skillsXp.fabcraft || 0);
    $('fab-level-tag').textContent = `Fabcraft Lv. ${fabLvl}`;

    let anyReady = false;
    const list = $('recipe-list');
    list.innerHTML = '';
    DATA.RECIPES.forEach(rec => {
      const out = DATA.ITEM_MAP[rec.output];
      const ready = canCraft(rec);
      if (ready) anyReady = true;
      const lvlLocked = fabLvl < rec.reqFab;

      const row = document.createElement('div');
      row.className = `recipe-row ${ready ? 'ready' : ''}`;

      const inputChips = Object.entries(rec.inputs).map(([id, need]) => {
        const have = state.bank[id] || 0;
        const item = DATA.ITEM_MAP[id];
        return `<span class="req-chip ${have >= need ? 'met' : ''}">${have}/${need} ${item.name}</span>`;
      }).join('');

      row.innerHTML = `
        <div class="recipe-main">
          <div class="recipe-title">
            <span style="color:${out.color}">${out.icon}</span>
            <span>${out.name}</span>
            <span class="tiny mono muted">+${rec.fabXp} XP</span>
            ${lvlLocked ? `<span class="tiny mono" style="color:var(--coral)">Req Lv.${rec.reqFab}</span>` : ''}
          </div>
          <div class="recipe-desc">${rec.desc}</div>
          <div class="recipe-inputs">${inputChips}</div>
        </div>
        <button type="button" class="craft-btn ${ready ? 'enabled' : ''}" ${ready ? '' : 'disabled'}>
          ${lvlLocked ? `Lv.${rec.reqFab}` : rec.isGpu ? 'Assemble' : 'Craft'}
        </button>
      `;
      row.querySelector('button').addEventListener('click', () => craftRecipe(rec));
      list.appendChild(row);
    });

    $('fab-ready-dot').classList.toggle('hidden', !anyReady);

    // Collection Log
    const unlockedCount = Object.keys(state.collectionLog).length;
    $('clog-progress').textContent = `${unlockedCount} / ${DATA.COLLECTION_LOG.length}`;
    const clog = $('clog-grid');
    clog.innerHTML = '';
    DATA.COLLECTION_LOG.forEach(entry => {
      const owned = Boolean(state.collectionLog[entry.id]);
      const card = document.createElement('div');
      card.className = `clog-card ${owned ? 'unlocked' : 'locked'}`;
      card.innerHTML = `
        <span class="clog-icon" style="color:${owned ? entry.color : 'var(--dim)'}">${entry.icon}</span>
        <div>
          <div class="clog-name">${owned ? entry.name : '???'}</div>
          <div class="clog-sub">${entry.chance} · ${entry.source}</div>
        </div>
      `;
      clog.appendChild(card);
    });
  }

  function renderDecksTab() {
    $('decks-total-cards').textContent = `${allCards().length} cards`;
    $('daily-goal-input').value = state.dailyGoal;
  }

  function populateSkillSelects() {
    const opts = DATA.STUDY_SKILLS.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
    $('new-card-skill').innerHTML = opts;
    $('import-default-skill').innerHTML = opts;
  }

  function switchTab(tabId) {
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    if (tabId === 'skills') renderSkillsTab();
    if (tabId === 'fab') renderFabTab();
    if (tabId === 'decks') renderDecksTab();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderAll() {
    renderTopbar();
    renderNodeSwitcher();
    renderDailyStrip();
    renderSkillFilterStrip();
    renderLootTicker();
    renderSkillsTab();
    renderFabTab();
    renderDecksTab();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  // ── Deck Import Parser (TSV/CSV) ──
  function parseSkillName(raw, fallback) {
    const val = (raw || '').trim().toLowerCase();
    if (!val) return fallback;
    const match = DATA.STUDY_SKILLS.find(s =>
      s.id === val || s.name.toLowerCase() === val || s.short.toLowerCase() === val
    );
    return match ? match.id : fallback;
  }

  function importLines(text, defaultSkill) {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    let added = 0;
    lines.forEach(line => {
      const sep = line.includes('\t') ? '\t' : ',';
      const parts = line.split(sep).map(p => p.trim().replace(/^"|"$/g, ''));
      if (parts.length < 2 || !parts[0] || !parts[1]) return;
      state.customCards.push({
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        skill: parseSkillName(parts[2], defaultSkill),
        front: parts[0],
        back: parts[1],
        pearl: parts[3] || ''
      });
      added += 1;
    });
    return added;
  }

  // ── Event Binding ──
  function bindEvents() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    $('sound-toggle').addEventListener('click', () => {
      state.sound = !state.sound;
      saveState();
      renderTopbar();
      if (state.sound) playSfx('flip');
    });

    $('reveal-btn').addEventListener('click', revealAnswer);
    $('card-body').addEventListener('click', () => {
      if (!answerRevealed) revealAnswer();
    });
    $('card-body').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!answerRevealed) revealAnswer();
      }
    });

    document.querySelectorAll('.rate-btn').forEach(btn => {
      btn.addEventListener('click', () => gradeCard(Number(btn.dataset.rating)));
    });

    $('practice-ahead-btn').addEventListener('click', () => {
      practiceAhead = true;
      loadNextCard();
    });

    $('jump-fab-btn').addEventListener('click', () => switchTab('fab'));

    // Global keyboard shortcuts when on Grind tab
    window.addEventListener('keydown', (e) => {
      if (!$('tab-grind').classList.contains('active')) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space' && !answerRevealed) {
        e.preventDefault();
        revealAnswer();
      } else if (answerRevealed && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        gradeCard(Number(e.key));
      }
    });

    // Add single card
    $('add-card-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const skill = $('new-card-skill').value;
      const front = $('new-card-front').value.trim();
      const back = $('new-card-back').value.trim();
      const pearl = $('new-card-pearl').value.trim();
      if (!front || !back) return;
      state.customCards.push({
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        skill, front, back, pearl
      });
      saveState();
      e.target.reset();
      showToast(`Added card to ${DATA.SKILL_MAP[skill].name}!`);
      renderAll();
      if (!currentCard) loadNextCard();
    });

    // Bulk import pasted
    $('import-btn').addEventListener('click', () => {
      const txt = $('import-text').value;
      const defSkill = $('import-default-skill').value;
      const msg = $('import-msg');
      const count = importLines(txt, defSkill);
      if (count > 0) {
        saveState();
        $('import-text').value = '';
        msg.className = 'form-msg';
        msg.textContent = `Imported ${count} card${count === 1 ? '' : 's'} into your deck.`;
        renderAll();
        if (!currentCard) loadNextCard();
      } else {
        msg.className = 'form-msg err';
        msg.textContent = 'No valid lines found. Use tab or comma between front and back.';
      }
    });

    // Bulk import file
    $('import-file').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const count = importLines(String(reader.result || ''), $('import-default-skill').value);
        const msg = $('import-msg');
        if (count > 0) {
          saveState();
          msg.className = 'form-msg';
          msg.textContent = `Imported ${count} card${count === 1 ? '' : 's'} from ${file.name}.`;
          renderAll();
          if (!currentCard) loadNextCard();
        } else {
          msg.className = 'form-msg err';
          msg.textContent = `No valid rows found in ${file.name}.`;
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Daily goal setting
    $('daily-goal-input').addEventListener('change', (e) => {
      const val = Math.max(5, Math.min(200, Math.round(Number(e.target.value) || 20)));
      state.dailyGoal = val;
      e.target.value = val;
      saveState();
      renderDailyStrip();
    });

    // Export backup JSON
    $('export-btn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `medfab-backup-${todayKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup exported!');
    });

    // Inline Reset Confirm (no alert/confirm)
    $('reset-arm-btn').addEventListener('click', () => {
      $('reset-confirm-bar').classList.remove('hidden');
    });
    $('reset-cancel-btn').addEventListener('click', () => {
      $('reset-confirm-bar').classList.add('hidden');
    });
    $('reset-confirm-btn').addEventListener('click', () => {
      localStorage.removeItem(SAVE_KEY);
      state = createFreshState();
      sessionCredit = {};
      practiceAhead = false;
      $('reset-confirm-bar').classList.add('hidden');
      renderAll();
      loadNextCard();
      showToast('Progress reset cleanly.');
    });
  }

  // ── Init ──
  populateSkillSelects();
  bindEvents();
  renderAll();
  loadNextCard();
  requestAnimationFrame(drawScene);

  // Register offline service worker (fails gracefully on file:// or non-HTTPS)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
