/**
 * ============================================================
 * map.js - MapManager
 *
 * Builds the entire game world:
 *   - Ground plane (grass)
 *   - Small island water border
 *   - Buildings (houses) with roofs
 *   - Trees (cone + trunk)
 *   - Rocks
 *   - Boundary walls (invisible but solid)
 *   - All colliders registered for physics
 * ============================================================
 */

class MapManager {
  /**
   * @param {THREE.Scene} scene
   * @param {Array}       colliders - shared array to push collider data into
   */
  constructor(scene, colliders) {
    this.scene     = scene;
    this.colliders = colliders;
    this.mapHalf   = 95; // playable area extends -95 to +95 on X and Z
  }

  /** Build everything. Call once on game init. */
  build() {
    this._buildSky();
    this._buildGround();
    this._buildWater();
    this._buildBuildings();
    this._buildTrees();
    this._buildRocks();
    this._buildBoundary();
    this._buildLighting();
  }

  // ----------------------------------------------------------
  // SKY
  // ----------------------------------------------------------
  _buildSky() {
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.Fog(0x87ceeb, 60, 160);
  }

  // ----------------------------------------------------------
  // GROUND
  // ----------------------------------------------------------
  _buildGround() {
    // Main grass plane
    const geo = new THREE.PlaneGeometry(200, 200, 30, 30);
    const mat = new THREE.MeshLambertMaterial({ color: 0x4a7c3f });
    const ground = new THREE.Mesh(geo, mat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Dirt paths (visual only)
    const pathMat = new THREE.MeshLambertMaterial({ color: 0x8b7355 });
    const pathData = [
      { x: 0, z: 0, w: 4,  d: 80 },  // vertical path
      { x: 0, z: 0, w: 80, d: 4  },  // horizontal path
    ];
    for (const p of pathData) {
      const pathGeo = new THREE.PlaneGeometry(p.w, p.d);
      const path    = new THREE.Mesh(pathGeo, pathMat);
      path.rotation.x = -Math.PI / 2;
      path.position.set(p.x, 0.01, p.z);
      this.scene.add(path);
    }
  }

  // ----------------------------------------------------------
  // WATER BORDER
  // ----------------------------------------------------------
  _buildWater() {
    const waterGeo = new THREE.PlaneGeometry(280, 280);
    const waterMat = new THREE.MeshLambertMaterial({ color: 0x1a6b9e, transparent: true, opacity: 0.85 });
    const water    = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.5;
    this.scene.add(water);
  }

  // ----------------------------------------------------------
  // BUILDINGS
  // ----------------------------------------------------------
  _buildBuildings() {
    // [x, z, width, depth, height, wallColor, roofColor]
    const buildings = [
      [  20,  12,  10,  8,  5,  0x9e8b6f, 0x7a5c3a ],
      [ -24,  10,   8,  8,  4,  0xa09070, 0x6e4e2a ],
      [  32, -22,  12, 10,  5,  0x8b7d6b, 0x7a5c3a ],
      [ -36, -20,   9, 11,  4,  0x9a8878, 0x6e4e2a ],
      [  55,  20,   8,  6,  4,  0xa08878, 0x7a5c3a ],
      [ -58, -38,  10,  8,  5,  0x8f7f6f, 0x6e4e2a ],
      [  10, -55,  11,  9,  6,  0x9e8e7e, 0x7a5c3a ],
      [ -18,  55,   8, 10,  5,  0xa09080, 0x6e4e2a ],
      [  65, -50,   9,  7,  4,  0x8b7b6b, 0x7a5c3a ],
      [ -70,  30,  10,  8,  4,  0x9a8a7a, 0x6e4e2a ],
    ];

    for (const [x, z, w, d, h, wc, rc] of buildings) {
      this._placeBuilding(x, z, w, d, h, wc, rc);
    }
  }

  _placeBuilding(x, z, w, d, h, wallColor, roofColor) {
    const group = new THREE.Group();

    // Main walls
    const wallGeo = new THREE.BoxGeometry(w, h, d);
    const wallMat = new THREE.MeshLambertMaterial({ color: wallColor });
    const walls   = new THREE.Mesh(wallGeo, wallMat);
    walls.position.y = h / 2;
    walls.castShadow    = true;
    walls.receiveShadow = true;
    group.add(walls);

    // Roof (slightly bigger, flat slab)
    const roofGeo = new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6);
    const roofMat = new THREE.MeshLambertMaterial({ color: roofColor });
    const roof    = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y     = h + 0.25;
    roof.castShadow     = true;
    roof.receiveShadow  = true;
    group.add(roof);

    // Door opening (purely visual dark rect on south wall)
    const doorGeo = new THREE.PlaneGeometry(1.2, 2.2);
    const doorMat = new THREE.MeshBasicMaterial({ color: 0x1a1008 });
    const door    = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(0, 1.1, d / 2 + 0.01);
    group.add(door);

    // Two windows
    const winGeo = new THREE.PlaneGeometry(1.0, 0.9);
    const winMat = new THREE.MeshBasicMaterial({ color: 0x5599cc, transparent: true, opacity: 0.6 });
    [-1.8, 1.8].forEach(ox => {
      const win = new THREE.Mesh(winGeo, winMat);
      win.position.set(ox, h * 0.6, d / 2 + 0.01);
      group.add(win);
    });

    group.position.set(x, 0, z);
    this.scene.add(group);

    // Register collider (axis-aligned box in XZ)
    this.colliders.push({
      type: 'box',
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  }

  // ----------------------------------------------------------
  // TREES
  // ----------------------------------------------------------
  _buildTrees() {
    const positions = [
      // Clustered near map edges and between buildings
      [  8, -15], [-12, -20], [ 45,  5 ], [-45,  5 ],
      [ 50, 40 ], [-50, 45 ], [ 0,  75 ], [ 0, -75],
      [ 70,  0 ], [-70,  0 ], [ 30, 60 ], [-30,-60],
      [ 80, 55 ], [-80,-55 ], [ 15, 30 ], [-15,-30],
      [ 42,-35 ], [-42, 35 ], [ 60,-30 ], [-60, 30],
      [ 25, 70 ], [-25,-70 ], [ 75,-65 ], [-75, 65],
      [ 5,  50 ], [-5, -50 ], [ 88,  20], [-88,-20],
      [ 45,-70 ], [-45, 70 ],
    ];

    for (const [x, z] of positions) {
      this._placeTree(x, z);
    }
  }

  _placeTree(x, z) {
    const group = new THREE.Group();
    const scale = 0.7 + Math.random() * 0.6;

    // Trunk
    const trunkGeo = new THREE.CylinderGeometry(0.25 * scale, 0.35 * scale, 2.5 * scale, 6);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4226 });
    const trunk    = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.25 * scale;
    trunk.castShadow = true;
    group.add(trunk);

    // Foliage layers (two cones)
    const foliageColors = [0x2d7a2d, 0x3a9a3a, 0x256025];
    const foliageData   = [
      { r: 1.6 * scale, h: 3.0 * scale, y: 3.0 * scale },
      { r: 1.2 * scale, h: 2.5 * scale, y: 4.5 * scale },
    ];
    foliageData.forEach(f => {
      const geo = new THREE.ConeGeometry(f.r, f.h, 7);
      const mat = new THREE.MeshLambertMaterial({
        color: foliageColors[Math.floor(Math.random() * foliageColors.length)]
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = f.y;
      mesh.castShadow  = true;
      group.add(mesh);
    });

    group.position.set(x, 0, z);
    this.scene.add(group);

    // Circle collider in XZ
    this.colliders.push({ type: 'circle', x, z, radius: 0.7 * scale });
  }

  // ----------------------------------------------------------
  // ROCKS
  // ----------------------------------------------------------
  _buildRocks() {
    const positions = [
      [  5,  25], [-8,  30], [ 28, 5 ], [-28,-5 ],
      [ 48,-15], [-48, 15 ], [ 65, 45], [-65,-45],
      [ 20,-40], [-20, 40 ], [ 75,-30], [-75, 30],
      [ 38, 70], [-38,-70 ], [ 90, 60], [-90,-60],
    ];

    for (const [x, z] of positions) {
      this._placeRock(x, z);
    }
  }

  _placeRock(x, z) {
    const scale = 0.6 + Math.random() * 1.0;
    // Use IcosahedronGeometry for more rock-like shape
    const geo = new THREE.DodecahedronGeometry(0.9 * scale, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0x888888 + Math.floor(Math.random() * 0x111111) });
    const rock = new THREE.Mesh(geo, mat);
    rock.position.set(x, 0.4 * scale, z);
    rock.rotation.y    = Math.random() * Math.PI * 2;
    rock.castShadow    = true;
    rock.receiveShadow = true;
    this.scene.add(rock);

    this.colliders.push({ type: 'circle', x, z, radius: 0.85 * scale });
  }

  // ----------------------------------------------------------
  // BOUNDARY (invisible walls at map edges)
  // ----------------------------------------------------------
  _buildBoundary() {
    const h = this.mapHalf;
    // Push flat invisible box colliders around the perimeter
    const thickness = 5;
    this.colliders.push(
      { type: 'box', minX: -h - thickness, maxX: -h, minZ: -h, maxZ: h },  // West
      { type: 'box', minX:  h,             maxX:  h + thickness, minZ: -h, maxZ: h }, // East
      { type: 'box', minX: -h - thickness, maxX: h + thickness, minZ: -h - thickness, maxZ: -h }, // South
      { type: 'box', minX: -h - thickness, maxX: h + thickness, minZ:  h, maxZ: h + thickness }   // North
    );

    // Visible sandy beach / cliff ring
    const ringGeo = new THREE.PlaneGeometry(220, 220);
    const ringMat = new THREE.MeshLambertMaterial({ color: 0xc4a35a });
    const ring    = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.05;
    this.scene.add(ring);

    // Grass sits on top (already rendered at y=0)
  }

  // ----------------------------------------------------------
  // LIGHTING
  // ----------------------------------------------------------
  _buildLighting() {
    // Ambient sky-ground gradient
    const hemi = new THREE.HemisphereLight(0x87ceeb, 0x3d5a27, 0.55);
    this.scene.add(hemi);

    // Primary sun (directional)
    const sun = new THREE.DirectionalLight(0xfff8e0, 0.9);
    sun.position.set(40, 80, 20);
    sun.castShadow             = true;
    sun.shadow.mapSize.width   = 2048;
    sun.shadow.mapSize.height  = 2048;
    sun.shadow.camera.near     = 1;
    sun.shadow.camera.far      = 250;
    sun.shadow.camera.left     = -110;
    sun.shadow.camera.right    = 110;
    sun.shadow.camera.top      = 110;
    sun.shadow.camera.bottom   = -110;
    sun.shadow.bias            = -0.0005;
    this.scene.add(sun);

    // Soft fill light from opposite side
    const fill = new THREE.DirectionalLight(0xc8d8ff, 0.25);
    fill.position.set(-30, 20, -40);
    this.scene.add(fill);
  }
}