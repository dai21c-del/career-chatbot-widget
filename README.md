# career-chatbot-widget

Career diagnosis widget for landing pages and WordPress.

## What is included (v1 hardening)

The following deployable files are generated under `dist/`:

- `dist/embed.js`
- `dist/styles.css`
- `dist/flow-healthcare-it.json`
- `dist/flow-engineer-roadmap.json`

## Functional requirements covered

### 1) LINE hand-off includes `type`, `flow`, and UTM

When the user reaches a result, the LINE link is generated as:

```text
https://line.me/R/ti/p/@sample-link?flow=<flow-id>&type=<result-type>&utm=<summary>&utm_source=...&utm_medium=...
```

Behavior:

- `flow`: current flow ID (example: `healthcare-it`)
- `type`: calculated result type (example: `A`, `B`, ...)
- `utm`: summarized UTM string (or `direct` if no UTM in page URL)
- `utm_*`: any existing `utm_` query params from the page URL are forwarded as-is

### 2) Simple flow switching by entrance (`variant`)

If page URL includes `variant=ads`, widget tries to load:

```text
flow-<flow-id>-ads.json
```

If that file is not found, it falls back automatically to:

```text
flow-<flow-id>.json
```

This is the "simple version" for this week.

### 3) State persistence design (restore next sprint)

Current version saves progress snapshots into `localStorage` after each answer and at completion.
Automatic restoration is intentionally not enabled yet.

Storage key format:

```text
career-chatbot-widget:v1:<flow-id>:<variant-or-default>
```

Saved payload fields:

- `schemaVersion`
- `flow`
- `variant`
- `stage` (`in_progress` / `completed`)
- `savedAt`
- `currentQuestionIndex`
- `answers`
- `scores`
- `resultType`

## WordPress embed instructions

### 1. Add container + script in Custom HTML block

```html
<div id="career-chatbot-widget"></div>
<script
  src="https://cdn.jsdelivr.net/gh/<OWNER>/<REPO>@main/dist/embed.js"
  data-target="#career-chatbot-widget"
  data-flow="healthcare-it"
  data-line-url="https://line.me/R/ti/p/@sample-link"
></script>
```

Notes:

- `data-flow` can be `healthcare-it` or `engineer-roadmap`.
- Page URL query `flow=` overrides `data-flow`.
- Page URL query `variant=` (example: `variant=ads`) enables variant lookup.

### 2. (Optional) Explicitly include stylesheet

`embed.js` auto-injects `styles.css`, but explicit include is also valid:

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/gh/<OWNER>/<REPO>@main/dist/styles.css"
/>
```

### 3. Verify on published page

Checklist:

1. Widget loads and questions are clickable.
2. Final LINE button URL contains `flow=...` and `type=...`.
3. If page has UTM query params, LINE URL includes `utm` + `utm_*`.
4. With `?variant=ads`, widget tries `flow-*-ads.json` then falls back.

## Flow JSON schema (minimum)

```json
{
  "flow": "healthcare-it",
  "title": "Flow title",
  "description": "Flow description",
  "lineUrl": "https://line.me/R/ti/p/@sample-link",
  "resultOrder": ["A", "B", "C"],
  "results": {
    "A": { "title": "Result A", "description": "..." }
  },
  "questions": [
    {
      "id": "q1",
      "text": "Question text",
      "options": [
        { "id": "q1a", "label": "Option text", "weights": { "A": 2 } }
      ]
    }
  ]
}
```
