# career-chatbot-widget

転職アフィリエイト事業向けのキャリア診断チャットボットウィジェットです。

## Raw URL ルール（WordPress 埋め込み用）

`raw.githubusercontent.com` を使う場合は、必ず `.../main/...` 形式を使用してください。  
ブランチ参照形式の URL は使用しません。

正しい URL:

- https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/embed.js
- https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/styles.css
- https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/flow-healthcare-it.json
- https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/flow-engineer-roadmap.json

## WordPress 埋め込み例コード

### 医療ITフロー

```html
<!-- Career Chatbot Widget -->
<link rel="stylesheet" href="https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/styles.css">
<div id="ai-chatbot-root"></div>
<script
  src="https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/embed.js"
  data-flow="https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/flow-healthcare-it.json">
</script>
```

### エンジニアロードマップフロー

```html
<!-- Career Chatbot Widget -->
<link rel="stylesheet" href="https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/styles.css">
<div id="ai-chatbot-root"></div>
<script
  src="https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/embed.js"
  data-flow="https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/flow-engineer-roadmap.json">
</script>
```

## テンプレート

- 埋め込み例: `examples/wordpress-embed-example.html`
- 今後生成用テンプレート: `templates/wordpress-embed-template.html`
