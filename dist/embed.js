(function () {
    const ROOT_ID = "ai-chatbot-root";
    const script = document.currentScript;
    const FLOW_URL = (script && script.getAttribute("data-flow")) || window.CHATBOT_FLOW_URL;
    const LINE_URL = (script && script.getAttribute("data-line")) || window.CHATBOT_LINE_URL || "https://line.me/R/ti/p/@sample-link";
    const DEFAULTS = { typingDelayMs: 500, enableBack: true, progress: true };
    const state = { flow: null, stepIndex: 0, answers: {}, history: [], isBusy: false };

   function el(tag, attrs = {}, children = []) {
         const e = document.createElement(tag);
         Object.entries(attrs).forEach(([k, v]) => {
                 if (k === "class") e.className = v;
                 else if (k === "html") e.innerHTML = v;
                 else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
                 else e.setAttribute(k, v);
         });
         (Array.isArray(children) ? children : [children]).forEach((c) => {
                 if (c === null || c === undefined) return;
                 e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
         });
         return e;
   }

   function track(eventName, params = {}) {
         try { if (window.gtag) window.gtag("event", eventName, params); } catch (_) {}
   }

   function matchCond(answerValue, op, expected) {
         if (op === "eq") return answerValue === expected;
         if (op === "neq") return answerValue !== expected;
         if (op === "in") return Array.isArray(expected) && expected.includes(answerValue);
         if (op === "nin") return Array.isArray(expected) && !expected.includes(answerValue);
         return false;
   }

   function evalWhen(whenArr, answers) {
         if (!Array.isArray(whenArr) || whenArr.length === 0) return true;
         return whenArr.every((c) => matchCond(answers[c.id], c.op || "eq", c.value));
   }

   function decideType(flow, answers) {
         const rules = (flow && flow.rules) || [];
         for (const r of rules) { if (evalWhen(r.when, answers)) return r.then; }
         return flow.defaultType || Object.keys(flow.results || {})[0] || "A";
   }

   function render(root, ui) { root.innerHTML = ""; root.appendChild(ui.wrap); }

   function buildUI(flow) {
         const cfg = { ...DEFAULTS, ...(flow.ui || {}) };
         const wrap = el("div", { class: "ai-chat-wrap" });
         const header = el("div", { class: "ai-chat-header" }, [
                 el("div", { class: "ai-chat-title" }, [flow.title || "診断チャット"]),
                 cfg.progress ? el("div", { class: "ai-progress" }) : null,
               ]);
         const log = el("div", { class: "ai-log", id: "ai-log" });
         const footer = el("div", { class: "ai-footer" });
         const backBtn = el("button", { class: "ai-back", type: "button", onclick: () => onBack(flow, cfg), disabled: !cfg.enableBack }, ["戻る"]);
         const resetBtn = el("button", { class: "ai-reset", type: "button", onclick: () => onReset(flow, cfg) }, ["最初から"]);
         footer.appendChild(backBtn);
         footer.appendChild(resetBtn);
         wrap.appendChild(header);
         wrap.appendChild(log);
         wrap.appendChild(footer);
         return { wrap, header, log, footer, backBtn, resetBtn, cfg };
   }

   function updateProgress(flow, ui) {
         if (!ui.cfg.progress) return;
         const p = ui.header.querySelector(".ai-progress");
         if (!p) return;
         const total = flow.questions.length + 1;
         const current = Math.min(state.stepIndex + 1, total);
         p.textContent = current + "/" + total;
   }

   function appendBubble(ui, role, text, meta = {}) {
         const bubble = el("div", { class: "ai-bubble " + (role === "bot" ? "ai-bot" : "ai-user") }, [
                 el("div", { class: "ai-bubble-text" }, [text]),
               ]);
         if (meta.kind === "options" && Array.isArray(meta.options)) {
                 const opts = el("div", { class: "ai-options" });
                 meta.options.forEach((opt) => {
                           const btn = el("button", { class: "ai-option", type: "button", onclick: () => onAnswer(ui, meta.qid, opt, meta.qtext), disabled: state.isBusy }, [opt.label]);
                           opts.appendChild(btn);
                 });
                 bubble.appendChild(opts);
         }
         ui.log.appendChild(bubble);
         ui.log.scrollTop = ui.log.scrollHeight;
   }

   function setBusy(ui, busy) {
         state.isBusy = busy;
         ui.wrap.classList.toggle("ai-busy", busy);
         ui.log.querySelectorAll("button.ai-option").forEach((b) => (b.disabled = busy));
         ui.backBtn.disabled = busy || state.stepIndex === 0 || !ui.cfg.enableBack;
         ui.resetBtn.disabled = busy ? true : false;
   }

   function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

   async function botSay(ui, text, delayMs) {
         setBusy(ui, true);
         const typing = el("div", { class: "ai-typing" }, ["入力中…"]);
         ui.log.appendChild(typing);
         ui.log.scrollTop = ui.log.scrollHeight;
         await sleep(delayMs);
         typing.remove();
         appendBubble(ui, "bot", text);
         state.history.push({ role: "bot", text });
         setBusy(ui, false);
   }

   async function showQuestion(flow, ui) {
         updateProgress(flow, ui);
         const q = flow.questions[state.stepIndex];
         await botSay(ui, q.text, ui.cfg.typingDelayMs);
         appendBubble(ui, "bot", "選択してください", { kind: "options", qid: q.id, qtext: q.text, options: q.options });
         track("chat_step_view", { step_index: state.stepIndex, question_id: q.id, flow: flow.slug });
   }

   async function showResult(flow, ui) {
         updateProgress(flow, ui);
         const type = decideType(flow, state.answers);
         const r = flow.results[type] || flow.results[flow.defaultType] || Object.values(flow.results)[0];
         const reason = (flow.reasons && flow.reasons[type]) || "";
         await botSay(ui, "診断結果：" + r.title, ui.cfg.typingDelayMs);
         await botSay(ui, r.body, 250);
         if (reason) { await botSay(ui, "理由：" + reason, 250); }
         const cta = el("a", { class: "ai-cta", href: LINE_URL, target: "_blank", rel: "noopener", onclick: () => track("chat_line_click", { type, flow: flow.slug }) }, [flow.ctaText || "無料ロードマップをLINEで受け取る"]);
         const ctaWrap = el("div", { class: "ai-cta-wrap" }, [cta]);
         ui.log.appendChild(ctaWrap);
         ui.log.scrollTop = ui.log.scrollHeight;
         track("chat_complete", { type, flow: flow.slug });
   }

   async function onAnswer(ui, qid, opt, qtext) {
         const flow = state.flow;
         const q = flow.questions[state.stepIndex];
         if (!q || q.id !== qid) return;
         appendBubble(ui, "user", opt.label);
         state.history.push({ role: "user", text: opt.label });
         state.answers[qid] = opt.value;
         track("chat_step_answer", { step_index: state.stepIndex, question_id: qid, value: opt.value, flow: flow.slug });
         state.stepIndex += 1;
         if (state.stepIndex < flow.questions.length) { await showQuestion(flow, ui); }
         else { await showResult(flow, ui); }
   }

   async function onBack(flow, cfg) {
         if (state.isBusy) return;
         if (state.stepIndex === 0) return;
         const prevIndex = state.stepIndex - 1;
         const prevQ = flow.questions[prevIndex];
         if (!prevQ) return;
         delete state.answers[prevQ.id];
         state.stepIndex = prevIndex;
         await rerender(flow, cfg, { reason: "back" });
         track("chat_back", { step_index: state.stepIndex, flow: flow.slug });
   }

   async function onReset(flow, cfg) {
         if (state.isBusy) return;
         state.stepIndex = 0;
         state.answers = {};
         state.history = [];
         await rerender(flow, cfg, { reason: "reset" });
         track("chat_reset", { flow: flow.slug });
   }

   async function rerender(flow, cfg, meta = {}) {
         const root = document.getElementById(ROOT_ID);
         if (!root) return;
         const ui = buildUI(flow);
         render(root, ui);
         track("chat_start", { flow: flow.slug, reason: meta.reason || "init" });
         if (flow.intro) { await botSay(ui, flow.intro, 200); }
         await showQuestion(flow, ui);
   }

   async function loadFlow(url) {
         const r = await fetch(url, { cache: "no-store" });
         if (!r.ok) throw new Error("Flow fetch failed: " + r.status);
         const flow = await r.json();
         if (!flow.questions || !Array.isArray(flow.questions)) throw new Error("Invalid flow: questions");
         if (!flow.results || typeof flow.results !== "object") throw new Error("Invalid flow: results");
         flow.slug = flow.slug || "default";
         flow.ui = flow.ui || {};
         flow.title = flow.title || "診断チャット";
         flow.ctaText = flow.ctaText || "無料ロードマップをLINEで受け取る";
         return flow;
   }

   async function init() {
         if (!FLOW_URL) { console.error("CHATBOT: data-flow is missing"); return; }
         const root = document.getElementById(ROOT_ID);
         if (!root) return;
         try {
                 state.flow = await loadFlow(FLOW_URL);
                 await rerender(state.flow, state.flow.ui, { reason: "init" });
         } catch (e) {
                 console.error(e);
                 root.innerHTML = '<div style="padding:16px;border:1px solid #eee;border-radius:8px;">診断の読み込みに失敗しました。ページを再読み込みしてください。</div>';
         }
   }

   init();
})();
