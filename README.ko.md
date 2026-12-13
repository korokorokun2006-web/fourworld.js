# Fourworld.js (`v5.0.0`)

[English](./README.md) | [日本語](./README.ja.md) | **한국어**

[![Zero Dependencies/WebGL Native/Zero-GC](./banner-4d.jpg)](https://korokorokun2006-web.github.io/fourworld.js/)
[![License(English): MIT](./LICENSE)](LICENSE)
[![License(日本語): MIT](./LICENSE.ja)](LICENSE.ja)
[![License(한국어): MIT](./LICENSE.ko)](LICENSE.ko)

**외부 라이브러리 의존성 제로 · 순수 4D 네이티브 WebGL 게임 엔진.**
Three.js나 외부 물리 라이브러리를 전혀 사용하지 않고 바닥부터 구축했습니다. 진정한 4D 초평면 슬라이싱(Hyperplane Slicing), 6평면 `SO(4)` 이중 사원수 회전, 4D 강체 및 비히클 물리, 4D 보로노이 파쇄, 4D 스텔스 시야 센서, 4D 공간 오디오까지 통합되어 있습니다.

> **Dimensional Trilogy (차원 3부작)**:
> - **Secondworld.js (`SW`)** — 순수 2D WebGL 게임 엔진 ([![Secondworld.js](https://shields.io)](https://github.com/korokorokun2006-web/secondworld.js))
> - **Thirdworld.js (`TW`)** — 순수 3D WebGL 게임 엔진 ([![Thirdworld.js](https://shields.io)](https://github.com/korokorokun2006-web/thirdworld.js))
> - **Fourworld.js (`FW`)** — 순수 4D WebGL 게임 엔진 ([![Fourworld.js](https://shields.io)](https://github.com/korokorokun2006-web/fourworld.js))

---

## ✨ 주요 기능

- **순수 4D 수학 & `SO(4)` 회전**: `Vector4`, `Euler4D`(6개 직교 평면: `XY, XZ, YZ, XW, YW, ZW`), `Rotor4D`(이중 사원수 SLERP) 및 `AffineTransform4D`를 지원합니다.
- **Zero-GC 실시간 초평면 슬라이서 & 4D 투시 투영**: 4D 다포체(테서랙트/정팔포체, 정오포체, 정십육포체, 정이십사포체, 정육백포체, 초구, 클리포드 토러스, 듀오실린더, 스페린더, 4D 프랙탈)를 실시간으로 3D 단면으로 슬라이스하거나 완전한 4D-to-3D 투시 투영(`perspective4D`)으로 렌더링합니다.
- **4D 공간 지각 시스템**: 스펙트럼 W-셰이딩, `W-Ghost` 홀로그램, `W-Shadow` 초평면 투영, `WSonar4D`(초구형 스캔라인), `WEchoTrail` 및 `WAxisRadar`를 내장했습니다.
- **4D 프로시저럴 솔리드 텍스처**: 4D 그래디언트 노멀 섭동(Perturbation)이 적용된 GPU/CPU 4D 노이즈(`simplex4D`, `checker4D`, `voronoi4D`, `wave4D`)를 통해 모든 W-슬라이스 단면에서 UV 이음매(Seam) 없는 텍스처를 구현합니다.
- **4D 물리, 비히클 & 파쇄**: `Hexadecatree4D`(16분면 공간 분할), 4D 레이캐스팅, 회전 대응 `OBB4D`, `GravityWell4D`, `ConstraintSolver4D`, `HyperVehicle4D`(4D 서스펜션 + W축 위상 구동) 및 `Fracture4D`(4D 보로노이 파쇄)를 제공합니다.
- **4D 애니메이션, IK, AI & 오디오**: `Skeleton4D` & `SkinnedPolytope4D`, 4D FABRIK `IKSolver4D`, `BehaviorTree4D` + `HyperVisionSensor4D`(W-슬라이스 스텔스 시야각), `NavGraph4D`(포털을 가로지르는 4D A* 길찾기) 및 `HyperspaceAudio4D`(4D 도플러 + W-컷오프 리버브)를 지원합니다.
- **4D 리플레이 & 멀티플레이어 동기화**: Zero-GC 링 버퍼 `ReplayRecorder4D`와 26바이트 양자화 바이너리 `NetSync4D`를 포함합니다.

---

## 🚀 빠른 시작 (Quick Start)

### 설치

```bash
npm install fourworld.js
```

또는 ES Modules / `<script>` 태그에서 직접 불러와 사용할 수 있습니다:

```html
<canvas id="game-canvas" style="width: 100vw; height: 100vh; display: block;"></canvas>
<script type="module">
  import FW from './fourworld.js';

  const canvas = document.getElementById('game-canvas');
  const game = new FW.Game(canvas);
  game.enableDebugHUD();

  const scene = new FW.Scene4D();
  scene.camera.attachControls(game.input);

  // 4D 프로시저럴 보로노이 텍스처가 적용된 4D 테서랙트(정팔포체) 생성
  const tex4D = new FW.HyperTexture4D({ type: 'voronoi4D', scale: 1.8, bumpStrength: 0.5 });
  const mat4D = new FW.Material4D({ hyperTexture: tex4D });
  const tesseract = new FW.Entity4D(FW.Polytope.createTesseract(1.6), mat4D);
  scene.addObject(tesseract);

  scene.on('update', (dt) => {
    // 3D 평면(XZ)과 4D 평면(XW, ZW)에서 동시에 회전
    tesseract.rotation.xz += 0.6 * dt;
    tesseract.rotation.xw += 0.8 * dt;
    tesseract.rotation.zw += 0.4 * dt;
  });

  game.setScene(scene);
  game.start();
</script>
```

---

## 🎮 기본 카메라 조작 (`Camera4D.attachControls`)

| 입력 | 동작 |
| :--- | :--- |
| **`W` `A` `S` `D` / 방향키** | 3D 수평 평면(`X`, `Z`) 이동 |
| **`Q` / `E` (`Space`)** | 상하 이동 (`Y`축) |
| **`R` / `F` 또는 마우스 휠** | **제4차원 (`W`축)** 방향 이동 |
| **마우스 드래그** | 3D 시점 회전 (`XZ` / `YZ`) |
| **`Shift + 드래그` 또는 `I` `J` `K` `L`** | **4D 슬라이스 초평면 (`XW` / `YW`)** 기울이기 |

---

## 🌌 Dimensional Trilogy (차원 3부작) 비교

| 기능 및 사양 | Secondworld.js (`SW`) | Thirdworld.js (`TW`) | Fourworld.js (`FW`) |
| :--- | :--- | :--- | :--- |
| **대상 차원** | 2D (`X, Y`) | 3D (`X, Y, Z`) | **4D (`X, Y, Z, W`)** |
| **회전군** | `SO(2)` (각도) | `SO(3)` (사원수) | **`SO(4)` (이중 사원수 `Rotor4D`, 6평면)** |
| **공간 분할** | `Quadtree2D` (2²) | `Octree3D` (2³) | **`Hexadecatree4D` (2⁴ = 16)** |
| **렌더링 코어** | 배치 스프라이트/폴리곤 | PBR-Lite + 섀도우 맵 | **Zero-GC 4D 초평면 슬라이서 & 4D 투시 투영** |
| **외부 의존성** | 0 | 0 | **0** |

---

## 📄 라이선스

MIT License © 2026 Fourworld.js Contributors
