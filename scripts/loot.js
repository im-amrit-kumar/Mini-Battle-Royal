/**
 * ============================================================
 * loot.js - LootItem & LootManager
 *
 * LootItem:    a single pickup in the world (ammo or health)
 * LootManager: spawns and manages all loot on the map
 * ============================================================
 */

// ----------------------------------------------------------
// LOOT ITEM
// ----------------------------------------------------------
class LootItem {
  /**
   * @param {THREE.Vector3} position
   * @param {'ammo'|'health'} type
   * @param {THREE.Scene}   scene
   */
  constructor(position, type, scene) {
    this.type    = type;   // 'ammo' | 'health'
    this.scene   = scene;
    this.active  = true;
    this._bob    = 0;       // for hover animation
    this._spin   = 0;

    // Values given on pickup
    this.ammoAmount   = 30;
    this.healthAmount = 40;

    const color = type === 'ammo' ? 0xffd740 : 0x44ff88;
    const geo   = new THREE.BoxGeometry(0.55, 0.55, 0.55);
    const mat   = new THREE.MeshLambertMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.4,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.copy(position);
    this.mesh.position.y = 0.5;
    this.mesh.castShadow = true;
    scene.add(this.mesh);

    // Glow ring under item
    const ringGeo = new THREE.RingGeometry(0.4, 0.55, 16);
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ring = new THREE.Mesh(ringGeo, ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.copy(position);
    this.ring.position.y = 0.05;
    scene.add(this.ring);
  }

  /** Animate the loot item every frame */
  update(delta) {
    if (!this.active) return;
    this._bob  += delta * 2.5;
    this._spin += delta * 1.8;
    // Hover up-down
    this.mesh.position.y = 0.5 + Math.sin(this._bob) * 0.15;
    // Slow rotation
    this.mesh.rotation.y = this._spin;
    // Pulse the ring opacity
    this.ring.material.opacity = 0.25 + Math.sin(this._bob) * 0.15;
  }

  /** Remove this item from the scene */
  collect() {
    if (!this.active) return;
    this.active = false;
    this.scene.remove(this.mesh);
    this.scene.remove(this.ring);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.ring.geometry.dispose();
    this.ring.material.dispose();
  }

  get position() { return this.mesh.position; }
  get worldPos() {
    // Return position including hover offset
    const p = this.mesh.position.clone();
    p.y = this.ring.position.y; // use ground-level for distance check
    return p;
  }
}


// ----------------------------------------------------------
// LOOT MANAGER
// ----------------------------------------------------------
class LootManager {
  /**
   * @param {THREE.Scene} scene
   */
  constructor(scene) {
    this.scene = scene;
    this.items = []; // all LootItem instances
  }

  /**
   * Spawn loot at predefined and random positions.
   * Called once during map setup.
   */
  spawnLoot() {
    // Predetermined spawn spots spread across the map
    const spots = [
      // Near buildings
      { x:  18, z:  10, type: 'ammo'   },
      { x:  18, z:  14, type: 'health' },
      { x: -22, z:  8,  type: 'ammo'   },
      { x: -22, z:  14, type: 'health' },
      { x:  30, z: -20, type: 'ammo'   },
      { x:  30, z: -16, type: 'health' },
      { x: -35, z: -18, type: 'ammo'   },
      { x: -35, z: -14, type: 'health' },
      // Open field
      { x:   5, z:  40, type: 'ammo'   },
      { x: -10, z: -50, type: 'health' },
      { x:  55, z:  15, type: 'ammo'   },
      { x: -55, z: -35, type: 'health' },
      { x:   0, z: -30, type: 'ammo'   },
      { x:  40, z:  50, type: 'health' },
      { x: -60, z:  40, type: 'ammo'   },
    ];

    for (const s of spots) {
      const pos = new THREE.Vector3(s.x, 0, s.z);
      this.items.push(new LootItem(pos, s.type, this.scene));
    }
  }

  /** Update all active loot items */
  update(delta) {
    for (const item of this.items) {
      if (item.active) item.update(delta);
    }
  }

  /**
   * Check if the given position is within pickup range of any loot.
   * Returns the closest LootItem within range, or null.
   * @param {THREE.Vector3} pos
   * @param {number} range
   */
  getNearby(pos, range = 2.5) {
    let closest = null;
    let closestDist = Infinity;
    for (const item of this.items) {
      if (!item.active) continue;
      // Use XZ distance (ignore Y) for pickup
      const dx = item.mesh.position.x - pos.x;
      const dz = item.mesh.position.z - pos.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < range && dist < closestDist) {
        closestDist = dist;
        closest = item;
      }
    }
    return closest;
  }
}