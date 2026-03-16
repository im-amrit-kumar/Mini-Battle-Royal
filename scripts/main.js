/**
 * ============================================================
 * main.js - Game Orchestrator  (FIXED VERSION)
 *
 * Bug fixes applied:
 *  [1] Click overlay blocked pointer lock → added overlay click handler
 *  [2] Dry-fire sound spammed every frame → _dryFired flag + mouseup reset
 *  [3] _onPlayerDead called twice/frame  → state guard in _enemyHitsPlayer
 *  [4] Hitscan used spread direction     → raycaster uses exact camera forward
 *  [5] Camera pos passed to enemy.update → health bars billboard toward camera
 *  [6] Memory leak on restart            → scene traverse + dispose in _tearDown
 * ============================================================
 */

// ============================================================
// GLOBAL COLLISION HELPER
// ============================================================
function applyCollision(pos, radius, colliders) {
  for (const col of colliders) {
    if (col.type === 'box') {
      if (pos.x + radius > col.minX &&
          pos.x - radius < col.maxX &&
          pos.z + radius > col.minZ &&
          pos.z - radius < col.maxZ) {

        const cX = (col.minX + col.maxX) / 2;
        const cZ = (col.minZ + col.maxZ) / 2;
        const dx = pos.x - cX;
        const dz = pos.z - cZ;
        const halfW = (col.maxX - col.minX) / 2 + radius;
        const halfD = (col.maxZ - col.minZ) / 2 + radius;

        const overlapX = halfW - Math.abs(dx);
        const overlapZ = halfD - Math.abs(dz);
        if (overlapX < overlapZ) {
          pos.x += Math.sign(dx) * overlapX;
        } else {
          pos.z += Math.sign(dz) * overlapZ;
        }
      }
    } else if (col.type === 'circle') {
      const dx   = pos.x - col.x;
      const dz   = pos.z - col.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const min  = col.radius + radius;
      if (dist < min && dist > 0.001) {
        const push = (min - dist) / dist;
        pos.x += dx * push;
        pos.z += dz * push;
      }
    }
  }
}


// ============================================================
// GAME CLASS
// ============================================================
class Game {
  constructor() {
    this.renderer    = null;
    this.scene       = null;
    this.camera      = null;
    this.clock       = null;

    this.player      = null;
    this.enemies     = [];
    this.projectiles = [];
    this.colliders   = [];

    this.map         = null;
    this.lootMgr     = null;
    this.ui          = null;
    this.audio       = null;
    this.flash       = null;

    // MENU | PLAYING | WIN | LOSE
    this.state       = 'MENU';
    this.locked      = false;

    this.raycaster   = new THREE.Raycaster();

    // FIX [2]: dry-fire spam prevention
    this._dryFired   = false;

    this._ambientSource = null;

    this.ENEMY_SPAWNS = [
      new THREE.Vector3( 35, 0,  10),
      new THREE.Vector3(-30, 0,  15),
      new THREE.Vector3( 55, 0, -25),
      new THREE.Vector3(-55, 0, -20),
      new THREE.Vector3( 15, 0, -60),
      new THREE.Vector3(-20, 0,  65),
      new THREE.Vector3( 70, 0,  55),
      new THREE.Vector3(-75, 0, -60),
    ];

    this._init();
  }

  // ----------------------------------------------------------
  // THREE.JS SETUP
  // ----------------------------------------------------------
  _init() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
    document.body.appendChild(this.renderer.domElement);

    this.scene  = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 300);
    this.camera.position.set(0, 5, 10);

    // autoStart:false so getDelta returns 0 until we call clock.start()
    this.clock = new THREE.Clock(false);

    this.ui    = new UIManager();
    this.audio = new AudioManager();

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    document.getElementById('start-btn').addEventListener('click',      () => this.startGame());
    document.getElementById('victory-restart').addEventListener('click', () => this.restartGame());
    document.getElementById('defeat-restart').addEventListener('click',  () => this.restartGame());

    this._setupInput();
    this._loop();
  }

  // ----------------------------------------------------------
  // INPUT
  // ----------------------------------------------------------
  _setupInput() {
    const canvas = this.renderer.domElement;

    // FIX [1]: BOTH canvas and overlay request pointer lock
    const requestLock = () => {
      if (this.state === 'PLAYING') {
        this.audio.resume();
        canvas.requestPointerLock();
      }
    };
    canvas.addEventListener('click', requestLock);
    document.getElementById('click-overlay').addEventListener('click', requestLock);

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      const overlay = document.getElementById('click-overlay');
      // Show the "click to resume" overlay whenever lock is lost during gameplay
      if (overlay) {
        overlay.style.display = (this.state === 'PLAYING' && !this.locked) ? 'flex' : 'none';
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.locked || !this.player || this.state !== 'PLAYING') return;
      const sens = 0.0022;
      this.player.yaw   -= e.movementX * sens;
      this.player.pitch -= e.movementY * sens;
      this.player.pitch  = Math.max(-0.45, Math.min(0.45, this.player.pitch));
    });

    document.addEventListener('mousedown', (e) => {
      if (!this.player || this.state !== 'PLAYING') return;
      if (e.button === 0) {
        this.player.mouse.left = true;
        this._dryFired = false; // FIX [2]: reset on new click
      }
      if (e.button === 2) this.player.mouse.right = true;
    });

    document.addEventListener('mouseup', (e) => {
      if (!this.player) return;
      if (e.button === 0) {
        this.player.mouse.left = false;
        this._dryFired = false; // FIX [2]: reset so next click can dry-fire
      }
      if (e.button === 2) this.player.mouse.right = false;
    });

    document.addEventListener('contextmenu', e => e.preventDefault());

    document.addEventListener('keydown', (e) => {
      if (!this.player || this.state !== 'PLAYING') return;
      switch (e.code) {
        case 'KeyW': this.player.keys.w = true;  break;
        case 'KeyA': this.player.keys.a = true;  break;
        case 'KeyS': this.player.keys.s = true;  break;
        case 'KeyD': this.player.keys.d = true;  break;
        case 'KeyR': this._handleReload();        break;
        case 'Escape': document.exitPointerLock(); break;
      }
    });

    document.addEventListener('keyup', (e) => {
      if (!this.player) return;
      switch (e.code) {
        case 'KeyW': this.player.keys.w = false; break;
        case 'KeyA': this.player.keys.a = false; break;
        case 'KeyS': this.player.keys.s = false; break;
        case 'KeyD': this.player.keys.d = false; break;
      }
    });
  }

  _handleReload() {
    if (!this.player) return;
    const w = this.player.weapon;
    if (w.isReloading)           return;
    if (w.reserve <= 0)          return;
    if (w.mag === w.magSize)     return;
    const started = this.player.startReload();
    if (started) this.audio.playReload();
  }

  // ----------------------------------------------------------
  // GAME LIFECYCLE
  // ----------------------------------------------------------
  startGame() {
    document.getElementById('loading-screen').style.display = 'none';
    document.getElementById('click-overlay').style.display  = 'flex';
    this.ui.showHUD();
    this.ui.hideEndScreens();
    this._buildWorld();
    this.state = 'PLAYING';
    this.clock.start();
    this._ambientSource = this.audio.playAmbient();
    this.audio.resume();
  }

  restartGame() {
    this._tearDown();
    this.startGame();
  }

  // FIX [6]: dispose all scene objects to prevent memory leaks across restarts
  _tearDown() {
    this.scene.traverse(obj => {
      if (!obj.isMesh) return;
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        (Array.isArray(obj.material) ? obj.material : [obj.material])
          .forEach(m => m.dispose && m.dispose());
      }
    });

    while (this.scene.children.length > 0) {
      this.scene.remove(this.scene.children[0]);
    }

    if (this._ambientSource) {
      try { this._ambientSource.stop(); } catch (_) {}
      this._ambientSource = null;
    }

    this.enemies     = [];
    this.projectiles = [];
    this.colliders   = [];
    this.player      = null;
    this.flash       = null;
    this._dryFired   = false;
    this.locked      = false;
  }

  _buildWorld() {
    this.map = new MapManager(this.scene, this.colliders);
    this.map.build();

    this.flash   = new MuzzleFlash(this.scene);
    this.lootMgr = new LootManager(this.scene);
    this.lootMgr.spawnLoot();

    this.player = new Player(this.scene, this.camera, this.colliders);
    this.player.group.position.set(0, 0, 5);

    for (const spawn of this.ENEMY_SPAWNS) {
      this.enemies.push(new Enemy(spawn.clone(), this.scene, this.colliders));
    }

    this.ui.updateHealth(this.player.hp);
    this.ui.updateAmmo(this.player.weapon.mag, this.player.weapon.reserve);
    this.ui.updateEnemyCount(this._aliveEnemies().length);
  }

  // ----------------------------------------------------------
  // GAME LOOP
  // ----------------------------------------------------------
  _loop() {
    requestAnimationFrame(() => this._loop());
    const delta = Math.min(this.clock.getDelta(), 0.05);
    if (this.state === 'PLAYING') this._update(delta);
    this.renderer.render(this.scene, this.camera);
  }

  // ----------------------------------------------------------
  // UPDATE
  // ----------------------------------------------------------
  _update(delta) {
    if (!this.player) return;

    this.player.update(delta, {
      onReloadProgress: (p) => this.ui.showReloadBar(p),
      onReloadEnd:      ()  => this.ui.hideReloadBar(),
      onFootstep:       ()  => this.audio.playFootstep(),
    });

    if (this.player.mouse.left && this.locked) {
      this._tryPlayerShoot();
    }

    this.ui.setAiming(this.player.isAiming);

    // FIX [5]: pass camera.position so enemy health bars face camera
    const camPos = this.camera.position;
    for (const enemy of this.enemies) {
      enemy.update(delta, this.player.position, camPos, {
        onShootPlayer:     (dmg, dist) => this._enemyHitsPlayer(dmg, dist),
        onSpawnProjectile: (pos, dir)  => this._spawnProjectile(pos, dir, 'enemy'),
      });
    }

    this._updateProjectiles(delta);
    if (this.flash) this.flash.update(delta);

    this.lootMgr.update(delta);
    this._checkLootPickup();

    this.ui.updateHealth(this.player.hp);
    this.ui.updateAmmo(this.player.weapon.mag, this.player.weapon.reserve);

    this._checkWinLose();
  }

  // ----------------------------------------------------------
  // PLAYER SHOOTING
  // FIX [4]: hitscan uses EXACT camera forward; spread only on visual tracer
  // ----------------------------------------------------------
  _tryPlayerShoot() {
    if (!this.player || !this.player.alive) return;
    const weapon = this.player.weapon;

    // Handle empty/reloading state
    if (!weapon.canFire()) {
      // FIX [2]: dry fire fires ONCE per mouse press, never during reload
      if (!this._dryFired && !weapon.isReloading && weapon.isEmpty) {
        this.audio.playDryFire();
        this._dryFired = true;
      }
      return;
    }

    if (!weapon.fire()) return;

    // Sound + flash
    this.audio.playGunshot();
    const muzzlePos = this.player.getMuzzlePosition();
    this.flash.trigger(muzzlePos);

    // FIX [4]: EXACT camera direction for hitscan (hits where crosshair points)
    const exactDir = new THREE.Vector3();
    this.camera.getWorldDirection(exactDir);
    this.raycaster.set(this.camera.position, exactDir);

    // Collect enemy hit targets
    const targets  = [];
    const enemyMap = new Map();
    for (const enemy of this._aliveEnemies()) {
      for (const child of enemy.hitObjects) {
        targets.push(child);
        enemyMap.set(child.uuid, enemy);
      }
    }

    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      const hitEnemy = enemyMap.get(hits[0].object.uuid);
      if (hitEnemy && hitEnemy.alive) {
        hitEnemy.takeDamage(weapon.damage);
        this.audio.playHit();
        this.ui.showHitMarker();
        if (!hitEnemy.alive) this._onEnemyKilled();
      }
    }

    // Visual tracer gets spread for realism (doesn't affect hit detection)
    const tracerDir = exactDir.clone();
    tracerDir.x += (Math.random() - 0.5) * weapon.spread * 2;
    tracerDir.y += (Math.random() - 0.5) * weapon.spread;
    tracerDir.normalize();
    this._spawnProjectile(muzzlePos, tracerDir, 'player');

    // Visual recoil
    this.player.applyRecoil(0.012);
  }

  // ----------------------------------------------------------
  // ENEMY → PLAYER DAMAGE
  // FIX [3]: guard prevents double _onPlayerDead calls
  // ----------------------------------------------------------
  _enemyHitsPlayer(damage, distance) {
    if (this.state !== 'PLAYING') return;        // FIX [3]
    if (!this.player || !this.player.alive) return;

    if (Math.random() > 0.50) return; // 50% miss chance

    const falloff = Math.max(0.35, 1 - distance / 65);
    const actual  = Math.round(damage * falloff);

    this.player.takeDamage(actual);
    this.ui.showDamage();
    this.audio.playHit();

    if (!this.player.alive) this._onPlayerDead();
  }

  // ----------------------------------------------------------
  // PROJECTILES
  // ----------------------------------------------------------
  _spawnProjectile(origin, dir, owner) {
    this.projectiles.push(new Projectile(origin.clone(), dir.clone(), this.scene, owner));
  }

  _updateProjectiles(delta) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (!this.projectiles[i].update(delta)) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  // ----------------------------------------------------------
  // LOOT
  // ----------------------------------------------------------
  _checkLootPickup() {
    if (!this.player) return;
    const nearby = this.lootMgr.getNearby(this.player.position, 2.5);
    if (!nearby) return;

    if (nearby.type === 'ammo') {
      const added = this.player.weapon.addAmmo(nearby.ammoAmount);
      if (added > 0) {
        nearby.collect();
        this.ui.showPickup(`+ ${added} AMMO`);
        this.audio.playPickup();
      }
    } else if (nearby.type === 'health') {
      const before = this.player.hp;
      this.player.heal(nearby.healthAmount);
      const gained = Math.round(this.player.hp - before);
      if (gained > 0) {
        nearby.collect();
        this.ui.showPickup(`+ ${gained} HEALTH`);
        this.audio.playPickup();
      }
    }
  }

  // ----------------------------------------------------------
  // EVENTS
  // ----------------------------------------------------------
  _onEnemyKilled() {
    const remaining = this._aliveEnemies().length;
    this.ui.updateEnemyCount(remaining);
    this.ui.addKill(remaining === 0
      ? '🏆 Last enemy down!'
      : `Enemy down! [${remaining} remaining]`
    );
  }

  _onPlayerDead() {
    if (this.state !== 'PLAYING') return; // FIX [3]: idempotent guard
    this.state = 'LOSE';
    document.exitPointerLock();
    this.clock.stop();
    setTimeout(() => this.ui.showDefeat(), 900);
  }

  _checkWinLose() {
    if (this.state !== 'PLAYING') return;

    if (!this.player.alive) {
      this._onPlayerDead();
      return;
    }

    if (this._aliveEnemies().length === 0) {
      this.state = 'WIN';
      document.exitPointerLock();
      this.clock.stop();
      setTimeout(() => this.ui.showVictory(), 700);
    }
  }

  _aliveEnemies() {
    return this.enemies.filter(e => e.alive);
  }
}


// ============================================================
// BOOT
// ============================================================
window.addEventListener('DOMContentLoaded', () => {
  window.game = new Game();
});