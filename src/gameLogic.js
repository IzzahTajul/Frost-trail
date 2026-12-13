export const GRID_SIZE = 28;
export const TILE_WATER = 0;
export const TILE_ICE = 1;
export const TILE_TRAIL = 2;
export const TARGET_PERCENT = 80;
export const STAGE_DURATION = 60;
export const STAGE_CLEAR_DURATION = 2.4;
export const DASH_DURATION = 0.65;
export const DASH_COOLDOWN = 3.0;
export const NEAR_MISS_DIST = 1.6;
export const NEAR_MISS_COOLDOWN = 1.5;
export const SEEKER_TURN_RATE = 1.35;
export const VENT_CYCLE = 4.5;
export const SUPER_FOX_DURATION = 5.0;
export const POWER_UP_CUTSCENE_DURATION = 1.6;
export const ENEMY_BANISH_DURATION = 6.0;
export const SUPER_SMASH_DIST = 1.2;
export const MAX_STAGE = 6;
export const MONSTER_UNLOCK_LIVES = 2;
export const MONSTER_UNLOCK_TOTAL_SCORE = 120000;
export const MONSTER_UNLOCK_STAGE_SCORE = 25000;
export const CHAIN_DECAY_DURATION = 4.5;
export const MAX_LIVES = 4;
export const EXTRA_LIFE_MILESTONE = 5000;
export const RESPAWN_SHIELD_DURATION = 1.5;
export const CHRONO_BONUS_SECONDS = 5;
export const CHRONO_BONUS_POINTS = 150;
export const CHRONO_RESPAWN_DURATION = 14;
export const MAX_STAGE_TIMER = 65;

export const STAGE_ROSTERS = {
  1: {
    stage: 1,
    title: 'FROZEN SHALLOWS',
    chronoCount: 2,
    powerUps: ['Flash Freeze (5×5 Ice Blast)'],
    orbRate: 'Standard (~10s)',
    sprites: '2× Ember',
    counts: { ember: 2, seeker: 0, twinspark: 0, behemoth: 0 },
  },
  2: {
    stage: 2,
    title: "SEEKER'S DRIFT",
    chronoCount: 2,
    powerUps: ['Flash Freeze', 'Frost Fang (5s Super Fox)'],
    orbRate: 'Standard (~10s)',
    sprites: '2× Ember, 1× Seeker',
    counts: { ember: 2, seeker: 1, twinspark: 0, behemoth: 0 },
  },
  3: {
    stage: 3,
    title: 'TWIN-SPARK RAPIDS',
    chronoCount: 2,
    powerUps: ['Flash Freeze', 'Frost Fang (5s Super Fox)'],
    orbRate: 'Standard (~10s)',
    sprites: '1× Ember, 1× Seeker, 2× Twin-Spark',
    counts: { ember: 1, seeker: 1, twinspark: 2, behemoth: 0 },
  },
  4: {
    stage: 4,
    title: 'CALDERA BASIN',
    chronoCount: 2,
    powerUps: ['Flash Freeze', 'Frost Fang (5s Super Fox)'],
    orbRate: 'Standard (~10s)',
    sprites: '2× Ember, 1× Seeker, 2× Twin-Spark',
    counts: { ember: 2, seeker: 1, twinspark: 2, behemoth: 0 },
  },
  5: {
    stage: 5,
    title: 'AURORA FINALE',
    chronoCount: 2,
    powerUps: ['Flash Freeze', 'Frost Fang (5s Super Fox)'],
    orbRate: 'Fast Surge (~6.5s)',
    sprites: '2× Ember, 2× Seeker, 2× Twin-Spark',
    counts: { ember: 2, seeker: 2, twinspark: 2, behemoth: 0 },
  },
  6: {
    stage: 6,
    title: 'MONSTER LEVEL',
    chronoCount: 3,
    powerUps: ['Flash Freeze', 'Frost Fang (+500 Boss Smash)'],
    orbRate: 'Fast (~7.5s)',
    sprites: '1× Magma Behemoth, 2× Seeker, 2× Twin-Spark, 1× Ember',
    counts: { ember: 1, seeker: 2, twinspark: 2, behemoth: 1 },
  },
};

export const STAGE_TITLES = {
  1: STAGE_ROSTERS[1].title,
  2: STAGE_ROSTERS[2].title,
  3: STAGE_ROSTERS[3].title,
  4: STAGE_ROSTERS[4].title,
  5: STAGE_ROSTERS[5].title,
  6: STAGE_ROSTERS[6].title,
};

export function getStageRoster(stageNum) {
  const clamped = Math.max(1, Math.min(MAX_STAGE, stageNum || 1));
  return STAGE_ROSTERS[clamped];
}

export function isSnowBorderTile(x, z) {
  return x === 0 || z === 0 || x === GRID_SIZE - 1 || z === GRID_SIZE - 1;
}

export function getStageTitle(stageNum) {
  return getStageRoster(stageNum).title;
}

// Storage can be blocked or throw in strict iframe sandboxes (e.g. embedded on GamePix), and even
// the bare `localStorage` identifier can throw a SecurityError. Every access goes through these
// helpers so a storage problem can never stop the game from starting or saving a score in memory.
function safeStorageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (_) {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch (_) { }
}

export class FrostGame {
  constructor() {
    this.grid = [];
    this.score = 0;
    this.stageStartScore = 0;
    const savedBest = Number(safeStorageGet('frost_trail_best'));
    this.bestScore = Number.isFinite(savedBest) && savedBest > 0 ? savedBest : 0;
    this.runStartBestScore = this.bestScore;
    this.stage = 1;
    this.lives = 3;
    this.nextLifeScoreMilestone = EXTRA_LIFE_MILESTONE;
    this.frozenPercent = 0;
    this.targetPercent = TARGET_PERCENT;
    this.stageDuration = STAGE_DURATION;
    this.stageTimer = STAGE_DURATION;
    this.stageClearTimer = 0;
    this.graceTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.superFoxTimer = 0;
    this.powerUpCutsceneTimer = 0;
    this.orbSpawnCount = 0;
    this.monsterUnlocked = false;
    this.stageStars = {};
    this.stageLivesLost = 0;
    this.chainCombo = 1;
    this.chainTimer = 0;
    this.godMode = false;
    this.state = 'MENU'; // MENU | PLAYING | POWER_UP | STAGE_CLEAR | CAMPAIGN_VICTORY | GAMEOVER

    this.player = { x: Math.floor(GRID_SIZE / 2), z: GRID_SIZE - 1, dx: 0, dz: 0 };
    this.inputQueue = [];
    // Manual press-and-hold movement: the directions currently held (oldest -> newest), mirrored
    // from src/input.js. The fox only steps while this list is non-empty (see update()).
    this.heldDirections = [];
    // Last direction the fox faced. Unlike player.dx/dz it survives a stop, so DASH can launch
    // forward from a standstill.
    this.facing = { dx: 0, dz: -1 };
    // True while a DASH started from a standstill is carrying the fox forward along `facing`.
    this.dashLaunch = false;
    this.enemies = [];
    this.magmaVents = [];
    this.chronoZones = [];
    this.powerUp = { x: 14, z: 14, active: false, spawnTimer: 4, type: 'flash_freeze' };

    this.moveTimer = 0;
    this.moveInterval = 0.105;
  }

  startNewGame() {
    this.score = 0;
    this.runStartBestScore = this.bestScore;
    this.stage = 1;
    this.lives = 3;
    this.nextLifeScoreMilestone = EXTRA_LIFE_MILESTONE;
    this.monsterUnlocked = false;
    this.stageStars = {};
    this.initStage(1);
    this.state = 'PLAYING';
  }

  retryCurrentStage() {
    this.score = this.stageStartScore;
    this.lives = 3;
    this.nextLifeScoreMilestone =
      Math.floor(this.stageStartScore / EXTRA_LIFE_MILESTONE) * EXTRA_LIFE_MILESTONE +
      EXTRA_LIFE_MILESTONE;
    this.initStage(this.stage);
    this.state = 'PLAYING';
  }

  getStageRoster(stageNum = this.stage) {
    return getStageRoster(stageNum);
  }

  getPickupStatus() {
    let activeChronoCount = 0;
    for (const z of this.chronoZones) {
      if (z.active) activeChronoCount++;
    }
    return {
      activeChronoCount,
      totalChronoCount: this.chronoZones.length,
      orbActive: this.powerUp.active,
      orbType: this.powerUp.type,
      orbTimer: Math.max(0, this.powerUp.spawnTimer),
    };
  }

  initStage(stageNum) {
    stageNum = Math.max(1, Math.min(MAX_STAGE, stageNum));
    this.stage = stageNum;
    this.stageStartScore = this.score;

    const roster = getStageRoster(stageNum);
    const isMonsterLevel = stageNum === MAX_STAGE;
    this.targetPercent = isMonsterLevel ? 88 : Math.min(86, 80 + (stageNum - 1) * 2);
    this.stageDuration = isMonsterLevel ? 55 : Math.max(45, 60 - (stageNum - 1) * 3);
    this.stageTimer = this.stageDuration;
    this.stageClearTimer = 0;
    this.stageLivesLost = 0;
    this.chainCombo = 1;
    this.chainTimer = 0;
    this.graceTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.superFoxTimer = 0;
    this.powerUpCutsceneTimer = 0;
    this.orbSpawnCount = 0;
    this.grid = Array.from({ length: GRID_SIZE }, (_, z) =>
      Array.from({ length: GRID_SIZE }, (_, x) =>
        x === 0 || z === 0 || x === GRID_SIZE - 1 || z === GRID_SIZE - 1
          ? TILE_ICE
          : TILE_WATER
      )
    );

    this.resetPlayerToBorder();
    this.enemies = [];

    if (isMonsterLevel) {
      // Stage 06: MONSTER LEVEL — 1 Magma Behemoth + 2 Seekers + 2 Twinsparks + 1 Ember
      const baseSpeed = 7.4;
      const behSpeed = baseSpeed * 0.85;
      this.enemies.push({
        x: 14,
        z: 11,
        vx: Math.cos(Math.PI / 4) * behSpeed,
        vz: Math.sin(Math.PI / 4) * behSpeed,
        archetype: 'behemoth',
        radius: 1.55,
        nearMissCooldown: 0,
        respawnTimer: 0,
      });

      const seekerAngles = [Math.PI / 3, (4 * Math.PI) / 3];
      seekerAngles.forEach((angle, i) => {
        const sSpeed = baseSpeed * 0.96;
        this.enemies.push({
          x: i === 0 ? 7 : 20,
          z: i === 0 ? 8 : 17,
          vx: Math.cos(angle) * sSpeed,
          vz: Math.sin(angle) * sSpeed,
          archetype: 'seeker',
          radius: 0.6,
          nearMissCooldown: 0,
          respawnTimer: 0,
        });
      });

      const twinSpeed = baseSpeed * 1.3;
      const twinAngles = [Math.PI / 6, (5 * Math.PI) / 6];
      twinAngles.forEach((angle, idx) => {
        this.enemies.push({
          x: 14 + (idx === 0 ? -2 : 2),
          z: 16 + (idx === 0 ? -0.5 : 0.5),
          vx: Math.cos(angle) * twinSpeed,
          vz: Math.sin(angle) * twinSpeed,
          archetype: 'twinspark',
          radius: 0.5,
          nearMissCooldown: 0,
          respawnTimer: 0,
        });
      });

      this.enemies.push({
        x: 9,
        z: 19,
        vx: Math.cos((7 * Math.PI) / 4) * baseSpeed,
        vz: Math.sin((7 * Math.PI) / 4) * baseSpeed,
        archetype: 'ember',
        radius: 0.6,
        nearMissCooldown: 0,
        respawnTimer: 0,
      });
    } else {
      const baseSpeed = Math.min(8.2, 4.1 + stageNum * 0.45);
      const { ember: emberCount, seeker: seekerCount, twinspark: twinCount } = roster.counts;

      let spawnIdx = 0;
      for (let i = 0; i < emberCount; i++) {
        const angle = Math.PI / 4 + (spawnIdx * Math.PI) / 2.3;
        this.enemies.push({
          x: 6 + ((spawnIdx * 5) % (GRID_SIZE - 12)),
          z: 6 + ((spawnIdx * 7) % (GRID_SIZE - 12)),
          vx: Math.cos(angle) * baseSpeed,
          vz: Math.sin(angle) * baseSpeed,
          archetype: 'ember',
          radius: 0.6,
          nearMissCooldown: 0,
          respawnTimer: 0,
        });
        spawnIdx++;
      }

      for (let i = 0; i < seekerCount; i++) {
        const angle = Math.PI / 3 + (spawnIdx * Math.PI) / 1.9;
        const speed = baseSpeed * 0.96;
        this.enemies.push({
          x: 7 + ((spawnIdx * 6) % (GRID_SIZE - 14)),
          z: 7 + ((spawnIdx * 5) % (GRID_SIZE - 14)),
          vx: Math.cos(angle) * speed,
          vz: Math.sin(angle) * speed,
          archetype: 'seeker',
          radius: 0.6,
          nearMissCooldown: 0,
          respawnTimer: 0,
        });
        spawnIdx++;
      }

      if (twinCount >= 2) {
        const pairBaseX = 8 + ((stageNum * 3) % (GRID_SIZE - 16));
        const pairBaseZ = 8 + ((stageNum * 5) % (GRID_SIZE - 16));
        const twinSpeed = baseSpeed * 1.3;
        const twinAngles = [Math.PI / 6, (5 * Math.PI) / 6];
        twinAngles.forEach((angle, idx) => {
          this.enemies.push({
            x: pairBaseX + (idx === 0 ? -1 : 1),
            z: pairBaseZ + (idx === 0 ? -0.5 : 0.5),
            vx: Math.cos(angle) * twinSpeed,
            vz: Math.sin(angle) * twinSpeed,
            archetype: 'twinspark',
            radius: 0.5,
            nearMissCooldown: 0,
            respawnTimer: 0,
          });
        });
      }
    }

    // Interactive Magma Vents (Stage 2+, faster 4.0s cycle on Stage 6)
    this.magmaVents = [];
    const ventCount = isMonsterLevel ? 3 : stageNum >= 2 ? Math.min(3, stageNum - 1) : 0;
    const ventCycle = isMonsterLevel ? 4.0 : VENT_CYCLE;
    const minCoord = 4;
    const span = GRID_SIZE - 9; // 4 .. GRID_SIZE - 5 inclusive
    for (let i = 0; i < ventCount; i++) {
      let vx = minCoord + ((i * 7 + stageNum * 3) % (span + 1));
      let vz = minCoord + ((i * 5 + stageNum * 4) % (span + 1));
      for (let attempt = 0; attempt < 30; attempt++) {
        const cx = minCoord + Math.floor(Math.random() * (span + 1));
        const cz = minCoord + Math.floor(Math.random() * (span + 1));
        const tooClose = this.magmaVents.some(
          (v) => (v.x - cx) * (v.x - cx) + (v.z - cz) * (v.z - cz) < 16
        );
        if (!tooClose) {
          vx = cx;
          vz = cz;
          break;
        }
      }
      this.magmaVents.push({
        x: vx,
        z: vz,
        timer: i * 1.4,
        cycle: ventCycle,
      });
    }

    // Interactive Chrono Time Zones (+5s & +150 PTS)
    this.chronoZones = [];
    const chronoCount = roster.chronoCount;
    for (let i = 0; i < chronoCount; i++) {
      let zx = minCoord + ((i * 9 + stageNum * 2 + 3) % (span + 1));
      let zz = minCoord + ((i * 6 + stageNum * 5 + 4) % (span + 1));
      for (let attempt = 0; attempt < 40; attempt++) {
        const cx = minCoord + Math.floor(Math.random() * (span + 1));
        const cz = minCoord + Math.floor(Math.random() * (span + 1));
        const nearVent = this.magmaVents.some(
          (v) => (v.x - cx) * (v.x - cx) + (v.z - cz) * (v.z - cz) < 9
        );
        const nearZone = this.chronoZones.some(
          (z) => (z.x - cx) * (z.x - cx) + (z.z - cz) * (z.z - cz) < 16
        );
        if (!nearVent && !nearZone) {
          zx = cx;
          zz = cz;
          break;
        }
      }
      this.chronoZones.push({
        x: zx,
        z: zz,
        active: true,
        respawnTimer: 0,
      });
    }

    this.powerUp = {
      x: 14,
      z: 14,
      active: false,
      spawnTimer: stageNum >= 5 ? 2.2 : 3.5,
      type: 'flash_freeze',
    };
    this.recalcFrozenPercent();
  }

  resetPlayerToBorder() {
    this.player = {
      x: Math.floor(GRID_SIZE / 2),
      z: GRID_SIZE - 1,
      dx: 0,
      dz: 0,
    };
    this.inputQueue = [];
    // A respawn / new stage starts standing still; the player has to press a direction again.
    this.heldDirections = [];
    this.facing = { dx: 0, dz: -1 };
    this.dashLaunch = false;
    this.graceTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
  }

  triggerDash(callbacks = {}) {
    if (this.state !== 'PLAYING') return false;
    if (this.dashTimer > 0 || this.dashCooldown > 0) return false;

    const moving = this.player.dx !== 0 || this.player.dz !== 0;
    const hasFacing = this.facing.dx !== 0 || this.facing.dz !== 0;
    if (!moving && !hasFacing) return false;

    this.dashTimer = DASH_DURATION;
    this.dashCooldown = DASH_COOLDOWN;
    // Standing still with nothing held: the dash launches the fox forward along its last facing.
    // If a direction is held (or the fox is already moving) the dash simply boosts that movement.
    this.dashLaunch = !moving && this.heldDirections.length === 0;
    callbacks.onDashStart?.();
    return true;
  }

  // Receives the full ordered list of held directions from the input layer (oldest -> newest).
  // The instant it becomes empty the fox halts on its current tile; the frost trail already laid
  // down is left untouched.
  setHeldDirections(list) {
    const next = [];
    if (Array.isArray(list)) {
      for (const d of list) {
        if (d && Number.isFinite(d.dx) && Number.isFinite(d.dz) && (d.dx !== 0 || d.dz !== 0)) {
          next.push({ dx: Math.sign(d.dx), dz: Math.sign(d.dz) });
        }
      }
    }
    this.heldDirections = next;
    if (next.length === 0) {
      this.player.dx = 0;
      this.player.dz = 0;
      this.inputQueue = [];
      this.dashLaunch = false;
    } else if (this.inputQueue.length > 0) {
      // Drop queued turns for keys that have since been released.
      this.inputQueue = this.inputQueue.filter((q) =>
        next.some((d) => d.dx === q.dx && d.dz === q.dz)
      );
    }
  }

  // A 180-degree turn is refused while the fox is standing on its own frost trail, because it
  // would step straight back onto that trail. On safe ice (or open water at the trail start) a
  // U-turn is allowed so manual control feels natural.
  isBlockedReversal(dx, dz) {
    const f = this.facing;
    if (!f || (f.dx === 0 && f.dz === 0)) return false;
    const reverses = (f.dx !== 0 && dx === -f.dx) || (f.dz !== 0 && dz === -f.dz);
    if (!reverses) return false;
    return this.grid[this.player.z]?.[this.player.x] === TILE_TRAIL;
  }

  // Newest held direction that is allowed right now, or null (fox stays put).
  resolveHeldDirection() {
    for (let i = this.heldDirections.length - 1; i >= 0; i--) {
      const d = this.heldDirections[i];
      if (!this.isBlockedReversal(d.dx, d.dz)) return d;
    }
    return null;
  }

  dashLaunchActive() {
    return this.dashLaunch && this.dashTimer > 0 && this.heldDirections.length === 0;
  }

  enqueueDirection(dx, dz) {
    const tail = this.inputQueue.length > 0 ? this.inputQueue[this.inputQueue.length - 1] : null;
    const last = tail || { dx: this.player.dx, dz: this.player.dz };

    if (last.dx === dx && last.dz === dz) return;
    if (tail) {
      // Never queue a straight reversal of a turn that is already waiting.
      if (tail.dx !== 0 && dx === -tail.dx) return;
      if (tail.dz !== 0 && dz === -tail.dz) return;
    } else if (this.isBlockedReversal(dx, dz)) {
      return;
    }

    if (this.inputQueue.length < 2) {
      this.inputQueue.push({ dx, dz });
    }
  }

  spawnPowerUp() {
    const waterCells = [];
    for (let z = 3; z < GRID_SIZE - 3; z++) {
      for (let x = 3; x < GRID_SIZE - 3; x++) {
        if (this.grid[z][x] === TILE_WATER) {
          waterCells.push({ x, z });
        }
      }
    }
    if (waterCells.length === 0) return;
    const pick = waterCells[Math.floor(Math.random() * waterCells.length)];
    this.orbSpawnCount += 1;
    const type =
      this.stage >= 2 && this.orbSpawnCount % 2 === 1
        ? 'frost_fang'
        : 'flash_freeze';
    this.powerUp = { x: pick.x, z: pick.z, active: true, spawnTimer: 0, type };
  }

  respawnBanishedEnemy(enemy) {
    const farCells = [];
    const anyCells = [];
    for (let z = 1; z < GRID_SIZE - 1; z++) {
      for (let x = 1; x < GRID_SIZE - 1; x++) {
        if (this.grid[z][x] === TILE_WATER) {
          const dx = x - this.player.x;
          const dz = z - this.player.z;
          const cell = { x, z };
          anyCells.push(cell);
          if (dx * dx + dz * dz >= 25) {
            farCells.push(cell);
          }
        }
      }
    }
    const pool = farCells.length > 0 ? farCells : anyCells;
    if (pool.length > 0) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      enemy.x = pick.x;
      enemy.z = pick.z;
    }
    enemy.nearMissCooldown = 0;
  }

  awardExtraLife(callbacks = {}, sourceLabel = '') {
    if (this.lives < MAX_LIVES) {
      this.lives += 1;
      callbacks.onExtraLife?.({ lives: this.lives, source: sourceLabel });
    } else {
      this.score += 300;
      this.saveBest();
      callbacks.onFullLifeBonus?.({ bonus: 300, source: sourceLabel });
    }
  }

  checkScoreMilestone(callbacks = {}) {
    while (this.score >= this.nextLifeScoreMilestone) {
      this.nextLifeScoreMilestone += EXTRA_LIFE_MILESTONE;
      this.awardExtraLife(callbacks, '5,000 PTS');
    }
  }

  banishEnemy(enemy, callbacks) {
    const sx = enemy.x;
    const sz = enemy.z;
    const isBehemoth = enemy.archetype === 'behemoth';
    const points = isBehemoth ? 500 : 250;
    enemy.respawnTimer = ENEMY_BANISH_DURATION;
    enemy.nearMissCooldown = 0;
    this.score += points;
    this.saveBest();
    callbacks.onEnemyShattered?.({ x: sx, z: sz, points, isBehemoth });
    this.checkScoreMilestone(callbacks);
  }

  checkSuperFoxSmash(callbacks) {
    if (this.superFoxTimer <= 0) return;
    for (const enemy of this.enemies) {
      if (enemy.respawnTimer > 0) continue;
      const smashDist = Math.max(SUPER_SMASH_DIST, enemy.radius || 0);
      const dx = enemy.x - this.player.x;
      const dz = enemy.z - this.player.z;
      if (dx * dx + dz * dz <= smashDist * smashDist) {
        this.banishEnemy(enemy, callbacks);
      }
    }
  }

  activateChronoZone(zone, callbacks) {
    const zx = zone.x;
    const zz = zone.z;
    zone.active = false;
    zone.respawnTimer = CHRONO_RESPAWN_DURATION;
    this.stageTimer = Math.min(MAX_STAGE_TIMER, this.stageTimer + CHRONO_BONUS_SECONDS);
    this.score += CHRONO_BONUS_POINTS;
    this.saveBest();
    callbacks.onChronoZone?.({ x: zx, z: zz, bonusSeconds: CHRONO_BONUS_SECONDS });
    this.checkScoreMilestone(callbacks);
  }

  checkChronoZones(callbacks) {
    for (const zone of this.chronoZones) {
      if (!zone.active) continue;
      const steppedOn = zone.x === this.player.x && zone.z === this.player.z;
      const frozenOver = this.inBounds(zone.x, zone.z) && this.grid[zone.z][zone.x] === TILE_ICE;
      if (steppedOn || frozenOver) {
        this.activateChronoZone(zone, callbacks);
      }
    }
  }

  respawnChronoZone(zone) {
    const preferred = [];
    const fallback = [];
    for (let z = 3; z < GRID_SIZE - 3; z++) {
      for (let x = 3; x < GRID_SIZE - 3; x++) {
        if (this.grid[z][x] !== TILE_WATER) continue;
        fallback.push({ x, z });
        const nearVent = this.magmaVents.some(
          (v) => (v.x - x) * (v.x - x) + (v.z - z) * (v.z - z) < 9
        );
        const nearZone = this.chronoZones.some(
          (other) =>
            other !== zone &&
            other.active &&
            (other.x - x) * (other.x - x) + (other.z - z) * (other.z - z) < 16
        );
        if (!nearVent && !nearZone) {
          preferred.push({ x, z });
        }
      }
    }
    const pool = preferred.length > 0 ? preferred : fallback;
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    zone.x = pick.x;
    zone.z = pick.z;
    zone.active = true;
    zone.respawnTimer = 0;
  }

  relocateTrappedEnemies() {
    for (const enemy of this.enemies) {
      if (enemy.respawnTimer > 0) continue;
      const ex = Math.round(enemy.x);
      const ez = Math.round(enemy.z);
      if (this.inBounds(ex, ez) && this.grid[ez][ex] === TILE_WATER) {
        continue;
      }

      let bestCell = null;
      let bestDistSq = Infinity;
      for (let z = 1; z < GRID_SIZE - 1; z++) {
        for (let x = 1; x < GRID_SIZE - 1; x++) {
          if (this.grid[z][x] === TILE_WATER) {
            const dx = x - enemy.x;
            const dz = z - enemy.z;
            const dSq = dx * dx + dz * dz;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestCell = { x, z };
            }
          }
        }
      }

      if (bestCell) {
        enemy.x = bestCell.x;
        enemy.z = bestCell.z;
      }
    }
  }

  update(dt, callbacks = {}) {
    if (this.state === 'POWER_UP') {
      this.powerUpCutsceneTimer = Math.max(0, this.powerUpCutsceneTimer - dt);
      if (this.powerUpCutsceneTimer <= 0) {
        this.state = 'PLAYING';
        this.graceTimer = 0.4;
        callbacks.onPowerUpResume?.();
      }
      return;
    }

    if (this.state === 'STAGE_CLEAR') {
      this.stageClearTimer = Math.max(0, this.stageClearTimer - dt);
      if (this.stageClearTimer <= 0) {
        const nextStage = Math.min(MAX_STAGE, this.stage + 1);
        this.initStage(nextStage);
        this.state = 'PLAYING';
        callbacks.onNextStageStart?.(this.stage);
      }
      return;
    }

    if (this.state !== 'PLAYING') return;

    // 1. Stage Countdown, Border Grace, Dash, Super Fox & Chain Timers
    this.stageTimer = Math.max(0, this.stageTimer - dt);
    if (this.graceTimer > 0) this.graceTimer = Math.max(0, this.graceTimer - dt);
    if (this.superFoxTimer > 0) this.superFoxTimer = Math.max(0, this.superFoxTimer - dt);
    if (this.chainTimer > 0) {
      this.chainTimer = Math.max(0, this.chainTimer - dt);
      if (this.chainTimer === 0) {
        this.chainCombo = 1;
      }
    }
    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      if (this.dashTimer === 0) this.dashLaunch = false;
    } else if (this.dashCooldown > 0) {
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    }

    if (this.stageTimer <= 0) {
      this.stageTimer = Math.min(45, this.stageDuration);
      this.handleTrailHit(callbacks, 'TIME UP!');
      return;
    }

    // 1b. Magma Vents (Stage 2+)
    if (this.magmaVents.length > 0 && !this.godMode) {
      const ventDirs = [
        [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1],
        [1, 1], [-1, 1], [1, -1], [-1, -1],
      ];
      for (const vent of this.magmaVents) {
        vent.timer += dt;
        if (vent.timer >= vent.cycle) {
          vent.timer = 0;
          let thawed = false;
          for (const [dx, dz] of ventDirs) {
            const nx = vent.x + dx;
            const nz = vent.z + dz;
            if (
              nx >= 1 &&
              nx <= GRID_SIZE - 2 &&
              nz >= 1 &&
              nz <= GRID_SIZE - 2 &&
              !(nx === this.player.x && nz === this.player.z) &&
              this.grid[nz][nx] === TILE_ICE
            ) {
              this.grid[nz][nx] = TILE_WATER;
              thawed = true;
              break;
            }
          }
          if (thawed) {
            this.recalcFrozenPercent();
          }
          callbacks.onVentErupt?.({ x: vent.x, z: vent.z, thawed });
        }
      }
    }

    // 2. Power-up & Chrono Time Zone Spawners
    if (!this.powerUp.active) {
      this.powerUp.spawnTimer -= dt;
      if (this.powerUp.spawnTimer <= 0) {
        this.spawnPowerUp();
      }
    }

    for (const zone of this.chronoZones) {
      if (!zone.active) {
        zone.respawnTimer = Math.max(0, zone.respawnTimer - dt);
        if (zone.respawnTimer <= 0) {
          this.respawnChronoZone(zone);
        }
      }
    }

    // 3. Fire-Sprite Movement, Collision & Close Call Near-Miss Detection
    const trailCoords = [];
    for (let z = 1; z < GRID_SIZE - 1; z++) {
      const row = this.grid[z];
      for (let x = 1; x < GRID_SIZE - 1; x++) {
        if (row[x] === TILE_TRAIL) {
          trailCoords.push(x, z);
        }
      }
    }
    const nearMissDistSq = NEAR_MISS_DIST * NEAR_MISS_DIST;
    const smashDistSq = SUPER_SMASH_DIST * SUPER_SMASH_DIST;
    const foxExposed = this.grid[this.player.z][this.player.x] !== TILE_ICE;

    for (const enemy of this.enemies) {
      if (enemy.respawnTimer > 0) {
        enemy.respawnTimer = Math.max(0, enemy.respawnTimer - dt);
        if (enemy.respawnTimer <= 0) {
          this.respawnBanishedEnemy(enemy);
        }
        continue;
      }

      if (enemy.nearMissCooldown > 0) {
        enemy.nearMissCooldown = Math.max(0, enemy.nearMissCooldown - dt);
      }

      // Seeker & Behemoth archetypes curve gently toward the nearest active trail tile while keeping constant speed
      if ((enemy.archetype === 'seeker' || enemy.archetype === 'behemoth') && trailCoords.length > 0) {
        let nearX = trailCoords[0];
        let nearZ = trailCoords[1];
        let bestDistSq = Infinity;
        for (let i = 0; i < trailCoords.length; i += 2) {
          const dxT = trailCoords[i] - enemy.x;
          const dzT = trailCoords[i + 1] - enemy.z;
          const dSq = dxT * dxT + dzT * dzT;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            nearX = trailCoords[i];
            nearZ = trailCoords[i + 1];
          }
        }
        const speed = Math.hypot(enemy.vx, enemy.vz);
        if (speed > 0.001) {
          const currAngle = Math.atan2(enemy.vz, enemy.vx);
          const targetAngle = Math.atan2(nearZ - enemy.z, nearX - enemy.x);
          const diff = Math.atan2(
            Math.sin(targetAngle - currAngle),
            Math.cos(targetAngle - currAngle)
          );
          const maxTurn = SEEKER_TURN_RATE * dt;
          const nextAngle = currAngle + Math.max(-maxTurn, Math.min(maxTurn, diff));
          enemy.vx = Math.cos(nextAngle) * speed;
          enemy.vz = Math.sin(nextAngle) * speed;
        }
      }

      const nextX = enemy.x + enemy.vx * dt;
      const nextZ = enemy.z + enemy.vz * dt;

      const gxCurr = Math.round(enemy.x);
      const gzCurr = Math.round(enemy.z);
      const gxNext = Math.round(nextX);
      const gzNext = Math.round(nextZ);

      if (this.isSolidIce(gxNext, gzCurr)) {
        enemy.vx = -enemy.vx;
      } else {
        enemy.x = nextX;
      }

      if (this.isSolidIce(gxCurr, gzNext)) {
        enemy.vz = -enemy.vz;
      } else {
        enemy.z = nextZ;
      }

      const ex = Math.round(enemy.x);
      const ez = Math.round(enemy.z);
      if (!this.inBounds(ex, ez)) continue;

      const isBehemoth = enemy.archetype === 'behemoth';
      let hitTrail = this.grid[ez][ex] === TILE_TRAIL;
      const dxFox = enemy.x - this.player.x;
      const dzFox = enemy.z - this.player.z;
      const distFoxSq = dxFox * dxFox + dzFox * dzFox;
      const smashDist = Math.max(SUPER_SMASH_DIST, enemy.radius || 0);
      const inSmashRange = distFoxSq <= smashDist * smashDist;
      let hitExposedFox =
        ex === this.player.x &&
        ez === this.player.z &&
        this.grid[ez][ex] !== TILE_ICE;

      // Oversized Magma Behemoth threatens adjacent trail/exposed fox within its larger body radius
      if (isBehemoth) {
        const hitRadSq = 1.05 * 1.05;
        if (!hitExposedFox && foxExposed && distFoxSq <= hitRadSq) {
          hitExposedFox = true;
        }
        if (!hitTrail && trailCoords.length > 0) {
          for (let i = 0; i < trailCoords.length; i += 2) {
            const dxT = enemy.x - trailCoords[i];
            const dzT = enemy.z - trailCoords[i + 1];
            if (dxT * dxT + dzT * dzT <= hitRadSq) {
              hitTrail = true;
              break;
            }
          }
        }
      }

      if (this.superFoxTimer > 0 && (inSmashRange || hitExposedFox)) {
        this.banishEnemy(enemy, callbacks);
        continue;
      }

      if (hitTrail || hitExposedFox) {
        if (this.superFoxTimer > 0 || this.graceTimer > 0 || this.godMode) {
          enemy.vx = -enemy.vx;
          enemy.vz = -enemy.vz;
        } else {
          this.handleTrailHit(callbacks, 'TRAIL SHATTERED!');
          return;
        }
      } else if (trailCoords.length > 0 && enemy.nearMissCooldown <= 0) {
        let closeCall = false;
        if (foxExposed) {
          const dxF = enemy.x - this.player.x;
          const dzF = enemy.z - this.player.z;
          if (dxF * dxF + dzF * dzF <= nearMissDistSq) {
            closeCall = true;
          }
        }
        if (!closeCall) {
          for (let i = 0; i < trailCoords.length; i += 2) {
            const dxT = enemy.x - trailCoords[i];
            const dzT = enemy.z - trailCoords[i + 1];
            if (dxT * dxT + dzT * dzT <= nearMissDistSq) {
              closeCall = true;
              break;
            }
          }
        }
        if (closeCall) {
          enemy.nearMissCooldown = NEAR_MISS_COOLDOWN;
          this.score += 100;
          this.saveBest();
          callbacks.onNearMiss?.({ x: enemy.x, z: enemy.z });
          this.checkScoreMilestone(callbacks);
        }
      }
    }

    // 4. Discrete Grid Step
    const isDashing = this.dashTimer > 0;
    const effectiveInterval = isDashing ? this.moveInterval / 1.75 : this.moveInterval;
    this.moveTimer += dt;

    // Manual control: the fox only advances while a direction is held (or a standstill dash is
    // carrying it forward). Otherwise the step timer stays primed - capped at one interval - so
    // the next press steps immediately without letting rapid taps outrun the normal speed.
    const wantsToMove =
      this.inputQueue.length > 0 || this.heldDirections.length > 0 || this.dashLaunchActive();
    if (!wantsToMove) {
      this.player.dx = 0;
      this.player.dz = 0;
      this.moveTimer = Math.min(this.moveTimer, effectiveInterval);
      return;
    }

    if (this.moveTimer < effectiveInterval) return;
    this.moveTimer -= effectiveInterval;

    // Pre-turn queue first (smooth cornering), then the newest allowed held direction, then a
    // standstill dash along the last facing.
    let dir = this.inputQueue.length > 0 ? this.inputQueue.shift() : this.resolveHeldDirection();
    if (!dir && this.dashLaunchActive()) dir = this.facing;
    if (!dir) {
      this.player.dx = 0;
      this.player.dz = 0;
      return;
    }
    this.player.dx = dir.dx;
    this.player.dz = dir.dz;
    this.facing = { dx: dir.dx, dz: dir.dz };

    const nx = Math.max(0, Math.min(GRID_SIZE - 1, this.player.x + this.player.dx));
    const nz = Math.max(0, Math.min(GRID_SIZE - 1, this.player.z + this.player.dz));

    if (nx === this.player.x && nz === this.player.z) {
      this.player.dx = 0;
      this.player.dz = 0;
      return;
    }

    const prevTile = this.grid[this.player.z][this.player.x];
    const targetTile = this.grid[nz][nx];

    if (targetTile === TILE_TRAIL && !this.godMode) {
      this.handleTrailHit(callbacks, 'CROSSED OWN TRAIL!');
      return;
    }

    this.player.x = nx;
    this.player.z = nz;

    callbacks.onFoxStep?.({
      surface: isSnowBorderTile(nx, nz) ? 'snow' : 'ice',
      x: nx,
      z: nz,
    });

    if (prevTile === TILE_ICE && targetTile === TILE_WATER) {
      this.graceTimer = Math.max(this.graceTimer, 0.5);
    }

    if (targetTile === TILE_WATER) {
      this.grid[nz][nx] = TILE_TRAIL;
      callbacks.onStepTrail?.();
    }

    if (isDashing) {
      callbacks.onDashStep?.();
    }

    if (this.superFoxTimer > 0) {
      callbacks.onSuperStep?.();
      this.checkSuperFoxSmash(callbacks);
    }

    // Check Chrono Time Zone step-on pickup
    this.checkChronoZones(callbacks);

    // Check Power-Up Orb pickup (Flash Freeze or Frost Fang)
    if (
      this.powerUp.active &&
      this.player.x === this.powerUp.x &&
      this.player.z === this.powerUp.z
    ) {
      if (this.powerUp.type === 'frost_fang') {
        this.triggerFrostFang(nx, nz, callbacks);
      } else {
        this.triggerFlashFreeze(nx, nz, callbacks);
      }
      return;
    }

    // Returned to safe ice after drawing a trail
    if (targetTile === TILE_ICE && prevTile === TILE_TRAIL) {
      this.player.dx = 0;
      this.player.dz = 0;
      this.inputQueue = [];
      const captured = this.captureTerritory();
      callbacks.onCapture?.(captured);
      this.checkChronoZones(callbacks);
      this.checkScoreMilestone(callbacks);
      this.checkStageClear(callbacks);
    }
  }

  triggerFlashFreeze(cx, cz, callbacks) {
    this.powerUp.active = false;
    this.powerUp.spawnTimer = this.stage === 5 ? 6.5 : this.stage === 6 ? 7.5 : 10;

    let blastFrozen = 0;
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = cx + dx;
        const tz = cz + dz;
        if (this.inBounds(tx, tz) && this.grid[tz][tx] === TILE_WATER) {
          this.grid[tz][tx] = TILE_ICE;
          blastFrozen++;
        }
      }
    }

    // Push any Fire-Sprite caught inside the 5x5 blast out to the nearest open water
    this.relocateTrappedEnemies();

    this.player.dx = 0;
    this.player.dz = 0;
    this.inputQueue = [];
    const loopResult = this.captureTerritory();

    this.score += 150 + blastFrozen * 10;
    this.saveBest();
    this.recalcFrozenPercent();

    callbacks.onFlashFreeze?.({
      totalCaptured: blastFrozen + loopResult.totalCaptured,
      cx,
      cz,
    });
    this.checkChronoZones(callbacks);
    this.checkScoreMilestone(callbacks);
    this.checkStageClear(callbacks);
  }

  triggerFrostFang(cx, cz, callbacks) {
    this.powerUp.active = false;
    this.powerUp.spawnTimer = this.stage === 5 ? 6.5 : this.stage === 6 ? 7.5 : 11;

    this.player.dx = 0;
    this.player.dz = 0;
    this.inputQueue = [];
    this.captureTerritory();

    this.score += 100;
    this.saveBest();
    this.recalcFrozenPercent();
    this.checkChronoZones(callbacks);
    this.checkScoreMilestone(callbacks);

    if (this.frozenPercent >= this.targetPercent) {
      this.checkStageClear(callbacks);
      return;
    }

    this.superFoxTimer = SUPER_FOX_DURATION;
    this.state = 'POWER_UP';
    this.powerUpCutsceneTimer = POWER_UP_CUTSCENE_DURATION;
    callbacks.onPowerUpTransform?.({ x: cx, z: cz });
  }

  checkStageClear(callbacks) {
    if (this.state === 'PLAYING' && this.frozenPercent >= this.targetPercent) {
      const timeBonus = Math.ceil(this.stageTimer) * 5;
      const clearBonus = this.stage === MAX_STAGE ? 5000 : 500 * this.stage;
      const rank =
        this.frozenPercent >= 88
          ? 'FROST MASTER!'
          : this.frozenPercent >= 84
            ? 'ARCTIC ACE!'
            : 'STAGE CLEARED!';
      const starsEarned =
        this.stageLivesLost === 0 && this.frozenPercent >= 85
          ? 3
          : this.stageLivesLost <= 1
            ? 2
            : 1;
      this.stageStars[this.stage] = Math.max(this.stageStars[this.stage] || 0, starsEarned);

      this.score += clearBonus + timeBonus;
      const isNewBest = this.score > this.runStartBestScore;
      this.saveBest();
      this.player.dx = 0;
      this.player.dz = 0;
      this.inputQueue = [];

      // Stage 06 (MAX_STAGE) conquered -> Final Ultimate Win Screen
      if (this.stage === MAX_STAGE) {
        const totalStars = [1, 2, 3, 4, 5, 6].reduce(
          (sum, s) => sum + (this.stageStars[s] || 0),
          0
        );
        this.state = 'CAMPAIGN_VICTORY';
        this.stageClearTimer = 0;
        callbacks.onCampaignVictory?.({
          conqueredMonster: true,
          score: this.score,
          bestScore: this.bestScore,
          isNewBest,
          lives: this.lives,
          clearBonus,
          totalStars,
          maxStars: 18,
          starsEarned,
          stageStars: { ...this.stageStars },
          timeBonus,
          frozenPercent: this.frozenPercent,
          stageTitle: getStageTitle(this.stage),
        });
        return;
      }

      // Stage 05 -> Conditional Stage 06 Monster Level Unlock Gate
      if (this.stage === 5) {
        const stagePoints = this.score - this.stageStartScore;
        const unlocked =
          this.lives >= MONSTER_UNLOCK_LIVES &&
          (this.score >= MONSTER_UNLOCK_TOTAL_SCORE ||
            stagePoints >= MONSTER_UNLOCK_STAGE_SCORE);

        if (!unlocked) {
          const totalStars = [1, 2, 3, 4, 5].reduce(
            (sum, s) => sum + (this.stageStars[s] || 0),
            0
          );
          this.state = 'CAMPAIGN_VICTORY';
          this.stageClearTimer = 0;
          callbacks.onCampaignVictory?.({
            conqueredMonster: false,
            score: this.score,
            bestScore: this.bestScore,
            stagePoints,
            lives: this.lives,
            totalStars,
            maxStars: 15,
            starsEarned,
            stageStars: { ...this.stageStars },
            timeBonus,
            frozenPercent: this.frozenPercent,
            stageTitle: getStageTitle(this.stage),
          });
          return;
        }

        this.monsterUnlocked = true;
      }

      this.state = 'STAGE_CLEAR';
      this.stageClearTimer = STAGE_CLEAR_DURATION;
      if (starsEarned === 3) {
        this.awardExtraLife(callbacks, '3-STAR CLEAR');
      }
      this.checkScoreMilestone(callbacks);
      callbacks.onStageClear?.({
        clearedStage: this.stage,
        nextStage: this.stage + 1,
        timeBonus,
        frozenPercent: this.frozenPercent,
        rank,
        starsEarned,
        stageTitle: getStageTitle(this.stage),
        nextStageTitle: getStageTitle(this.stage + 1),
        monsterUnlocked: this.stage === 5 && this.monsterUnlocked,
      });
    }
  }

  forceClearStage(callbacks) {
    this.state = 'PLAYING';
    this.frozenPercent = Math.max(this.frozenPercent, this.targetPercent);
    if (this.stage === 5) {
      this.lives = Math.max(this.lives, MONSTER_UNLOCK_LIVES);
      this.score = Math.max(this.score, MONSTER_UNLOCK_TOTAL_SCORE);
    }
    this.checkStageClear(callbacks);
  }

  triggerAdminGrandVictory(callbacks, { instantReveal = false } = {}) {
    this.stage = MAX_STAGE;
    this.score = 168450;
    this.lives = MAX_LIVES;
    this.stageStars = { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3 };
    this.state = 'CAMPAIGN_VICTORY';
    this.stageClearTimer = 0;
    this.player.dx = 0;
    this.player.dz = 0;
    this.inputQueue = [];
    this.saveBest();
    callbacks.onCampaignVictory?.({
      conqueredMonster: true,
      instantReveal,
      score: this.score,
      bestScore: Math.max(this.bestScore, this.score),
      isNewBest: true,
      lives: this.lives,
      clearBonus: 5000,
      totalStars: 18,
      maxStars: 18,
      starsEarned: 3,
      stageStars: { ...this.stageStars },
      timeBonus: 225,
      frozenPercent: 92,
      stageTitle: getStageTitle(MAX_STAGE),
    });
  }

  captureTerritory() {
    let trailCount = 0;
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (this.grid[z][x] === TILE_TRAIL) {
          this.grid[z][x] = TILE_ICE;
          trailCount++;
        }
      }
    }

    const reachable = Array.from({ length: GRID_SIZE }, () =>
      Array(GRID_SIZE).fill(false)
    );
    const queue = [];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    const activeEnemies = this.enemies.filter((e) => e.respawnTimer <= 0);
    if (activeEnemies.length > 0) {
      for (const e of activeEnemies) {
        const ex = Math.max(1, Math.min(GRID_SIZE - 2, Math.round(e.x)));
        const ez = Math.max(1, Math.min(GRID_SIZE - 2, Math.round(e.z)));
        if (this.grid[ez][ex] === TILE_WATER && !reachable[ez][ex]) {
          reachable[ez][ex] = true;
          queue.push([ex, ez]);
        } else {
          for (const [dx, dz] of dirs) {
            const nx = ex + dx;
            const nz = ez + dz;
            if (this.inBounds(nx, nz) && this.grid[nz][nx] === TILE_WATER && !reachable[nz][nx]) {
              reachable[nz][nx] = true;
              queue.push([nx, nz]);
            }
          }
        }
      }
    } else {
      // All sprites banished: seed open water from the cell farthest from the fox
      let farCell = null;
      let farDistSq = -1;
      for (let z = 1; z < GRID_SIZE - 1; z++) {
        for (let x = 1; x < GRID_SIZE - 1; x++) {
          if (this.grid[z][x] === TILE_WATER) {
            const dx = x - this.player.x;
            const dz = z - this.player.z;
            const dSq = dx * dx + dz * dz;
            if (dSq > farDistSq) {
              farDistSq = dSq;
              farCell = [x, z];
            }
          }
        }
      }
      if (farCell) {
        reachable[farCell[1]][farCell[0]] = true;
        queue.push(farCell);
      }
    }

    while (queue.length > 0) {
      const [cx, cz] = queue.shift();
      for (const [dx, dz] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (
          this.inBounds(nx, nz) &&
          !reachable[nz][nx] &&
          this.grid[nz][nx] === TILE_WATER
        ) {
          reachable[nz][nx] = true;
          queue.push([nx, nz]);
        }
      }
    }

    let enclosedCount = 0;
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (this.grid[z][x] === TILE_WATER && !reachable[z][x]) {
          this.grid[z][x] = TILE_ICE;
          enclosedCount++;
        }
      }
    }

    this.relocateTrappedEnemies();

    const totalCaptured = trailCount + enclosedCount;
    const bonusMultiplier = enclosedCount >= 25 ? 2 : 1;
    let points = 0;
    if (totalCaptured > 0) {
      this.chainCombo = this.chainTimer > 0 ? Math.min(4, this.chainCombo + 1) : 1;
      this.chainTimer = CHAIN_DECAY_DURATION;
      points = totalCaptured * 10 * bonusMultiplier * this.chainCombo;
      this.score += points;
    }
    this.saveBest();
    this.recalcFrozenPercent();
    return {
      totalCaptured,
      enclosedCount,
      bonusMultiplier,
      chainCombo: this.chainCombo,
      points,
    };
  }

  handleTrailHit(callbacks, reason = 'TRAIL SHATTERED!') {
    const hitX = this.player.x;
    const hitZ = this.player.z;

    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (this.grid[z][x] === TILE_TRAIL) {
          this.grid[z][x] = TILE_WATER;
        }
      }
    }

    this.lives -= 1;
    this.stageLivesLost += 1;
    this.chainCombo = 1;
    this.chainTimer = 0;
    this.superFoxTimer = 0;
    this.powerUpCutsceneTimer = 0;
    this.resetPlayerToBorder();
    if (this.lives > 0) {
      this.graceTimer = RESPAWN_SHIELD_DURATION;
    }
    callbacks.onHit?.(this.lives, reason, { hitX, hitZ });

    if (this.lives <= 0) {
      this.state = 'GAMEOVER';
      this.saveBest();
      callbacks.onGameOver?.();
    }
  }

  recalcFrozenPercent() {
    const innerTotal = (GRID_SIZE - 2) * (GRID_SIZE - 2);
    let frozenInner = 0;
    for (let z = 1; z < GRID_SIZE - 1; z++) {
      for (let x = 1; x < GRID_SIZE - 1; x++) {
        if (this.grid[z][x] === TILE_ICE) frozenInner++;
      }
    }
    this.frozenPercent = Math.min(100, Math.floor((frozenInner / innerTotal) * 100));
  }

  isSolidIce(x, z) {
    if (!this.inBounds(x, z)) return true;
    return this.grid[z][x] === TILE_ICE;
  }

  inBounds(x, z) {
    return x >= 0 && x < GRID_SIZE && z >= 0 && z < GRID_SIZE;
  }

  saveBest() {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      safeStorageSet('frost_trail_best', String(this.bestScore));
    }
  }
}
