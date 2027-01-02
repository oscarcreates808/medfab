/**
 * MedFab v2 App Controller
 * - Pixel-art node backdrops with animated miner character & cleanroom litho arm
 * - Ambient motes, sparks, hit-stop, screen shake, OSRS level-up banner & fireworks
 * - Cloze deletion rendering ({{c1::answer}})
 * - SM-2 spaced repetition with fair anti-spam XP & High-Yield Vein mature bonus
 * - AI Compute Rack milestones, Bank, Crafting, Collection Log, Card Browser & TSV/CSV Import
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
      playTone(330, 0.055, 'sine', 0.04);
    } else if (kind === 'miss') {
      playTone(185, 0.12, 'sawtooth', 0.045);
      playTone(148, 0.15, 'sawtooth', 0.035, 0.06);
    } else if (kind === 'strike') {
      playTone(540, 0.07, 'triangle', 0.08);
      playTone(820, 0.09, 'sine', 0.06, 0.035);
    } else if (kind === 'rare') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        playTone(f, i === 3 ? 0.28 : 0.14, 'triangle', 0.085, i * 0.07);
      });
    } else if (kind === 'levelup') {
      [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        playTone(f, i === 5 ? 0.42 : 0.14, 'triangle', 0.09, i * 0.075);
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
      version: 2,
      skillsXp,
      bank,
      rack: Array(8).fill(null),
      collectionLog: {},
      customCards: [],
      cardProgress: {},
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
  let sessionCredit = {};
  let levelUpTimer = null;

  function saveState() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {}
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
    return state.rack.reduce((sum, gpuId) => sum + (gpuId ? (DATA.ITEM_MAP[gpuId]?.tflops || 0) : 0), 0);
  }

  function getDueCards(skillFilter = 'all') {
    const now = Date.now();
    const cards = allCards().filter(c => skillFilter === 'all' || c.skill === skillFilter);
    const due = cards.filter(c => {
      const p = state.cardProgress[c.id];
      return !p || !p.dueAt || p.dueAt <= now;
    });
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

  const $ = (id) => document.getElementById(id);

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  // ── Toasts, Floating XP & Level-Up Banner ──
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

  function showLevelUpBanner(skillName, level) {
    const banner = $('levelup-banner');
    $('lvlup-text').textContent = `${skillName} is now Level ${level}!`;
    banner.classList.remove('hidden');
    clearTimeout(levelUpTimer);
    levelUpTimer = setTimeout(() => banner.classList.add('hidden'), 3200);
    spawnFireworks();
  }

  // ── Preload Pixel-Art Node Backdrops ──
  const bgImages = {};
  DATA.NODES.forEach(n => {
    if (!n.bg) return;
    const img = new Image();
    img.src = n.bg;
    bgImages[n.id] = img;
  });

  // ── Animated Canvas Scene (Pixel-Art Backdrop + Miner / Cleanroom Arm) ──
  const canvas = $('scene-canvas');
  const ctx = canvas.getContext('2d');
  const particles = [];
  const motes = Array.from({ length: 18 }, () => ({
    x: Math.random() * 760,
    y: Math.random() * 210,
    r: 1 + Math.random() * 1.8,
    sp: 0.18 + Math.random() * 0.42,
    phase: Math.random() * Math.PI * 2
  }));

  let swingAnim = 0;
  let flashAlpha = 0;
  let animTime = 0;
  let shakeMag = 0;

  function triggerStrike(color, burst = 18) {
    swingAnim = 1;
    flashAlpha = 0.36;
    shakeMag = 5;
    const cx = canvas.width * 0.56;
    const cy = canvas.height * 0.64;
    for (let i = 0; i < burst; i++) {
      const ang = -Math.PI * (0.08 + Math.random() * 0.84);
      const spd = 2.0 + Math.random() * 5.2;
      particles.push({
        x: cx + (Math.random() - 0.5) * 32,
        y: cy + (Math.random() - 0.5) * 18,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.0,
        size: 3 + Math.random() * 4.2,
        life: 1,
        gravity: 0.18,
        color: Math.random() < 0.28 ? '#fff6d6' : color
      });
    }
  }

  function spawnFireworks() {
    const colors = ['#f5d27a', '#5ec2d6', '#7ee0a8', '#ff9e7d', '#fff6d6'];
    [0.28, 0.52, 0.76].forEach(rx => {
      const fx = canvas.width * rx;
      const fy = canvas.height * (0.28 + Math.random() * 0.22);
      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.15;
        const spd = 1.6 + Math.random() * 3.8;
        particles.push({
          x: fx,
          y: fy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3 + Math.random() * 2.5,
          life: 1.2,
          gravity: 0.05,
          color: colors[Math.floor(Math.random() * colors.length)]
        });
      }
    });
  }

  function drawCoverImage(img, w, h) {
    if (!img || !img.complete || img.naturalWidth === 0) {
      ctx.fillStyle = '#14171d';
      ctx.fillRect(0, 0, w, h);
      return;
    }
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  function drawMiner(x, y, node, bob, strikeAngle) {
    ctx.save();
    ctx.translate(x, y + bob);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(2, 26, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots
    ctx.fillStyle = '#2a221c';
    ctx.fillRect(-13, 16, 10, 10);
    ctx.fillRect(4, 16, 10, 10);

    // Pants
    ctx.fillStyle = '#24303e';
    ctx.fillRect(-12, 2, 24, 16);

    // Med-scrubs teal tunic + leather mining belt
    ctx.fillStyle = '#2f7f8c';
    ctx.fillRect(-15, -24, 30, 28);
    ctx.fillStyle = '#3ca1b0';
    ctx.fillRect(-13, -22, 12, 22);
    // Belt + gold buckle
    ctx.fillStyle = '#4a3525';
    ctx.fillRect(-16, -2, 32, 6);
    ctx.fillStyle = '#f5d27a';
    ctx.fillRect(-3, -3, 7, 8);
    // Tiny stethoscope loop
    ctx.strokeStyle = '#cfd6e2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -18, 7, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#e7c19e';
    ctx.fillRect(-11, -46, 22, 22);
    // Crisp eye
    ctx.fillStyle = '#181a1f';
    ctx.fillRect(4, -36, 4, 4);

    // Miner Helmet (gold-accented!)
    ctx.fillStyle = node.tier >= 3 ? '#e2b24f' : '#c9932e';
    ctx.beginPath();
    ctx.roundRect(-14, -56, 28, 14, [8, 8, 2, 2]);
    ctx.fill();
    ctx.fillStyle = '#9c6e1b';
    ctx.fillRect(-16, -44, 33, 5);
    // Headlamp glow cone
    ctx.fillStyle = '#fff5c0';
    ctx.fillRect(9, -51, 5, 5);
    const beam = ctx.createLinearGradient(14, -48, 118, -16);
    beam.addColorStop(0, 'rgba(255, 244, 190, 0.24)');
    beam.addColorStop(1, 'rgba(255, 244, 190, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(14, -52);
    ctx.lineTo(128, -76);
    ctx.lineTo(128, 16);
    ctx.lineTo(14, -44);
    ctx.closePath();
    ctx.fill();

    // Arm + Pickaxe pivot
    ctx.save();
    ctx.translate(6, -15);
    const idleAngle = -0.58 + Math.sin(animTime * 2.4) * 0.08 + (answerRevealed ? -0.34 : 0);
    ctx.rotate(idleAngle + strikeAngle);
    // Sleeve + hand
    ctx.fillStyle = '#3ca1b0';
    ctx.fillRect(-5, -4, 18, 9);
    ctx.fillStyle = '#e7c19e';
    ctx.fillRect(11, -3, 8, 8);
    // Wooden handle
    ctx.fillStyle = '#8b5e34';
    ctx.fillRect(12, -52, 8, 56);
    ctx.fillStyle = '#b47f4c';
    ctx.fillRect(13, -52, 3, 56);
    // Pickaxe head (upgrades color with tier!)
    ctx.fillStyle = node.tier === 3 ? '#f5d27a' : node.tier === 2 ? '#9ee8ff' : '#d6dde8';
    ctx.strokeStyle = '#181c24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -45);
    ctx.quadraticCurveTo(16, -64, 44, -42);
    ctx.lineTo(38, -33);
    ctx.quadraticCurveTo(16, -49, -5, -36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function drawOreNode(cx, cy, node, shakeX) {
    ctx.save();
    ctx.translate(cx + shakeX, cy);

    // Contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 76, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft node glow
    const glow = ctx.createRadialGradient(0, -4, 10, 0, -4, 92);
    glow.addColorStop(0, `${node.accent}44`);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -4, 92, 0, Math.PI * 2);
    ctx.fill();

    // Chunky RPG rock body
    ctx.fillStyle = '#323742';
    ctx.strokeStyle = '#15181e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-66, 26);
    ctx.lineTo(-56, -24);
    ctx.lineTo(-18, -50);
    ctx.lineTo(28, -42);
    ctx.lineTo(62, -10);
    ctx.lineTo(68, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Light face
    ctx.fillStyle = '#444b5a';
    ctx.beginPath();
    ctx.moveTo(-56, -24);
    ctx.lineTo(-18, -50);
    ctx.lineTo(8, -24);
    ctx.lineTo(-12, 24);
    ctx.lineTo(-64, 24);
    ctx.closePath();
    ctx.fill();

    // Dark facet
    ctx.fillStyle = '#242933';
    ctx.beginPath();
    ctx.moveTo(28, -42);
    ctx.lineTo(62, -10);
    ctx.lineTo(68, 26);
    ctx.lineTo(10, 26);
    ctx.lineTo(8, -16);
    ctx.closePath();
    ctx.fill();

    // Gleaming ore crystals / veins
    const shimmer = 0.8 + Math.sin(animTime * 3.5) * 0.2;
    ctx.globalAlpha = Math.min(1, shimmer + flashAlpha);
    ctx.fillStyle = node.accent;
    ctx.strokeStyle = '#fff5cf';
    ctx.lineWidth = 1;
    const seams = [
      [[-42, -4], [-22, -22], [-10, -4], [-28, 12]],
      [[-2, -32], [22, -26], [16, -6], [-4, -12]],
      [[24, 0], [46, 2], [40, 20], [18, 16]],
      [[-18, 8], [4, 6], [0, 20], [-22, 19]]
    ];
    seams.forEach(poly => {
      ctx.beginPath();
      poly.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawCleanroomStage(cx, cy, shakeX) {
    ctx.save();
    ctx.translate(cx + shakeX, cy);

    // Glowing wafer pedestal
    ctx.fillStyle = 'rgba(94, 194, 214, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 86, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1c232d';
    ctx.strokeStyle = '#e2b24f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 18, 72, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 300mm Silicon wafer disc
    ctx.fillStyle = '#182b3b';
    ctx.strokeStyle = '#8be0f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 10, 62, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pulsing etched die grid
    ctx.strokeStyle = `rgba(140, 232, 255, ${0.42 + Math.sin(animTime * 2.8) * 0.18})`;
    ctx.lineWidth = 1.2;
    for (let gx = -38; gx <= 38; gx += 15) {
      ctx.beginPath();
      ctx.moveTo(gx, -4);
      ctx.lineTo(gx, 24);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-48, 6);
    ctx.lineTo(48, 6);
    ctx.moveTo(-42, 16);
    ctx.lineTo(42, 16);
    ctx.stroke();

    // Overhead EUV Lithography Laser Gantry
    const beamX = Math.sin(animTime * (answerRevealed ? 4.8 : 1.7)) * 34;
    ctx.fillStyle = '#2d3544';
    ctx.strokeStyle = '#e2b24f';
    ctx.lineWidth = 2;
    ctx.fillRect(beamX - 24, -108, 48, 22);
    ctx.strokeRect(beamX - 24, -108, 48, 22);

    // Laser glow
    const beamAlpha = swingAnim > 0 ? 1 : (answerRevealed ? 0.85 : 0.48 + Math.sin(animTime * 4) * 0.15);
    ctx.strokeStyle = swingAnim > 0 ? '#ffffff' : `rgba(127, 225, 245, ${beamAlpha})`;
    ctx.lineWidth = swingAnim > 0 ? 6 : 3;
    ctx.beginPath();
    ctx.moveTo(beamX, -86);
    ctx.lineTo(beamX, 10);
    ctx.stroke();

    // Spot glint on wafer
    ctx.fillStyle = '#e8fbff';
    ctx.beginPath();
    ctx.arc(beamX, 10, swingAnim > 0 ? 8 : 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawScene() {
    animTime += 0.025;
    swingAnim = Math.max(0, swingAnim - 0.055);
    flashAlpha = Math.max(0, flashAlpha - 0.032);
    shakeMag = Math.max(0, shakeMag - 0.38);

    const w = canvas.width;
    const h = canvas.height;
    const node = DATA.NODE_MAP[state.activeNode] || DATA.NODES[0];
    const shakeX = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 2 : 0;

    // 1. Draw bespoke pixel-art backdrop
    ctx.save();
    ctx.translate(shakeX * 0.4, 0);
    drawCoverImage(bgImages[node.id], w, h);
    ctx.restore();

    // 2. Ambient floating dust/sparkle motes
    motes.forEach(m => {
      m.y -= m.sp;
      if (m.y < 10) { m.y = h - 20; m.x = Math.random() * w; }
      const alpha = 0.25 + Math.sin(animTime * 2 + m.phase) * 0.2;
      ctx.fillStyle = node.id === 'cleanroom_fab'
        ? `rgba(140, 232, 255, ${alpha})`
        : `rgba(255, 224, 140, ${alpha})`;
      ctx.fillRect(m.x, m.y, m.r, m.r);
    });

    // 3. Center hero node + animated character
    if (node.id === 'cleanroom_fab') {
      drawCleanroomStage(w * 0.5, h * 0.72, shakeX);
    } else {
      const strikeAngle = swingAnim > 0 ? Math.sin(swingAnim * Math.PI) * 1.38 : 0;
      const bob = Math.sin(animTime * 2.8) * 2.2;
      drawOreNode(w * 0.59, h * 0.73, node, shakeX);
      drawMiner(w * 0.36, h * 0.74, node, bob, strikeAngle);
    }

    // 4. Impact flash
    if (flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255, 244, 204, ${flashAlpha * 0.35})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 5. Particles & fireworks
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life -= 0.026;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.min(1, p.life);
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
    $('sound-toggle').classList.toggle('muted-off', !state.sound);
    $('sound-icon').textContent = state.sound ? '♪' : '✕';
  }

  function renderNodeSwitcher() {
    const node = DATA.NODE_MAP[state.activeNode] || DATA.NODES[0];
    $('scene-tier-label').textContent = `TIER ${node.tier} NODE`;
    $('scene-node-name').textContent = node.name;
    $('scene-node-hud').textContent = `${node.xpMult.toFixed(node.xpMult % 1 === 0 ? 1 : 2)}× XP`;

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
    const goalDone = state.dailyCount >= state.dailyGoal;
    $('daily-label').innerHTML = goalDone
      ? `Daily Grind: <strong>${state.dailyCount} / ${state.dailyGoal}</strong> <span class="gold">✓ Bonus claimed</span>`
      : `Daily Grind: <strong>${state.dailyCount} / ${state.dailyGoal}</strong>`;
    $('daily-progress-fill').style.width = `${pct}%`;
    $('due-count-label').textContent = `${getDueCards(state.activeSkillFilter).length} due`;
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
      strip.appendChild(makePill(s.id, `${s.symbol} ${s.short}`, getDueCards(s.id).length));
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
    chip.textContent = practiceAhead ? 'BONUS' : (DATA.hasCloze(currentCard.front) ? 'CLOZE' : prog.state.toUpperCase());

    $('card-ease-hint').textContent = `Ease ${prog.ease.toFixed(2)}`;

    if (DATA.hasCloze(currentCard.front)) {
      $('card-question').innerHTML = DATA.formatClozeFront(currentCard.front);
    } else {
      $('card-question').textContent = currentCard.front;
    }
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
    if (DATA.hasCloze(currentCard.front)) {
      $('card-question').innerHTML = DATA.formatClozeRevealed(currentCard.front);
    }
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

    sessionCredit[card.id] = (sessionCredit[card.id] || 0) + 1;
    const isFreshCredit = sessionCredit[card.id] <= 2 && !practiceAhead;
    const xpFactor = isFreshCredit ? 1 : 0.4;

    const baseMap = { 1: 14, 2: 28, 3: 38, 4: 40 };
    const streakBonus = Math.min(0.35, state.sessionStreak * 0.025);
    const gainedXp = Math.max(6, Math.round(baseMap[rating] * node.xpMult * (1 + streakBonus) * xpFactor));

    state.cardProgress[card.id] = next;
    state.skillsXp[skill.id] = (state.skillsXp[skill.id] || 0) + gainedXp;
    state.totalReviews += 1;

    if (rating === 1) {
      state.sessionStreak = 0;
    } else {
      state.sessionStreak += 1;
      if (state.sessionStreak > state.bestStreak) state.bestStreak = state.sessionStreak;
    }
    state.dailyCount += 1;
    if (state.dailyCount === state.dailyGoal && state.lastGoalDate !== todayKey()) {
      state.dayStreak += 1;
      state.lastGoalDate = todayKey();
      state.bank.gold_ore = (state.bank.gold_ore || 0) + 3;
      state.bank.rare_earth = (state.bank.rare_earth || 0) + 1;
      showToast(`Daily Grind Complete! +3 Gold Ore, +1 Rare Earth!`, 'rare');
      spawnFireworks();
    }

    const lootSummary = [];
    if (rating === 1) {
      state.bank.silica = (state.bank.silica || 0) + 1;
      lootSummary.push(`+1 Silica`);
      playSfx('miss');
      triggerStrike('#df6b61', 10);
      spawnFloat(`+${gainedXp} ${skill.short} XP (Calibration)`, '#f0958d', 0);
    } else {
      const drop = DATA.rollDrop(node);
      state.bank[drop.item] = (state.bank[drop.item] || 0) + drop.qty;
      const itemObj = DATA.ITEM_MAP[drop.item];
      lootSummary.push(`+${drop.qty} ${itemObj.name}`);

      if (justMatured) {
        state.bank.gold_ore = (state.bank.gold_ore || 0) + 2;
        state.bank.rare_earth = (state.bank.rare_earth || 0) + 1;
        lootSummary.push('+2 Gold Ore', '+1 Rare Earth');
        showToast(`HIGH-YIELD VEIN! Card matured (+2 Gold, +1 Rare Earth)`, 'rare');
        playSfx('rare');
        triggerStrike('#f5d27a', 30);
        spawnFireworks();
      } else {
        playSfx('strike');
        triggerStrike(node.accent, rating === 4 ? 22 : 16);
      }

      spawnFloat(`+${gainedXp} ${skill.short} XP`, skill.color, -38);
      spawnFloat(`+${drop.qty} ${itemObj.name}`, itemObj.color, 46);
    }

    rollCollectionLog(card, rating, justMatured);

    const afterLvl = DATA.getLevelForXp(state.skillsXp[skill.id]);
    if (afterLvl > beforeLvl) {
      playSfx('levelup');
      showLevelUpBanner(skill.name, afterLvl);
      showToast(`LEVEL UP! ${skill.name} reached Lv. ${afterLvl}!`, 'gold');
    }

    const afterTotalLvl = totalLevel();
    DATA.NODES.forEach(n => {
      if (beforeTotalLvl < n.reqTotalLevel && afterTotalLvl >= n.reqTotalLevel) {
        showToast(`Unlocked ${n.name} node!`, 'rare');
      }
    });

    state.recentLoot.unshift(`+${gainedXp} ${skill.short} XP · ${lootSummary.join(' · ')}`);
    state.recentLoot = state.recentLoot.slice(0, 10);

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
        spawnFireworks();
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
    const beforeTf = rackTflops();
    state.skillsXp.fabcraft = (state.skillsXp.fabcraft || 0) + recipe.fabXp;
    const afterFab = DATA.getLevelForXp(state.skillsXp.fabcraft);

    let slottedMsg = '';
    if (recipe.isGpu) {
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

    const afterTf = rackTflops();
    DATA.RACK_MILESTONES.forEach(m => {
      if (beforeTf < m.tflops && afterTf >= m.tflops) {
        showToast(`AI MODEL UNLOCKED: ${m.title}!`, 'rare');
      }
    });

    saveState();
    renderAll();
  }

  function renderFabTab() {
    const tf = rackTflops();
    $('rack-tflops-big').textContent = tf.toLocaleString();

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

    // Rack Milestones
    const nextMs = DATA.RACK_MILESTONES.find(m => tf < m.tflops);
    if (nextMs) {
      const pct = Math.min(100, (tf / nextMs.tflops) * 100);
      $('rack-milestone-label').innerHTML = `Next AI Model: <strong>${nextMs.title}</strong>`;
      $('rack-milestone-target').textContent = `${tf.toLocaleString()} / ${nextMs.tflops.toLocaleString()} TF`;
      $('rack-milestone-fill').style.width = `${pct}%`;
    } else {
      $('rack-milestone-label').innerHTML = `<strong>All Medical AI Models Online!</strong>`;
      $('rack-milestone-target').textContent = `${tf.toLocaleString()} TF`;
      $('rack-milestone-fill').style.width = `100%`;
    }

    $('rack-milestone-chips').innerHTML = DATA.RACK_MILESTONES.map(m => {
      const done = tf >= m.tflops;
      return `<span class="ms-chip ${done ? 'done' : ''}">${m.icon} ${m.title}</span>`;
    }).join('');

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

  function renderCardBrowser() {
    const query = ($('browser-search').value || '').trim().toLowerCase();
    const skillFilter = $('browser-skill').value || 'all';
    const customIds = new Set(state.customCards.map(c => c.id));

    const filtered = allCards().filter(c => {
      if (skillFilter !== 'all' && c.skill !== skillFilter) return false;
      if (!query) return true;
      return `${c.front} ${c.back} ${c.pearl || ''}`.toLowerCase().includes(query);
    });

    $('browser-count').textContent = `${filtered.length} shown`;
    const list = $('browser-list');
    list.innerHTML = '';

    filtered.slice(0, 80).forEach(card => {
      const skill = DATA.SKILL_MAP[card.skill] || DATA.STUDY_SKILLS[0];
      const prog = state.cardProgress[card.id] || DATA.defaultProgress();
      const isCustom = customIds.has(card.id);
      const row = document.createElement('div');
      row.className = 'browser-row';
      row.innerHTML = `
        <div class="browser-row-main">
          <div class="browser-row-top">
            <span style="color:${skill.color}">${skill.symbol} ${skill.short}</span>
            <span class="state-chip ${prog.state}">${prog.state.toUpperCase()}</span>
            ${DATA.hasCloze(card.front) ? `<span class="tiny mono cyan">CLOZE</span>` : ''}
          </div>
          <div class="browser-q">${escapeHtml(card.front)}</div>
        </div>
        ${isCustom ? `<button type="button" class="del-btn">Delete</button>` : ''}
      `;
      const del = row.querySelector('.del-btn');
      if (del) {
        del.addEventListener('click', () => {
          state.customCards = state.customCards.filter(c => c.id !== card.id);
          delete state.cardProgress[card.id];
          saveState();
          renderAll();
          if (currentCard?.id === card.id) loadNextCard();
          showToast('Custom card removed.');
        });
      }
      list.appendChild(row);
    });
  }

  function renderDecksTab() {
    $('decks-total-cards').textContent = `${allCards().length} cards`;
    $('daily-goal-input').value = state.dailyGoal;
    renderCardBrowser();
  }

  function populateSkillSelects() {
    const opts = DATA.STUDY_SKILLS.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
    $('new-card-skill').innerHTML = opts;
    $('import-default-skill').innerHTML = opts;
    $('browser-skill').innerHTML = `<option value="all">All Systems</option>` + opts;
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

    $('browser-search').addEventListener('input', renderCardBrowser);
    $('browser-skill').addEventListener('change', renderCardBrowser);

    $('daily-goal-input').addEventListener('change', (e) => {
      const val = Math.max(5, Math.min(200, Math.round(Number(e.target.value) || 20)));
      state.dailyGoal = val;
      e.target.value = val;
      saveState();
      renderDailyStrip();
    });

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

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
