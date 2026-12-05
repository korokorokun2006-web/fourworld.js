# 🟪 Fourworld.js (`FW` v5.0.0)

[![License: MIT](https://shields.io)](LICENSE)
[![Zero Dependencies](https://shields.io)]()
[![WebGL](https://shields.io)](https://korokorokun2006-web.github.io/fourworld.js/)

**Pure, zero-dependency, single-file native WebGL & Web Audio 4D game engine where the 4th axis ($W$) is a true spatial dimension.**  
Part of the *Dimensional World Engines* series alongside [Secondworld.js (2D)](https://github.com/korokorokun2006-web/secondworld.js) and [Thirdworld.js (3D)](https://github.com/korokorokun2006-web/thirdworld.js).

## ✨ Key Features (24 Chapters, All-in-One)
- **True 4D Spatial Math**: `Vector4`, `Euler4D` across all 6 orthogonal rotation planes (`XY, XZ, YZ, XW, YW, ZW`), double-quaternion `Rotor4D` ($SO(4)$ SLERP), and `Matrix4D`.
- **Real-Time Hyperplane Slicer & 4D Perspective**: Zero-GC tetrahedral hyperplane slicing (including tilted 4D slice hyperplanes) and `perspective4D` projection, plus W-Ghost holograms, W-Shadows, `WSonar4D`, and `WEchoTrail`.
- **4D Solid Textures & Instancing**: Procedural 4D noise, 4D checkerboard, 4D Voronoi, and 4D wave solid textures (`HyperTexture4D`) with 4D normal perturbation, plus hyperplane-culled `InstancedPolytope4D`.
- **4D Skeletal Animation**: 4D bone hierarchies (`Skeleton4D`) with 6-plane `Rotor4D` SLERP blending and CPU Zero-GC 4D linear blend skinning (`SkinnedPolytope4D`).
- **4D Terrain, Vehicles & Polytope Fracture**: `Hexadecatree4D` ($2^4 = 16$ hyper-octants), 4D SAT OBB physics, `CharacterController4D`, continuous 4D terrain `HyperTerrain4D` ($y = f(x, z, w)$), `HyperVehicle4D` with W-axis phase drive, and `Fracture4D` 4D Voronoi convex polytope shattering.
- **4D Portals, AI & Post-Processing**: Cross-W `Portal4D` wormholes, W-detour 4D A* pathfinding (`NavGrid4D` / `NavGraph4D`), `BehaviorTree4D`, `HyperVisionSensor4D` (with real-time W-slice cross-section rendering), 4D Spectral Bloom, W-velocity chromatic aberration ($dW/dt$), 4D Doppler audio, and `UI4D` + `BillboardText4D`.

## 🚀 Quick Start
```javascript
import FW from './fourworld.js';

const game = new FW.Game(document.getElementById('canvas'));
game.renderer.enablePostProcessing({ chromaticAberrationEnabled: true });

const scene = new FW.Scene4D();
const tesseract = new FW.Entity4D(FW.Polytope.createTesseract(2.0));
scene.addObject(tesseract);

// Move along the 4th spatial axis (W) using R / F keys or mouse wheel
scene.camera.attachControls(game.input);
scene.on('update', (dt) => {
  tesseract.rotation.xw += dt * 0.8; // Rotate in the XW plane
});

game.setScene(scene);
game.start();
```

## 📜 License
[MIT License](./LICENSE)
