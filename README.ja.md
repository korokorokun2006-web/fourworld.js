# Fourworld.js (`v5.0.0`)

[English](./README.md) | **日本語**

[![Zero Dependencies](https://shields.io)](https://korokorokun2006-web.github.io/fourworld.js/)
[![WebGL Native](https://shields.io)](https://korokorokun2006-web.github.io/fourworld.js/)
[![Zero-GC](https://shields.io)](https://korokorokun2006-web.github.io/fourworld.js/)
[![License: MIT](https://shields.io)](LICENSE)

**外部ライブラリ依存ゼロ・純粋な4次元（4D）ネイティブWebGLゲームエンジン。**
Three.jsなどの既存ライブラリを一切使わずゼロから構築。リアルタイム4D超平面スライサー、6平面 `SO(4)` 二重四元数回転、4D剛体・ビークル物理、4Dボロノイ破砕、4Dステルス視覚センサー、4D空間オーディオまでを単一エンジンに統合しています。

> **Dimensional Trilogy（次元三部作）**:
> - **Secondworld.js (`SW`)** — 純粋2D WebGLゲームエンジン([![Secondworld.js](https://shields.io)](https://github.com/korokorokun2006-web/secondworld.js))
> - **Thirdworld.js (`TW`)** — 純粋3D WebGLゲームエンジン([![Thirdworld.js](https://shields.io)](https://github.com/korokorokun2006-web/thirdworld.js))
> - **Fourworld.js (`FW`)** — 純粋4D WebGLゲームエンジン([![Fourworld.js](https://shields.io)](https://github.com/korokorokun2006-web/fourworld.js))

---

## ✨ 主な機能

- **純粋4D数学 & `SO(4)` 回転演算**: `Vector4`、6直交平面の `Euler4D`（`XY, XZ, YZ, XW, YW, ZW`）、二重四元数 `Rotor4D`（SLERP補間）、4Dアフィン変換 `AffineTransform4D`。
- **Zero-GC リアルタイム超平面スライサー & 4D透視投影**: 超立方体（Tesseract）、5胞体、16胞体、24胞体、600胞体、超球、クリフォード・トーラス、4Dフラクタル（メンガーの超スポンジ等）をリアルタイムで3D断面にスライス、または4D→3D透視投影（`perspective4D`）で描画。
- **独自の4D空間知覚システム**: W軸距離に応じたスペクトルシェーディング、`W-Ghost` ホログラム、`W-Shadow` 超平面投影、超球ソナー `WSonar4D`、W軸残像 `WEchoTrail`、2Dレーダー `WAxisRadar`。
- **4Dプロシージャル立体テクスチャ**: 2DのUV展開を使わず4次元座標 `(x, y, z, w)` を直接サンプリングする `HyperTexture4D`（`simplex4D`, `checker4D`, `voronoi4D`, `wave4D`）と4D法線摂動。
- **4D物理・ビークル・ボロノイ破砕**: 16分木空間分割 `Hexadecatree4D`、4Dレイキャスト、回転対応 `OBB4D`、4D重力井戸 `GravityWell4D`、4Dサスペンション＆W軸フェーズ駆動ビークル `HyperVehicle4D`、4Dボロノイ破砕 `Fracture4D`。
- **4Dスケルタルアニメーション・IK・AI・空間音響**: `SkinnedPolytope4D`、4D FABRIK `IKSolver4D`、4Dステルス視界コーン `HyperVisionSensor4D` + `BehaviorTree4D`、ポータル対応4D A*経路探索 `NavGraph4D`、4Dドップラー効果＆W軸ローパス残響 `HyperspaceAudio4D`。
- **4Dリプレイ & マルチプレイヤー同期**: Zero-GCリングバッファ方式の `ReplayRecorder4D` と、1エンティティ26バイト量子化バイナリ通信 `NetSync4D`。

---

## 🚀 クイックスタート

### インストール

```bash
npm install fourworld.js
```

または ES Modules / `<script>` タグから直接読み込んで使用できます：

```html
<canvas id="game-canvas" style="width: 100vw; height: 100vh; display: block;"></canvas>
<script type="module">
  import FW from './fourworld.js';

  const canvas = document.getElementById('game-canvas');
  const game = new FW.Game(canvas);
  game.enableDebugHUD();

  const scene = new FW.Scene4D();
  scene.camera.attachControls(game.input);

  // 4DプロシージャルVoronoiテクスチャ付きの超立方体（テッセラクト）を生成
  const tex4D = new FW.HyperTexture4D({ type: 'voronoi4D', scale: 1.8, bumpStrength: 0.5 });
  const mat4D = new FW.Material4D({ hyperTexture: tex4D });
  const tesseract = new FW.Entity4D(FW.Polytope.createTesseract(1.6), mat4D);
  scene.addObject(tesseract);

  scene.on('update', (dt) => {
    // 3D空間(XZ)と4次元方向(XW, ZW)を同時に回転
    tesseract.rotation.xz += 0.6 * dt;
    tesseract.rotation.xw += 0.8 * dt;
    tesseract.rotation.zw += 0.4 * dt;
  });

  game.setScene(scene);
  game.start();
</script>
```

---

## 🎮 デフォルトカメラ操作 (`Camera4D.attachControls`)

| 操作 | 動作 |
| :--- | :--- |
| **`W` `A` `S` `D` / 矢印キー** | 3D水平移動 (`X`, `Z` 軸) |
| **`Q` / `E` (`Space`)** | 上下移動 (`Y` 軸) |
| **`R` / `F` または ホイール** | **第4の次元 (`W` 軸) の移動** |
| **マウスドラッグ** | 3D視点回転 (`XZ` / `YZ` 平面) |
| **`Shift + ドラッグ` / `I` `J` `K` `L`** | **4Dスライス超平面の傾き回転 (`XW` / `YW` 平面)** |

---

## 🌌 Dimensional Trilogy（次元三部作）比較

| 機能・仕様 | Secondworld.js (`SW`) | Thirdworld.js (`TW`) | Fourworld.js (`FW`) |
| :--- | :--- | :--- | :--- |
| **対象次元** | 2D (`X, Y`) | 3D (`X, Y, Z`) | **4D (`X, Y, Z, W`)** |
| **回転群** | `SO(2)` (角度) | `SO(3)` (四元数) | **`SO(4)` (二重四元数 `Rotor4D` / 6平面)** |
| **空間分割** | `Quadtree2D` (2²) | `Octree3D` (2³) | **`Hexadecatree4D` (2⁴ = 16)** |
| **描画コア** | バッチスプライト / ポリゴン | PBR-Lite + シャドウマップ | **Zero-GC 4D超平面スライサー & 4D透視投影** |
| **外部依存** | 0 | 0 | **0** |

---

## 📄 ライセンス

MIT License © 2026 Fourworld.js Contributors
