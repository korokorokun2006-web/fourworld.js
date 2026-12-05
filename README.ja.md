# 🟪 Fourworld.js (`FW` v5.0.0)

[![License: MIT](https://shields.io)](LICENSE)
[![Zero Dependencies](https://shields.io)]()
[![WebGL](https://shields.io)](https://korokorokun2006-web.github.io/fourworld.js/)

**第4軸 ($W$) を時間ではなく純粋な空間軸として扱う、外部依存ゼロ・単一ファイル完結の 4D ネイティブ WebGL & Web Audio ゲームエンジン**  
*Dimensional World Engines（次元三部作）* シリーズの 4D エンジンです（姉妹エンジン：[Secondworld.js (2D)](https://github.com/korokorokun2006-web/secondworld.js) / [Thirdworld.js (3D)](https://github.com/korokorokun2006-web/thirdworld.js)）。

[🇺🇸 English README](./README.md)

## ✨ 主な機能（全24章・オールインワン構成）
- **純粋な4次元空間数学**: `Vector4`、全6直交回転面（`XY, XZ, YZ, XW, YW, ZW`）対応の `Euler4D`、二重四元数 `Rotor4D`（$SO(4)$ 球面線形補間 SLERP）、および `Matrix4D`。
- **リアルタイム超平面スライサー＆4D透視投影**: Zero-GC 四面体超平面スライス（カメラの4D傾斜超平面にも対応）と 4D→3D 透視投影（`perspective4D`）、さらに W-Ghost ホログラム、W-Shadow、4D超球ソナー `WSonar4D`、W軸残像トレイル `WEchoTrail` を搭載。
- **4D手続き型ソリッドテクスチャ＆4Dインスタンシング**: 4Dノイズ・4Dチェッカーボード・4Dボロノイ・4D波動干渉のソリッドテクスチャ（`HyperTexture4D`）と4D法線摂動、および4D超平面カリング付き1ドローコール描画 `InstancedPolytope4D`。
- **4Dスケルタルアニメーション**: 6回転面で関節が動く4Dボーン階層（`Skeleton4D`）と `Rotor4D` SLERP クロスフェードブレンド、CPU Zero-GC 4D線形ブレンドスキニング（`SkinnedPolytope4D`）。
- **4D連続地形・4Dハイパービークル＆4Dポリトープ破砕**: 4次元16分木空間分割 `Hexadecatree4D`（$2^4 = 16$ 超象限）、4D SAT OBB 物理演算、X/Z/W 3空間軸移動対応 `CharacterController4D`、W軸移動で地形そのものが隆起・変形する4D連続地形 `HyperTerrain4D` ($y = f(x, z, w)$)、W軸位相ドライブ付き4輪車両物理 `HyperVehicle4D`、4D超平面クリッピングによる4Dボロノイポリトープ破砕 `Fracture4D`。
- **4D異次元ポータル・4D経路探索AI＆ポストプロセス**: 異なるW座標を結ぶワームホール `Portal4D`、3Dの壁をW軸方向にずれて迂回する4D A*経路探索（`NavGrid4D` / `NavGraph4D`）、`BehaviorTree4D`、W超平面断面をリアルタイム可視化する4Dステルス超視界コーン `HyperVisionSensor4D`、4D Spectral Bloom、W軸移動速度 $dW/dt$ 連動のスペクトル色収差、4Dドップラー空間オーディオ、および日本語対応 `UI4D` + 4D空間ビルボード `BillboardText4D`。

## 🚀 クイックスタート
```javascript
import FW from './fourworld.js';

const game = new FW.Game(document.getElementById('canvas'));
game.renderer.enablePostProcessing({ chromaticAberrationEnabled: true });

const scene = new FW.Scene4D();
const tesseract = new FW.Entity4D(FW.Polytope.createTesseract(2.0));
scene.addObject(tesseract);

// R / F キーまたはマウスホイールで第4の空間軸 (W) を移動できます
scene.camera.attachControls(game.input);
scene.on('update', (dt) => {
  tesseract.rotation.xw += dt * 0.8; // XW 平面での4次元回転
});

game.setScene(scene);
game.start();
```

## 📜 ライセンス
[MIT License](./LICENSE)
