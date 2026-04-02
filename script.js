/**
 * ================================================
 *   DUNGEONX — script.js
 *   Motor principal + Gacha + Eventos + Mobile
 * ================================================
 */
"use strict";

// ══════════════════════════════════════════════
//  CONSTANTES
// ══════════════════════════════════════════════
const TILE       = 32;
const MAP_W      = 50;
const MAP_H      = 40;
const FOG_RADIUS = 6;
const LOG_MAX    = 60;
const T = { WALL:0, FLOOR:1, DOOR:2, STAIRS:3, CHEST:4 };

// ══════════════════════════════════════════════
//  CORES DO MAGO
// ══════════════════════════════════════════════
const MAGE_COLORS = [
  { id:'default', label:'Roxo',    cssFilter:'none',                                              hex:'#9b59b6' },
  { id:'blue',    label:'Azul',    cssFilter:'hue-rotate(180deg) saturate(1.5)',                  hex:'#3498db' },
  { id:'red',     label:'Rubro',   cssFilter:'hue-rotate(230deg) saturate(2)',                    hex:'#e74c3c' },
  { id:'green',   label:'Verde',   cssFilter:'hue-rotate(120deg) saturate(1.5)',                  hex:'#2ecc71' },
  { id:'gold',    label:'Dourado', cssFilter:'sepia(1) saturate(4) hue-rotate(10deg)',            hex:'#f0c040' },
  { id:'dark',    label:'Sombrio', cssFilter:'grayscale(1) brightness(0.6)',                      hex:'#555555' },
  { id:'cyan',    label:'Ciano',   cssFilter:'hue-rotate(150deg) saturate(1.8)',                  hex:'#1abc9c' },
  { id:'pink',    label:'Rosa',    cssFilter:'hue-rotate(300deg) saturate(1.5) brightness(1.2)', hex:'#e91e8c' },
];

// ══════════════════════════════════════════════
//  BIOMAS
// ══════════════════════════════════════════════
const BIOMES = {
  dungeon:{ name:'Dungeon',  emoji:'🏚️', enemyMult:1.0, lootMult:1.0, moveMult:1.0, floorColor:'#221a10', wallColor:'#0e1018', logMsg:'Uma dungeon sombria...' },
  fire:   { name:'Inferno',  emoji:'🌋', enemyMult:1.4, lootMult:1.2, moveMult:1.0, floorColor:'#2a1005', wallColor:'#1a0808', logMsg:'Calor insuportável! Inimigos mais fortes.' },
  ice:    { name:'Gelo',     emoji:'❄️', enemyMult:1.1, lootMult:1.1, moveMult:2.0, floorColor:'#0a1a2a', wallColor:'#061018', logMsg:'Terreno gelado! Movimentos lentos.' },
  forest: { name:'Floresta', emoji:'🌿', enemyMult:0.9, lootMult:1.5, moveMult:1.0, floorColor:'#0a1a08', wallColor:'#050e04', logMsg:'Floresta densa... muito loot aqui!' },
};
function getBiome(floor) {
  if (floor % 12 === 0) return BIOMES.fire;
  if (floor % 9  === 0) return BIOMES.ice;
  if (floor % 7  === 0) return BIOMES.forest;
  return BIOMES.dungeon;
}

// ══════════════════════════════════════════════
//  CLASSES
// ══════════════════════════════════════════════
const CLASS_DEFS = {
  warrior:{ name:'Guerreiro', emoji:'🛡️', hpBonus:50,  atkBonus:2,  defBonus:5,  critBonus:0.0,
    passive:(player,turn)=>{ if(turn%10===0&&player.hp<player.maxHp){player.hp=Math.min(player.maxHp,player.hp+3);return'+3 HP (Regeneração)';}return null; } },
  mage:   { name:'Mago',      emoji:'🔮', hpBonus:0,   atkBonus:10, defBonus:0,  critBonus:0.25, passive:null },
  rogue:  { name:'Assassino', emoji:'🗡️', hpBonus:20,  atkBonus:8,  defBonus:0,  critBonus:0.35, passive:null },
};

// ══════════════════════════════════════════════
//  DIFICULDADE
// ══════════════════════════════════════════════
const DIFFICULTY_DEFS = {
  easy:  { name:'Fácil',   enemyMult:0.65, lootMult:1.3, goldMult:1.5, xpMult:0.9,  healMult:1.4 },
  normal:{ name:'Normal',  enemyMult:1.0,  lootMult:1.0, goldMult:1.0, xpMult:1.0,  healMult:1.0 },
  hard:  { name:'Difícil', enemyMult:1.5,  lootMult:0.9, goldMult:0.8, xpMult:1.3,  healMult:0.7 },
};

// ══════════════════════════════════════════════
//  EVENTOS ALEATÓRIOS
// ══════════════════════════════════════════════
const RANDOM_EVENTS = [
  {
    id:'boss_rare', icon:'👑', title:'Boss Raro Apareceu!',
    color:'#e74c3c', flashColor:'rgba(231,76,60,0.3)',
    desc:'Um boss poderoso invadiu o andar! Derrote-o para obter recompensas épicas.',
    apply(G){ spawnRareEventBoss(G); },
  },
  {
    id:'gold_rain', icon:'💰', title:'Chuva de Ouro!',
    color:'#f0c040', flashColor:'rgba(240,192,64,0.3)',
    desc:'Uma chuva de moedas caiu do nada! Você recebeu muito ouro.',
    apply(G){ const gold=rnd(200,600);G.player.gold+=gold;addLog(`💰 CHUVA DE OURO! +${gold} moedas!`,'log-event'); },
  },
  {
    id:'legendary_chest', icon:'📦', title:'Baú Lendário!',
    color:'#ffb300', flashColor:'rgba(255,179,0,0.3)',
    desc:'Um baú lendário apareceu! Contém itens de alta raridade.',
    apply(G){ spawnLegendaryChest(G); },
  },
  {
    id:'buff_atk', icon:'⚡', title:'Buff de Ataque!',
    color:'#e67e22', flashColor:'rgba(230,126,34,0.3)',
    desc:'Uma energia mística aumenta seu ataque por 60 segundos!',
    apply(G){ applyEventBuff(G,'atk',15,60); },
  },
  {
    id:'buff_def', icon:'🛡️', title:'Buff de Defesa!',
    color:'#3498db', flashColor:'rgba(52,152,219,0.3)',
    desc:'Uma barreira mágica aumenta sua defesa por 60 segundos!',
    apply(G){ applyEventBuff(G,'def',10,60); },
  },
  {
    id:'enemy_invasion', icon:'👻', title:'Invasão de Inimigos!',
    color:'#8e44ad', flashColor:'rgba(142,68,173,0.3)',
    desc:'Uma horda de inimigos invadiu o andar! Sobreviva!',
    apply(G){ spawnInvasion(G); },
  },
];

let eventCheckInterval = null;
let activeBuffs = {}; // { atk: {bonus, endsAt}, def: {bonus, endsAt} }
let buffBarTimer = null;

function startEventSystem() {
  clearInterval(eventCheckInterval);
  // Checa a cada 10 minutos reais, mas com 5-10% de chance
  eventCheckInterval = setInterval(() => {
    if (!G.running || G.paused) return;
    const chance = Math.random();
    if (chance <= 0.08) { // 8% de chance
      triggerRandomEvent();
    }
  }, 10 * 60 * 1000); // 10 minutos
}

function triggerRandomEvent(forceEvent) {
  if (!G.player) return;
  const event = forceEvent || pick(RANDOM_EVENTS);

  // Flash visual
  const flash = document.getElementById('event-flash');
  flash.style.background = event.flashColor;
  flash.classList.remove('hidden');
  flash.classList.add('event-flash-active');
  setTimeout(() => {
    flash.classList.remove('event-flash-active');
    setTimeout(() => flash.classList.add('hidden'), 500);
  }, 1500);

  // Mostra painel do evento
  document.getElementById('event-panel-icon').textContent  = event.icon;
  document.getElementById('event-panel-title').textContent = event.title;
  document.getElementById('event-panel-desc').textContent  = event.desc;
  document.getElementById('event-panel-icon').style.color  = event.color;
  document.getElementById('event-panel-title').style.color = event.color;

  G.paused = true;
  document.getElementById('screen-event').classList.remove('hidden');

  document.getElementById('btn-event-ok').onclick = () => {
    document.getElementById('screen-event').classList.add('hidden');
    G.paused = false;
    event.apply(G);
    addLog(`⚡ EVENTO: ${event.title}`, 'log-event');
    showAchievementToast(`${event.icon} ${event.title}`);
    render();
  };
}

function spawnRareEventBoss(G) {
  const room = pick(G.rooms.slice(1));
  const pos  = randomFloorInRoom(G.map, room);
  const boss = createBoss(G.dungeonLevel + 2);
  boss.x = pos.x; boss.y = pos.y;
  boss.isEventBoss = true;
  G.enemies.push(boss);
  showBossBar(boss);
}

function spawnLegendaryChest(G) {
  const room = pick(G.rooms.slice(1));
  const pos  = randomFloorInRoom(G.map, room);
  if (G.map[pos.y][pos.x] === T.FLOOR) {
    G.map[pos.y][pos.x] = T.CHEST;
    G.chests.push({
      x:pos.x, y:pos.y, opened:false,
      loot:[randomItem(G.dungeonLevel+3), randomItem(G.dungeonLevel+3), randomItem(G.dungeonLevel+3)].filter(Boolean),
      isLegendaryChest: true,
    });
    addLog('📦 Um baú lendário apareceu no mapa!','log-event');
  }
}

function applyEventBuff(G, stat, bonus, durationSecs) {
  const endsAt = Date.now() + durationSecs * 1000;
  activeBuffs[stat] = { bonus, endsAt };
  if (stat === 'atk') G.player.baseAtk += bonus;
  if (stat === 'def') G.player.baseDef += bonus;
  calcPlayerStats(G.player);
  updateHUD();
  startBuffBar(stat, bonus, durationSecs);
  addLog(`⚡ Buff +${bonus} ${stat.toUpperCase()} por ${durationSecs}s!`, 'log-event');
}

function startBuffBar(stat, bonus, durationSecs) {
  const bar     = document.getElementById('buff-bar');
  const barFill = document.getElementById('buff-timer-bar');
  const text    = document.getElementById('buff-bar-text');
  bar.classList.remove('hidden');

  const icon = stat === 'atk' ? '⚡' : '🛡️';
  const label = stat === 'atk' ? 'ATK' : 'DEF';
  let remaining = durationSecs;

  if (buffBarTimer) clearInterval(buffBarTimer);
  buffBarTimer = setInterval(() => {
    remaining--;
    const pct = (remaining / durationSecs) * 100;
    barFill.style.width = pct + '%';
    text.textContent = `${icon} +${bonus} ${label} ativo! ${remaining}s`;

    if (remaining <= 0) {
      clearInterval(buffBarTimer);
      bar.classList.add('hidden');
      // Remove buff
      if (activeBuffs[stat]) {
        if (stat === 'atk') G.player.baseAtk -= activeBuffs[stat].bonus;
        if (stat === 'def') G.player.baseDef -= activeBuffs[stat].bonus;
        delete activeBuffs[stat];
        calcPlayerStats(G.player);
        updateHUD();
        addLog(`⏱️ Buff de ${label} expirou.`, 'log-info');
      }
    }
  }, 1000);
}

function spawnInvasion(G) {
  const types = ENEMY_TYPES.filter((_,idx) => idx <= Math.min(ENEMY_TYPES.length-1, G.dungeonLevel+2));
  const count = rnd(5, 10);
  for (let i=0; i<count; i++) {
    const room = pick(G.rooms.slice(1));
    const pos  = randomFloorInRoom(G.map, room);
    G.enemies.push(createEnemy(pick(types), pos.x, pos.y, G.dungeonLevel+1));
  }
  addLog(`👻 INVASÃO! ${count} inimigos apareceram!`, 'log-event');
}

// ══════════════════════════════════════════════
//  SISTEMA GACHA
// ══════════════════════════════════════════════
const GACHA_COMMON_COST = 50;
const GACHA_RARE_COST   = 200;
const GACHA_COOLDOWN_MS = 5000; // 5 segundos entre giros

// Tabelas de peso por tipo de giro
const GACHA_TABLES = {
  common: { common:60, rare:30, epic:9, legendary:1 },
  rare:   { common:20, rare:45, epic:30, legendary:5 },
};

let gachaCooldownEnd  = 0;
let gachaCooldownTimer = null;
let gachaHistory      = [];
let gachaSpinning     = false;

const REEL_SYMBOLS = ['⚔️','🛡️','🧪','💰','⚗️','🗡️','🪄','💊','🔱','🌑','⚰️','🐉','✨','💎','👑'];

function openGacha() {
  G.paused = true;
  updateGachaUI();
  document.getElementById('screen-gacha').classList.remove('hidden');
}

function closeGacha() {
  document.getElementById('screen-gacha').classList.add('hidden');
  G.paused = false;
}

function updateGachaUI() {
  document.getElementById('gacha-gold-display').textContent = `${G.player?.gold||0} 💰`;

  const now = Date.now();
  const onCooldown = now < gachaCooldownEnd;
  document.getElementById('gacha-cooldown').classList.toggle('hidden', !onCooldown);
  document.getElementById('btn-spin-common').disabled = onCooldown || (G.player?.gold||0) < GACHA_COMMON_COST;
  document.getElementById('btn-spin-rare').disabled   = onCooldown || (G.player?.gold||0) < GACHA_RARE_COST;

  // Histórico
  const hist = document.getElementById('gacha-history');
  hist.innerHTML = '';
  gachaHistory.slice(-10).reverse().forEach(h => {
    const span = document.createElement('span');
    span.className = `gacha-hist-item ${h.rarity}`;
    span.textContent = h.emoji;
    span.title = `${h.name} [${h.rarity}]`;
    hist.appendChild(span);
  });
}

function startGachaCooldown() {
  gachaCooldownEnd = Date.now() + GACHA_COOLDOWN_MS;
  if (gachaCooldownTimer) clearInterval(gachaCooldownTimer);
  gachaCooldownTimer = setInterval(() => {
    const remaining = Math.max(0, Math.ceil((gachaCooldownEnd - Date.now()) / 1000));
    const el = document.getElementById('gacha-cooldown-val');
    if (el) el.textContent = remaining + 's';
    if (remaining <= 0) {
      clearInterval(gachaCooldownTimer);
      updateGachaUI();
    }
  }, 250);
}

function rollGacha(type) {
  if (gachaSpinning) return;
  const cost = type === 'common' ? GACHA_COMMON_COST : GACHA_RARE_COST;
  if (!G.player || G.player.gold < cost) {
    addLog('Ouro insuficiente para girar!', 'log-info');
    return;
  }
  if (Date.now() < gachaCooldownEnd) return;

  gachaSpinning = true;
  G.player.gold -= cost;
  updateHUD();

  // Determina raridade
  const table = GACHA_TABLES[type];
  const total = Object.values(table).reduce((a,b)=>a+b,0);
  let roll    = rnd(0, total-1);
  let rarity  = 'common';
  for (const [r,w] of Object.entries(table)) {
    if (roll < w) { rarity = r; break; }
    roll -= w;
  }

  // Pega item da raridade
  const candidates = Object.entries(ITEM_DEFS).filter(([,d]) => d.rarity === rarity && d.type !== 'gold');
  let item;
  if (candidates.length > 0) {
    const [key, def] = pick(candidates);
    item = { id:key, ...def };
    if (item.type === 'potion') item.qty = rnd(1,3);
  } else {
    // Fallback: ouro
    item = { id:'gold_coin', type:'gold', emoji:'💰', name:'Moedas', gold:rnd(50,200), rarity:'common', price:0 };
  }

  // Anima os reels
  animateReels(item, rarity, () => {
    // Dá o item ao jogador
    if (item.type === 'gold') {
      G.player.gold += item.gold;
      addLog(`🎰 Roleta: +${item.gold} moedas!`, 'log-event');
    } else {
      addToInventory(G.player, item);
      addLog(`🎰 Roleta: ${item.emoji} ${item.name} [${item.rarity}]!`, 'log-event');
    }

    // Histórico
    gachaHistory.push({ emoji:item.emoji, name:item.name, rarity:item.rarity });
    if (gachaHistory.length > 30) gachaHistory.shift();

    // Efeito especial para lendário
    if (rarity === 'legendary') {
      showAchievementToast('🌟 LENDÁRIO! Incrível!!');
      const flash = document.getElementById('event-flash');
      flash.style.background = 'rgba(255,179,0,0.4)';
      flash.classList.remove('hidden');
      flash.classList.add('event-flash-active');
      setTimeout(() => { flash.classList.remove('event-flash-active'); setTimeout(()=>flash.classList.add('hidden'),500); },1500);
    }

    gachaSpinning = false;
    startGachaCooldown();
    updateHUD();
    updateGachaUI();
    checkAchievements();
  });
}

function animateReels(resultItem, rarity, callback) {
  const reels = [
    document.getElementById('reel-0'),
    document.getElementById('reel-1'),
    document.getElementById('reel-2'),
  ];
  const result    = document.getElementById('gacha-result');
  const shine     = document.getElementById('gacha-shine');
  result.classList.add('hidden');
  shine.classList.add('hidden');

  // Animação de giro
  reels.forEach(r => r.classList.add('reel-spin'));

  let step = 0;
  const spinInterval = setInterval(() => {
    reels.forEach(r => { r.textContent = pick(REEL_SYMBOLS); });
    step++;
  }, 80);

  // Para os reels em sequência com delay
  setTimeout(() => {
    clearInterval(spinInterval);
    reels.forEach(r => r.classList.remove('reel-spin'));

    // Resultado nos reels
    reels[0].textContent = resultItem.emoji;
    reels[1].textContent = resultItem.emoji;
    reels[2].textContent = resultItem.emoji;

    // Aplica classe de raridade nos reels
    reels.forEach(r => {
      r.className = 'gacha-reel reel-result rarity-' + rarity;
    });

    // Brilho para épico/lendário
    if (rarity === 'epic' || rarity === 'legendary') {
      shine.className = `gacha-shine shine-${rarity}`;
      shine.classList.remove('hidden');
    }

    // Mostra resultado
    const rarityColors = { common:'#aaa', rare:'#4fc3f7', epic:'#ce93d8', legendary:'#ffb300' };
    result.classList.remove('hidden');
    document.getElementById('gacha-result-rarity').textContent = rarity.toUpperCase();
    document.getElementById('gacha-result-rarity').style.color = rarityColors[rarity];
    document.getElementById('gacha-result-emoji').textContent  = resultItem.emoji;
    document.getElementById('gacha-result-name').textContent   = resultItem.name;
    document.getElementById('gacha-result-name').style.color   = rarityColors[rarity];

    let statsStr = '';
    if (resultItem.atk)  statsStr += `⚔️ +${resultItem.atk}  `;
    if (resultItem.def)  statsStr += `🛡️ +${resultItem.def}  `;
    if (resultItem.hp)   statsStr += `❤️ +${resultItem.hp}  `;
    if (resultItem.gold) statsStr += `💰 ${resultItem.gold}  `;
    document.getElementById('gacha-result-stats').textContent = statsStr;

    setTimeout(callback, 400);
  }, 1800);
}

// ══════════════════════════════════════════════
//  ESTADO GLOBAL
// ══════════════════════════════════════════════
let G = {
  map:[], fog:[], rooms:[],
  player: null,
  enemies:[], chests:[],
  dungeonLevel:1, floor:1, turn:0,
  running:false, paused:false,
  camX:0, camY:0,
  logEntries:[], logDirty:false,
  canvas:null, ctx:null, mmCanvas:null, mmCtx:null,
  charName:'Aventureiro', charColor:'default', charClass:'warrior', difficulty:'normal',
  boss: null,
  shopStock: [],
  quests: [],
  achievements: {},
  biome: 'dungeon',
};

// ══════════════════════════════════════════════
//  UTILITÁRIOS
// ══════════════════════════════════════════════
function rnd(min,max){ return Math.floor(Math.random()*(max-min+1))+min; }
function pick(arr){ return arr[rnd(0,arr.length-1)]; }
function dist(ax,ay,bx,by){ return Math.abs(ax-bx)+Math.abs(ay-by); }
function distEuc(ax,ay,bx,by){ return Math.sqrt((ax-bx)**2+(ay-by)**2); }
function clamp(v,min,max){ return Math.max(min,Math.min(max,v)); }
function rarityColor(r){ return {common:'#aaaaaa',rare:'#4fc3f7',epic:'#ce93d8',legendary:'#ffb300'}[r]||'#fff'; }
function getMageColor(){ return MAGE_COLORS.find(c=>c.id===G.charColor)||MAGE_COLORS[0]; }
function getDiff(){ return DIFFICULTY_DEFS[G.difficulty]||DIFFICULTY_DEFS.normal; }
function getClass(){ return CLASS_DEFS[G.charClass]||CLASS_DEFS.warrior; }

// ══════════════════════════════════════════════
//  DEFINIÇÕES DE ITENS
// ══════════════════════════════════════════════
const ITEM_DEFS = {
  wooden_sword: { type:'weapon', emoji:'🗡️', name:'Espada de Madeira', atk:2,  def:0,  rarity:'common',    price:10,  set:null },
  iron_sword:   { type:'weapon', emoji:'⚔️', name:'Espada de Ferro',   atk:5,  def:0,  rarity:'common',    price:30,  set:null },
  silver_sword: { type:'weapon', emoji:'🔱', name:'Espada de Prata',   atk:9,  def:0,  rarity:'rare',      price:80,  set:null },
  elven_blade:  { type:'weapon', emoji:'✨', name:'Lâmina Élfica',     atk:14, def:2,  rarity:'epic',      price:200, set:'elven' },
  soul_reaper:  { type:'weapon', emoji:'⚰️',name:'Ceifador de Almas', atk:22, def:0,  rarity:'legendary', price:500, set:null },
  dagger:       { type:'weapon', emoji:'🔪', name:'Adaga',             atk:3,  def:0,  rarity:'common',    price:15,  set:null },
  battle_axe:   { type:'weapon', emoji:'🪓', name:'Machado de Batalha',atk:8,  def:-1, rarity:'rare',      price:70,  set:null },
  staff:        { type:'weapon', emoji:'🪄', name:'Cajado Arcano',     atk:7,  def:1,  rarity:'rare',      price:90,  set:null },
  dragon_sword: { type:'weapon', emoji:'🐲', name:'Espada Dracônica',  atk:18, def:3,  rarity:'epic',      price:350, set:'dragon', crit:0.15, lifesteal:0.1 },
  void_blade:   { type:'weapon', emoji:'🌑', name:'Lâmina do Vazio',   atk:25, def:0,  rarity:'legendary', price:600, set:'void',   crit:0.2 },

  leather_armor:{ type:'armor',  emoji:'🥋', name:'Armadura de Couro', atk:0,  def:3,  rarity:'common',    price:25,  set:null },
  chain_mail:   { type:'armor',  emoji:'🛡️',name:'Cota de Malha',     atk:0,  def:6,  rarity:'common',    price:60,  set:null },
  plate_armor:  { type:'armor',  emoji:'⚙️', name:'Armadura de Placa', atk:0,  def:10, rarity:'rare',      price:150, set:null },
  dragon_scale: { type:'armor',  emoji:'🐉', name:'Escamas do Dragão', atk:2,  def:16, rarity:'epic',      price:400, set:'dragon' },
  void_robe:    { type:'armor',  emoji:'🌑', name:'Manto do Vazio',    atk:4,  def:12, rarity:'legendary', price:600, set:'void' },
  elven_armor:  { type:'armor',  emoji:'🌿', name:'Armadura Élfica',   atk:3,  def:8,  rarity:'epic',      price:250, set:'elven' },

  hp_small:     { type:'potion', emoji:'🧪', name:'Poção de Cura P',   hp:25,  rarity:'common',    price:20,  qty:1 },
  hp_medium:    { type:'potion', emoji:'⚗️',name:'Poção de Cura M',   hp:60,  rarity:'rare',      price:50,  qty:1 },
  hp_large:     { type:'potion', emoji:'💊', name:'Poção de Cura G',   hp:120, rarity:'epic',      price:120, qty:1 },
  elixir:       { type:'potion', emoji:'✨', name:'Elixir Místico',    hp:300, rarity:'legendary', price:500, qty:1 },
  gold_coin:    { type:'gold',   emoji:'💰', name:'Moedas',            gold:0, rarity:'common',    price:0 },
};

const SET_BONUSES = {
  dragon:{ pieces:2, name:'Conjunto Dracônico', bonus:{atk:5,def:5,crit:0.1},  desc:'+5 ATK  +5 DEF  +10% Crítico' },
  elven: { pieces:2, name:'Conjunto Élfico',    bonus:{atk:4,def:4,crit:0.05}, desc:'+4 ATK  +4 DEF  +5% Crítico'  },
  void:  { pieces:2, name:'Conjunto do Vazio',  bonus:{atk:8,def:8,crit:0.15}, desc:'+8 ATK  +8 DEF  +15% Crítico' },
};

function randomItem(dungeonLevel) {
  const dl    = dungeonLevel;
  const diff  = getDiff();
  const biome = BIOMES[G.biome]||BIOMES.dungeon;
  const boost = biome.lootMult * diff.lootMult;
  const weights = {
    common:   Math.max(5,70-dl*5),
    rare:     Math.min(50,20+dl*4),
    epic:     Math.min(25,Math.floor(dl*3*boost)),
    legendary:Math.min(10,Math.floor(dl*boost)),
  };
  const total=Object.values(weights).reduce((a,b)=>a+b,0);
  let roll=rnd(0,total-1), rarity='common';
  for(const[r,w]of Object.entries(weights)){ if(roll<w){rarity=r;break;}roll-=w; }
  const candidates=Object.entries(ITEM_DEFS).filter(([,d])=>d.rarity===rarity);
  if(!candidates.length) return null;
  const[key,def]=pick(candidates);
  const item={id:key,...def};
  if(item.id==='gold_coin'){ item.gold=Math.floor(rnd(dl*5,dl*20)*diff.goldMult); item.name=`Ouro (${item.gold})`; }
  if(item.type==='potion') item.qty=rnd(1,3);
  return item;
}

// ══════════════════════════════════════════════
//  INIMIGOS
// ══════════════════════════════════════════════
const ENEMY_TYPES = [
  { id:'slime',    name:'Slime',        emoji:'🟢', hp:15,   atk:3,  def:0,  xp:10,  gold:2,  speed:2, range:5  },
  { id:'rat',      name:'Rato Gigante', emoji:'🐀', hp:20,   atk:4,  def:1,  xp:12,  gold:3,  speed:1, range:6  },
  { id:'skeleton', name:'Esqueleto',    emoji:'💀', hp:30,   atk:7,  def:2,  xp:20,  gold:5,  speed:2, range:8  },
  { id:'goblin',   name:'Goblin',       emoji:'👺', hp:25,   atk:6,  def:1,  xp:18,  gold:8,  speed:1, range:7  },
  { id:'zombie',   name:'Zumbi',        emoji:'🧟', hp:50,   atk:5,  def:3,  xp:25,  gold:4,  speed:3, range:6  },
  { id:'spider',   name:'Aranha',       emoji:'🕷️',hp:20,   atk:8,  def:0,  xp:22,  gold:3,  speed:1, range:8  },
  { id:'troll',    name:'Troll',        emoji:'👹', hp:80,   atk:12, def:5,  xp:45,  gold:15, speed:3, range:10 },
  { id:'vampire',  name:'Vampiro',      emoji:'🧛', hp:60,   atk:14, def:4,  xp:55,  gold:20, speed:2, range:10 },
  { id:'dragon',   name:'Dragão',       emoji:'🐉', hp:200,  atk:25, def:10, xp:150, gold:80, speed:4, range:15 },
  { id:'lich',     name:'Lich',         emoji:'☠️', hp:120,  atk:20, def:8,  xp:100, gold:50, speed:3, range:12 },
];

const BOSS_TYPES = [
  { id:'goblin_king',   name:'Rei Goblin',         emoji:'👑', hp:400,  atk:18, def:8,  xp:300,  gold:150, special:'multi' },
  { id:'demon_lord',    name:'Senhor Demônio',      emoji:'👿', hp:700,  atk:28, def:14, xp:500,  gold:300, special:'aoe'   },
  { id:'death_knight',  name:'Cavaleiro da Morte',  emoji:'⚔️', hp:1000, atk:35, def:20, xp:700,  gold:450, special:'drain' },
  { id:'arch_lich',     name:'Arquilich',           emoji:'💀', hp:1400, atk:45, def:28, xp:1000, gold:600, special:'multi' },
  { id:'chaos_dragon',  name:'Dragão do Caos',      emoji:'🌑', hp:2000, atk:60, def:35, xp:1500, gold:900, special:'aoe'   },
];

function createEnemy(type, x, y, dungeonLevel) {
  const diff  = getDiff();
  const biome = BIOMES[G.biome]||BIOMES.dungeon;
  const scale = (1+(dungeonLevel-1)*0.25)*diff.enemyMult*biome.enemyMult;
  return {
    id:Math.random().toString(36).slice(2),
    type:type.id, name:type.name, emoji:type.emoji, x, y,
    hp:Math.round(type.hp*scale), maxHp:Math.round(type.hp*scale),
    atk:Math.round(type.atk*scale), def:Math.round(type.def*scale),
    xp:Math.round(type.xp*diff.xpMult),
    gold:rnd(Math.round(type.gold*scale*.5),Math.round(type.gold*scale*1.5)),
    speed:type.speed, range:type.range,
    turnCount:0, alive:true, isBoss:false,
    loot:Math.random()<(0.4*biome.lootMult)?randomItem(dungeonLevel):null,
  };
}

function createBoss(dungeonLevel) {
  const diff = getDiff();
  const idx  = Math.min(Math.floor((dungeonLevel/5)-1), BOSS_TYPES.length-1);
  const type = BOSS_TYPES[Math.max(0,idx)];
  const scale= 1+(dungeonLevel-1)*0.3;
  return {
    id:'boss_'+dungeonLevel,
    type:type.id, name:type.name, emoji:type.emoji, x:0, y:0,
    hp:Math.round(type.hp*scale*diff.enemyMult), maxHp:Math.round(type.hp*scale*diff.enemyMult),
    atk:Math.round(type.atk*scale*diff.enemyMult), def:Math.round(type.def*scale*diff.enemyMult),
    xp:Math.round(type.xp*diff.xpMult), gold:Math.round(type.gold*scale),
    speed:1, range:20, turnCount:0, alive:true, isBoss:true,
    special:type.special, loot:randomItem(dungeonLevel+3),
  };
}

// ══════════════════════════════════════════════
//  JOGADOR
// ══════════════════════════════════════════════
function createPlayer(x,y) {
  const cls=getClass();
  const hp=100+cls.hpBonus;
  return {
    x,y, hp, maxHp:hp,
    atk:5, def:2,
    baseAtk:5+cls.atkBonus, baseDef:2+cls.defBonus, baseCrit:0.15+cls.critBonus,
    level:1, xp:0, xpNext:100, gold:0,
    inventory:[], equippedWeapon:null, equippedArmor:null,
    killCount:0, totalDmgDealt:0, turnsPlayed:0, chestsOpened:0, bossesKilled:0,
    name:G.charName, colorId:G.charColor, classId:G.charClass,
  };
}

function calcPlayerStats(player) {
  let atk=player.baseAtk, def=player.baseDef, crit=player.baseCrit||0.15, lifesteal=0;
  const weapon=player.inventory.find(i=>i.uid===player.equippedWeapon);
  const armor =player.inventory.find(i=>i.uid===player.equippedArmor);
  if(weapon){ atk+=weapon.atk||0; def+=weapon.def||0; crit+=weapon.crit||0; lifesteal+=weapon.lifesteal||0; }
  if(armor) { atk+=armor.atk||0;  def+=armor.def||0; }
  const wSet=weapon?.set, aSet=armor?.set;
  if(wSet&&wSet===aSet&&SET_BONUSES[wSet]){ const b=SET_BONUSES[wSet].bonus; atk+=b.atk||0; def+=b.def||0; crit+=b.crit||0; }
  player.atk=atk; player.def=def;
  player.critChance=Math.min(0.75,crit); player.lifesteal=lifesteal;
}

// ══════════════════════════════════════════════
//  MAPA
// ══════════════════════════════════════════════
function initMap(){ const map=[],fog=[];for(let y=0;y<MAP_H;y++){map.push(new Array(MAP_W).fill(T.WALL));fog.push(new Array(MAP_W).fill(0));}return{map,fog}; }
function carveRoom(map,room){for(let y=room.y;y<room.y+room.h;y++)for(let x=room.x;x<room.x+room.w;x++)if(y>0&&y<MAP_H-1&&x>0&&x<MAP_W-1)map[y][x]=T.FLOOR;}
function carveHCorridor(map,x1,x2,y){for(let x=Math.min(x1,x2);x<=Math.max(x1,x2);x++)if(y>0&&y<MAP_H-1&&x>0&&x<MAP_W-1)map[y][x]=T.FLOOR;}
function carveVCorridor(map,y1,y2,x){for(let y=Math.min(y1,y2);y<=Math.max(y1,y2);y++)if(y>0&&y<MAP_H-1&&x>0&&x<MAP_W-1)map[y][x]=T.FLOOR;}

function generateDungeon(dungeonLevel) {
  const{map,fog}=initMap(); const rooms=[]; const numRooms=rnd(8,15+dungeonLevel);
  let attempts=0;
  while(rooms.length<numRooms&&attempts<300){
    attempts++;
    const w=rnd(5,12),h=rnd(4,8),x=rnd(1,MAP_W-w-2),y=rnd(1,MAP_H-h-2);
    const room={x,y,w,h,cx:Math.floor(x+w/2),cy:Math.floor(y+h/2)};
    const overlap=rooms.some(r=>room.x<=r.x+r.w+1&&room.x+room.w+1>=r.x&&room.y<=r.y+r.h+1&&room.y+room.h+1>=r.y);
    if(!overlap){carveRoom(map,room);rooms.push(room);}
  }
  for(let i=1;i<rooms.length;i++){
    const prev=rooms[i-1],curr=rooms[i];
    if(Math.random()<.5){carveHCorridor(map,prev.cx,curr.cx,prev.cy);carveVCorridor(map,prev.cy,curr.cy,curr.cx);}
    else{carveVCorridor(map,prev.cy,curr.cy,prev.cx);carveHCorridor(map,prev.cx,curr.cx,curr.cy);}
    if(Math.random()<.3&&i>1){const e=rooms[rnd(0,i-1)];carveHCorridor(map,e.cx,curr.cx,e.cy);carveVCorridor(map,e.cy,curr.cy,curr.cx);}
  }
  return{map,fog,rooms};
}
function randomFloorInRoom(map,room){let t=0;while(t++<50){const x=rnd(room.x,room.x+room.w-1),y=rnd(room.y,room.y+room.h-1);if(map[y][x]===T.FLOOR)return{x,y};}return{x:room.cx,y:room.cy};}

// ══════════════════════════════════════════════
//  FOG
// ══════════════════════════════════════════════
function updateFog(G){const{player,map,fog}=G,r=FOG_RADIUS;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const nx=player.x+dx,ny=player.y+dy;if(nx<0||ny<0||nx>=MAP_W||ny>=MAP_H)continue;if(distEuc(player.x,player.y,nx,ny)<=r&&hasLineOfSight(map,player.x,player.y,nx,ny,r))fog[ny][nx]=2;}}
function hasLineOfSight(map,x0,y0,x1,y1,maxDist){const dx=Math.abs(x1-x0),dy=Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let err=dx-dy,cx=x0,cy=y0,steps=0;while(!(cx===x1&&cy===y1)){if(steps++>maxDist*2)return false;const e2=2*err;if(e2>-dy){err-=dy;cx+=sx;}if(e2<dx){err+=dx;cy+=sy;}if(cx===x1&&cy===y1)break;if(cx>=0&&cy>=0&&cx<MAP_W&&cy<MAP_H&&map[cy][cx]===T.WALL)return false;}return true;}
function dimFog(G){for(let y=0;y<MAP_H;y++)for(let x=0;x<MAP_W;x++)if(G.fog[y][x]===2)G.fog[y][x]=1;}

// ══════════════════════════════════════════════
//  COMBATE
// ══════════════════════════════════════════════
function doCombat(player, enemy, dungeonLevel) {
  const logs=[]; calcPlayerStats(player);
  const critChance=player.critChance||.15, dodgeChance=Math.min(.3,enemy.def*.02);
  const isCrit=Math.random()<critChance, enemyDodge=Math.random()<dodgeChance;

  if(enemyDodge){ logs.push({msg:`${enemy.name} esquivou!`,cls:'log-dodge'}); }
  else {
    let dmg=Math.max(1,player.atk+rnd(-2,3)-Math.floor(enemy.def*.5));
    if(isCrit) dmg=Math.floor(dmg*1.8);
    let arcane=false;
    if(player.classId==='mage'&&Math.random()<.15){dmg=Math.floor(dmg*2);arcane=true;}
    dmg=Math.max(1,dmg); enemy.hp-=dmg; player.totalDmgDealt+=dmg;
    if(player.lifesteal>0) player.hp=Math.min(player.maxHp,player.hp+Math.max(1,Math.floor(dmg*player.lifesteal)));
    logs.push({msg:`Você ataca ${enemy.name}: -${dmg} HP${isCrit?' [CRÍTICO!]':arcane?' [ARCANO!]':''}`,cls:isCrit||arcane?'log-crit':'log-combat'});
  }

  if(enemy.hp>0){
    const playerDodge=Math.min(.25,player.def*.015)+(player.classId==='rogue'?.1:0);
    if(Math.random()<playerDodge){ logs.push({msg:`Você esquivou de ${enemy.name}!`,cls:'log-dodge'}); }
    else if(enemy.isBoss){ const sl=bossSpecialAttack(player,enemy); if(sl)logs.push(sl); }
    else { let dmg=Math.max(1,enemy.atk+rnd(-1,2)-Math.floor(player.def*.5)); player.hp-=dmg; logs.push({msg:`${enemy.name} te ataca: -${dmg} HP`,cls:'log-combat'}); }
  }

  if(enemy.hp<=0){
    enemy.alive=false; player.killCount++; player.gold+=enemy.gold; player.xp+=enemy.xp;
    logs.push({msg:`${enemy.name} derrotado! +${enemy.xp} XP +${enemy.gold}💰`,cls:'log-loot'});
    if(enemy.isBoss){ player.bossesKilled++; G.boss=null; hideBossBar(); logs.push({msg:'⚡ BOSS DERROTADO!',cls:'log-boss'}); }
    if(enemy.loot){ const l=enemy.loot; if(l.type==='gold'){player.gold+=l.gold;logs.push({msg:`+${l.gold} moedas!`,cls:'log-loot'});}else{addToInventory(player,l);logs.push({msg:`Obteve: ${l.emoji} ${l.name} [${l.rarity}]`,cls:'log-loot'});} }
    trackQuestProgress('kill',1);
    if(enemy.isBoss) trackQuestProgress('kill_boss',1);
    checkAchievements();
  }
  return logs;
}

function bossSpecialAttack(player, boss) {
  const roll=Math.random();
  if(boss.special==='multi'&&roll<.4){ const hits=rnd(2,3);let tot=0;for(let i=0;i<hits;i++)tot+=Math.max(1,Math.floor(boss.atk*.6)-Math.floor(player.def*.3));player.hp-=tot;return{msg:`${boss.name} ataca ${hits}x! -${tot} HP`,cls:'log-boss'}; }
  if(boss.special==='aoe'&&roll<.35){ const dmg=Math.max(1,Math.floor(boss.atk*1.5)-Math.floor(player.def*.5));player.hp-=dmg;return{msg:`${boss.name} Explosão em Área! -${dmg} HP`,cls:'log-boss'}; }
  if(boss.special==='drain'&&roll<.3){ const dmg=Math.max(1,boss.atk-Math.floor(player.def*.5)),heal=Math.floor(dmg*.5);player.hp-=dmg;boss.hp=Math.min(boss.maxHp,boss.hp+heal);return{msg:`${boss.name} drena vida! -${dmg} HP`,cls:'log-boss'}; }
  const dmg=Math.max(1,boss.atk+rnd(-2,3)-Math.floor(player.def*.5));player.hp-=dmg;return{msg:`${boss.name} golpeia: -${dmg} HP`,cls:'log-boss'};
}

// ══════════════════════════════════════════════
//  INVENTÁRIO
// ══════════════════════════════════════════════
function addToInventory(player,item){
  if(item.type==='potion'){const ex=player.inventory.find(i=>i.id===item.id);if(ex){ex.qty=(ex.qty||1)+(item.qty||1);return;}}
  if(player.inventory.length>=20){addLog('Inventário cheio!','log-info');return;}
  item.uid=Math.random().toString(36).slice(2); player.inventory.push(item); checkAchievements();
}
function equipItem(player,uid){const item=player.inventory.find(i=>i.uid===uid);if(!item)return;if(item.type==='weapon')player.equippedWeapon=uid;if(item.type==='armor')player.equippedArmor=uid;calcPlayerStats(player);}
function usePotion(player,uid){
  const item=player.inventory.find(i=>i.uid===uid); if(!item||item.type!=='potion')return null;
  const diff=getDiff(); const healed=Math.min(Math.floor(item.hp*diff.healMult),player.maxHp-player.hp);
  player.hp=Math.min(player.maxHp,player.hp+Math.floor(item.hp*diff.healMult));
  item.qty=(item.qty||1)-1; if(item.qty<=0)player.inventory=player.inventory.filter(i=>i.uid!==uid);
  return healed;
}
function dropItem(player,uid){
  if(uid===player.equippedWeapon)player.equippedWeapon=null;
  if(uid===player.equippedArmor)player.equippedArmor=null;
  player.inventory=player.inventory.filter(i=>i.uid!==uid); calcPlayerStats(player);
}

/** Usa a primeira poção disponível no inventário (botão rápido mobile) */
function useQuickPotion() {
  const p = G.player; if(!p) return;
  const potion = p.inventory.find(i => i.type === 'potion');
  if (!potion) { addLog('Sem poções!', 'log-info'); return; }
  const healed = usePotion(p, potion.uid);
  if (healed !== null) { addLog(`🧪 Poção rápida! +${healed} HP`, 'log-loot'); updateHUD(); }
}

// ══════════════════════════════════════════════
//  LEVEL UP
// ══════════════════════════════════════════════
function checkLevelUp(player){
  if(player.xp<player.xpNext)return null;
  player.xp-=player.xpNext; player.level++; player.xpNext=Math.floor(100*Math.pow(1.4,player.level-1));
  const hpGain=rnd(8,15),atkGain=rnd(1,3),defGain=rnd(1,2);
  player.maxHp+=hpGain; player.hp=Math.min(player.hp+hpGain,player.maxHp);
  player.baseAtk+=atkGain; player.baseDef+=defGain; calcPlayerStats(player); checkAchievements();
  return{level:player.level,hpGain,atkGain,defGain};
}

// ══════════════════════════════════════════════
//  IA DOS INIMIGOS
// ══════════════════════════════════════════════
function updateEnemies(G){
  const{player,enemies,map}=G; const biome=BIOMES[G.biome]||BIOMES.dungeon;
  for(const enemy of enemies){
    if(!enemy.alive)continue; enemy.turnCount++;
    const spd=enemy.isBoss?1:Math.round(enemy.speed*biome.moveMult);
    if(enemy.turnCount%Math.max(1,spd)!==0)continue;
    const d=dist(enemy.x,enemy.y,player.x,player.y); if(d<=1)continue;
    if(d<=enemy.range){
      const dirs=[],dx=Math.sign(player.x-enemy.x),dy=Math.sign(player.y-enemy.y);
      if(dx!==0&&map[enemy.y][enemy.x+dx]!==T.WALL)dirs.push({dx,dy:0});
      if(dy!==0&&map[enemy.y+dy][enemy.x]!==T.WALL)dirs.push({dx:0,dy});
      for(const a of[{dx:1,dy:0},{dx:-1,dy:0},{dx:0,dy:1},{dx:0,dy:-1}]){const nx=enemy.x+a.dx,ny=enemy.y+a.dy;if(map[ny]?.[nx]!==T.WALL&&!dirs.some(dd=>dd.dx===a.dx&&dd.dy===a.dy))dirs.push(a);}
      for(const dir of dirs){const nx=enemy.x+dir.dx,ny=enemy.y+dir.dy;if(!isOccupied(G,nx,ny,enemy.id)){enemy.x=nx;enemy.y=ny;break;}}
    }else{
      const dirs=[{dx:1,dy:0},{dx:-1,dy:0},{dx:0,dy:1},{dx:0,dy:-1}].sort(()=>Math.random()-.5);
      for(const dir of dirs){const nx=enemy.x+dir.dx,ny=enemy.y+dir.dy;if(map[ny]?.[nx]!==T.WALL&&!isOccupied(G,nx,ny,enemy.id)){enemy.x=nx;enemy.y=ny;break;}}
    }
  }
  G.enemies=G.enemies.filter(e=>e.alive);
}
function isOccupied(G,x,y,exceptId){if(G.player.x===x&&G.player.y===y)return true;return G.enemies.some(e=>e.alive&&e.id!==exceptId&&e.x===x&&e.y===y);}

// Boss bar
function showBossBar(boss){document.getElementById('boss-bar-container').classList.remove('hidden');document.getElementById('boss-bar-name').textContent=`${boss.emoji} ${boss.name}`;updateBossBar(boss);}
function updateBossBar(boss){if(!boss)return;const pct=Math.max(0,boss.hp/boss.maxHp*100);document.getElementById('boss-bar').style.width=pct+'%';document.getElementById('boss-bar-hp-txt').textContent=`${boss.hp}/${boss.maxHp}`;}
function hideBossBar(){document.getElementById('boss-bar-container').classList.add('hidden');}

// ══════════════════════════════════════════════
//  LOJA (MERCADOR)
// ══════════════════════════════════════════════
function generateShopStock(dl){
  const stock=[];
  ['weapon','armor','potion','potion'].forEach(type=>{
    const candidates=Object.entries(ITEM_DEFS).filter(([,d])=>d.type===type);
    const filtered=candidates.filter(([,d])=>{if(d.rarity==='legendary'&&dl<8)return false;if(d.rarity==='epic'&&dl<4)return false;return true;});
    if(!filtered.length)return;
    const[key,def]=pick(filtered);
    const item={id:key,...def,shopPrice:Math.floor(def.price*1.2),uid:'shop_'+Math.random().toString(36).slice(2)};
    stock.push(item);
  });
  G.shopStock=stock;
}
function openShop(){generateShopStock(G.dungeonLevel);G.paused=true;renderShop();document.getElementById('screen-shop').classList.remove('hidden');}
function closeShop(){document.getElementById('screen-shop').classList.add('hidden');G.paused=false;}
function renderShop(){
  const p=G.player; document.getElementById('shop-gold').textContent=p.gold;
  const buyGrid=document.getElementById('shop-items-grid'); buyGrid.innerHTML='';
  G.shopStock.forEach(item=>{
    const canAfford=p.gold>=item.shopPrice; const div=document.createElement('div'); div.className=`shop-item ${item.rarity}`;
    let statsHtml=''; if(item.atk)statsHtml+=`⚔️+${item.atk} `; if(item.def)statsHtml+=`🛡️+${item.def} `; if(item.hp)statsHtml+=`❤️+${item.hp}`;
    div.innerHTML=`<div class="shop-item-emoji">${item.emoji}</div><div class="shop-item-name">${item.name}</div><div class="shop-item-stats">${statsHtml}</div><div class="shop-item-price ${canAfford?'':'cant-afford'}">${item.shopPrice}💰</div><button class="shop-btn"${canAfford?'':' disabled'}>Comprar</button>`;
    div.querySelector('.shop-btn').onclick=()=>{if(p.gold<item.shopPrice)return;p.gold-=item.shopPrice;const bought={...item};delete bought.shopPrice;addToInventory(p,bought);addLog(`Comprou: ${item.emoji} ${item.name}`,'log-loot');G.shopStock=G.shopStock.filter(i=>i.uid!==item.uid);updateHUD();renderShop();};
    buyGrid.appendChild(div);
  });
  const sellGrid=document.getElementById('shop-sell-grid'); sellGrid.innerHTML='';
  if(!p.inventory.length){sellGrid.innerHTML='<div style="color:#445;font-family:monospace;font-size:12px;padding:20px;text-align:center">Inventário vazio</div>';return;}
  p.inventory.forEach(item=>{
    if(!item.price)return;
    const sellPrice=Math.floor(item.price*.5); const div=document.createElement('div'); div.className=`shop-item ${item.rarity}`;
    div.innerHTML=`<div class="shop-item-emoji">${item.emoji}</div><div class="shop-item-name">${item.name}</div><div class="shop-item-price">${sellPrice}💰</div><button class="shop-btn">Vender</button>`;
    div.querySelector('.shop-btn').onclick=()=>{p.gold+=sellPrice;dropItem(p,item.uid);addLog(`Vendeu ${item.emoji} ${item.name} por ${sellPrice}💰`,'log-loot');updateHUD();renderShop();};
    sellGrid.appendChild(div);
  });
}

// ══════════════════════════════════════════════
//  MISSÕES
// ══════════════════════════════════════════════
const QUEST_TEMPLATES=[
  {id:'kill_10',   type:'kill',      target:10,  name:'Caçador Iniciante', desc:'Mate 10 inimigos',        reward:{gold:100,xp:50}},
  {id:'kill_50',   type:'kill',      target:50,  name:'Caçador Experiente',desc:'Mate 50 inimigos',        reward:{gold:400,xp:200}},
  {id:'kill_100',  type:'kill',      target:100, name:'Exterminador',      desc:'Mate 100 inimigos',       reward:{xp:500,item:true}},
  {id:'chest_5',   type:'chest',     target:5,   name:'Saqueador',         desc:'Abra 5 baús',             reward:{gold:150,xp:80}},
  {id:'chest_15',  type:'chest',     target:15,  name:'Tesouro Escondido', desc:'Abra 15 baús',            reward:{gold:500,item:true}},
  {id:'floor_5',   type:'floor',     target:5,   name:'Explorador',        desc:'Chegue ao andar 5',       reward:{gold:200,xp:100}},
  {id:'floor_10',  type:'floor',     target:10,  name:'Desbravador',       desc:'Chegue ao andar 10',      reward:{gold:600,item:true}},
  {id:'kill_boss', type:'kill_boss', target:1,   name:'Caçador de Chefes', desc:'Derrote 1 boss',          reward:{gold:300,xp:300}},
  {id:'level_5',   type:'level',     target:5,   name:'Veterano',          desc:'Alcance o nível 5',       reward:{gold:200,xp:150}},
  {id:'gacha_3',   type:'gacha',     target:3,   name:'Apostador',         desc:'Gire a roleta 3 vezes',   reward:{gold:150,xp:100}},
];
function initQuests(){G.quests=QUEST_TEMPLATES.map(q=>({...q,progress:0,completed:false}));}
function trackQuestProgress(type,amount){
  if(!G.quests)return;
  for(const q of G.quests){
    if(q.completed||q.type!==type)continue;
    if(type==='floor')q.progress=G.floor; else q.progress+=amount;
    if(q.progress>=q.target&&!q.completed){
      q.completed=true;
      if(q.reward.gold)G.player.gold+=q.reward.gold;
      if(q.reward.xp)G.player.xp+=q.reward.xp;
      if(q.reward.item)addToInventory(G.player,randomItem(G.dungeonLevel+2));
      addLog(`✅ Missão concluída: ${q.name}! +${q.reward.gold||0}💰 +${q.reward.xp||0}XP`,'log-quest');
      showAchievementToast(`📋 Missão: ${q.name}`); updateHUD();
    }
  }
}
function trackLevelQuest(){if(!G.quests||!G.player)return;for(const q of G.quests){if(q.type==='level'&&!q.completed){q.progress=G.player.level;if(q.progress>=q.target){q.completed=true;if(q.reward.gold)G.player.gold+=q.reward.gold;if(q.reward.xp)G.player.xp+=q.reward.xp;addLog(`✅ Missão: ${q.name}!`,'log-quest');showAchievementToast(`📋 ${q.name}`);}}}}
function openQuests(){G.paused=true;renderQuests();document.getElementById('screen-quests').classList.remove('hidden');}
function closeQuests(){document.getElementById('screen-quests').classList.add('hidden');G.paused=false;}
function renderQuests(){
  const list=document.getElementById('quests-list'); list.innerHTML='';
  G.quests.forEach(q=>{
    const pct=Math.min(100,(q.progress/q.target)*100); const div=document.createElement('div');
    div.className=`quest-card ${q.completed?'completed':''}`;
    div.innerHTML=`<div class="quest-header"><span class="quest-name">${q.name}</span><span class="quest-status ${q.completed?'completed':'active'}">${q.completed?'✅ Concluída':'🔵 Ativa'}</span></div><div class="quest-desc">${q.desc}</div><div class="quest-progress-wrap"><div class="quest-progress-bar" style="width:${pct}%"></div></div><div class="quest-progress-label">${q.progress}/${q.target}</div><div class="quest-reward">🎁 ${q.reward.gold?q.reward.gold+'💰 ':''}${q.reward.xp?q.reward.xp+' XP ':''}${q.reward.item?'+ Item':''}</div>`;
    list.appendChild(div);
  });
}

// ══════════════════════════════════════════════
//  CONQUISTAS
// ══════════════════════════════════════════════
const ACHIEVEMENT_DEFS=[
  {id:'first_kill',  name:'Primeira Morte',      icon:'⚔️', check:(p)=>p.killCount>=1},
  {id:'kills_100',   name:'Cem Mortes',           icon:'💀', check:(p)=>p.killCount>=100},
  {id:'first_boss',  name:'Caçador de Chefes',    icon:'👑', check:(p)=>p.bossesKilled>=1},
  {id:'level_10',    name:'Veterano',             icon:'⭐', check:(p)=>p.level>=10},
  {id:'gold_1000',   name:'Milionário',           icon:'💰', check:(p)=>p.gold>=1000},
  {id:'chests_20',   name:'Saqueador Mestre',     icon:'📦', check:(p)=>p.chestsOpened>=20},
  {id:'floor_10',    name:'Explorador Profundo',  icon:'🗺️',check:()=>G.floor>=10},
  {id:'legendary',   name:'Lenda',                icon:'✨', check:(p)=>p.inventory.some(i=>i.rarity==='legendary')},
  {id:'damage_1000', name:'Destruidor',           icon:'🔥', check:(p)=>p.totalDmgDealt>=1000},
  {id:'gacha_lucky', name:'Sortudo',              icon:'🎰', check:()=>gachaHistory.some(h=>h.rarity==='legendary')},
];
function checkAchievements(){if(!G.player)return;for(const def of ACHIEVEMENT_DEFS){if(!G.achievements[def.id]&&def.check(G.player)){G.achievements[def.id]={unlockedAt:Date.now()};showAchievementToast(`🏆 ${def.name}`);addLog(`🏆 Conquista: ${def.name}!`,'log-loot');}}}
function openAchievements(){renderAchievements();document.getElementById('screen-achievements').classList.remove('hidden');}
function closeAchievements(){document.getElementById('screen-achievements').classList.add('hidden');}
function renderAchievements(){
  const list=document.getElementById('achievements-list'); list.innerHTML='';
  ACHIEVEMENT_DEFS.forEach(def=>{
    const unlocked=!!G.achievements[def.id]; const div=document.createElement('div');
    div.className=`ach-card ${unlocked?'unlocked':'locked'}`;
    div.innerHTML=`<div class="ach-icon">${def.icon}</div><div class="ach-info"><div class="ach-name">${def.name}</div><div class="ach-desc">${unlocked?def.desc:'???'}</div></div>`;
    list.appendChild(div);
  });
}

let toastTimer=null;
function showAchievementToast(msg){const el=document.getElementById('achievement-toast');el.textContent=msg;el.classList.remove('hidden');if(toastTimer)clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.add('hidden'),3000);}

// ══════════════════════════════════════════════
//  INICIALIZAÇÃO
// ══════════════════════════════════════════════
function startNewGame(){
  G.dungeonLevel=1; G.floor=1; G.turn=0; G.logEntries=[];
  G.boss=null; G.achievements={}; activeBuffs={};
  initQuests(); gachaHistory=[];
  generateFloor();
  const sp=randomFloorInRoom(G.map,G.rooms[0]);
  G.player=createPlayer(sp.x,sp.y); calcPlayerStats(G.player);
  updateFog(G); G.running=true; G.paused=false;
  showScreen('game');
  const area=document.getElementById('game-area');
  G.canvas.width=area.clientWidth; G.canvas.height=area.clientHeight;
  applyMageColorToHUD(); updateHUDBadge();
  addLog(`Bem-vindo, ${G.charName} o ${getClass().name}!`,'log-info');
  addLog(`Dificuldade: ${getDiff().name}`,'log-info');
  addLog('WASD para mover. G = Roleta. Esc = Pausa.','log-info');
  updateHUD(); render();
  startEventSystem();
}

function continueGame(){
  const saved=loadGame(); if(!saved)return;
  Object.assign(G,saved);
  if(saved.player){G.charName=saved.player.name||'Aventureiro';G.charColor=saved.player.colorId||'default';G.charClass=saved.player.classId||'warrior';}
  G.running=true; G.paused=false;
  showScreen('game');
  const area=document.getElementById('game-area');
  G.canvas.width=area.clientWidth; G.canvas.height=area.clientHeight;
  applyMageColorToHUD(); updateHUDBadge();
  if(G.boss&&G.boss.alive)showBossBar(G.boss);
  addLog('Jogo carregado!','log-info'); updateHUD(); render();
  startEventSystem();
}

function applyMageColorToHUD(){const color=getMageColor();const portrait=document.getElementById('hud-portrait');if(portrait)portrait.style.filter=color.cssFilter;}
function updateHUDBadge(){const cls=getClass();const badge=document.getElementById('hud-classbadge');if(badge)badge.textContent=`${cls.emoji} ${cls.name}`;}

function generateFloor(){
  const biomeObj=getBiome(G.floor);
  G.biome=Object.keys(BIOMES).find(k=>BIOMES[k]===biomeObj)||'dungeon';
  if(G.floor>1)addLog(`${biomeObj.emoji} ${biomeObj.logMsg}`,'log-biome');
  const{map,fog,rooms}=generateDungeon(G.dungeonLevel);
  G.map=map; G.fog=fog; G.rooms=rooms; G.enemies=[]; G.chests=[]; G.boss=null;

  const numEnemies=rnd(5,10+G.dungeonLevel*2), numChests=rnd(3,6+G.dungeonLevel);
  const availableTypes=ENEMY_TYPES.filter((_,idx)=>idx<=Math.min(ENEMY_TYPES.length-1,G.dungeonLevel+2));

  for(let i=0;i<numEnemies;i++){const room=G.rooms[rnd(1,G.rooms.length-1)];const pos=randomFloorInRoom(G.map,room);G.enemies.push(createEnemy(pick(availableTypes),pos.x,pos.y,G.dungeonLevel));}
  for(let i=0;i<numChests;i++){const room=G.rooms[rnd(1,G.rooms.length-1)];const pos=randomFloorInRoom(G.map,room);if(G.map[pos.y][pos.x]===T.FLOOR){G.map[pos.y][pos.x]=T.CHEST;G.chests.push({x:pos.x,y:pos.y,opened:false,loot:[randomItem(G.dungeonLevel),randomItem(G.dungeonLevel)].filter(Boolean)});}}

  if(G.dungeonLevel%5===0){const lr=G.rooms[G.rooms.length-1];const bp=randomFloorInRoom(G.map,lr);const boss=createBoss(G.dungeonLevel);boss.x=bp.x;boss.y=bp.y;G.boss=boss;G.enemies.push(boss);addLog(`⚠️ BOSS AGUARDA! ${boss.emoji} ${boss.name}`,'log-boss');}

  const lr=G.rooms[G.rooms.length-1];let exitPos;do{exitPos=randomFloorInRoom(G.map,lr);}while(G.boss&&exitPos.x===G.boss.x&&exitPos.y===G.boss.y);
  G.map[exitPos.y][exitPos.x]=T.STAIRS;

  if(G.floor>1&&G.floor%3===0){const sr=G.rooms[rnd(1,Math.max(1,G.rooms.length-2))];const sp=randomFloorInRoom(G.map,sr);G.map[sp.y][sp.x]=T.CHEST;G.chests.push({x:sp.x,y:sp.y,opened:false,isShop:true,loot:[]});}

  if(G.player){const s=randomFloorInRoom(G.map,G.rooms[0]);G.player.x=s.x;G.player.y=s.y;}
}

// ══════════════════════════════════════════════
//  PAUSA
// ══════════════════════════════════════════════
function openPause(){if(!G.running)return;G.paused=true;const p=G.player;document.getElementById('pause-char-name').textContent=p?(p.name||G.charName):G.charName;document.getElementById('pause-char-level').textContent=p?`Nível ${p.level}`:'Nível 1';showOverlay('screen-pause');}
function closePause(){hideOverlay('screen-pause');G.paused=false;render();}

// ══════════════════════════════════════════════
//  TECLADO / MOVIMENTO
// ══════════════════════════════════════════════
const KEY_MAP={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right',W:'up',S:'down',A:'left',D:'right'};
const DIR_DELTA={up:{dx:0,dy:-1},down:{dx:0,dy:1},left:{dx:-1,dy:0},right:{dx:1,dy:0}};
let inputQueue=[],processingTurn=false;

function handleKeyDown(e){
  if(!G.running)return;
  if(e.key==='Escape'){
    if(!document.getElementById('screen-inventory').classList.contains('hidden')){closeInventory();return;}
    if(!document.getElementById('screen-quests').classList.contains('hidden')){closeQuests();return;}
    if(!document.getElementById('screen-achievements').classList.contains('hidden')){closeAchievements();return;}
    if(!document.getElementById('screen-shop').classList.contains('hidden')){closeShop();return;}
    if(!document.getElementById('screen-gacha').classList.contains('hidden')){closeGacha();return;}
    if(!document.getElementById('screen-pause').classList.contains('hidden')){closePause();return;}
    if(!G.paused)openPause();
    return;
  }
  if(G.paused)return;
  if(e.key==='i'||e.key==='I'){toggleInventory();return;}
  if(e.key==='m'||e.key==='M'){toggleMinimap();return;}
  if(e.key==='q'||e.key==='Q'){openQuests();return;}
  if(e.key==='g'||e.key==='G'){openGacha();return;}

  const dir=KEY_MAP[e.key];
  if(dir){e.preventDefault();inputQueue.push(dir);if(!processingTurn)processNextInput();}
}

function processNextInput(){
  if(inputQueue.length===0){processingTurn=false;return;}
  if(G.paused){inputQueue=[];processingTurn=false;return;}
  processingTurn=true; const dir=inputQueue.shift(); doPlayerMove(dir);
  processingTurn=false; if(inputQueue.length>0)setTimeout(processNextInput,50);
}

function doPlayerMove(dir){
  const{dx,dy}=DIR_DELTA[dir]; const player=G.player;
  const nx=player.x+dx, ny=player.y+dy;
  if(nx<0||ny<0||nx>=MAP_W||ny>=MAP_H)return;
  const tile=G.map[ny][nx]; if(tile===T.WALL)return;

  const biome=BIOMES[G.biome]||BIOMES.dungeon;
  if(biome.moveMult>1&&Math.random()<.45){addLog('❄️ O gelo dificulta!','log-biome');dimFog(G);updateEnemies(G);updateFog(G);G.turn++;player.turnsPlayed++;updateHUD();render();return;}

  const enemy=G.enemies.find(e=>e.alive&&e.x===nx&&e.y===ny);
  if(enemy){
    const logs=doCombat(player,enemy,G.dungeonLevel); logs.forEach(l=>addLog(l.msg,l.cls));
    if(enemy.isBoss&&enemy.alive)updateBossBar(enemy);
    else if(G.boss&&G.boss.id===enemy.id&&!enemy.alive)hideBossBar();
    const lu=checkLevelUp(player);
    if(lu){trackLevelQuest();addLog(`Level Up! Nível ${lu.level}!`,'log-level');G.paused=true;document.getElementById('levelup-num').textContent=lu.level;document.getElementById('levelup-msg').textContent=`Nível ${lu.level}!\n+${lu.hpGain} HP  |  +${lu.atkGain} Ataque  |  +${lu.defGain} Defesa\nPróximo: ${player.xpNext} XP`;showOverlay('screen-levelup');}
    if(player.hp<=0){gameOver();return;}
    dimFog(G);updateEnemies(G);updateFog(G);G.turn++;player.turnsPlayed++;updateHUD();render();return;
  }

  if(tile===T.CHEST){
    const chest=G.chests.find(c=>c.x===nx&&c.y===ny&&!c.opened);
    if(chest){
      if(chest.isShop){player.x=nx;player.y=ny;G.turn++;player.turnsPlayed++;openShop();return;}
      chest.opened=true; G.map[ny][nx]=T.FLOOR; player.chestsOpened++;
      trackQuestProgress('chest',1);
      const label=chest.isLegendaryChest?'🌟 Baú Lendário!':'Você abriu um baú!';
      addLog(label,'log-loot');
      chest.loot.forEach(item=>{if(item.type==='gold'){player.gold+=item.gold;addLog(`+${item.gold} moedas!`,'log-loot');}else{addToInventory(player,item);addLog(`Obteve: ${item.emoji} ${item.name} [${item.rarity}]`,'log-loot');}});
      checkAchievements();
    }
  }

  if(tile===T.STAIRS){
    if(G.boss&&G.boss.alive){addLog('⚠️ Derrote o boss primeiro!','log-boss');return;}
    G.paused=true;document.getElementById('nd-msg').textContent=`Dungeon ${G.dungeonLevel} — Andar ${G.floor} concluído!\nInimigos: ${player.killCount}\nOuro: ${player.gold}💰`;showOverlay('screen-nextdungeon');return;
  }

  player.x=nx; player.y=ny; G.turn++; player.turnsPlayed++;
  dimFog(G); updateEnemies(G); updateFog(G);

  const cls=getClass();
  if(player.classId==='warrior'&&cls.passive){const regen=cls.passive(player,G.turn);if(regen)addLog(regen,'log-info');}

  const adj=G.enemies.find(e=>e.alive&&dist(e.x,e.y,player.x,player.y)<=1);
  if(adj){const edmg=Math.max(1,adj.atk+rnd(-1,1)-Math.floor(player.def*.5));player.hp-=edmg;addLog(`${adj.name} te ataca: -${edmg} HP`,'log-combat');if(player.hp<=0){gameOver();return;}}

  updateHUD(); render(); autoSave();
}

// ══════════════════════════════════════════════
//  RENDERIZAÇÃO
// ══════════════════════════════════════════════
function updateCamera(){const vw=Math.floor(G.canvas.width/TILE),vh=Math.floor(G.canvas.height/TILE);G.camX=clamp(G.player.x-Math.floor(vw/2),0,MAP_W-vw);G.camY=clamp(G.player.y-Math.floor(vh/2),0,MAP_H-vh);}

function render(){
  const{canvas,ctx,map,fog,player,enemies}=G; if(!ctx||canvas.width===0||canvas.height===0)return;
  const W=canvas.width,H=canvas.height; ctx.clearRect(0,0,W,H);
  updateCamera(); const{camX,camY}=G;
  const biome=BIOMES[G.biome]||BIOMES.dungeon;
  const tilesX=Math.ceil(W/TILE)+1, tilesY=Math.ceil(H/TILE)+1;
  for(let ty=0;ty<tilesY;ty++)for(let tx=0;tx<tilesX;tx++){const mx=camX+tx,my=camY+ty;if(mx<0||my<0||mx>=MAP_W||my>=MAP_H)continue;const vis=fog[my][mx];if(vis===0)continue;const tile=map[my][mx];const px=tx*TILE,py=ty*TILE;ctx.globalAlpha=vis===2?1:.35;drawTile(ctx,tile,px,py,biome,mx,my);ctx.globalAlpha=1;}
  for(const enemy of enemies){if(!enemy.alive)continue;const vis=fog[enemy.y]?.[enemy.x];if(vis!==2)continue;const px=(enemy.x-camX)*TILE,py=(enemy.y-camY)*TILE;if(px<-TILE||py<-TILE||px>W||py>H)continue;if(enemy.isBoss){ctx.save();ctx.shadowColor='#e74c3c';ctx.shadowBlur=16;drawEntity(ctx,enemy.emoji,px,py,TILE);ctx.restore();}else drawEntity(ctx,enemy.emoji,px,py,TILE);const hpRatio=enemy.hp/enemy.maxHp;ctx.fillStyle='#000';ctx.fillRect(px+1,py+TILE-5,TILE-2,4);ctx.fillStyle=hpRatio>.5?'#2ecc71':hpRatio>.25?'#f39c12':'#e74c3c';ctx.fillRect(px+1,py+TILE-5,Math.floor((TILE-2)*hpRatio),4);}
  drawMage(ctx,(player.x-camX)*TILE,(player.y-camY)*TILE,TILE);
  renderMinimap();
}

function drawTile(ctx,tile,px,py,biome,mx,my){
  ctx.fillStyle=tile===T.WALL?biome.wallColor:biome.floorColor; ctx.fillRect(px,py,TILE,TILE);
  if(tile===T.WALL){ctx.fillStyle='rgba(255,255,255,0.04)';ctx.fillRect(px+2,py+2,TILE-4,TILE-4);ctx.fillStyle='rgba(0,0,0,0.3)';ctx.fillRect(px+TILE/2-1,py,2,TILE);ctx.fillRect(px,py+TILE/2-1,TILE,2);}
  else if(tile===T.FLOOR){ctx.fillStyle=((px+py)%64<32)?'rgba(255,255,255,0.03)':'rgba(0,0,0,0.1)';ctx.fillRect(px+1,py+1,TILE-2,TILE-2);}
  else if(tile===T.STAIRS){ctx.fillStyle='#0a3020';ctx.fillRect(px+1,py+1,TILE-2,TILE-2);ctx.font=`${TILE-6}px serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('🚪',px+TILE/2,py+TILE/2);}
  else if(tile===T.CHEST){
    const isShop=G.chests.some(c=>c.x===mx&&c.y===my&&c.isShop&&!c.opened);
    const isLeg=G.chests.some(c=>c.x===mx&&c.y===my&&c.isLegendaryChest&&!c.opened);
    ctx.fillStyle=isLeg?'#3a2a00':isShop?'#0a2a0a':'#3a1a08';ctx.fillRect(px+1,py+1,TILE-2,TILE-2);
    ctx.font=`${TILE-6}px serif`;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(isShop?'🏪':isLeg?'🌟':'📦',px+TILE/2,py+TILE/2);
  }
}

function drawMage(ctx,px,py,size){const color=getMageColor();ctx.save();ctx.font=`${size-4}px serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='rgba(0,0,0,0.5)';ctx.fillText('🧙',px+size/2+1,py+size/2+1);if(color.cssFilter!=='none')ctx.filter=color.cssFilter;ctx.fillStyle='white';ctx.fillText('🧙',px+size/2,py+size/2);ctx.filter='none';ctx.restore();}
function drawEntity(ctx,emoji,px,py,size){ctx.font=`${size-4}px serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='rgba(0,0,0,0.5)';ctx.fillText(emoji,px+size/2+1,py+size/2+1);ctx.fillStyle='white';ctx.fillText(emoji,px+size/2,py+size/2);}

function renderMinimap(){
  const{mmCanvas,mmCtx,map,fog,player,enemies}=G; if(!mmCtx)return;
  const mw=mmCanvas.width,mh=mmCanvas.height,sx=mw/MAP_W,sy=mh/MAP_H;
  mmCtx.fillStyle='#000';mmCtx.fillRect(0,0,mw,mh);
  for(let y=0;y<MAP_H;y++)for(let x=0;x<MAP_W;x++){const vis=fog[y][x];if(vis===0)continue;mmCtx.globalAlpha=vis===2?1:.4;const tile=map[y][x];mmCtx.fillStyle=tile===T.WALL?'#1a1a2e':tile===T.STAIRS?'#00ff88':tile===T.CHEST?'#ffaa00':'#445566';mmCtx.fillRect(Math.floor(x*sx),Math.floor(y*sy),Math.ceil(sx),Math.ceil(sy));}
  mmCtx.globalAlpha=1;
  for(const e of enemies){if(!e.alive||fog[e.y]?.[e.x]!==2)continue;mmCtx.fillStyle=e.isBoss?'#ff0000':'#ff4444';mmCtx.fillRect(Math.floor(e.x*sx-1),Math.floor(e.y*sy-1),e.isBoss?5:3,e.isBoss?5:3);}
  const color=getMageColor(); mmCtx.fillStyle=color.hex; mmCtx.fillRect(Math.floor(player.x*sx-2),Math.floor(player.y*sy-2),5,5);
}

// ══════════════════════════════════════════════
//  HUD E LOG
// ══════════════════════════════════════════════
function updateHUD(){
  const p=G.player; if(!p)return; calcPlayerStats(p);
  const hpPct=p.hp/p.maxHp*100;
  const barHp=document.getElementById('bar-hp');
  barHp.style.width=hpPct+'%';
  barHp.style.background=hpPct>50?'linear-gradient(90deg,#c0392b,#e74c3c)':hpPct>25?'linear-gradient(90deg,#e67e22,#f39c12)':'linear-gradient(90deg,#8b0000,#c0392b)';
  document.getElementById('txt-hp').textContent=`${p.hp}/${p.maxHp}`;
  document.getElementById('bar-xp').style.width=(p.xp/p.xpNext*100)+'%';
  document.getElementById('txt-xp').textContent=`${p.xp}/${p.xpNext}`;
  document.getElementById('txt-atk').textContent=p.atk;
  document.getElementById('txt-def').textContent=p.def;
  document.getElementById('txt-gold').textContent=p.gold;
  document.getElementById('txt-level').textContent=p.level;
  document.getElementById('txt-dungeon').textContent=G.dungeonLevel;
  document.getElementById('txt-floor').textContent=G.floor;
  const nameEl=document.getElementById('hud-charname'); if(nameEl)nameEl.textContent=p.name||G.charName;
}
function addLog(msg,cls='log-info'){G.logEntries.push({msg,cls,ts:Date.now()});if(G.logEntries.length>LOG_MAX)G.logEntries.shift();G.logDirty=true;flushLog();}
function flushLog(){if(!G.logDirty)return;G.logDirty=false;const content=document.getElementById('log-content');content.innerHTML='';G.logEntries.slice(-20).forEach(entry=>{const div=document.createElement('div');div.className=`log-entry ${entry.cls}`;div.textContent=entry.msg;content.appendChild(div);});document.getElementById('combat-log').scrollTop=9999;}

// ══════════════════════════════════════════════
//  TELAS
// ══════════════════════════════════════════════
function showScreen(id){document.querySelectorAll('.screen').forEach(s=>{s.classList.remove('active');s.style.display='';});const el=document.getElementById(`screen-${id}`);if(el){el.classList.add('active');el.style.display='flex';}}
function showOverlay(id){document.getElementById(id).classList.remove('hidden');G.paused=true;}
function hideOverlay(id){document.getElementById(id).classList.add('hidden');}

function toggleInventory(){const inv=document.getElementById('screen-inventory');inv.classList.contains('hidden')?openInventory():closeInventory();}
function openInventory(){G.paused=true;renderInventory();document.getElementById('screen-inventory').classList.remove('hidden');}
function closeInventory(){document.getElementById('screen-inventory').classList.add('hidden');G.paused=false;}
function toggleMinimap(){document.getElementById('minimap-container').classList.toggle('hidden');}

function renderInventory(){
  const p=G.player; calcPlayerStats(p);
  const weapon=p.inventory.find(i=>i.uid===p.equippedWeapon), armor=p.inventory.find(i=>i.uid===p.equippedArmor);
  document.getElementById('equipped-weapon').textContent=weapon?`${weapon.emoji} ${weapon.name}`:'— Sem arma —';
  document.getElementById('equipped-armor').textContent=armor?`${armor.emoji} ${armor.name}`:'— Sem armadura —';
  const setBonusEl=document.getElementById('set-bonus-display');
  const wSet=weapon?.set,aSet=armor?.set;
  if(wSet&&wSet===aSet&&SET_BONUSES[wSet]){const b=SET_BONUSES[wSet];setBonusEl.innerHTML=`<strong>🔗 ${b.name}</strong><br>${b.desc}`;setBonusEl.classList.remove('hidden');}else setBonusEl.classList.add('hidden');
  document.getElementById('stats-detail').innerHTML=`<div>❤️ HP: <span>${p.hp}/${p.maxHp}</span></div><div>⚔️ ATK: <span>${p.atk}</span></div><div>🛡️ DEF: <span>${p.def}</span></div><div>🎯 CRIT: <span>${Math.round((p.critChance||.15)*100)}%</span></div><div>⭐ Nível: <span>${p.level}</span></div><div>🏆 XP: <span>${p.xp}/${p.xpNext}</span></div><div>💰 Ouro: <span>${p.gold}</span></div><div>💀 Kills: <span>${p.killCount}</span></div>`;
  const grid=document.getElementById('inv-grid'); grid.innerHTML=''; document.getElementById('inv-count').textContent=p.inventory.length;
  if(!p.inventory.length){grid.innerHTML='<div style="color:#445;font-size:12px;font-family:monospace;grid-column:1/-1;padding:20px;text-align:center">Inventário vazio</div>';return;}
  p.inventory.forEach(item=>{
    const isEquipped=(item.uid===p.equippedWeapon||item.uid===p.equippedArmor);
    const div=document.createElement('div'); div.className=`inv-item ${item.rarity}${isEquipped?' equipped':''}`;
    const qtyStr=item.type==='potion'&&item.qty>1?`<span class="item-qty">x${item.qty}</span>`:'';
    let setTag=''; if(item.set)setTag=`<div style="font-size:8px;color:#1abc9c;font-family:monospace">🔗 ${item.set}</div>`;
    div.innerHTML=`${qtyStr}<div class="item-emoji">${item.emoji}</div><div class="item-name">${item.name}</div><div class="item-rarity ${item.rarity}">${item.rarity}</div>${setTag}<div class="inv-item-actions">${item.type==='weapon'||item.type==='armor'?`<button data-action="equip" data-uid="${item.uid}">${isEquipped?'Equip.✓':'Equipar'}</button>`:''}${item.type==='potion'?`<button data-action="use" data-uid="${item.uid}">Usar</button>`:''}<button data-action="drop" data-uid="${item.uid}">Jogar</button></div>`;
    div.addEventListener('mouseenter',e=>showTooltip(item,e)); div.addEventListener('mousemove',e=>moveTooltip(e)); div.addEventListener('mouseleave',hideTooltip);
    grid.appendChild(div);
  });
  grid.onclick=(e)=>{
    const btn=e.target.closest('button[data-action]'); if(!btn)return;
    const{action,uid}=btn.dataset;
    if(action==='equip'){equipItem(p,uid);addLog(`Equipou: ${p.inventory.find(i=>i.uid===uid)?.name}`,'log-loot');}
    else if(action==='use'){const h=usePotion(p,uid);if(h!==null)addLog(`Usou poção! +${h} HP`,'log-loot');}
    else if(action==='drop'){const name=p.inventory.find(i=>i.uid===uid)?.name;dropItem(p,uid);addLog(`Descartou: ${name}`,'log-info');}
    updateHUD(); renderInventory();
  };
}

function showTooltip(item,e){const tt=document.getElementById('item-tooltip');let html=`<strong style="color:${rarityColor(item.rarity)}">${item.emoji} ${item.name}</strong><br><span style="color:${rarityColor(item.rarity)};font-size:9px">${item.rarity.toUpperCase()}</span><br>`;if(item.atk)html+=`⚔️ +${item.atk}<br>`;if(item.def)html+=`🛡️ +${item.def}<br>`;if(item.hp)html+=`❤️ +${item.hp}<br>`;if(item.crit)html+=`🎯 +${Math.round(item.crit*100)}%<br>`;if(item.lifesteal)html+=`🩸 ${Math.round(item.lifesteal*100)}%<br>`;if(item.gold)html+=`💰 ${item.gold}<br>`;if(item.qty>1)html+=`Qtd: ${item.qty}<br>`;if(item.set)html+=`🔗 ${item.set}<br>`;tt.innerHTML=html;tt.classList.remove('hidden');moveTooltip(e);}
function moveTooltip(e){const tt=document.getElementById('item-tooltip');tt.style.left=`${e.clientX+12}px`;tt.style.top=`${e.clientY+12}px`;}
function hideTooltip(){document.getElementById('item-tooltip').classList.add('hidden');}

// ══════════════════════════════════════════════
//  GAME OVER / PROGRESSÃO
// ══════════════════════════════════════════════
function gameOver(){
  G.running=false; G.paused=true; clearSave(); hideBossBar();
  clearInterval(eventCheckInterval); if(buffBarTimer)clearInterval(buffBarTimer);
  const p=G.player;
  document.getElementById('go-msg').textContent=`${p.name||G.charName} foi derrotado na Dungeon ${G.dungeonLevel}, Andar ${G.floor}.`;
  document.getElementById('go-stats').innerHTML=`Nível: ${p.level}<br>Inimigos: ${p.killCount}<br>Bosses: ${p.bossesKilled}<br>Ouro: ${p.gold}💰<br>Turnos: ${p.turnsPlayed}<br>Dano: ${p.totalDmgDealt}`;
  showOverlay('screen-gameover');
}

function nextFloor(){
  hideOverlay('screen-nextdungeon');
  G.floor++; G.dungeonLevel++;
  generateFloor();
  trackQuestProgress('floor',G.floor);
  const diff=getDiff(); const heal=Math.floor(G.player.maxHp*.3*diff.healMult);
  G.player.hp=Math.min(G.player.maxHp,G.player.hp+heal);
  addLog(`Avançou para Andar ${G.floor}! +${heal} HP`,'log-info');
  dimFog(G); updateFog(G); G.paused=false; updateHUD(); render(); autoSave();
}

// ══════════════════════════════════════════════
//  SALVAMENTO
// ══════════════════════════════════════════════
const SAVE_KEY='dungeonx_v3';
function saveGame(){const data={player:G.player,dungeonLevel:G.dungeonLevel,floor:G.floor,turn:G.turn,logEntries:G.logEntries.slice(-10),map:G.map,fog:G.fog,rooms:G.rooms,enemies:G.enemies,chests:G.chests,boss:G.boss,charName:G.charName,charColor:G.charColor,charClass:G.charClass,difficulty:G.difficulty,quests:G.quests,achievements:G.achievements,biome:G.biome,gachaHistory};try{localStorage.setItem(SAVE_KEY,JSON.stringify(data));addLog('Jogo salvo! 💾','log-info');}catch(e){addLog('Erro ao salvar.','log-info');}}
function autoSave(){if(G.turn%20!==0)return;const data={player:G.player,dungeonLevel:G.dungeonLevel,floor:G.floor,turn:G.turn,logEntries:G.logEntries.slice(-10),map:G.map,fog:G.fog,rooms:G.rooms,enemies:G.enemies,chests:G.chests,boss:G.boss,charName:G.charName,charColor:G.charColor,charClass:G.charClass,difficulty:G.difficulty,quests:G.quests,achievements:G.achievements,biome:G.biome,gachaHistory};try{localStorage.setItem(SAVE_KEY,JSON.stringify(data));}catch(e){}}
function loadGame(){try{const r=localStorage.getItem(SAVE_KEY);return r?JSON.parse(r):null;}catch(e){return null;}}
function hasSave(){return !!localStorage.getItem(SAVE_KEY);}
function clearSave(){localStorage.removeItem(SAVE_KEY);}

// ══════════════════════════════════════════════
//  MOBILE CONTROLS
// ══════════════════════════════════════════════
function setupMobileControls() {
  const map = { 'mb-up':'up', 'mb-down':'down', 'mb-left':'left', 'mb-right':'right' };

  Object.entries(map).forEach(([id, dir]) => {
    const btn = document.getElementById(id);
    if (!btn) return;

    // Suporte a touch e mouse
    const trigger = () => {
      if (!G.running || G.paused) return;
      inputQueue.push(dir);
      if (!processingTurn) processNextInput();
    };

    btn.addEventListener('touchstart', (e) => { e.preventDefault(); trigger(); }, { passive:false });
    btn.addEventListener('mousedown',  trigger);

    // Hold para movimento contínuo
    let holdTimer = null;
    const startHold = (e) => {
      e.preventDefault();
      trigger();
      holdTimer = setInterval(trigger, 150);
    };
    const stopHold = () => { if (holdTimer) { clearInterval(holdTimer); holdTimer = null; } };

    btn.addEventListener('touchstart',  startHold, { passive:false });
    btn.addEventListener('touchend',    stopHold);
    btn.addEventListener('touchcancel', stopHold);
    btn.addEventListener('mousedown',   startHold);
    btn.addEventListener('mouseup',     stopHold);
    btn.addEventListener('mouseleave',  stopHold);
  });

  // Botões de ação
  document.getElementById('mb-potion')?.addEventListener('touchstart', (e) => { e.preventDefault(); useQuickPotion(); updateHUD(); }, { passive:false });
  document.getElementById('mb-inv')?.addEventListener('touchstart',    (e) => { e.preventDefault(); toggleInventory(); }, { passive:false });
  document.getElementById('mb-gacha')?.addEventListener('touchstart',  (e) => { e.preventDefault(); if(G.running)openGacha(); }, { passive:false });
  document.getElementById('mb-map')?.addEventListener('touchstart',    (e) => { e.preventDefault(); toggleMinimap(); }, { passive:false });
  document.getElementById('mb-pause')?.addEventListener('touchstart',  (e) => { e.preventDefault(); if(G.running)openPause(); }, { passive:false });

  // Também mouse (para dev em desktop)
  document.getElementById('mb-potion')?.addEventListener('click', () => { useQuickPotion(); updateHUD(); });
  document.getElementById('mb-inv')?.addEventListener('click',    () => toggleInventory());
  document.getElementById('mb-gacha')?.addEventListener('click',  () => { if(G.running)openGacha(); });
  document.getElementById('mb-map')?.addEventListener('click',    () => toggleMinimap());
  document.getElementById('mb-pause')?.addEventListener('click',  () => { if(G.running)openPause(); });
}

// ══════════════════════════════════════════════
//  INICIALIZAÇÃO E EVENTOS
// ══════════════════════════════════════════════
window.addEventListener('load', () => {
  G.canvas   = document.getElementById('game-canvas');
  G.ctx      = G.canvas.getContext('2d');
  G.mmCanvas = document.getElementById('minimap-canvas');
  G.mmCtx    = G.mmCanvas.getContext('2d');

  function resizeCanvas(){const area=document.getElementById('game-area');if(!area)return;const w=area.clientWidth,h=area.clientHeight;if(w>0&&h>0){G.canvas.width=w;G.canvas.height=h;if(G.running)render();}}
  resizeCanvas(); window.addEventListener('resize',resizeCanvas);

  if(hasSave()) document.getElementById('btn-continue').style.display='';
  spawnParticles(); showScreen('title');
  setupMobileControls();

  // Título
  document.getElementById('btn-new-game').onclick=()=>{G.charName='Aventureiro';G.charColor='default';G.charClass='warrior';G.difficulty='normal';showOverlay('screen-difficulty');};
  document.getElementById('btn-continue').onclick=()=>continueGame();

  // Dificuldade
  document.querySelectorAll('.diff-btn').forEach(btn=>{btn.onclick=()=>{document.querySelectorAll('.diff-btn').forEach(b=>b.classList.remove('diff-btn-selected'));btn.classList.add('diff-btn-selected');G.difficulty=btn.dataset.diff;};});
  document.getElementById('btn-diff-back').onclick=()=>{hideOverlay('screen-difficulty');G.paused=false;};
  document.getElementById('btn-diff-next').onclick=()=>{hideOverlay('screen-difficulty');G.paused=false;showOverlay('screen-classselect');};

  // Classe
  document.querySelectorAll('.class-card').forEach(card=>{card.onclick=()=>{document.querySelectorAll('.class-card').forEach(c=>c.classList.remove('selected'));card.classList.add('selected');G.charClass=card.dataset.class;};});
  document.querySelector('.class-card[data-class="warrior"]')?.classList.add('selected');
  document.getElementById('btn-class-back').onclick=()=>{hideOverlay('screen-classselect');G.paused=false;showOverlay('screen-difficulty');};
  document.getElementById('btn-class-next').onclick=()=>{hideOverlay('screen-classselect');G.paused=false;openCharCreate();};

  // Char create
  buildColorGrid();
  const nameInput=document.getElementById('char-name-input');
  nameInput.addEventListener('input',()=>{document.getElementById('name-len').textContent=nameInput.value.length;document.getElementById('charcreate-preview').style.filter=getMageColor().cssFilter;});
  document.getElementById('btn-back-to-class').onclick=()=>{hideOverlay('screen-charcreate');G.paused=false;showOverlay('screen-classselect');};
  document.getElementById('btn-start-adventure').onclick=()=>{const name=nameInput.value.trim();G.charName=name.length>0?name:'Aventureiro';hideOverlay('screen-charcreate');G.paused=false;clearSave();startNewGame();};
  nameInput.addEventListener('keydown',e=>{if(e.key==='Enter')document.getElementById('btn-start-adventure').click();});

  // HUD buttons
  document.getElementById('btn-inventory').onclick=()=>toggleInventory();
  document.getElementById('btn-gacha-hud').onclick=()=>{if(G.running)openGacha();};
  document.getElementById('btn-quests-hud').onclick=()=>openQuests();
  document.getElementById('btn-minimap-toggle').onclick=()=>toggleMinimap();
  document.getElementById('btn-save').onclick=()=>saveGame();
  document.getElementById('btn-pause').onclick=()=>openPause();

  // Inventário
  document.getElementById('btn-close-inv').onclick=()=>closeInventory();

  // Gacha
  document.getElementById('btn-close-gacha').onclick=()=>closeGacha();
  document.getElementById('btn-spin-common').onclick=()=>rollGacha('common');
  document.getElementById('btn-spin-rare').onclick=()=>rollGacha('rare');

  // Loja mercador
  document.getElementById('btn-close-shop').onclick=()=>closeShop();
  document.querySelectorAll('.shop-tab').forEach(tab=>{tab.onclick=()=>{document.querySelectorAll('.shop-tab').forEach(t=>t.classList.remove('active'));tab.classList.add('active');document.getElementById('shop-buy-section').classList.toggle('hidden',tab.dataset.tab!=='buy');document.getElementById('shop-sell-section').classList.toggle('hidden',tab.dataset.tab!=='sell');if(tab.dataset.tab==='sell')renderShop();};});

  // Missões / conquistas
  document.getElementById('btn-close-quests').onclick=()=>closeQuests();
  document.getElementById('btn-close-achievements').onclick=()=>closeAchievements();

  // Level Up
  document.getElementById('btn-ok-levelup').onclick=()=>{hideOverlay('screen-levelup');G.paused=false;render();};

  // Próximo andar
  document.getElementById('btn-next-floor').onclick=()=>nextFloor();

  // Game Over
  document.getElementById('btn-restart').onclick=()=>{hideOverlay('screen-gameover');G.charName='Aventureiro';G.charColor='default';G.charClass='warrior';G.difficulty='normal';showOverlay('screen-difficulty');};
  document.getElementById('btn-go-menu').onclick=()=>{hideOverlay('screen-gameover');document.getElementById('btn-continue').style.display='none';showScreen('title');G.running=false;};

  // Pausa
  document.getElementById('btn-resume').onclick=()=>closePause();
  document.getElementById('btn-pause-inventory').onclick=()=>{closePause();openInventory();};
  document.getElementById('btn-pause-gacha').onclick=()=>{closePause();openGacha();};
  document.getElementById('btn-pause-quests').onclick=()=>{closePause();openQuests();};
  document.getElementById('btn-pause-achievements').onclick=()=>{closePause();openAchievements();};
  document.getElementById('btn-pause-minimap').onclick=()=>{closePause();toggleMinimap();};
  document.getElementById('btn-pause-save').onclick=()=>{saveGame();const btn=document.getElementById('btn-pause-save');btn.innerHTML='<span class="pbtn-icon">✅</span> Salvo!';setTimeout(()=>{btn.innerHTML='<span class="pbtn-icon">💾</span> Salvar Jogo';},1500);};
  document.getElementById('btn-pause-menu').onclick=()=>{hideOverlay('screen-pause');G.running=false;G.paused=false;document.getElementById('btn-continue').style.display='';showScreen('title');};

  window.addEventListener('keydown',handleKeyDown);

  // Previne scroll por toque (mobile)
  document.addEventListener('touchmove', e => { if(e.target.closest('#mobile-controls')) e.preventDefault(); }, { passive:false });
});

function buildColorGrid(){const grid=document.getElementById('color-picker-grid');grid.innerHTML='';MAGE_COLORS.forEach(c=>{const btn=document.createElement('button');btn.className='color-option'+(c.id===G.charColor?' selected':'');btn.dataset.colorId=c.id;btn.innerHTML=`<span class="color-swatch" style="background:${c.hex}"></span><span class="color-mage" style="filter:${c.cssFilter}">🧙</span><span class="color-label">${c.label}</span>`;btn.onclick=()=>{G.charColor=c.id;document.querySelectorAll('.color-option').forEach(b=>b.classList.remove('selected'));btn.classList.add('selected');document.getElementById('charcreate-preview').style.filter=c.cssFilter;};grid.appendChild(btn);});}

function openCharCreate(){buildColorGrid();const nameInput=document.getElementById('char-name-input');nameInput.value=G.charName==='Aventureiro'?'':G.charName;document.getElementById('name-len').textContent=nameInput.value.length;document.getElementById('charcreate-preview').style.filter=getMageColor().cssFilter;showOverlay('screen-charcreate');setTimeout(()=>nameInput.focus(),300);}

function spawnParticles(){const container=document.getElementById('particles');if(!container)return;for(let i=0;i<30;i++){const p=document.createElement('div');p.className='particle';p.style.left=`${Math.random()*100}%`;p.style.setProperty('--dx',`${(Math.random()-.5)*60}px`);p.style.animationDuration=`${3+Math.random()*5}s`;p.style.animationDelay=`${Math.random()*4}s`;p.style.width=p.style.height=`${1+Math.random()*2}px`;container.appendChild(p);}}

setInterval(()=>{ if(G.running&&!G.paused) render(); }, 200);