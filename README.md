# career-chatbot-widget

転職アフィリエイト事業向けの埋め込み型キャリア診断チャットボットウィジェットです。

## デモ / CDN URL（GitHub Pages）

```
https://dai21c-del.github.io/career-chatbot-widget/dist/embed.js
https://dai21c-del.github.io/career-chatbot-widget/dist/styles.css
https://dai21c-del.github.io/career-chatbot-widget/dist/flow-healthcare-it.json
https://dai21c-del.github.io/career-chatbot-widget/dist/flow-engineer-roadmap.json
```

> GitHub Pages を有効にする場合：リポジトリ Settings → Pages → Source: `main` branch / `/ (root)` を選択して保存。

---

## 収録フロー

| ファイル | タイトル | 設問数 | 結果タイプ |
|---|---|---|---|
| `flow-healthcare-it.json` | 医療IT転職タイプ診断 | 4 | A 医療現場活用型 / B 医療コンサル型 / C 医療ITエンジニア型 |
| `flow-engineer-roadmap.json` | エンジニアキャリア診断 | 4 | A フロントエンド / B バックエンド / C フルスタック |

---

## LINE への結果引き継ぎ（Task B）

診断完了後に表示される「LINEで受け取る」ボタンは次の形式の URL を生成します。

```
https://line.me/R/ti/p/@your-line-id?flow=healthcare-it&type=A&utm_source=chatbot&utm_medium=widget&utm_campaign=healthcare-it
```

| パラメータ | 内容 |
|---|---|
| `flow` | 使用したフロー ID（`healthcare-it` など） |
| `type` | スコアで決定した結果タイプ（`A` / `B` / `C`） |
| `utm_source` | デフォルト `chatbot`。ページ URL で上書き可 |
| `utm_medium` | デフォルト `widget`。ページ URL で上書き可 |
| `utm_campaign` | デフォルト フロー ID。ページ URL で上書き可 |

**LINE ID の変更方法：** 各 `flow-*.json` の `"line_id"` と `results.*.line_id` を実際の LINE 公式アカウント ID（`@xxxx`）に書き換えてください。

---

## WordPress への貼り付け手順

### 方法①：ブロックエディタ（Gutenberg）

1. 記事または固定ページを開く
2. **＋ ブロックを追加** → 「**カスタム HTML**」を選択
3. 以下のコードをそのまま貼り付ける

```html
<!-- キャリア診断チャットボット ここから -->
<div id="career-chatbot-widget" data-flow="healthcare-it"></div>
<script src="https://dai21c-del.github.io/career-chatbot-widget/dist/embed.js"></script>
<!-- ここまで -->
```

4. 「**公開**」または「**更新**」ボタンをクリック

> **注意：** Gutenberg のデフォルト設定ではスクリプトが除去される場合があります。その場合はプラグイン「**Code Snippets**」や「**Raw HTML**」を利用してください。

### 方法②：クラシックエディタ

1. 記事のエディタ画面で「**テキスト**」タブに切り替える
2. 表示させたい位置に方法①と同じコードを貼り付けて保存

### 方法③：テーマのサイドバー・ウィジェット

1. **外観 → ウィジェット** を開く
2. 「**カスタム HTML**」ウィジェットをサイドバーにドラッグ
3. 同じコードを貼り付けて保存

---

## 入口別フロー切り替え（Task C）

### URL パラメータで切り替え

埋め込みページの URL に `flow=` または `variant=` を付けることでフローを変更できます。

| パターン | 読み込まれるファイル |
|---|---|
| `?flow=engineer-roadmap` | `flow-engineer-roadmap.json` |
| `?flow=healthcare-it&variant=ads` | `flow-healthcare-it-ads.json`（なければ `flow-healthcare-it.json` にフォールバック） |

### `data-` 属性で切り替え

```html
<!-- エンジニア診断を表示 -->
<div id="career-chatbot-widget" data-flow="engineer-roadmap"></div>

<!-- 広告向け特別フロー（なければ通常版にフォールバック） -->
<div id="career-chatbot-widget" data-flow="healthcare-it" data-variant="ads"></div>
```

---

## 離脱復元の設計（Task D）

ウィジェットは回答の途中経過を `localStorage` に自動保存します（キー：`ccw_state`）。

```json
{
  "flow":        "healthcare-it",
  "currentStep": "q3",
  "answers":     { "q1": "medical", "q2": "experienced" },
  "savedAt":     1700000000000
}
```

- 保存期間：**24 時間**（超過すると自動削除）
- 診断完了時は自動的に削除
- 次週以降の実装: `State.load()` の返り値を使って途中のステップから再開するロジックを `boot()` 関数に追加する予定

---

## フロー JSON のカスタマイズ

```json
{
  "id": "my-flow",
  "title": "独自診断タイトル",
  "line_id": "@your-real-line-id",
  "utm_source": "chatbot",
  "utm_medium": "widget",
  "utm_campaign": "my-flow",
  "steps": [
    {
      "id": "q1",
      "message": "最初の質問文",
      "type": "choice",
      "choices": [
        { "label": "選択肢A", "value": "a", "next": "q2", "score": { "A": 2 } },
        { "label": "選択肢B", "value": "b", "next": "q2", "score": { "B": 2 } }
      ]
    }
  ],
  "results": {
    "A": { "message": "Aタイプです！", "line_id": "@your-real-line-id" },
    "B": { "message": "Bタイプです！", "line_id": "@your-real-line-id" }
  }
}
```

- `next` なしの選択肢が最終問として扱われ、その後に結果画面を表示します
- `score` の合計が最も高い結果キーが選ばれます（同点の場合は先のキーが優先）

---

## ファイル構成

```
dist/
  embed.js                     # 埋め込みウィジェット本体
  styles.css                   # ウィジェットのスタイル
  flow-healthcare-it.json      # 医療IT転職診断フロー
  flow-engineer-roadmap.json   # エンジニアキャリア診断フロー
README.md
```
