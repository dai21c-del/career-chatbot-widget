(function () {
  "use strict";

  var STORAGE_NAMESPACE = "career-chatbot-widget";
  var STORAGE_VERSION = 1;
  var DEFAULT_FLOW = "healthcare-it";
  var DEFAULT_VARIANT = "";
  var DEFAULT_LINE_URL = "https://line.me/R/ti/p/@sample-link";

  function sanitizeSlug(value, fallback) {
    if (typeof value !== "string") {
      return fallback;
    }
    var normalized = value.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    return normalized || fallback;
  }

  function safeNumber(value) {
    var parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function joinUrl(basePath, fileName) {
    try {
      var baseUrl = new URL(basePath, window.location.href);
      return new URL(fileName, baseUrl).toString();
    } catch (_error) {
      var slashBase = basePath.endsWith("/") ? basePath : basePath + "/";
      return slashBase + fileName;
    }
  }

  function resolveBasePath(scriptTag) {
    var dataBasePath = scriptTag && scriptTag.dataset ? scriptTag.dataset.basePath : "";
    if (dataBasePath) {
      return dataBasePath;
    }
    if (scriptTag && scriptTag.src) {
      try {
        var scriptUrl = new URL(scriptTag.src, window.location.href);
        var trimmedPath = scriptUrl.pathname.substring(0, scriptUrl.pathname.lastIndexOf("/") + 1);
        scriptUrl.pathname = trimmedPath;
        scriptUrl.search = "";
        scriptUrl.hash = "";
        return scriptUrl.toString();
      } catch (_error) {
        return "./dist/";
      }
    }
    return "./dist/";
  }

  function getCurrentScriptTag() {
    if (document.currentScript) {
      return document.currentScript;
    }
    var scripts = document.getElementsByTagName("script");
    return scripts.length ? scripts[scripts.length - 1] : null;
  }

  function getConfig(scriptTag) {
    var params = new URLSearchParams(window.location.search);
    var data = scriptTag && scriptTag.dataset ? scriptTag.dataset : {};
    var flow = sanitizeSlug(params.get("flow") || data.flow, DEFAULT_FLOW);
    var variant = sanitizeSlug(params.get("variant") || data.variant, DEFAULT_VARIANT);
    var target = data.target || "#career-chatbot-widget";

    return {
      flow: flow,
      variant: variant,
      target: target,
      basePath: resolveBasePath(scriptTag),
      lineUrl: data.lineUrl || "",
      debug: data.debug === "1" || data.debug === "true"
    };
  }

  function ensureStylesheet(basePath) {
    if (document.querySelector("link[data-career-widget-style='1']")) {
      return;
    }

    var cssUrl = joinUrl(basePath, "styles.css");
    var links = document.querySelectorAll("link[rel='stylesheet']");
    for (var i = 0; i < links.length; i += 1) {
      if (links[i].href === cssUrl) {
        links[i].setAttribute("data-career-widget-style", "1");
        return;
      }
    }

    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = cssUrl;
    link.setAttribute("data-career-widget-style", "1");
    document.head.appendChild(link);
  }

  function getStorageKey(flowId, variant) {
    var variantPart = variant || "default";
    return STORAGE_NAMESPACE + ":v" + STORAGE_VERSION + ":" + flowId + ":" + variantPart;
  }

  function saveState(flowId, variant, state, stage) {
    if (!window.localStorage) {
      return;
    }
    var payload = {
      schemaVersion: STORAGE_VERSION,
      flow: flowId,
      variant: variant || "default",
      stage: stage,
      savedAt: new Date().toISOString(),
      currentQuestionIndex: state.questionIndex,
      answers: state.answers,
      scores: state.scores,
      resultType: state.resultType
    };
    try {
      window.localStorage.setItem(getStorageKey(flowId, variant), JSON.stringify(payload));
    } catch (_error) {
      // Intentionally ignored. Storage is best-effort only.
    }
  }

  // Design for next sprint: this shape enables resume-from-state implementation.
  function readSavedState(flowId, variant) {
    if (!window.localStorage) {
      return null;
    }
    try {
      var raw = window.localStorage.getItem(getStorageKey(flowId, variant));
      return raw ? JSON.parse(raw) : null;
    } catch (_error) {
      return null;
    }
  }

  function clearSavedState(flowId, variant) {
    if (!window.localStorage) {
      return;
    }
    try {
      window.localStorage.removeItem(getStorageKey(flowId, variant));
    } catch (_error) {
      // Intentionally ignored. Storage is best-effort only.
    }
  }

  async function loadFlow(config) {
    var candidates = [];
    if (config.variant) {
      candidates.push("flow-" + config.flow + "-" + config.variant + ".json");
    }
    candidates.push("flow-" + config.flow + ".json");

    var lastError = null;
    for (var i = 0; i < candidates.length; i += 1) {
      var fileName = candidates[i];
      var url = joinUrl(config.basePath, fileName);
      try {
        var response = await fetch(url, { credentials: "omit" });
        if (!response.ok) {
          var badResponseError = new Error("Failed to fetch " + fileName + " (" + response.status + ")");
          badResponseError.status = response.status;
          throw badResponseError;
        }
        var json = await response.json();
        json.__loadedFile = fileName;
        return json;
      } catch (error) {
        lastError = error;
        var canFallback = i === 0 && Boolean(config.variant);
        if (canFallback) {
          continue;
        }
      }
    }

    throw lastError || new Error("Flow JSON could not be loaded.");
  }

  function normalizeFlow(rawFlow, config) {
    if (!rawFlow || typeof rawFlow !== "object") {
      throw new Error("Flow JSON is invalid.");
    }

    var flowId = sanitizeSlug(rawFlow.flow || rawFlow.id, config.flow);
    var title = typeof rawFlow.title === "string" ? rawFlow.title : "Career Diagnostic";
    var description = typeof rawFlow.description === "string" ? rawFlow.description : "";
    var lineUrl = config.lineUrl
      || (typeof rawFlow.lineUrl === "string" && rawFlow.lineUrl.trim() ? rawFlow.lineUrl.trim() : "")
      || DEFAULT_LINE_URL;

    var rawResults = rawFlow.results && typeof rawFlow.results === "object" ? rawFlow.results : {};
    var resultKeys = Object.keys(rawResults);
    if (!resultKeys.length) {
      throw new Error("Flow JSON must contain results.");
    }

    var resultOrder = Array.isArray(rawFlow.resultOrder) && rawFlow.resultOrder.length
      ? rawFlow.resultOrder
      : resultKeys;
    var normalizedResults = {};
    for (var r = 0; r < resultOrder.length; r += 1) {
      var type = String(resultOrder[r]);
      var result = rawResults[type] || {};
      normalizedResults[type] = {
        title: typeof result.title === "string" ? result.title : "Result " + type,
        description: typeof result.description === "string" ? result.description : ""
      };
    }

    var rawQuestions = Array.isArray(rawFlow.questions) ? rawFlow.questions : [];
    var questions = [];
    for (var i = 0; i < rawQuestions.length; i += 1) {
      var question = rawQuestions[i] || {};
      var questionId = sanitizeSlug(question.id, "q" + (i + 1));
      var questionText = typeof question.text === "string" ? question.text : "";
      var rawOptions = Array.isArray(question.options) ? question.options : [];
      var options = [];

      for (var o = 0; o < rawOptions.length; o += 1) {
        var option = rawOptions[o] || {};
        var optionId = sanitizeSlug(option.id, questionId + "-o" + (o + 1));
        var label = typeof option.label === "string" ? option.label : "";
        if (!label) {
          continue;
        }

        var weights = {};
        var rawWeights = option.weights && typeof option.weights === "object" ? option.weights : {};
        for (var k = 0; k < resultOrder.length; k += 1) {
          var resultType = String(resultOrder[k]);
          if (Object.prototype.hasOwnProperty.call(rawWeights, resultType)) {
            weights[resultType] = safeNumber(rawWeights[resultType]);
          }
        }

        options.push({
          id: optionId,
          label: label,
          weights: weights
        });
      }

      if (questionText && options.length) {
        questions.push({
          id: questionId,
          text: questionText,
          options: options
        });
      }
    }

    if (!questions.length) {
      throw new Error("Flow JSON must contain at least one question.");
    }

    return {
      flow: flowId,
      title: title,
      description: description,
      lineUrl: lineUrl,
      resultOrder: resultOrder.map(String),
      questions: questions,
      results: normalizedResults
    };
  }

  function getUtmFromPage() {
    var params = new URLSearchParams(window.location.search);
    var utm = {};

    params.forEach(function (value, key) {
      if (key === "utm" || key.indexOf("utm_") === 0) {
        utm[key] = value;
      }
    });

    return utm;
  }

  function buildUtmSummary(utmMap) {
    if (!utmMap || !Object.keys(utmMap).length) {
      return "direct";
    }
    if (utmMap.utm) {
      return utmMap.utm;
    }

    var standardOrder = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
    var parts = [];
    for (var i = 0; i < standardOrder.length; i += 1) {
      var key = standardOrder[i];
      if (utmMap[key]) {
        parts.push(key.replace("utm_", "") + ":" + utmMap[key]);
      }
    }
    return parts.length ? parts.join("|") : "tracked";
  }

  function buildLineUrl(baseUrl, flowId, resultType) {
    var destination;
    try {
      destination = new URL(baseUrl || DEFAULT_LINE_URL, window.location.href);
    } catch (_error) {
      destination = new URL(DEFAULT_LINE_URL);
    }

    destination.searchParams.set("flow", flowId);
    destination.searchParams.set("type", resultType);

    var utm = getUtmFromPage();
    destination.searchParams.set("utm", buildUtmSummary(utm));
    Object.keys(utm).forEach(function (key) {
      destination.searchParams.set(key, utm[key]);
    });

    return destination.toString();
  }

  function pickResultType(flow, scores) {
    var resultOrder = flow.resultOrder;
    var selected = resultOrder[0];
    var maxScore = -Infinity;
    for (var i = 0; i < resultOrder.length; i += 1) {
      var type = resultOrder[i];
      var score = safeNumber(scores[type]);
      if (score > maxScore) {
        selected = type;
        maxScore = score;
      }
    }
    return selected;
  }

  function createElement(tag, className, text) {
    var el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    if (typeof text === "string") {
      el.textContent = text;
    }
    return el;
  }

  function renderError(container, message) {
    container.innerHTML = "";
    var errorBox = createElement("div", "ccw-error");
    var title = createElement("h3", "ccw-error__title", "Widget failed to load");
    var detail = createElement("p", "ccw-error__detail", message);
    errorBox.appendChild(title);
    errorBox.appendChild(detail);
    container.appendChild(errorBox);
  }

  function createWidget(container, flow, config) {
    container.innerHTML = "";

    var shell = createElement("section", "ccw-shell");
    var header = createElement("header", "ccw-header");
    var title = createElement("h2", "ccw-title", flow.title);
    var description = createElement("p", "ccw-description", flow.description);
    header.appendChild(title);
    if (flow.description) {
      header.appendChild(description);
    }

    var stage = createElement("div", "ccw-stage");
    var footer = createElement("footer", "ccw-footer");
    var note = createElement(
      "small",
      "ccw-note",
      "Result links include flow, type, and UTM parameters for hand-off tracking."
    );
    footer.appendChild(note);

    shell.appendChild(header);
    shell.appendChild(stage);
    shell.appendChild(footer);
    container.appendChild(shell);

    var state = {
      questionIndex: 0,
      answers: [],
      scores: {},
      resultType: ""
    };

    flow.resultOrder.forEach(function (type) {
      state.scores[type] = 0;
    });

    var existingState = readSavedState(flow.flow, config.variant);
    if (config.debug && existingState && window.console && window.console.info) {
      window.console.info("[career-chatbot-widget] saved state detected:", existingState);
    }

    function renderQuestion() {
      var question = flow.questions[state.questionIndex];
      if (!question) {
        renderResult();
        return;
      }

      stage.innerHTML = "";

      var progress = createElement(
        "p",
        "ccw-progress",
        "Question " + (state.questionIndex + 1) + " / " + flow.questions.length
      );
      var questionText = createElement("h3", "ccw-question", question.text);
      var optionList = createElement("div", "ccw-options");

      question.options.forEach(function (option) {
        var button = createElement("button", "ccw-option", option.label);
        button.type = "button";
        button.addEventListener("click", function () {
          state.answers.push({
            questionId: question.id,
            optionId: option.id
          });

          Object.keys(option.weights).forEach(function (resultType) {
            state.scores[resultType] = safeNumber(state.scores[resultType]) + safeNumber(option.weights[resultType]);
          });

          state.questionIndex += 1;
          saveState(flow.flow, config.variant, state, "in_progress");
          renderQuestion();
        });
        optionList.appendChild(button);
      });

      stage.appendChild(progress);
      stage.appendChild(questionText);
      stage.appendChild(optionList);
    }

    function renderResult() {
      stage.innerHTML = "";

      state.resultType = pickResultType(flow, state.scores);
      var result = flow.results[state.resultType] || {
        title: "Result unavailable",
        description: ""
      };

      saveState(flow.flow, config.variant, state, "completed");

      var badge = createElement("p", "ccw-result-type", "TYPE " + state.resultType);
      var resultTitle = createElement("h3", "ccw-result-title", result.title);
      var resultDescription = createElement("p", "ccw-result-description", result.description);

      var actions = createElement("div", "ccw-actions");
      var lineButton = createElement("a", "ccw-line-button", "Continue on LINE");
      lineButton.href = buildLineUrl(flow.lineUrl, flow.flow, state.resultType);
      lineButton.target = "_blank";
      lineButton.rel = "noopener noreferrer";

      var resetButton = createElement("button", "ccw-reset-button", "Start over");
      resetButton.type = "button";
      resetButton.addEventListener("click", function () {
        clearSavedState(flow.flow, config.variant);
        state.questionIndex = 0;
        state.answers = [];
        state.resultType = "";
        flow.resultOrder.forEach(function (type) {
          state.scores[type] = 0;
        });
        renderQuestion();
      });

      actions.appendChild(lineButton);
      actions.appendChild(resetButton);

      stage.appendChild(badge);
      stage.appendChild(resultTitle);
      if (result.description) {
        stage.appendChild(resultDescription);
      }
      stage.appendChild(actions);
    }

    renderQuestion();
  }

  async function bootstrap() {
    var scriptTag = getCurrentScriptTag();
    var config = getConfig(scriptTag);
    ensureStylesheet(config.basePath);

    var container = document.querySelector(config.target);
    if (!container) {
      container = document.createElement("div");
      if (config.target.charAt(0) === "#") {
        container.id = config.target.slice(1);
      }
      document.body.appendChild(container);
    }

    container.innerHTML = "";
    container.classList.add("career-chatbot-widget");
    container.appendChild(createElement("p", "ccw-loading", "Loading widget..."));

    try {
      var rawFlow = await loadFlow(config);
      var flow = normalizeFlow(rawFlow, config);
      createWidget(container, flow, config);
    } catch (error) {
      var message = error && error.message ? error.message : "Unknown error";
      renderError(container, message);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();
