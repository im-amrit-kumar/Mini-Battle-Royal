/**
 * ============================================================
 * enemy.js - Enemy  (FIXED VERSION)
 *
 * Bug fixes:
 *  [A] Health bars now billboard toward CAMERA position (not player feet)
 *  [B] update() signature now accepts cameraPos as 3rd argument
 *  [C] Initial _fireTimer = ENEMY_FIRE_RATE (no instant shot on spawn)
 *  [D] _removed flag prevents repeated scene.remove() after death
 *  [E] Dead enemies skip all logic cleanly
 * ============================================================
 */

const ENEMY_DETECT_RANGE = 40;
const ENEMY_ATTACK_RANGE = 28;
const ENEMY_SPEED        = 4.2;
const ENEMY_MAX_HP       = 100;
const ENEMY_FIRE_RATE    = 1.3; // seconds between shots
const ENEMY_BULLET_DMG   = 18;

class Enemy {
  constructor(spawnPos, scene, colliders) {
    this.scene     = scene;
    this.colliders = colliders;
    this.hp        = ENEMY_MAX_HP;
    this.alive     = true;
    this._removed  = false; // FIX [D]: track scene removal

    this.state         = 'PATROL';
    this._patrolTarget = null;
    this._patrolTimer  = 0;

    // FIX [C]: start with a full fire-rate delay so enemies don't insta-shoot
    this._fireTimer    = ENEMY_FIRE_RATE + Math.random() * 0.8;

    this._deathTimer   = 0;
    this._hitFlash     = 0;

    this.group = new THREE.Group();
    this._buildMesh();
    this.group.position.copy(spawnPos);
    this.group.position.y = 0;
    scene.add(this.group);

    this._newPatrolTarget();
  }

  // ----------------------------------------------------------
  // MESH
  // ----------------------------------------------------------
  _buildMesh() {
    const bodyColor = 0xe53935;
    const headColor = 0xf5c5a0;

    // Body
    const bodyGeo = new THREE.BoxGeometry(0.8, 1.1, 0.5);
    this._bodyMat = new THREE.MeshLambertMaterial({ color: bodyColor });
    const body    = new THREE.Mesh(bodyGeo, this._bodyMat);
    body.position.y = 0.85;
    body.castShadow = true;
    this.group.add(body);

    // Head
    const headGeo = new THREE.SphereGeometry(0.3, 8, 6);
    this._headMat = new THREE.MeshLambertMaterial({ color: headColor });
    const head    = new THREE.Mesh(headGeo, this._headMat);
    head.position.y = 1.7;
    head.castShadow = true;
    this.group.add(head);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.28, 0.75, 0.28);
    const legMat = new THREE.MeshLambertMaterial({ color: 0x3e2723 });
    [-0.22, 0.22].forEach(ox => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(ox, 0.38, 0);
      leg.castShadow = true;
      this.group.add(leg);
    });

    // Gun
    const gunGeo = new THREE.BoxGeometry(0.12, 0.12, 0.6);
    const gunMat = new THREE.MeshLambertMaterial({ color: 0x222222 });
    this._gun    = new THREE.Mesh(gunGeo, gunMat);
    this._gun.position.set(0.35, 1.1, 0.5);
    this.group.add(this._gun);

    this._createHealthBar();
  }

  _createHealthBar() {
    // Dark background strip
    const bgGeo = new THREE.PlaneGeometry(1.0, 0.1);
    const bgMat = new THREE.MeshBasicMaterial({ color: 0x220000, depthWrite: false, side: THREE.DoubleSide });
    this._hpBg  = new THREE.Mesh(bgGeo, bgMat);
    this._hpBg.position.set(0, 2.4, 0);
    this.group.add(this._hpBg);

    // Green fill strip
    const fgGeo = new THREE.PlaneGeometry(1.0, 0.1);
    this._hpMat = new THREE.MeshBasicMaterial({ color: 0x22cc22, depthWrite: false, side: THREE.DoubleSide });
    this._hpFg  = new THREE.Mesh(fgGeo, this._hpMat);
    this._hpFg.position.set(0, 2.4, 0.002);
    this.group.add(this._hpFg);
  }

  _updateHealthBar() {
    const pct = Math.max(0, this.hp / ENEMY_MAX_HP);
    this._hpFg.scale.x     = pct;
    this._hpFg.position.x  = (pct - 1) * 0.5;
    const color = pct > 0.6 ? 0x22cc22 : pct > 0.3 ? 0xffcc00 : 0xcc2222;
    this._hpMat.color.setHex(color);
  }

  // ----------------------------------------------------------
  // PATROL
  // ----------------------------------------------------------
  _newPatrolTarget() {
    const angle = Math.random() * Math.PI * 2;
    const dist  = 8 + Math.random() * 20;
    this._patrolTarget = new THREE.Vector3(
      Math.max(-88, Math.min(88, this.group.position.x + Math.cos(angle) * dist)),
      0,
      Math.max(-88, Math.min(88, this.group.position.z + Math.sin(angle) * dist))
    );
    this._patrolTimer = 3 + Math.random() * 5;
  }

  // ----------------------------------------------------------
  // UPDATE
  // FIX [B]: accepts cameraPos as 3rd argument
  // FIX [A]: bills boards health bar toward camera
  // ----------------------------------------------------------
  update(delta, playerPos, cameraPos, callbacks) {
    // FIX [E]: dead enemy runs death timer then stops completely
    if (!this.alive) {
      if (!this._removed) {
        this._deathTimer -= delta;
        if (this._deathTimer <= 0) {
          // FIX [D]: only remove once
          this._removed = true;
          this.scene.remove(this.group);
        }
      }
      return;
    }

    // Hit flash feedback
    if (this._hitFlash > 0) {
      this._hitFlash -= delta;
      this._bodyMat.color.setHex(this._hitFlash > 0 ? 0xff9999 : 0xe53935);
    }

    // Distance to player (XZ only)
    const dx = playerPos.x - this.group.position.x;
    const dz = playerPos.z - this.group.position.z;
    const toPlayer    = new THREE.Vector3(dx, 0, dz);
    const distToPlayer = toPlayer.length();

    // State machine
    if (distToPlayer < ENEMY_ATTACK_RANGE) {
      this.state = 'ATTACK';
    } else if (distToPlayer < ENEMY_DETECT_RANGE) {
      this.state = 'CHASE';
    } else {
      this.state = 'PATROL';
    }

    switch (this.state) {
      case 'PATROL': this._doPatrol(delta);                                        break;
      case 'CHASE':  this._doChase(delta, toPlayer);                               break;
      case 'ATTACK': this._doAttack(delta, toPlayer, distToPlayer, playerPos, callbacks); break;
    }

    // FIX [A]: billboard health bars toward CAMERA position, not player
    if (cameraPos) {
      // Force world matrix update so lookAt uses current parent rotation
      this.group.updateWorldMatrix(true, false);
      this._hpBg.lookAt(cameraPos);
      this._hpFg.lookAt(cameraPos);
    }
  }

  _doPatrol(delta) {
    this._patrolTimer -= delta;
    if (this._patrolTimer <= 0 || !this._patrolTarget) {
      this._newPatrolTarget();
      return;
    }

    const toTarget = new THREE.Vector3().subVectors(this._patrolTarget, this.group.position);
    toTarget.y = 0;
    if (toTarget.length() < 1.5) { this._newPatrolTarget(); return; }

    toTarget.normalize();
    this._moveEnemy(toTarget, ENEMY_SPEED * 0.55, delta);
    this.group.rotation.y = Math.atan2(toTarget.x, toTarget.z);
  }

  _doChase(delta, toPlayer) {
    const dir = toPlayer.clone().normalize();
    this._moveEnemy(dir, ENEMY_SPEED, delta);
    this.group.rotation.y = Math.atan2(dir.x, dir.z);
  }

  _doAttack(delta, toPlayer, distToPlayer, playerPos, callbacks) {
    const dir = toPlayer.clone().normalize();
    this.group.rotation.y = Math.atan2(dir.x, dir.z);

    // Strafe left/right while shooting
    const side      = new THREE.Vector3(-dir.z, 0, dir.x); // perpendicular unit vector
    const sideScale = Math.sin(Date.now() * 0.0018);
    if (Math.abs(sideScale) > 0.05) {
      this._moveEnemy(side.clone().multiplyScalar(sideScale), ENEMY_SPEED * 0.35, delta);
    }

    this._fireTimer -= delta;
    if (this._fireTimer <= 0) {
      this._fireTimer = ENEMY_FIRE_RATE + Math.random() * 0.6;

      const spread   = 0.07;
      const shootDir = dir.clone();
      shootDir.x += (Math.random() - 0.5) * spread;
      shootDir.z += (Math.random() - 0.5) * spread;
      shootDir.y  = (playerPos.y + 1.1 - this.group.position.y - 1.1) / Math.max(distToPlayer, 1);
      shootDir.normalize();

      const muzzlePos = this.group.position.clone();
      muzzlePos.y += 1.1;
      muzzlePos.addScaledVector(shootDir, 0.7);

      if (callbacks.onShootPlayer)     callbacks.onShootPlayer(ENEMY_BULLET_DMG, distToPlayer);
      if (callbacks.onSpawnProjectile) callbacks.onSpawnProjectile(muzzlePos, shootDir, 'enemy');
    }
  }

  _moveEnemy(dir, speed, delta) {
    const newPos = this.group.position.clone();
    newPos.x += dir.x * speed * delta;
    newPos.z += dir.z * speed * delta;
    newPos.y  = 0;
    applyCollision(newPos, 0.55, this.colliders);
    this.group.position.copy(newPos);
  }

  // ----------------------------------------------------------
  // DAMAGE
  // ----------------------------------------------------------
  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    this._hitFlash = 0.18;
    this._updateHealthBar();
    if (this.hp <= 0) this._die();
  }

  _die() {
    this.alive       = false;
    this._deathTimer = 2.5;

    // Ragdoll-like: tip sideways, shift down
    this.group.rotation.z = Math.PI / 2;
    this.group.position.y = 0.4;

    this._hpBg.visible = false;
    this._hpFg.visible = false;

    this._bodyMat.color.setHex(0x555555);
    this._headMat.color.setHex(0x444444);
  }

  get position()   { return this.group.position; }

  get hitObjects() {
    // All mesh children EXCEPT the health bar planes
    return this.group.children.filter(c =>
      c.isMesh && c !== this._hpBg && c !== this._hpFg
    );
  }
}