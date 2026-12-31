# 知識ドリルDX

中学国語（漢字・語彙・文法・古典・漢文など）の一問一答トレーニングアプリです。
ブラウザだけで動作し、成績はブラウザ内（localStorage）に保存されます。サーバー不要。

## ファイル構成

- `kokugo_app.html` … アプリ本体（これを開く）
- `kokugo_data.js` … 問題データ
- `kanken_mode.js` … 漢検対策モード（分野別対策・模擬試験・合格可能性の判定。今は3級。正解すると大問に合ったジャンルのレベルが上がる）
- `kanken3_data.js` … 漢検の級別配当漢字と、漢検3級用に作った問題
- `kanken3_data2.js` … 漢検3級の追加問題（部首の形・四字熟語・熟語の構成・対義語類義語・送りがな・誤字訂正・同音異字）

## 公開方法（GitHub Pages）

1. このリポジトリをGitHubにプッシュする
2. GitHubのリポジトリ画面で `Settings` → `Pages` を開く
3. `Source` を `Deploy from a branch`、ブランチを `main`、フォルダを `/ (root)` にして保存
4. 数分後、`https://（ユーザー名）.github.io/（リポジトリ名）/kokugo_app.html` でアクセスできるようになる
