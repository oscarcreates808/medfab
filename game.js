/**
 * MedFab Core Game Engine
 * - OSRS-inspired exponential XP curve (fast early levels, real long-term Lv. 99 prestige)
 * - 6 Organ-system Skills + Fabcraft crafting skill
 * - Mining / Silicon Fab progression nodes
 * - Resources, crafting recipes, AI Compute Rack slots, Collection Log
 * - Honest SM-2 Spaced Repetition scheduler with anti-spam reward protection
 */
window.MEDFAB_DATA = (() => {
  // ── Skills ──
  const SKILLS = [
    { id: 'cardio',  name: 'Cardiology',   short: 'Cardio',  color: '#e06b63', symbol: '♥', desc: 'Hemodynamics, ECGs & valves' },
    { id: 'pharm',   name: 'Pharmacology', short: 'Pharm',   color: '#5ec2d6', symbol: '⚗', desc: 'Mechanisms, antidotes & ADRs' },
    { id: 'micro',   name: 'Microbiology', short: 'Micro',   color: '#57c285', symbol: '◉', desc: 'Bugs, drugs & virulence' },
    { id: 'neuro',   name: 'Neurology',    short: 'Neuro',   color: '#d99a54', symbol: '◈', desc: 'Lesions, tracts & reflexes' },
    { id: 'path',    name: 'Pathology',    short: 'Path',    color: '#d47a9e', symbol: '◆', desc: 'Histology & mechanisms' },
    { id: 'biochem', name: 'Biochemistry', short: 'Biochem', color: '#e2b24f', symbol: '⬡', desc: 'Pathways, enzymes & vitamins' },
    { id: 'fabcraft',name: 'Fabcraft',     short: 'Fabcraft',color: '#88c9d8', symbol: '⊞', desc: 'Refining ores into AI GPUs', craftOnly: true }
  ];

  const SKILL_MAP = Object.fromEntries(SKILLS.map(s => [s.id, s]));
  const STUDY_SKILLS = SKILLS.filter(s => !s.craftOnly);

  // ── OSRS-Inspired XP Curve (tuned for med school pacing) ──
  // Strictly monotonic curve: Lv. 2 pops on card ~2, Lv. 92 is ~halfway to Lv. 99!
  const XP_TABLE = [0, 0];
  (function buildXpTable() {
    let points = 0;
    for (let lvl = 1; lvl < 99; lvl++) {
      // Classic OSRS formula scaled to med-school pacing:
      // Every ~7 levels doubles the XP gap, so Lv. 92 ≈ 50% of Lv. 99.
      points += Math.floor(lvl + 112 * Math.pow(2, lvl / 7.0));
      XP_TABLE.push(Math.floor(points / 2.6));
    }
    XP_TABLE[1] = 0;
    // Guarantee every level is strictly greater than the previous one
    for (let i = 2; i <= 99; i++) {
      if (XP_TABLE[i] <= XP_TABLE[i - 1]) {
        XP_TABLE[i] = XP_TABLE[i - 1] + 50;
      }
    }
  })();

  function getLevelForXp(xp) {
    let lvl = 1;
    for (let i = 2; i <= 99; i++) {
      if (xp >= XP_TABLE[i]) lvl = i;
      else break;
    }
    return lvl;
  }

  function getLevelProgress(xp) {
    const level = getLevelForXp(xp);
    if (level >= 99) {
      return { level: 99, current: xp - XP_TABLE[99], needed: 0, pct: 100, nextXp: XP_TABLE[99] };
    }
    const base = XP_TABLE[level];
    const next = XP_TABLE[level + 1];
    const current = Math.max(0, xp - base);
    const needed = Math.max(1, next - base);
    return {
      level,
      current,
      needed,
      pct: Math.min(100, Math.round((current / needed) * 1000) / 10),
      nextXp: next
    };
  }

  // ── Resources (Bank) ──
  const ITEMS = [
    // Raw
    { id: 'silica',     name: 'Silica Sand',     cat: 'Raw',       rarity: 'common',   color: '#c9bfae', icon: '∷' },
    { id: 'copper_ore', name: 'Copper Ore',      cat: 'Raw',       rarity: 'common',   color: '#d47a4a', icon: '◩' },
    { id: 'gold_ore',   name: 'Gold Ore',        cat: 'Raw',       rarity: 'uncommon', color: '#e2b24f', icon: '◪' },
    { id: 'rare_earth', name: 'Rare Earth',      cat: 'Raw',       rarity: 'rare',     color: '#5ec2d6', icon: '✧' },
    // Refined
    { id: 'ingot',      name: 'Silicon Ingot',   cat: 'Refined',   rarity: 'uncommon', color: '#8ab4c9', icon: '▬' },
    { id: 'cu_trace',   name: 'Copper Trace',    cat: 'Refined',   rarity: 'common',   color: '#e0895c', icon: '═' },
    { id: 'au_wire',    name: 'Gold Wirebond',   cat: 'Refined',   rarity: 'uncommon', color: '#f0c663', icon: '∿' },
    { id: 'wafer',      name: 'Silicon Wafer',   cat: 'Refined',   rarity: 'rare',     color: '#7fd7e8', icon: '◎' },
    // Silicon Fab Components
    { id: 'litho_die',  name: 'Litho Die',       cat: 'Component', rarity: 'rare',     color: '#4eb87d', icon: '▣' },
    { id: 'hbm',        name: 'HBM Memory',      cat: 'Component', rarity: 'epic',     color: '#d99a54', icon: '▤' },
    // Rack GPUs
    { id: 'gpu_t1',     name: 'Cu-Compute GPU',  cat: 'GPU',       rarity: 'uncommon', color: '#d47a4a', icon: '⬒', tflops: 18 },
    { id: 'gpu_t2',     name: 'Au-Trace GPU',    cat: 'GPU',       rarity: 'rare',     color: '#e2b24f', icon: '⬓', tflops: 65 },
    { id: 'gpu_t3',     name: 'Si-Tensor GPU',   cat: 'GPU',       rarity: 'epic',     color: '#5ec2d6', icon: '⬔', tflops: 220 },
    { id: 'gpu_t4',     name: 'MedH100 AI GPU',  cat: 'GPU',       rarity: 'legend',   color: '#f5d27a', icon: '⬕', tflops: 989 }
  ];

  const ITEM_MAP = Object.fromEntries(ITEMS.map(i => [i.id, i]));

  // ── Mining & Fab Nodes (selected in Grind scene, unlock via Total Level) ──
  const NODES = [
    {
      id: 'copper_vein',
      name: 'Copper Vein',
      tier: 1,
      reqTotalLevel: 7,
      accent: '#d47a4a',
      bg: './assets/bg-copper.jpg',
      xpMult: 1.0,
      drops: [
        { item: 'copper_ore', min: 1, max: 3, weight: 60 },
        { item: 'silica', min: 1, max: 2, weight: 35 },
        { item: 'gold_ore', min: 1, max: 1, weight: 5 }
      ]
    },
    {
      id: 'silica_quarry',
      name: 'Silica Quarry',
      tier: 2,
      reqTotalLevel: 10,
      accent: '#d8e4ee',
      bg: './assets/bg-silica.jpg',
      xpMult: 1.15,
      drops: [
        { item: 'silica', min: 2, max: 4, weight: 58 },
        { item: 'copper_ore', min: 1, max: 2, weight: 28 },
        { item: 'gold_ore', min: 1, max: 1, weight: 12 },
        { item: 'rare_earth', min: 1, max: 1, weight: 2 }
      ]
    },
    {
      id: 'gold_seam',
      name: 'Gold Seam',
      tier: 3,
      reqTotalLevel: 16,
      accent: '#e2b24f',
      bg: './assets/bg-gold.jpg',
      xpMult: 1.35,
      drops: [
        { item: 'gold_ore', min: 1, max: 3, weight: 46 },
        { item: 'silica', min: 1, max: 3, weight: 28 },
        { item: 'copper_ore', min: 1, max: 2, weight: 16 },
        { item: 'rare_earth', min: 1, max: 1, weight: 10 }
      ]
    },
    {
      id: 'cleanroom_fab',
      name: 'Cleanroom Litho',
      tier: 4,
      reqTotalLevel: 26,
      accent: '#5ec2d6',
      bg: './assets/bg-cleanroom.jpg',
      xpMult: 1.6,
      drops: [
        { item: 'rare_earth', min: 1, max: 2, weight: 38 },
        { item: 'gold_ore', min: 1, max: 2, weight: 30 },
        { item: 'ingot', min: 1, max: 1, weight: 20 },
        { item: 'wafer', min: 1, max: 1, weight: 12 }
      ]
    }
  ];

  const NODE_MAP = Object.fromEntries(NODES.map(n => [n.id, n]));

  // ── Crafting Recipes (Fab Lab) ──
  const RECIPES = [
    {
      id: 'smelt_cu',
      output: 'cu_trace',
      qty: 1,
      reqFab: 1,
      fabXp: 28,
      inputs: { copper_ore: 3 },
      desc: 'Refine raw copper ore into conductive board traces.'
    },
    {
      id: 'grow_ingot',
      output: 'ingot',
      qty: 1,
      reqFab: 1,
      fabXp: 35,
      inputs: { silica: 4 },
      desc: 'Czochralski-pull purified monocrystalline silicon.'
    },
    {
      id: 'draw_au',
      output: 'au_wire',
      qty: 1,
      reqFab: 2,
      fabXp: 52,
      inputs: { gold_ore: 2 },
      desc: 'Extrude ultra-fine gold wirebond interconnects.'
    },
    {
      id: 'slice_wafer',
      output: 'wafer',
      qty: 1,
      reqFab: 3,
      fabXp: 85,
      inputs: { ingot: 2, copper_ore: 1 },
      desc: 'Diamond-saw and polish a 300 mm mirror wafer.'
    },
    {
      id: 'etch_die',
      output: 'litho_die',
      qty: 1,
      reqFab: 4,
      fabXp: 135,
      inputs: { wafer: 1, au_wire: 1, rare_earth: 1 },
      desc: 'EUV-pattern transistor layers onto a silicon die.'
    },
    {
      id: 'stack_hbm',
      output: 'hbm',
      qty: 1,
      reqFab: 5,
      fabXp: 165,
      inputs: { wafer: 1, cu_trace: 2, rare_earth: 2 },
      desc: 'Stack high-bandwidth DRAM dies with through-silicon vias.'
    },
    {
      id: 'build_gpu_t1',
      output: 'gpu_t1',
      qty: 1,
      reqFab: 1,
      fabXp: 110,
      isGpu: true,
      inputs: { cu_trace: 2, ingot: 1 },
      desc: 'Starter board · +18 TFLOPS in your AI rack.'
    },
    {
      id: 'build_gpu_t2',
      output: 'gpu_t2',
      qty: 1,
      reqFab: 3,
      fabXp: 240,
      isGpu: true,
      inputs: { au_wire: 2, wafer: 1, cu_trace: 2 },
      desc: 'Gold-trace accelerator · +65 TFLOPS in your AI rack.'
    },
    {
      id: 'build_gpu_t3',
      output: 'gpu_t3',
      qty: 1,
      reqFab: 5,
      fabXp: 520,
      isGpu: true,
      inputs: { litho_die: 2, au_wire: 2, cu_trace: 2 },
      desc: 'Tensor cleanroom unit · +220 TFLOPS in your AI rack.'
    },
    {
      id: 'build_gpu_t4',
      output: 'gpu_t4',
      qty: 1,
      reqFab: 7,
      fabXp: 1200,
      isGpu: true,
      inputs: { litho_die: 3, hbm: 2, au_wire: 3 },
      desc: 'Flagship AI GPU · +989 TFLOPS for medical diagnostics!'
    }
  ];

  // ── OSRS-Style Collection Log (Rare Passive Drops) ──
  const COLLECTION_LOG = [
    { id: 'pristine_quartz', name: 'Pristine Quartz',  chance: '1/22',  prob: 1 / 22,  icon: '◇', color: '#e6dfd3', source: 'Any graded card' },
    { id: 'gold_nugget',     name: '24k Gold Nugget',  chance: '1/38',  prob: 1 / 38,  icon: '✦', color: '#f5d27a', source: 'Good / Easy review' },
    { id: 'faultfree_wafer', name: 'Fault-Free Wafer', chance: '1/64',  prob: 1 / 64,  icon: '◎', color: '#7fd7e8', source: 'Reviewing due card' },
    { id: 'golden_pipette',  name: 'Golden Pipette',   chance: '1/85',  prob: 1 / 85,  icon: '⟋', color: '#e2b24f', source: 'Pharm or Biochem' },
    { id: 'diamond_die',     name: 'Diamond Litho Die',chance: '1/110', prob: 1 / 110, icon: '◈', color: '#9ee8ff', source: 'Maturing a card' },
    { id: 'fab_drone',       name: 'Mini Fab Drone',   chance: '1/150', prob: 1 / 150, icon: '⬡', color: '#4eb87d', source: 'Pet drop (any card)' }
  ];

  // ── SM-2 Spaced Repetition Scheduler ──
  // Ratings: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy
  function defaultProgress() {
    return {
      reps: 0,
      intervalDays: 0,
      ease: 2.5,
      dueAt: 0,
      lapses: 0,
      lastRatedAt: 0,
      state: 'new' // new | learning | review | mature
    };
  }

  function computeNextSrs(prev, rating, now = Date.now()) {
    const p = { ...defaultProgress(), ...(prev || {}) };
    const DAY = 24 * 60 * 60 * 1000;
    const MIN = 60 * 1000;
    const wasMature = p.state === 'mature';

    if (rating === 1) {
      // Again: short repair retry inside the session
      p.reps = 0;
      p.lapses += 1;
      p.ease = Math.max(1.3, +(p.ease - 0.2).toFixed(2));
      p.intervalDays = 0;
      p.dueAt = now + 2 * MIN;
      p.state = 'learning';
    } else if (rating === 2) {
      // Hard
      p.ease = Math.max(1.3, +(p.ease - 0.15).toFixed(2));
      if (p.reps === 0) {
        p.intervalDays = 0.5; // 12h
        p.dueAt = now + 12 * 60 * MIN;
        p.state = 'learning';
      } else {
        p.intervalDays = Math.max(1, Math.round(p.intervalDays * 1.2));
        p.dueAt = now + p.intervalDays * DAY;
        p.state = p.intervalDays >= 21 ? 'mature' : 'review';
      }
      p.reps += 1;
    } else if (rating === 3) {
      // Good
      if (p.reps === 0) {
        p.intervalDays = 1;
      } else if (p.reps === 1) {
        p.intervalDays = 4;
      } else {
        p.intervalDays = Math.max(1, Math.round(p.intervalDays * p.ease));
      }
      p.reps += 1;
      p.dueAt = now + p.intervalDays * DAY;
      p.state = p.intervalDays >= 21 ? 'mature' : 'review';
    } else if (rating === 4) {
      // Easy
      p.ease = +(p.ease + 0.15).toFixed(2);
      if (p.reps === 0) {
        p.intervalDays = 4;
      } else if (p.reps === 1) {
        p.intervalDays = 9;
      } else {
        p.intervalDays = Math.max(2, Math.round(p.intervalDays * p.ease * 1.3));
      }
      p.reps += 1;
      p.dueAt = now + p.intervalDays * DAY;
      p.state = p.intervalDays >= 21 ? 'mature' : 'review';
    }

    p.lastRatedAt = now;
    const justMatured = !wasMature && p.state === 'mature';
    return { next: p, justMatured };
  }

  function formatInterval(days) {
    if (days <= 0) return '2m';
    if (days < 1) return `${Math.round(days * 24)}h`;
    if (days < 30) return `${Math.round(days)}d`;
    if (days < 365) return `${(days / 30).toFixed(1).replace(/\.0$/, '')}mo`;
    return `${(days / 365).toFixed(1).replace(/\.0$/, '')}y`;
  }

  function previewIntervals(prev) {
    return {
      1: formatInterval(computeNextSrs(prev, 1).next.intervalDays),
      2: formatInterval(computeNextSrs(prev, 2).next.intervalDays),
      3: formatInterval(computeNextSrs(prev, 3).next.intervalDays),
      4: formatInterval(computeNextSrs(prev, 4).next.intervalDays)
    };
  }

  function rollDrop(node) {
    const total = node.drops.reduce((acc, d) => acc + d.weight, 0);
    let r = Math.random() * total;
    for (const d of node.drops) {
      r -= d.weight;
      if (r <= 0) {
        const qty = d.min + Math.floor(Math.random() * (d.max - d.min + 1));
        return { item: d.item, qty };
      }
    }
    return { item: node.drops[0].item, qty: 1 };
  }

  // ── AI Medical Compute Rack Milestones ──
  const RACK_MILESTONES = [
    { tflops: 18,   title: 'ECG Rhythm Classifier',   icon: '♥' },
    { tflops: 100,  title: 'Radiology Triage Node',   icon: '◎' },
    { tflops: 300,  title: 'Path Slide Segmenter',    icon: '◆' },
    { tflops: 750,  title: 'Protein Folding Array',   icon: '⬡' },
    { tflops: 2000, title: 'MedH100 Attending AI',    icon: '⬕' }
  ];

  const CLOZE_RE = /\{\{c\d+::([^:}]+)(?:::([^}]+))?\}\}/gi;

  function escapeHtmlText(str) {
    return String(str).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function hasCloze(text) {
    CLOZE_RE.lastIndex = 0;
    return CLOZE_RE.test(String(text || ''));
  }

  function formatClozeFront(text) {
    const safe = escapeHtmlText(text || '');
    return safe.replace(/\{\{c\d+::([^:}]+)(?:::([^}]+))?\}\}/gi, (_m, _ans, hint) => {
      const label = hint ? hint.trim() : '...';
      return `<span class="cloze-blank">[ ${label} ]</span>`;
    });
  }

  function formatClozeRevealed(text) {
    const safe = escapeHtmlText(text || '');
    return safe.replace(/\{\{c\d+::([^:}]+)(?:::([^}]+))?\}\}/gi, (_m, ans) => {
      return `<span class="cloze-reveal">${ans.trim()}</span>`;
    });
  }

  return {
    SKILLS,
    SKILL_MAP,
    STUDY_SKILLS,
    XP_TABLE,
    ITEMS,
    ITEM_MAP,
    NODES,
    NODE_MAP,
    RECIPES,
    COLLECTION_LOG,
    RACK_MILESTONES,
    getLevelForXp,
    getLevelProgress,
    defaultProgress,
    computeNextSrs,
    previewIntervals,
    formatInterval,
    rollDrop,
    hasCloze,
    formatClozeFront,
    formatClozeRevealed
  };
})();
