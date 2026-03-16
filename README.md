# 🎮 Mini Battle Royale

A browser-based 3D battle royale game built with **Three.js** — no paid assets, no backend required. Open in VS Code and play in minutes.

---

## 📁 Project Structure

```
mini-battle-royale/
├── index.html              ← Main entry point
├── README.md               ← This file
├── styles/
│   └── style.css           ← All game UI styles
└── scripts/
    ├── audio.js            ← Procedural sound effects (Web Audio API)
    ├── ui.js               ← HUD, health bar, ammo, kill feed
    ├── weapon.js           ← Weapon, Projectile, MuzzleFlash classes
    ├── loot.js             ← Loot items (ammo packs & health packs)
    ├── map.js              ← Terrain, buildings, trees, rocks, lighting
    ├── enemy.js            ← Enemy AI (patrol → chase → attack)
    ├── player.js           ← Player movement, camera, shooting
    └── main.js             ← Game loop, input, collision detection
```

---

## 🚀 How to Run

### Option 1 – VS Code Live Server (Recommended)

1. Open **VS Code**
2. Install the **Live Server** extension by Ritwick Dey  
   *(Extensions panel → search "Live Server" → Install)*
3. Open the `mini-battle-royale` folder in VS Code
4. Right-click `index.html` → **"Open with Live Server"**
5. Your browser opens at `http://127.0.0.1:5500` — game ready!

### Option 2 – Python Simple Server

```bash
# Navigate to the project folder
cd mini-battle-royale

# Python 3
python -m http.server 8080

# Then open: http://localhost:8080
```

### Option 3 – Node.js `serve`

```bash
npx serve .
```

> ⚠️ **Do not open `index.html` directly as a file** (`file://`) — browsers block loading ES modules and scripts from the filesystem for security reasons. You must use a local server.

---

## 🎮 Controls

| Key / Action | Effect |
|---|---|
| **W A S D** | Move |
| **Mouse** | Look around |
| **Left Click** | Shoot |
| **Right Click (hold)** | Aim down sights |
| **R** | Reload |
| **Walk over loot** | Auto-pickup |
| **ESC** | Release mouse cursor |
| **Click on game** | Capture mouse (first-person look) |

---

## 🎯 Objective

- Eliminate all **8 enemy bots**
- Survive long enough to win
- Collect **ammo packs** (yellow cubes) and **health packs** (green cubes)

---

## 🗺️ Map Features

- **Island map** surrounded by water
- **10 buildings** (houses with roofs, doors, and windows)
- **30 trees** scattered across the terrain
- **16 rock formations** for cover
- **15 loot spawn points** spread around buildings and fields
- Invisible boundary walls prevent leaving the playable area

---

## 👾 Enemy AI

Each enemy cycles through three states:

| State | Behaviour |
|---|---|
| **PATROL** | Wanders randomly when player is far away |
| **CHASE** | Runs toward player when detected (within ~38 units) |
| **ATTACK** | Stops and fires at intervals (within ~28 units) |

Enemy bullets have a **45% hit chance** with distance falloff so you're challenged but not overwhelmed.

---

## 🔫 Weapons & Loot

- **Rifle**: 30 round magazine, 120 reserve ammo, 25 damage/shot, 6 shots/sec
- **Ammo Pack** (yellow cube): +30 ammo to reserve
- **Health Pack** (green cube): +40 HP (capped at 100)

---

## ⚙️ Performance Tips

- Runs best in **Google Chrome** or **Edge**
- Close other browser tabs if you experience lag
- If shadows cause slowdown, open `scripts/map.js` and set `sun.castShadow = false`
- The pixel ratio is capped at 1.5× to help on high-DPI displays

---

## 🛠️ Customisation

| File | What to change |
|---|---|
| `scripts/main.js` | `ENEMY_SPAWNS` array for enemy positions; number of enemies |
| `scripts/player.js` | `PLAYER_SPEED`, `PLAYER_MAX_HP` constants at top |
| `scripts/enemy.js` | `ENEMY_DETECT_RANGE`, `ENEMY_ATTACK_RANGE`, `ENEMY_FIRE_RATE`, `ENEMY_BULLET_DMG` |
| `scripts/weapon.js` | Weapon constructor defaults (damage, fire rate, mag size) |
| `scripts/map.js` | Building positions/sizes, tree/rock placements, fog distance |
| `styles/style.css` | All HUD colours, fonts, screen layouts |

---

## 📦 Dependencies

- **Three.js r128** — loaded from CDN (requires internet for first load, then cached)
- **Google Fonts** — Rajdhani + Share Tech Mono (requires internet)
- Everything else is vanilla JavaScript — no npm, no bundler needed

---

## 🐛 Troubleshooting

**Black screen / nothing loads**  
→ Make sure you're serving via a local server, not `file://`

**No sound**  
→ Click anywhere on the game first (browsers require user interaction to start audio)

**Mouse not locking**  
→ Click directly on the game canvas, not the HUD

**Low frame rate**  
→ Try disabling shadows in `map.js` or reduce `renderer.setPixelRatio(1)`

---

*Built with ❤️ using Three.js. No external game engines, no paid assets.*
