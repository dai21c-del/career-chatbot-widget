# career-chatbot-widget

転職アフィリエイト事業向けのチャットボットウィジェットです。

## Raw URL（main固定）

以下の4本を使用してください。

1. https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/embed.js
2. https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/styles.css
3. https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/flow-healthcare-it.json
4. https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/flow-engineer-roadmap.json

## WordPress埋め込み例

### 医療→IT

```html
<link rel="stylesheet" href="https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/styles.css" />
<div id="ai-chatbot-root"></div>
<script
  src="https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/embed.js"
  data-flow="https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/flow-healthcare-it.json"
  data-line="https://line.me/R/ti/p/@sample-link"
  defer
></script>
```

### 未経験→エンジニア

```html
<link rel="stylesheet" href="https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/styles.css" />
<div id="ai-chatbot-root"></div>
<script
  src="https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/embed.js"
  data-flow="https://raw.githubusercontent.com/dai21c-del/career-chatbot-widget/main/dist/flow-engineer-roadmap.json"
  data-line="https://line.me/R/ti/p/@sample-link"
  defer
></script>
```
