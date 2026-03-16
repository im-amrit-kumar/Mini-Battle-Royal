/**
 * ============================================================
 * player.js - Player  (FIXED VERSION)
 *
 * Bug fixes:
 *  [A] onReloadEnd called every frame → _wasReloading transition flag
 *  [B] applyRecoil now a public method (called from main.js after shoot)
 *  [C] Camera uses proper back-vector math (corrected sign)
 *  [D] getMuzzlePosition returns camera-forward-based position
 * ============================================================
 */

const PLAYER_SPEED  = 9.0;
const PLAYER_MAX_HP = 100;
const PLAYER_RADIUS = 0.55;

class Player {
  constructor(scene, camera, colliders) {
    this.scene     = scene;
    this.camera    = camera;
    this.colliders = colliders;

    this.hp    = PLAYER_MAX_HP;
    this.alive = true;

    this.keys  = { w: false, a: false, s: false, d: false };
    this.mouse = { left: false, right: false };
    this.yaw   = 0;
    this.pitch = 0;

    this.weapon = new Weapon({
      magSize:    30,
      reserveMax: 120,
      damage:     25,
      fireRate:   6,
      reloadTime: 2.0,
      spread:     0.018,
    });

    // FIX [A]: track previous reload state to detect transition
    this._wasReloading = false;

    // Visual recoil
    this._recoilPitch = 0;

    this.group = new THREE.Group();
    this._buildMesh();
    this.group.position.set(0, 0, 0);
    scene.add(this.group);
  }

  // ----------------------------------------------------------
  // MESH
  // ----------------------------------------------------------
  _buildMesh() {
    // Body
    const bodyGeo = new THREE.BoxGeometry(0.7, 1.0, 0.45);
    this._bodyMat = new THREE.MeshLambertMaterial({ color: 0x3a5a3a });
    const body    = new THREE.Mesh(bodyGeo, this._bodyMat);
    body.position.y = 0.85;
    body.castShadow = true;
    this.group.add(body);

    // Head
    const headGeo = new THREE.SphereGeometry(0.28, 8, 6);
    const headMat = new THREE.MeshLambertMaterial({ color: 0xd4a574 });
    const head    = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.65;
    head.castShadow = true;
    this.group.add(head);

    // Helmet
    const helmGeo = new THREE.BoxGeometry(0.6, 0.3, 0.55);
    const helmMat = new THREE.MeshLambertMaterial({ color: 0x2a3a2a });
    const helm    = new THREE.Mesh(helmGeo, helmMat);
    helm.position.y = 1.8;
    this.group.add(helm);

    // Arms/Legs
    const limbMat = new THREE.MeshLambertMaterial({ color: 0x2a3a2a });
    const legGeo  = new THREE.BoxGeometry(0.27, 0.7, 0.27);
    [-0.2, 0.2].forEach(ox => {
      const leg = new THREE.Mesh(legGeo, limbMat);
      leg.position.set(ox, 0.35, 0);
      leg.castShadow = true;
      this.group.add(leg);
    });

    // Rifle barrel
    const rifleGeo = new THREE.BoxGeometry(0.1, 0.12, 0.8);
    const rifleMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
    this._rifle    = new THREE.Mesh(rifleGeo, rifleMat);
    this._rifle.position.set(0.38, 1.0, 0.45);
    this.group.add(this._rifle);
  }

  // ----------------------------------------------------------
  // MUZZLE POSITION (world space)
  // FIX [D]: push forward along camera forward, not rifle local axis
  // ----------------------------------------------------------
  getMuzzlePosition() {
    const pos = new THREE.Vector3();
    this._rifle.getWorldPosition(pos);
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    pos.addScaledVector(dir, 0.6);
    return pos;
  }

  // ----------------------------------------------------------
  // PUBLIC: apply visual recoil (called from main.js after firing)
  // FIX [B]: extracted so main.js controls when recoil applies
  // ----------------------------------------------------------
  applyRecoil(amount) {
    this._recoilPitch += amount;
    // Clamp so we don't flip the camera
    this.pitch = Math.max(-0.45, Math.min(0.45, this.pitch - this._recoilPitch));
  }

  // ----------------------------------------------------------
  // UPDATE
  // ----------------------------------------------------------
  update(delta, callbacks) {
    if (!this.alive) return;

    this._updateWeapon(delta, callbacks);
    this._updateMovement(delta, callbacks);
    this._updateCamera();

    // Gradually recover recoil
    this._recoilPitch = Math.max(0, this._recoilPitch - delta * 5);
  }

  // ----------------------------------------------------------
  // WEAPON TICK
  // FIX [A]: only call onReloadEnd once when transitioning out of reload
  // ----------------------------------------------------------
  _updateWeapon(delta, callbacks) {
    this.weapon.update(delta);

    const reloading = this.weapon.isReloading;

    if (reloading && callbacks.onReloadProgress) {
      callbacks.onReloadProgress(this.weapon.reloadProgress);
    }

    // Transition: was reloading → now done
    if (this._wasReloading && !reloading && callbacks.onReloadEnd) {
      callbacks.onReloadEnd();
    }

    this._wasReloading = reloading;
  }

  startReload() {
    this.weapon.startReload();
    return this.weapon.isReloading;
  }

  // ----------------------------------------------------------
  // MOVEMENT
  // ----------------------------------------------------------
  _updateMovement(delta, callbacks) {
    const { w, a, s, d } = this.keys;

    const localDir = new THREE.Vector3(
      (d ? 1 : 0) - (a ? 1 : 0),
      0,
      (s ? 1 : 0) - (w ? 1 : 0)
    );

    if (localDir.length() > 0.01) {
      localDir.normalize();

      // Rotate local direction by yaw to get world direction
      const sinY   = Math.sin(this.yaw);
      const cosY   = Math.cos(this.yaw);
      const worldX = localDir.x * cosY + localDir.z * sinY;
      const worldZ = -localDir.x * sinY + localDir.z * cosY;

      const newPos = this.group.position.clone();
      newPos.x += worldX * PLAYER_SPEED * delta;
      newPos.z += worldZ * PLAYER_SPEED * delta;
      newPos.y  = 0;

      applyCollision(newPos, PLAYER_RADIUS, this.colliders);
      this.group.position.copy(newPos);

      if (callbacks.onFootstep) callbacks.onFootstep();
    }

    // Body faces the direction of camera yaw
    this.group.rotation.y = this.yaw;
  }

  // ----------------------------------------------------------
  // CAMERA (third-person)
  // FIX [C]: corrected back-vector so camera is truly behind player
  // ----------------------------------------------------------
  _updateCamera() {
    const isAiming  = this.mouse.right;
    const camDist   = isAiming ? 3.5 : 5.5;
    const camHeight = isAiming ? 1.5 : 2.2;
    const camOffX   = isAiming ? 0.35 : 0.65; // shoulder offset (right)

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);

    // Back direction: when yaw=0, player faces -Z, so back is +Z
    // When rotation.y = yaw, local +Z maps to (sinY, 0, cosY) in world space
    // FIX [C]: back = (sinY, 0, cosY), right = (cosY, 0, -sinY)
    const backX  =  sinY;
    const backZ  =  cosY;
    const rightX =  cosY;
    const rightZ = -sinY;

    const px = this.group.position.x;
    const pz = this.group.position.z;
    const py = this.group.position.y;

    const desired = new THREE.Vector3(
      px + backX * camDist + rightX * camOffX,
      py + camHeight,
      pz + backZ * camDist + rightZ * camOffX
    );

    // Smooth follow
    this.camera.position.lerp(desired, 0.14);

    // Look at a point in FRONT of the player, adjusted for pitch
    const forwardX = -sinY;
    const forwardZ = -cosY;
    const lookDist = isAiming ? 10 : 5;

    this.camera.lookAt(
      px + forwardX * lookDist,
      py + 1.3 + this.pitch * 4.0,
      pz + forwardZ * lookDist
    );
  }

  // ----------------------------------------------------------
  // HEALTH
  // ----------------------------------------------------------
  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp    = 0;
      this.alive = false;
    }
  }

  heal(amount) {
    this.hp = Math.min(PLAYER_MAX_HP, this.hp + amount);
  }

  get position()    { return this.group.position; }
  get isReloading() { return this.weapon.isReloading; }
  get isAiming()    { return this.mouse.right; }
}