# ハイパー福笑い

顔のパーツを撃って完成させる、3Dピンボール福笑い。スマホのブラウザで遊べます。

- 仕様: [docs/SPEC.md](docs/SPEC.md)
- 調整値(スワイプの感度、補正の強さ、採点など): `src/config.js`

## 手元で動かす

```
python3 -m http.server 8000   # http://localhost:8000/ を開く
npm test                      # 動きと採点のテスト
```

## 公開

ビルドは不要。GitHubの Settings → Pages で `main` ブランチの `/ (root)` を選ぶ。

## Three.js の更新

`vendor/three.min.js` は three 0.188.0 を次のコマンドで1ファイルにまとめたもの。

```
npx esbuild node_modules/three/build/three.module.js --bundle --minify --format=esm --outfile=vendor/three.min.js
```
