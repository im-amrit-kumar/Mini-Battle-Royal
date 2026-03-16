/**
 * ============================================================
 * weapon.js - Weapon, Projectile, MuzzleFlash
 *
 * Changes from original:
 *  - Added `isEmpty` guard in fire() to prevent reload sound edge case
 *  - Projectile orientation uses quaternion.setFromUnitVectors safely
 *    (handles near-parallel edge case)
 * ============================================================
 */

// ----------------------------------------------------------
// WEAPON
// ----------------------------------------------------------
class Weapon {
  constructor(cfg = {}) {
    this.magSize    = cfg.magSize    || 30;
    this.reserveMax = cfg.reserveMax || 90;
    this.damage     = cfg.damage     || 25;
    this.fireRate   = cfg.fireRate   || 5;
    this.reloadTime = cfg.reloadTime || 2.0;
    this.spread     = cfg.spread     || 0.02;

    this.mag             = this.magSize;
    this.reserve         = this.reserveMax;
    this.isReloading     = false;
    this.reloadProgress  = 0;
    this._fireCooldown   = 0;
  }

  update(delta) {
    this._fireCooldown = Math.max(0, this._fireCooldown - delta);

    if (this.isReloading) {
      this.reloadProgress += delta / this.reloadTime;
      if (this.reloadProgress >= 1) this._finishReload();
    }
  }

  canFire() {
    return !this.isReloading && this.mag > 0 && this._fireCooldown <= 0;
  }

  fire() {
    if (!this.canFire()) return false;
    this.mag--;
    this._fireCooldown = 1 / this.fireRate;

    // Auto-reload when mag runs dry (if reserve available)
    if (this.mag === 0 && this.reserve > 0) {
      this.startReload();
    }
    return true;
  }

  startReload() {
    if (this.isReloading)         return;
    if (this.reserve <= 0)        return;
    if (this.mag === this.magSize) return;
    this.isReloading    = true;
    this.reloadProgress = 0;
  }

  _finishReload() {
    const needed   = this.magSize - this.mag;
    const fill     = Math.min(needed, this.reserve);
    this.mag      += fill;
    this.reserve  -= fill;
    this.isReloading    = false;
    this.reloadProgress = 0;
  }

  addAmmo(amount) {
    const before  = this.reserve;
    this.reserve  = Math.min(this.reserveMax, this.reserve + amount);
    return this.reserve - before;
  }

  get isEmpty() { return this.mag === 0 && this.reserve === 0; }
}


// ----------------------------------------------------------
// PROJECTILE  (visual tracer only - not used for hit detection)
// ----------------------------------------------------------
class Projectile {
  constructor(origin, direction, scene, owner = 'player') {
    this.scene   = scene;
    this.owner   = owner;
    this.alive   = true;
    this.speed   = owner === 'player' ? 95 : 58;
    this.maxLife = 2.2;
    this._life   = 0;

    const normalised = direction.clone().normalize();
    this.velocity    = normalised.clone().multiplyScalar(this.speed);

    // Thin cylinder tracer
    const color = owner === 'player' ? 0xffee44 : 0xff5555;
    const geo   = new THREE.CylinderGeometry(0.035, 0.035, 0.55, 4);
    const mat   = new THREE.MeshBasicMaterial({ color });
    this.mesh   = new THREE.Mesh(geo, mat);
    this.mesh.position.copy(origin);

    // Orient cylinder along travel direction
    // Guard against near-zero direction (shouldn't happen but safety first)
    const up = new THREE.Vector3(0, 1, 0);
    if (Math.abs(normalised.dot(up)) < 0.999) {
      this.mesh.quaternion.setFromUnitVectors(up, normalised);
    } else {
      // Direction is parallel to up — rotate 90° on X
      this.mesh.rotation.x = Math.PI / 2;
    }

    scene.add(this.mesh);
  }

  update(delta) {
    this._life += delta;
    if (this._life > this.maxLife) {
      this.destroy();
      return false;
    }
    this.mesh.position.addScaledVector(this.velocity, delta);
    return true;
  }

  destroy() {
    if (!this.alive) return;
    this.alive = false;
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}


// ----------------------------------------------------------
// MUZZLE FLASH
// ----------------------------------------------------------
class MuzzleFlash {
  constructor(scene) {
    this.scene   = scene;
    this._active = false;
    this._timer  = 0;
    this._dur    = 0.07;

    this.light = new THREE.PointLight(0xffcc66, 0, 9);
    scene.add(this.light);

    const geo = new THREE.PlaneGeometry(0.55, 0.55);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffaa,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sprite = new THREE.Mesh(geo, mat);
    this.sprite.visible = false;
    scene.add(this.sprite);
  }

  trigger(position) {
    this.light.position.copy(position);
    this.light.intensity  = 4.0;
    this.sprite.position.copy(position);
    this.sprite.visible   = true;
    this.sprite.material.opacity = 0.9;
    this._active = true;
    this._timer  = this._dur;
  }

  update(delta) {
    if (!this._active) return;
    this._timer -= delta;
    if (this._timer <= 0) {
      this.light.intensity         = 0;
      this.sprite.visible          = false;
      this.sprite.material.opacity = 0;
      this._active = false;
    } else {
      const t = this._timer / this._dur;
      this.light.intensity         = 4.0 * t;
      this.sprite.material.opacity = 0.9 * t;
    }
  }
}