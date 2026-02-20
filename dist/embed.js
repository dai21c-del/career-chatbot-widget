/* Career Chatbot Widget — embed.js v1.0.0
 *
 * Usage:
 *   <div id="career-chatbot-widget" data-flow="healthcare-it"></div>
 *   <script src="https://your-cdn/dist/embed.js"></script>
 *
 * URL parameters recognised on the embedding page:
 *   flow=<flow-id>     Override which flow JSON to load  (default: healthcare-it)
 *   variant=<name>     Load flow-<id>-<name>.json; falls back to base flow on 404
 *   utm_source / utm_medium / utm_campaign   Pass-through to LINE URL
 */
(function (global) {
  'use strict';

  /* ── Constants ─────────────────────────────────────────── */
  var VERSION     = '1.0.0';
  var STORAGE_KEY = 'ccw_state';

  /** Derive the base URL from the <script> tag so the widget
   *  finds its sibling JSON/CSS files regardless of CDN path. */
  var BASE_URL = (function () {
    var scripts = document.querySelectorAll('script[src*="embed.js"]');
    if (scripts.length) {
      var src = scripts[scripts.length - 1].src;
      return src.slice(0, src.lastIndexOf('/') + 1);
    }
    return 'https://dai21c-del.github.io/career-chatbot-widget/dist/';
  }());

  /* ── Helpers ────────────────────────────────────────────── */

  /** Parse query-string of the *embedding page* (not the widget URL). */
  function parsePageParams() {
    var out = {};
    var qs  = (global.location.search || '').replace(/^\?/, '');
    if (!qs) return out;
    qs.split('&').forEach(function (pair) {
      var idx = pair.indexOf('=');
      if (idx === -1) return;
      var k = decodeURIComponent(pair.slice(0, idx));
      var v = decodeURIComponent(pair.slice(idx + 1));
      out[k] = v;
    });
    return out;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g,  '&amp;')
      .replace(/</g,  '&lt;')
      .replace(/>/g,  '&gt;')
      .replace(/"/g,  '&quot;')
      .replace(/'/g,  '&#39;');
  }

  function buildQueryString(params) {
    return Object.keys(params)
      .filter(function (k) { return params[k] !== null && params[k] !== undefined && params[k] !== ''; })
      .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); })
      .join('&');
  }

  /* ── Task D: localStorage state management (design) ────── */
  var State = {
    /** Persist conversation state so re-visitors can resume. */
    save: function (flowId, stepId, answers) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          flow:        flowId,
          currentStep: stepId,
          answers:     answers,
          savedAt:     Date.now()
        }));
      } catch (_) { /* quota / private-mode – fail silently */ }
    },

    /**
     * Load saved state.
     * Returns null if absent, corrupt, or older than 24 h.
     */
    load: function () {
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        var s = JSON.parse(raw);
        if (Date.now() - s.savedAt > 86400000) {   // 24 h expiry
          localStorage.removeItem(STORAGE_KEY);
          return null;
        }
        return s;
      } catch (_) { return null; }
    },

    clear: function () {
      try { localStorage.removeItem(STORAGE_KEY); } catch (_) { /* ignore */ }
    }
  };

  /* ── Flow loading ───────────────────────────────────────── */

  function flowUrl(flowId, variant) {
    var name = variant ? ('flow-' + flowId + '-' + variant + '.json')
                       : ('flow-' + flowId + '.json');
    return BASE_URL + name;
  }

  function fetchJson(url, cb) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url);
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status === 200) {
        try { cb(null, JSON.parse(xhr.responseText)); }
        catch (e) { cb(new Error('JSON parse error: ' + e.message)); }
      } else {
        cb(new Error('HTTP ' + xhr.status + ' loading ' + url));
      }
    };
    xhr.send();
  }

  /* ── Result computation ─────────────────────────────────── */

  /**
   * Walk through all steps, find the chosen answer for each,
   * accumulate scores, and return the highest-scoring result key.
   *
   * Flow JSON choice format:
   *   { "label": "...", "value": "...", "next": "q2", "score": { "A": 2, "B": 1 } }
   */
  function computeResult(flow, answers) {
    var scores = {};

    flow.steps.forEach(function (step) {
      var chosen = answers[step.id];
      if (!chosen || !step.choices) return;
      step.choices.forEach(function (choice) {
        if (choice.value !== chosen || !choice.score) return;
        Object.keys(choice.score).forEach(function (type) {
          scores[type] = (scores[type] || 0) + choice.score[type];
        });
      });
    });

    var best = null, top = -1;
    Object.keys(scores).forEach(function (t) {
      if (scores[t] > top) { top = scores[t]; best = t; }
    });

    // Fallback: first key in results object
    if (!best && flow.results) best = Object.keys(flow.results)[0];
    return best || 'A';
  }

  /* ── Task B: LINE URL builder ───────────────────────────── */

  /**
   * Builds the LINE deep-link including:
   *   flow=<flow-id>  type=<result>  utm_source  utm_medium  utm_campaign
   *
   * Example:
   *   https://line.me/R/ti/p/@your-line-id?flow=healthcare-it&type=A&utm_source=chatbot&utm_medium=widget&utm_campaign=healthcare-it
   */
  function buildLineUrl(flow, resultType, pageParams) {
    var result  = (flow.results || {})[resultType] || {};
    var lineId  = result.line_id || flow.line_id || '@your-line-id';

    var params = {
      flow:         flow.id,
      type:         resultType,
      utm_source:   pageParams.utm_source   || flow.utm_source   || 'chatbot',
      utm_medium:   pageParams.utm_medium   || flow.utm_medium   || 'widget',
      utm_campaign: pageParams.utm_campaign || flow.utm_campaign || flow.id
    };

    return 'https://line.me/R/ti/p/' + lineId + '?' + buildQueryString(params);
  }

  /* ── CSS injection ──────────────────────────────────────── */

  function injectStyles() {
    if (document.getElementById('ccw-styles')) return;
    var link  = document.createElement('link');
    link.id   = 'ccw-styles';
    link.rel  = 'stylesheet';
    link.href = BASE_URL + 'styles.css';
    document.head.appendChild(link);
  }

  /* ── Widget class ───────────────────────────────────────── */

  function Widget(container, flow, pageParams) {
    this.container  = container;
    this.flow       = flow;
    this.pageParams = pageParams;
    this.answers    = {};
    this.currentId  = flow.steps[0].id;
  }

  Widget.prototype.init = function () {
    var c = this.container;
    c.classList.add('ccw-widget');
    c.innerHTML =
      '<div class="ccw-header"><span class="ccw-title">' +
        escapeHtml(this.flow.title) +
      '</span></div>' +
      '<div class="ccw-messages"></div>' +
      '<div class="ccw-input-area"></div>';

    this._msgs  = c.querySelector('.ccw-messages');
    this._input = c.querySelector('.ccw-input-area');
    this._advanceTo(this.currentId);
  };

  /** Show the step identified by stepId with a typing animation. */
  Widget.prototype._advanceTo = function (stepId) {
    var self = this;
    var step = this._step(stepId);
    if (!step) return;
    this.currentId = stepId;

    // Persist state (Task D)
    State.save(this.flow.id, stepId, this.answers);

    this._showTyping();
    setTimeout(function () {
      self._removeTyping();
      self._addBotMsg(step.message);
      if (step.type === 'choice' && step.choices) {
        self._renderChoices(step);
      }
    }, 700);
  };

  Widget.prototype._step = function (id) {
    for (var i = 0; i < this.flow.steps.length; i++) {
      if (this.flow.steps[i].id === id) return this.flow.steps[i];
    }
    return null;
  };

  Widget.prototype._addBotMsg = function (text) {
    var row = document.createElement('div');
    row.className = 'ccw-message ccw-bot';
    row.innerHTML = '<div class="ccw-bubble">' + escapeHtml(text) + '</div>';
    this._msgs.appendChild(row);
    this._scroll();
  };

  Widget.prototype._addUserMsg = function (text) {
    var row = document.createElement('div');
    row.className = 'ccw-message ccw-user';
    row.innerHTML = '<div class="ccw-bubble">' + escapeHtml(text) + '</div>';
    this._msgs.appendChild(row);
    this._scroll();
  };

  Widget.prototype._showTyping = function () {
    var el = document.createElement('div');
    el.className = 'ccw-typing';
    el.innerHTML =
      '<div class="ccw-typing-dots">' +
        '<span></span><span></span><span></span>' +
      '</div>';
    this._msgs.appendChild(el);
    this._scroll();
  };

  Widget.prototype._removeTyping = function () {
    var el = this._msgs.querySelector('.ccw-typing');
    if (el) el.parentNode.removeChild(el);
  };

  Widget.prototype._renderChoices = function (step) {
    var self = this;
    this._input.innerHTML = '';
    step.choices.forEach(function (choice) {
      var btn      = document.createElement('button');
      btn.type     = 'button';
      btn.className = 'ccw-choice-btn';
      btn.textContent = choice.label;
      btn.addEventListener('click', function () {
        self._pick(step, choice);
      });
      self._input.appendChild(btn);
    });
  };

  Widget.prototype._pick = function (step, choice) {
    this.answers[step.id] = choice.value;
    this._addUserMsg(choice.label);
    this._input.innerHTML = '';          // remove buttons immediately

    if (choice.next) {
      this._advanceTo(choice.next);
    } else {
      this._showResult();
    }
  };

  Widget.prototype._showResult = function () {
    var self       = this;
    var resultType = computeResult(this.flow, this.answers);
    var result     = (this.flow.results || {})[resultType] || {};
    var msg        = result.message || 'ご回答ありがとうございました！結果をLINEでお送りします。';

    this._showTyping();
    setTimeout(function () {
      self._removeTyping();
      self._addBotMsg(msg);

      setTimeout(function () {
        var lineUrl = buildLineUrl(self.flow, resultType, self.pageParams);
        var a       = document.createElement('a');
        a.className  = 'ccw-line-btn';
        a.href       = lineUrl;
        a.target     = '_blank';
        a.rel        = 'noopener noreferrer';
        a.innerHTML  =
          '<span class="ccw-line-icon">LINE</span>' +
          '詳しい結果をLINEで受け取る';
        self._input.innerHTML = '';
        self._input.appendChild(a);

        // Clear saved state once the user has reached the result
        State.clear();
      }, 400);
    }, 700);
  };

  Widget.prototype._scroll = function () {
    this._msgs.scrollTop = this._msgs.scrollHeight;
  };

  /* ── Task C: variant-aware flow loading ─────────────────── */

  /**
   * Load flow with optional variant (e.g. variant=ads → flow-healthcare-it-ads.json).
   * Falls back to the base flow when the variant file returns a non-200 response.
   */
  function loadFlowWithFallback(flowId, variant, cb) {
    if (variant) {
      fetchJson(flowUrl(flowId, variant), function (err, flow) {
        if (!err) return cb(null, flow);
        // Variant file not found – fall back silently to base flow
        fetchJson(flowUrl(flowId, ''), cb);
      });
    } else {
      fetchJson(flowUrl(flowId, ''), cb);
    }
  }

  /* ── Bootstrap ──────────────────────────────────────────── */

  function boot() {
    injectStyles();

    // Find or create the host element
    var el = document.getElementById('career-chatbot-widget');
    if (!el) {
      el    = document.createElement('div');
      el.id = 'career-chatbot-widget';
      document.body.appendChild(el);
    }

    var pageParams = parsePageParams();

    // Priority for flow: data-flow attribute > ?flow= param > default
    var dataset = el.dataset || {};
    var flowId  = dataset.flow    || pageParams.flow    || 'healthcare-it';
    var variant = dataset.variant || pageParams.variant || '';

    loadFlowWithFallback(flowId, variant, function (err, flow) {
      if (err) {
        el.innerHTML =
          '<p style="color:#c00;padding:16px;text-align:center">' +
          'チャットボットの読み込みに失敗しました。</p>';
        return;
      }
      new Widget(el, flow, pageParams).init();
    });
  }

  // Run after DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  // Expose version for debugging
  global.CareerChatbotWidget = { version: VERSION };

}(window));
