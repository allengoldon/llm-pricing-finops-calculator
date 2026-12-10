/*
 * DevPulse LLM Pricing & FinOps Calculator Studio — Zero-Upload Browser Controller
 * Strict CSP compatible: no inline scripts, DOM textContent/createElement only, zero eval, connect-src 'none'.
 */
(function () {
  "use strict";

  var Engine = typeof globalThis !== "undefined" ? globalThis.LlmFinopsEngine : null;

  var state = {
    activeMode: "comparator",
    compOutputMode: "csv",
    cacheOutputMode: "md",
    ragOutputMode: "cfo",
    customRates: {},
    lastCompare: null,
    lastCaching: null,
    lastRag: null
  };

  function byId(id) {
    return typeof document !== "undefined" && document.getElementById ? document.getElementById(id) : null;
  }

  function clearChildren(el) {
    while (el && el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function showToast(msg) {
    var toast = byId("toastMsg");
    if (!toast) { return; }
    toast.textContent = msg;
    toast.classList.remove("hidden");
    if (typeof setTimeout === "function") {
      setTimeout(function () {
        toast.classList.add("hidden");
      }, 2500);
    }
  }

  function setAlert(id, msg) {
    var box = byId(id);
    if (!box) { return; }
    if (!msg) {
      box.textContent = "";
      box.classList.add("hidden");
    } else {
      box.textContent = msg;
      box.classList.remove("hidden");
    }
  }

  function applyTheme(theme) {
    if (typeof document === "undefined" || !document.documentElement) { return; }
    var next = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    var btn = byId("themeToggleBtn");
    if (btn) {
      btn.textContent = next === "dark" ? "Light Theme" : "Dark Theme";
    }
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem("devpulse_llm_finops_theme", next);
      }
    } catch (_e) {
      // Ignore storage restrictions
    }
  }

  function initTheme() {
    var saved = "light";
    try {
      if (typeof localStorage !== "undefined") {
        var raw = localStorage.getItem("devpulse_llm_finops_theme");
        if (raw === "dark" || raw === "light") { saved = raw; }
      }
    } catch (_e) {
      saved = "light";
    }
    applyTheme(saved);
    var btn = byId("themeToggleBtn");
    if (btn) {
      btn.addEventListener("click", function () {
        var cur = document.documentElement.getAttribute("data-theme") || "light";
        applyTheme(cur === "dark" ? "light" : "dark");
      });
    }
  }

  function fallbackCopy(content, label) {
    if (typeof document === "undefined" || !document.body) { return; }
    var ta = document.createElement("textarea");
    ta.value = content;
    ta.className = "sr-only-copy";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast((label || "Output") + " copied to clipboard.");
    } catch (_e) {
      showToast("Copy failed — select and copy manually.");
    }
    document.body.removeChild(ta);
  }

  function copyText(text, label) {
    var content = String(text || "");
    if (!content) {
      showToast("Nothing to copy yet.");
      return;
    }
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(content).then(
        function () { showToast((label || "Output") + " copied to clipboard."); },
        function () { fallbackCopy(content, label); }
      );
      return;
    }
    fallbackCopy(content, label);
  }

  function downloadFile(content, filename, mimeType) {
    if (typeof Blob === "undefined" || typeof URL === "undefined" || typeof document === "undefined") { return; }
    var blob = new Blob([content], { type: mimeType || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (typeof setTimeout === "function") {
      setTimeout(function () {
        try { URL.revokeObjectURL(url); } catch (_e) {}
      }, 800);
    }
    showToast("Downloaded " + filename);
  }

  function setActiveTab(mode) {
    state.activeMode = mode;
    var panels = {
      comparator: byId("panelComparator"),
      caching: byId("panelCaching"),
      rag: byId("panelRag")
    };
    var tabs = {
      comparator: byId("modeTabComparator"),
      caching: byId("modeTabCaching"),
      rag: byId("modeTabRag")
    };
    Object.keys(panels).forEach(function (key) {
      if (panels[key]) {
        panels[key].classList.toggle("hidden", key !== mode);
      }
      if (tabs[key]) {
        tabs[key].classList.toggle("active", key === mode);
      }
    });
  }

  function populateModelSelectors() {
    if (!Engine) { return; }
    var selectIds = ["cacheModelSelect", "ragModelSelect"];
    selectIds.forEach(function (selId) {
      var sel = byId(selId);
      if (!sel) { return; }
      var currentVal = sel.value;
      clearChildren(sel);
      Engine.DEFAULT_MODELS.forEach(function (m) {
        var opt = document.createElement("option");
        opt.value = m.id;
        opt.textContent = m.provider + " — " + m.name + " ($" + m.inputPer1M.toFixed(2) + " / $" + m.outputPer1M.toFixed(2) + " per 1M)";
        sel.appendChild(opt);
      });
      if (currentVal) {
        sel.value = currentVal;
      } else {
        sel.value = selId === "cacheModelSelect" ? "claude-sonnet-4" : "gemini-2.5-flash";
      }
    });
  }

  function createRateCell(modelId, field, value) {
    var td = document.createElement("td");
    var input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.step = "0.01";
    input.className = "rate-input";
    input.value = String(value);
    input.setAttribute("aria-label", modelId + " " + field + " USD per 1M");
    input.addEventListener("change", function () {
      var num = Number(input.value);
      if (!Number.isFinite(num) || num < 0) {
        input.value = String(value);
        return;
      }
      if (!state.customRates[modelId]) {
        state.customRates[modelId] = {};
      }
      state.customRates[modelId][field] = num;
      runComparator();
      runCachingSimulator();
      runRagEstimator();
    });
    td.appendChild(input);
    return td;
  }

  function renderComparatorTable(res) {
    var tbody = byId("compTableBody");
    if (!tbody) { return; }
    clearChildren(tbody);
    res.models.forEach(function (row) {
      var tr = document.createElement("tr");
      if (row.id === res.cheapestFit.id) {
        tr.className = "row-highlight";
      } else if (!row.fitsContext) {
        tr.className = "row-overflow";
      }

      var tdModel = document.createElement("td");
      var strong = document.createElement("strong");
      strong.textContent = row.name;
      tdModel.appendChild(strong);
      var br = document.createElement("br");
      tdModel.appendChild(br);
      var sub = document.createElement("span");
      sub.className = "muted-small";
      sub.textContent = row.provider + " · " + Engine.formatCompactNumber(row.contextWindow) + " ctx";
      tdModel.appendChild(sub);
      tr.appendChild(tdModel);

      tr.appendChild(createRateCell(row.id, "inputPer1M", row.inputPer1M));
      tr.appendChild(createRateCell(row.id, "cachedInputPer1M", row.cachedInputPer1M));
      tr.appendChild(createRateCell(row.id, "outputPer1M", row.outputPer1M));

      var td10k = document.createElement("td");
      td10k.textContent = Engine.formatUsd(row.cost10kCallsUsd);
      tr.appendChild(td10k);

      var tdMonthly = document.createElement("td");
      var mStrong = document.createElement("strong");
      mStrong.textContent = Engine.formatUsd(row.monthlyOptimizedUsd);
      tdMonthly.appendChild(mStrong);
      if (row.monthlySavingsUsd > 0.01) {
        var savSpan = document.createElement("div");
        savSpan.className = "muted-small";
        savSpan.textContent = "Saves " + Engine.formatUsd(row.monthlySavingsUsd) + " (-" + row.savingsPct.toFixed(0) + "%)";
        tdMonthly.appendChild(savSpan);
      }
      tr.appendChild(tdMonthly);

      var tdStatus = document.createElement("td");
      var pill = document.createElement("span");
      if (!row.fitsContext) {
        pill.className = "pill pill-danger";
        pill.textContent = "OVERFLOW";
      } else if (row.id === res.cheapestFit.id) {
        pill.className = "pill pill-success";
        pill.textContent = "CHEAPEST · " + row.finopsScore;
      } else {
        pill.className = "pill pill-info";
        pill.textContent = "FIT · " + row.finopsScore + "/100";
      }
      tdStatus.appendChild(pill);
      tr.appendChild(tdStatus);

      tbody.appendChild(tr);
    });
  }

  function renderComparatorExport() {
    var outArea = byId("compOutputArea");
    if (!outArea || !state.lastCompare || !state.lastCompare.ok) { return; }
    outArea.value = state.compOutputMode === "md" ? state.lastCompare.markdownExport : state.lastCompare.csvExport;
  }

  function runComparator() {
    if (!Engine) { return; }
    var res = Engine.compareModelCosts({
      inputTokens: byId("compInputTokens") ? byId("compInputTokens").value : 4500,
      outputTokens: byId("compOutputTokens") ? byId("compOutputTokens").value : 650,
      requestsPerMonth: byId("compMonthlyRequests") ? byId("compMonthlyRequests").value : 250000,
      cachedHitRatePct: byId("compCacheHitRate") ? byId("compCacheHitRate").value : 70,
      cachedInputSharePct: byId("compCacheShare") ? byId("compCacheShare").value : 75,
      batchMode: byId("compBatchToggle") ? byId("compBatchToggle").checked : false,
      providerFilter: byId("compProviderFilter") ? byId("compProviderFilter").value : "ALL",
      minContextWindow: byId("compMinContextFilter") ? byId("compMinContextFilter").value : 0,
      requireTools: byId("compToolsOnly") ? byId("compToolsOnly").checked : false,
      requireReasoning: byId("compReasoningOnly") ? byId("compReasoningOnly").checked : false,
      sortBy: byId("compSortSelect") ? byId("compSortSelect").value : "monthly_optimized",
      customRates: state.customRates
    });

    if (!res.ok) {
      setAlert("compErrorAlert", res.error);
      return;
    }
    setAlert("compErrorAlert", "");
    state.lastCompare = res;

    var kpiCheapestVal = byId("compCheapestValue");
    var kpiCheapestSub = byId("compCheapestSub");
    var kpiBestVal = byId("compBestValue");
    var kpiBestSub = byId("compBestSub");
    var kpiArbitrageVal = byId("compArbitrageValue");
    var kpiArbitrageSub = byId("compArbitrageSub");
    var kpiCountVal = byId("compCountValue");
    var kpiCountSub = byId("compCountSub");

    if (kpiCheapestVal) { kpiCheapestVal.textContent = Engine.formatUsd(res.cheapestFit.monthlyOptimizedUsd); }
    if (kpiCheapestSub) { kpiCheapestSub.textContent = res.cheapestFit.name + " (" + Engine.formatUsd(res.cheapestFit.cost10kCallsUsd) + " / 10K)"; }
    if (kpiBestVal) { kpiBestVal.textContent = res.bestValueFit.finopsScore + " / 100"; }
    if (kpiBestSub) { kpiBestSub.textContent = res.bestValueFit.name + " (" + Engine.formatUsd(res.bestValueFit.monthlyOptimizedUsd) + "/mo)"; }
    if (kpiArbitrageVal) { kpiArbitrageVal.textContent = Engine.formatUsd(res.maxArbitrageSavingsUsd); }
    if (kpiArbitrageSub) { kpiArbitrageSub.textContent = "Monthly spread vs " + res.highestCostFit.name; }
    var fitCount = res.models.filter(function (m) { return m.fitsContext; }).length;
    if (kpiCountVal) { kpiCountVal.textContent = fitCount + " / " + res.models.length; }
    if (kpiCountSub) { kpiCountSub.textContent = "Models fitting " + Engine.formatCompactNumber(res.workload.inputTokens + res.workload.outputTokens) + " tokens"; }

    renderComparatorTable(res);
    renderComparatorExport();
  }

  function updatePromptTokenEstimator() {
    if (!Engine) { return; }
    var ta = byId("compPromptSample");
    var stat = byId("compTokenEstStat");
    if (!ta || !stat) { return; }
    var est = Engine.estimateTextTokens(ta.value);
    stat.textContent = est.estimatedTokens + " est. tokens (" + est.chars + " chars · " + est.profile + ")";
  }

  function applyWorkloadPreset(key) {
    if (!Engine || !Engine.WORKLOAD_PRESETS[key]) { return; }
    var p = Engine.WORKLOAD_PRESETS[key];
    if (byId("compInputTokens")) { byId("compInputTokens").value = String(p.inputTokens); }
    if (byId("compOutputTokens")) { byId("compOutputTokens").value = String(p.outputTokens); }
    if (byId("compMonthlyRequests")) { byId("compMonthlyRequests").value = String(p.requestsPerMonth); }
    if (byId("compCacheHitRate")) { byId("compCacheHitRate").value = String(p.cachedHitRatePct); }
    if (byId("compCacheShare")) { byId("compCacheShare").value = String(p.cachedInputSharePct); }
    if (byId("compBatchToggle")) { byId("compBatchToggle").checked = Boolean(p.batchMode); }
    if (byId("compPromptSample")) { byId("compPromptSample").value = p.sampleText; }
    updatePromptTokenEstimator();
    runComparator();
    showToast("Loaded preset: " + p.label);
  }

  function renderCachingExport() {
    var outArea = byId("cacheOutputArea");
    if (!outArea || !state.lastCaching || !state.lastCaching.ok) { return; }
    outArea.value = state.cacheOutputMode === "csv" ? state.lastCaching.csvExport : state.lastCaching.markdownExport;
  }

  function runCachingSimulator() {
    if (!Engine) { return; }
    var res = Engine.simulateCachingAndBatchRoi({
      modelId: byId("cacheModelSelect") ? byId("cacheModelSelect").value : "claude-sonnet-4",
      monthlyRequests: byId("cacheRequestsInput") ? byId("cacheRequestsInput").value : 250000,
      sharedPrefixTokens: byId("cachePrefixInput") ? byId("cachePrefixInput").value : 3600,
      dynamicInputTokens: byId("cacheDynamicInput") ? byId("cacheDynamicInput").value : 900,
      outputTokens: byId("cacheOutputInput") ? byId("cacheOutputInput").value : 600,
      cacheHitRatePct: byId("cacheHitRateInput") ? byId("cacheHitRateInput").value : 75,
      cacheWriteMultiplier: byId("cacheWriteMultInput") ? byId("cacheWriteMultInput").value : 1.25,
      batchSharePct: byId("cacheBatchShareInput") ? byId("cacheBatchShareInput").value : 50,
      customRates: state.customRates
    });

    if (!res.ok) {
      setAlert("cacheErrorAlert", res.error);
      return;
    }
    setAlert("cacheErrorAlert", "");
    state.lastCaching = res;

    if (byId("cacheBaselineValue")) { byId("cacheBaselineValue").textContent = Engine.formatUsd(res.uncachedMonthlyUsd); }
    if (byId("cacheBaselineSub")) { byId("cacheBaselineSub").textContent = "Blended $" + res.baselineBlendedPer1M.toFixed(2) + " / 1M tok"; }
    if (byId("cacheCombinedValue")) { byId("cacheCombinedValue").textContent = Engine.formatUsd(res.combinedMonthlyUsd); }
    if (byId("cacheCombinedSub")) { byId("cacheCombinedSub").textContent = "Effective $" + res.effectiveBlendedPer1M.toFixed(2) + " / 1M tok"; }
    if (byId("cacheSavingsValue")) { byId("cacheSavingsValue").textContent = Engine.formatUsd(res.monthlySavingsUsd); }
    if (byId("cacheSavingsSub")) { byId("cacheSavingsSub").textContent = "-" + res.savingsPct.toFixed(1) + "% · " + Engine.formatUsd(res.annualSavingsUsd) + "/yr"; }
    if (byId("cacheBreakEvenValue")) { byId("cacheBreakEvenValue").textContent = res.breakEvenHitRatePct.toFixed(1) + "%"; }
    if (byId("cacheBreakEvenSub")) { byId("cacheBreakEvenSub").textContent = res.model.supportsBatch50 ? ("Batch 50% active on " + res.batchShareAppliedPct + "% traffic") : "Batch 50% unavailable for model"; }

    var sensBody = byId("cacheSensitivityBody");
    if (sensBody) {
      clearChildren(sensBody);
      res.sensitivityRows.forEach(function (r) {
        var tr = document.createElement("tr");
        var cells = [
          r.hitRatePct + "%",
          Engine.formatUsd(r.cachingOnlyMonthlyUsd),
          Engine.formatUsd(r.combinedMonthlyUsd),
          Engine.formatUsd(r.monthlySavingsUsd) + " (-" + r.savingsPct.toFixed(1) + "%)"
        ];
        cells.forEach(function (txt) {
          var td = document.createElement("td");
          td.textContent = txt;
          tr.appendChild(td);
        });
        sensBody.appendChild(tr);
      });
    }

    var sweepBody = byId("cacheSweepBody");
    if (sweepBody) {
      clearChildren(sweepBody);
      res.modelSweep.forEach(function (m) {
        var tr = document.createElement("tr");
        var cells = [
          m.name,
          Engine.formatUsd(m.uncachedMonthlyUsd),
          Engine.formatUsd(m.combinedMonthlyUsd),
          Engine.formatUsd(m.monthlySavingsUsd) + " (-" + m.savingsPct.toFixed(1) + "%)"
        ];
        cells.forEach(function (txt) {
          var td = document.createElement("td");
          td.textContent = txt;
          tr.appendChild(td);
        });
        sweepBody.appendChild(tr);
      });
    }

    renderCachingExport();
  }

  function renderRagExport() {
    var outArea = byId("ragOutputArea");
    if (!outArea || !state.lastRag || !state.lastRag.ok) { return; }
    outArea.value = state.ragOutputMode === "csv" ? state.lastRag.csvExport : state.lastRag.cfoMarkdownBrief;
  }

  function runRagEstimator() {
    if (!Engine) { return; }
    var res = Engine.estimateRagContextTco({
      modelId: byId("ragModelSelect") ? byId("ragModelSelect").value : "gemini-2.5-flash",
      systemPromptTokens: byId("ragSystemTokens") ? byId("ragSystemTokens").value : 1400,
      topKChunks: byId("ragTopK") ? byId("ragTopK").value : 8,
      tokensPerChunk: byId("ragChunkSize") ? byId("ragChunkSize").value : 550,
      historyTurns: byId("ragHistoryTurns") ? byId("ragHistoryTurns").value : 4,
      tokensPerTurn: byId("ragTurnTokens") ? byId("ragTurnTokens").value : 250,
      userQueryTokens: byId("ragQueryTokens") ? byId("ragQueryTokens").value : 180,
      expectedOutputTokens: byId("ragOutputTokens") ? byId("ragOutputTokens").value : 550,
      monthlyRequests: byId("ragMonthlyRequests") ? byId("ragMonthlyRequests").value : 1000000,
      retryOverheadPct: byId("ragRetryPct") ? byId("ragRetryPct").value : 5,
      cacheHitRatePct: byId("ragCacheHitPct") ? byId("ragCacheHitPct").value : 65,
      batchSharePct: byId("ragBatchPct") ? byId("ragBatchPct").value : 25,
      infraOverheadMonthlyUsd: byId("ragInfraUsd") ? byId("ragInfraUsd").value : 150,
      customRates: state.customRates
    });

    if (!res.ok) {
      setAlert("ragErrorAlert", res.error);
      return;
    }
    setAlert("ragErrorAlert", "");
    state.lastRag = res;

    if (byId("ragTotalTokensValue")) { byId("ragTotalTokensValue").textContent = res.breakdown.totalRequestTokens.toLocaleString("en-US"); }
    if (byId("ragTotalTokensSub")) { byId("ragTotalTokensSub").textContent = res.breakdown.totalInputTokens.toLocaleString("en-US") + " in + " + res.breakdown.expectedOutputTokens.toLocaleString("en-US") + " out"; }
    if (byId("ragUtilValue")) {
      byId("ragUtilValue").textContent = res.contextUtilizationPct.toFixed(1) + "% (" + res.contextStatus + ")";
      byId("ragUtilValue").className = "kpi-value " + (res.contextStatus === "OVERFLOW" ? "kpi-danger" : (res.contextStatus === "CRITICAL" ? "kpi-warn" : "kpi-success"));
    }
    if (byId("ragUtilSub")) {
      byId("ragUtilSub").textContent = res.headroomTokens >= 0
        ? (res.headroomTokens.toLocaleString("en-US") + " tokens headroom")
        : ("Exceeds context by " + Math.abs(res.headroomTokens).toLocaleString("en-US") + " tokens");
    }
    if (byId("ragMonthlyTcoValue")) { byId("ragMonthlyTcoValue").textContent = Engine.formatUsd(res.current.monthlyTotalTcoUsd); }
    if (byId("ragMonthlyTcoSub")) { byId("ragMonthlyTcoSub").textContent = "API " + Engine.formatUsd(res.current.monthlyApiUsd) + " + Infra " + Engine.formatUsd(res.current.infraOverheadMonthlyUsd); }
    if (byId("ragAnnualTcoValue")) { byId("ragAnnualTcoValue").textContent = Engine.formatUsd(res.current.annualTotalTcoUsd); }
    if (byId("ragAnnualTcoSub")) { byId("ragAnnualTcoSub").textContent = Engine.formatUsd(res.current.costPer1kRequestsUsd) + " per 1K requests"; }

    var scaleBody = byId("ragScaleBody");
    if (scaleBody) {
      clearChildren(scaleBody);
      res.scaleCurve.forEach(function (sc) {
        var tr = document.createElement("tr");
        if (sc.monthlyRequests === res.current.monthlyRequests) {
          tr.className = "row-highlight";
        }
        [
          sc.label,
          Engine.formatUsd(sc.uncachedApiUsd),
          Engine.formatUsd(sc.monthlyApiUsd),
          Engine.formatUsd(sc.monthlyTotalTcoUsd),
          Engine.formatUsd(sc.annualTotalTcoUsd)
        ].forEach(function (txt) {
          var td = document.createElement("td");
          td.textContent = txt;
          tr.appendChild(td);
        });
        scaleBody.appendChild(tr);
      });
    }

    var fitBody = byId("ragFitBody");
    if (fitBody) {
      clearChildren(fitBody);
      res.contextFitMatrix.forEach(function (cf) {
        var tr = document.createElement("tr");
        if (!cf.fits) { tr.className = "row-overflow"; }
        var tdName = document.createElement("td");
        tdName.textContent = cf.name;
        tr.appendChild(tdName);

        var tdCtx = document.createElement("td");
        tdCtx.textContent = Engine.formatCompactNumber(cf.contextWindow) + " (" + cf.utilizationPct.toFixed(1) + "%)";
        tr.appendChild(tdCtx);

        var tdFit = document.createElement("td");
        var pill = document.createElement("span");
        pill.className = cf.fits ? "pill pill-success" : "pill pill-danger";
        pill.textContent = cf.fits ? "FITS" : "OVERFLOW";
        tdFit.appendChild(pill);
        tr.appendChild(tdFit);

        var tdTco = document.createElement("td");
        tdTco.textContent = Engine.formatUsd(cf.monthlyTotalTcoUsd);
        tr.appendChild(tdTco);

        fitBody.appendChild(tr);
      });
    }

    renderRagExport();
  }

  function bindEvents() {
    if (byId("modeTabComparator")) {
      byId("modeTabComparator").addEventListener("click", function () { setActiveTab("comparator"); });
    }
    if (byId("modeTabCaching")) {
      byId("modeTabCaching").addEventListener("click", function () { setActiveTab("caching"); });
    }
    if (byId("modeTabRag")) {
      byId("modeTabRag").addEventListener("click", function () { setActiveTab("rag"); });
    }

    var presetMap = {
      compPresetRagBtn: "rag_support_copilot",
      compPresetCodeBtn: "code_review_agent",
      compPresetBatchBtn: "batch_doc_extraction",
      compPresetLongBtn: "long_context_audit"
    };
    Object.keys(presetMap).forEach(function (btnId) {
      if (byId(btnId)) {
        byId(btnId).addEventListener("click", function () { applyWorkloadPreset(presetMap[btnId]); });
      }
    });

    if (byId("compPromptSample")) {
      byId("compPromptSample").addEventListener("input", updatePromptTokenEstimator);
    }
    if (byId("compApplyEstTokensBtn")) {
      byId("compApplyEstTokensBtn").addEventListener("click", function () {
        if (!Engine || !byId("compPromptSample") || !byId("compInputTokens")) { return; }
        var est = Engine.estimateTextTokens(byId("compPromptSample").value);
        byId("compInputTokens").value = String(Math.max(1, est.estimatedTokens));
        runComparator();
        showToast("Applied " + est.estimatedTokens + " estimated tokens to Input Tokens.");
      });
    }

    if (byId("compResetRatesBtn")) {
      byId("compResetRatesBtn").addEventListener("click", function () {
        state.customRates = {};
        runComparator();
        runCachingSimulator();
        runRagEstimator();
        showToast("Restored default reference rates.");
      });
    }

    [
      "compInputTokens",
      "compOutputTokens",
      "compMonthlyRequests",
      "compCacheHitRate",
      "compCacheShare",
      "compBatchToggle",
      "compProviderFilter",
      "compMinContextFilter",
      "compToolsOnly",
      "compReasoningOnly",
      "compSortSelect"
    ].forEach(function (id) {
      var el = byId(id);
      if (el) {
        el.addEventListener("change", runComparator);
      }
    });
    if (byId("compRunBtn")) {
      byId("compRunBtn").addEventListener("click", runComparator);
    }

    if (byId("compModeCsvBtn")) {
      byId("compModeCsvBtn").addEventListener("click", function () {
        state.compOutputMode = "csv";
        byId("compModeCsvBtn").classList.add("active");
        if (byId("compModeMdBtn")) { byId("compModeMdBtn").classList.remove("active"); }
        renderComparatorExport();
      });
    }
    if (byId("compModeMdBtn")) {
      byId("compModeMdBtn").addEventListener("click", function () {
        state.compOutputMode = "md";
        byId("compModeMdBtn").classList.add("active");
        if (byId("compModeCsvBtn")) { byId("compModeCsvBtn").classList.remove("active"); }
        renderComparatorExport();
      });
    }
    if (byId("compCopyBtn")) {
      byId("compCopyBtn").addEventListener("click", function () {
        copyText(byId("compOutputArea") ? byId("compOutputArea").value : "", "Cost comparison");
      });
    }
    if (byId("compDownloadBtn")) {
      byId("compDownloadBtn").addEventListener("click", function () {
        var content = byId("compOutputArea") ? byId("compOutputArea").value : "";
        var isMd = state.compOutputMode === "md";
        downloadFile(content, isMd ? "llm-cost-comparison.md" : "llm-cost-comparison.csv", isMd ? "text/markdown;charset=utf-8" : "text/csv;charset=utf-8");
      });
    }

    // Caching & Batch simulator events
    [
      "cacheModelSelect",
      "cacheRequestsInput",
      "cachePrefixInput",
      "cacheDynamicInput",
      "cacheOutputInput",
      "cacheHitRateInput",
      "cacheWriteMultInput",
      "cacheBatchShareInput"
    ].forEach(function (id) {
      var el = byId(id);
      if (el) {
        el.addEventListener("change", function () {
          if (id === "cacheModelSelect" && Engine && byId("cacheWriteMultInput")) {
            var selected = Engine.DEFAULT_MODELS.filter(function (m) { return m.id === el.value; })[0];
            if (selected) {
              byId("cacheWriteMultInput").value = String(selected.cacheWriteMultiplier || 1.0);
            }
          }
          runCachingSimulator();
        });
      }
    });
    if (byId("cacheRunBtn")) {
      byId("cacheRunBtn").addEventListener("click", runCachingSimulator);
    }
    if (byId("cacheModeMdBtn")) {
      byId("cacheModeMdBtn").addEventListener("click", function () {
        state.cacheOutputMode = "md";
        byId("cacheModeMdBtn").classList.add("active");
        if (byId("cacheModeCsvBtn")) { byId("cacheModeCsvBtn").classList.remove("active"); }
        renderCachingExport();
      });
    }
    if (byId("cacheModeCsvBtn")) {
      byId("cacheModeCsvBtn").addEventListener("click", function () {
        state.cacheOutputMode = "csv";
        byId("cacheModeCsvBtn").classList.add("active");
        if (byId("cacheModeMdBtn")) { byId("cacheModeMdBtn").classList.remove("active"); }
        renderCachingExport();
      });
    }
    if (byId("cacheCopyBtn")) {
      byId("cacheCopyBtn").addEventListener("click", function () {
        copyText(byId("cacheOutputArea") ? byId("cacheOutputArea").value : "", "Caching & Batch ROI");
      });
    }
    if (byId("cacheDownloadBtn")) {
      byId("cacheDownloadBtn").addEventListener("click", function () {
        var content = byId("cacheOutputArea") ? byId("cacheOutputArea").value : "";
        var isCsv = state.cacheOutputMode === "csv";
        downloadFile(content, isCsv ? "caching-batch-roi.csv" : "CACHING_BATCH_ROI.md", isCsv ? "text/csv;charset=utf-8" : "text/markdown;charset=utf-8");
      });
    }

    // RAG & 10K-10M TCO Estimator events
    [
      "ragModelSelect",
      "ragSystemTokens",
      "ragTopK",
      "ragChunkSize",
      "ragHistoryTurns",
      "ragTurnTokens",
      "ragQueryTokens",
      "ragOutputTokens",
      "ragMonthlyRequests",
      "ragRetryPct",
      "ragCacheHitPct",
      "ragBatchPct",
      "ragInfraUsd"
    ].forEach(function (id) {
      var el = byId(id);
      if (el) {
        el.addEventListener("change", runRagEstimator);
      }
    });

    var volPresets = {
      ragVol10kBtn: 10000,
      ragVol100kBtn: 100000,
      ragVol1mBtn: 1000000,
      ragVol10mBtn: 10000000
    };
    Object.keys(volPresets).forEach(function (btnId) {
      if (byId(btnId)) {
        byId(btnId).addEventListener("click", function () {
          if (byId("ragMonthlyRequests")) {
            byId("ragMonthlyRequests").value = String(volPresets[btnId]);
          }
          runRagEstimator();
        });
      }
    });

    if (byId("ragRunBtn")) {
      byId("ragRunBtn").addEventListener("click", runRagEstimator);
    }
    if (byId("ragModeCfoBtn")) {
      byId("ragModeCfoBtn").addEventListener("click", function () {
        state.ragOutputMode = "cfo";
        byId("ragModeCfoBtn").classList.add("active");
        if (byId("ragModeCsvBtn")) { byId("ragModeCsvBtn").classList.remove("active"); }
        renderRagExport();
      });
    }
    if (byId("ragModeCsvBtn")) {
      byId("ragModeCsvBtn").addEventListener("click", function () {
        state.ragOutputMode = "csv";
        byId("ragModeCsvBtn").classList.add("active");
        if (byId("ragModeCfoBtn")) { byId("ragModeCfoBtn").classList.remove("active"); }
        renderRagExport();
      });
    }
    if (byId("ragCopyBtn")) {
      byId("ragCopyBtn").addEventListener("click", function () {
        copyText(byId("ragOutputArea") ? byId("ragOutputArea").value : "", "RAG TCO Brief");
      });
    }
    if (byId("ragDownloadBtn")) {
      byId("ragDownloadBtn").addEventListener("click", function () {
        var content = byId("ragOutputArea") ? byId("ragOutputArea").value : "";
        var isCsv = state.ragOutputMode === "csv";
        downloadFile(content, isCsv ? "rag-10k-10m-tco.csv" : "LLM_FINOPS_CFO_BRIEF.md", isCsv ? "text/csv;charset=utf-8" : "text/markdown;charset=utf-8");
      });
    }
  }

  function init() {
    initTheme();
    populateModelSelectors();
    bindEvents();

    var wb = byId("finopsWorkbench");
    var defTab = wb ? (wb.getAttribute("data-default-tab") || "comparator") : "comparator";
    setActiveTab(defTab);

    applyWorkloadPreset("rag_support_copilot");
    runCachingSimulator();
    runRagEstimator();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }
})();
