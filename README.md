# Fourworld.js (`v5.0.0`)

**English** | [日本語](./README.ja.md)

[![Zero Dependencies](https://shields.io)](https://korokorokun2006-web.github.io/fourworld.js/)
[![WebGL Native](https://shields.io)](https://korokorokun2006-web.github.io/fourworld.js/)
[![Zero-GC](https://shields.io)](https://korokorokun2006-web.github.io/fourworld.js/)
[![License: MIT](https://shields.io)](LICENSE)

**A pure, zero-dependency 4D native WebGL game engine.**
Built from scratch without Three.js or external physics libraries—featuring true 4D hyperplane slicing, 6-plane `SO(4)` double-quaternion rotations, 4D rigid-body & vehicle physics, 4D Voronoi fracture, 4D stealth vision sensors, and 4D spatial audio.

> Part of the **Dimensional Trilogy**:
> - **Secondworld.js (`SW`)** — Pure 2D WebGL Game Engine ([![Secondworld.js](https://shields.io)](https://github.com/korokorokun2006-web/secondworld.js))
> - **Thirdworld.js (`TW`)** — Pure 3D WebGL Game Engine ([![Thirdworld.js](https://shields.io)](https://github.com/korokorokun2006-web/thirdworld.js
))
> - **Fourworld.js (`FW`)** — Pure 4D WebGL Game Engine ([![Fourworld.js](https://shields.io)](https://github.com/korokorokun2006-web/fourworld.js))

---

## ✨ Key Features

- **Pure 4D Math & `SO(4)` Rotations**: `Vector4`, `Euler4D` (6 orthogonal planes: `XY, XZ, YZ, XW, YW, ZW`), `Rotor4D` (double-quaternion SLERP), and `AffineTransform4D`.
- **Zero-GC Real-Time Hyperplane Slicer & 4D Perspective**: Slices 4D polytopes (Tesseract, 5-cell, 16-cell, 24-cell, 600-cell, Hypersphere, Clifford Torus, Duocylinder, Spherinder, 4D Fractals) into 3D cross-sections in real time, or renders full 4D-to-3D perspective (`perspective4D`).
- **4D Spatial Perception Systems**: Spectral W-shading, `W-Ghost` holograms, `W-Shadow` hyperplane projections, `WSonar4D` (hyperspherical scanlines), `WEchoTrail`, and `WAxisRadar`.
- **4D Procedural Solid Textures**: GPU/CPU 4D noise (`simplex4D`, `checker4D`, `voronoi4D`, `wave4D`) with 4D gradient normal perturbation—zero UV seams across W-slices.
- **4D Physics, Vehicles & Fracture**: `Hexadecatree4D` (16-octant spatial partitioning), 4D raycasting, rotation-aware `OBB4D`, `GravityWell4D`, `ConstraintSolver4D`, `HyperVehicle4D` (4D suspension + W-axis phase drive), and `Fracture4D` (4D Voronoi shattering).
- **4D Animation, IK, AI & Audio**: `Skeleton4D` & `SkinnedPolytope4D`, 4D FABRIK `IKSolver4D`, `BehaviorTree4D` + `HyperVisionSensor4D` (W-slice stealth cones), `NavGraph4D` (4D A* pathfinding across portals), and `HyperspaceAudio4D` (4D Doppler + W-cutoff reverb).
- **4D Replay & Multiplayer Sync**: Zero-GC ring-buffer `ReplayRecorder4D` and 26-byte quantized binary `NetSync4D`.

---

## 🚀 Quick Start

### Installation

```bash
npm install fourworld.js
```

Or import directly via ES Modules / `<script>` tag:

```html
<canvas id="game-canvas" style="width: 100vw; height: 100vh; display: block;"></canvas>
<script type="module">
  import FW from './fourworld.js';

  const canvas = document.getElementById('game-canvas');
  const game = new FW.Game(canvas);
  game.enableDebugHUD();

  const scene = new FW.Scene4D();
  scene.camera.attachControls(game.input);

  // Create a 4D Tesseract (8-cell) with 4D procedural Voronoi texture
  const tex4D = new FW.HyperTexture4D({ type: 'voronoi4D', scale: 1.8, bumpStrength: 0.5 });
  const mat4D = new FW.Material4D({ hyperTexture: tex4D });
  const tesseract = new FW.Entity4D(FW.Polytope.createTesseract(1.6), mat4D);
  scene.addObject(tesseract);

  scene.on('update', (dt) => {
    // Rotate simultaneously in 3D (XZ) and 4D (XW, ZW) planes
    tesseract.rotation.xz += 0.6 * dt;
    tesseract.rotation.xw += 0.8 * dt;
    tesseract.rotation.zw += 0.4 * dt;
  });

  game.setScene(scene);
  game.start();
</script>
```

---

## 🎮 Default Camera Controls (`Camera4D.attachControls`)

| Input | Action |
| :--- | :--- |
| **`W` `A` `S` `D` / Arrows** | Move in 3D horizontal plane (`X`, `Z`) |
| **`Q` / `E` (`Space`)** | Move down / up (`Y` axis) |
| **`R` / `F` or Mouse Wheel** | Move along the **4th Dimension (`W` axis)** |
| **Mouse Drag** | 3D Look Rotation (`XZ` / `YZ`) |
| **`Shift + Drag` or `I` `J` `K` `L`** | Tilt the **4D Slice Hyperplane (`XW` / `YW`)** |

---

## 🌌 Dimensional Trilogy Comparison

| Feature | Secondworld.js (`SW`) | Thirdworld.js (`TW`) | Fourworld.js (`FW`) |
| :--- | :--- | :--- | :--- |
| **Dimension** | 2D (`X, Y`) | 3D (`X, Y, Z`) | **4D (`X, Y, Z, W`)** |
| **Rotation Group** | `SO(2)` (Angle) | `SO(3)` (Quaternion) | **`SO(4)` (Double-Quaternion `Rotor4D`, 6 Planes)** |
| **Spatial Partition** | `Quadtree2D` (2²) | `Octree3D` (2³) | **`Hexadecatree4D` (2⁴ = 16)** |
| **Rendering Core** | Batched Sprite/Polygon | PBR-Lite + Shadow Map | **Zero-GC 4D Hyperplane Slicer & 4D Perspective** |
| **Dependencies** | 0 | 0 | **0** |

---

## 📄 License

MIT License © 2026 Fourworld.js Contributors
