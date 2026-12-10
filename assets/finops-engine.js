/*
 * DevPulse LLM Pricing & FinOps Calculator Studio — Pure Deterministic FinOps Engine
 * Zero network calls, zero eval, zero DOM dependency (runs in Browser, macOS jsc, and Node).
 */
(function (root) {
  "use strict";

  var DEFAULT_MODELS = [
    {
      id: "gpt-4o",
      provider: "OpenAI",
      name: "GPT-4o",
      inputPer1M: 2.50,
      cachedInputPer1M: 1.25,
      outputPer1M: 10.00,
      cacheWriteMultiplier: 1.0,
      supportsBatch50: true,
      contextWindow: 128000,
      maxOutput: 16384,
      capabilities: ["vision", "tool_calling", "structured_outputs", "prompt_caching"],
      tierNote: "Flagship Multimodal"
    },
    {
      id: "gpt-4.1",
      provider: "OpenAI",
      name: "GPT-4.1",
      inputPer1M: 2.00,
      cachedInputPer1M: 0.50,
      outputPer1M: 8.00,
      cacheWriteMultiplier: 1.0,
      supportsBatch50: true,
      contextWindow: 1047576,
      maxOutput: 32768,
      capabilities: ["vision", "tool_calling", "structured_outputs", "prompt_caching"],
      tierNote: "1M Context Coding"
    },
    {
      id: "o3-mini",
      provider: "OpenAI",
      name: "o3-mini",
      inputPer1M: 1.10,
      cachedInputPer1M: 0.55,
      outputPer1M: 4.40,
      cacheWriteMultiplier: 1.0,
      supportsBatch50: true,
      contextWindow: 200000,
      maxOutput: 100000,
      capabilities: ["tool_calling", "structured_outputs", "reasoning", "prompt_caching"],
      tierNote: "STEM Reasoning"
    },
    {
      id: "claude-sonnet-4",
      provider: "Anthropic",
      name: "Claude Sonnet 4",
      inputPer1M: 3.00,
      cachedInputPer1M: 0.30,
      outputPer1M: 15.00,
      cacheWriteMultiplier: 1.25,
      supportsBatch50: true,
      contextWindow: 200000,
      maxOutput: 64000,
      capabilities: ["vision", "tool_calling", "structured_outputs", "reasoning", "prompt_caching"],
      tierNote: "90% Cache Read Discount"
    },
    {
      id: "claude-opus-4",
      provider: "Anthropic",
      name: "Claude Opus 4",
      inputPer1M: 15.00,
      cachedInputPer1M: 1.50,
      outputPer1M: 75.00,
      cacheWriteMultiplier: 1.25,
      supportsBatch50: true,
      contextWindow: 200000,
      maxOutput: 32000,
      capabilities: ["vision", "tool_calling", "structured_outputs", "reasoning", "prompt_caching"],
      tierNote: "Frontier Coding & Agents"
    },
    {
      id: "claude-haiku-3.5",
      provider: "Anthropic",
      name: "Claude Haiku 3.5",
      inputPer1M: 0.80,
      cachedInputPer1M: 0.08,
      outputPer1M: 4.00,
      cacheWriteMultiplier: 1.25,
      supportsBatch50: true,
      contextWindow: 200000,
      maxOutput: 8192,
      capabilities: ["vision", "tool_calling", "prompt_caching"],
      tierNote: "Fast Low-Cost Tier"
    },
    {
      id: "gemini-2.5-pro",
      provider: "Google",
      name: "Gemini 2.5 Pro",
      inputPer1M: 1.25,
      cachedInputPer1M: 0.3125,
      outputPer1M: 10.00,
      cacheWriteMultiplier: 1.0,
      supportsBatch50: true,
      contextWindow: 1048576,
      maxOutput: 65536,
      capabilities: ["vision", "tool_calling", "structured_outputs", "reasoning", "prompt_caching"],
      tierNote: "1M Context Reasoning"
    },
    {
      id: "gemini-2.5-flash",
      provider: "Google",
      name: "Gemini 2.5 Flash",
      inputPer1M: 0.15,
      cachedInputPer1M: 0.0375,
      outputPer1M: 0.60,
      cacheWriteMultiplier: 1.0,
      supportsBatch50: true,
      contextWindow: 1048576,
      maxOutput: 65536,
      capabilities: ["vision", "tool_calling", "structured_outputs", "reasoning", "prompt_caching"],
      tierNote: "Ultra-Value 1M Workhorse"
    },
    {
      id: "deepseek-v3",
      provider: "DeepSeek",
      name: "DeepSeek V3",
      inputPer1M: 0.27,
      cachedInputPer1M: 0.07,
      outputPer1M: 1.10,
      cacheWriteMultiplier: 1.0,
      supportsBatch50: true,
      contextWindow: 128000,
      maxOutput: 8192,
      capabilities: ["tool_calling", "structured_outputs", "prompt_caching"],
      tierNote: "Open-Weight High Value"
    },
    {
      id: "deepseek-r1",
      provider: "DeepSeek",
      name: "DeepSeek R1",
      inputPer1M: 0.55,
      cachedInputPer1M: 0.14,
      outputPer1M: 2.19,
      cacheWriteMultiplier: 1.0,
      supportsBatch50: true,
      contextWindow: 128000,
      maxOutput: 8192,
      capabilities: ["reasoning", "prompt_caching"],
      tierNote: "Open-Weight Reasoning"
    },
    {
      id: "llama-4-maverick",
      provider: "Llama",
      name: "Llama 4 Maverick",
      inputPer1M: 0.20,
      cachedInputPer1M: 0.10,
      outputPer1M: 0.60,
      cacheWriteMultiplier: 1.0,
      supportsBatch50: false,
      contextWindow: 1000000,
      maxOutput: 16384,
      capabilities: ["vision", "tool_calling", "structured_outputs"],
      tierNote: "1M Open Multimodal"
    },
    {
      id: "llama-4-scout",
      provider: "Llama",
      name: "Llama 4 Scout",
      inputPer1M: 0.08,
      cachedInputPer1M: 0.04,
      outputPer1M: 0.30,
      cacheWriteMultiplier: 1.0,
      supportsBatch50: false,
      contextWindow: 10000000,
      maxOutput: 16384,
      capabilities: ["vision", "tool_calling"],
      tierNote: "10M Context Ultra-Low"
    },
    {
      id: "qwen3-235b",
      provider: "Qwen",
      name: "Qwen 3 235B A22B",
      inputPer1M: 0.18,
      cachedInputPer1M: 0.09,
      outputPer1M: 0.72,
      cacheWriteMultiplier: 1.0,
      supportsBatch50: true,
      contextWindow: 131072,
      maxOutput: 16384,
      capabilities: ["tool_calling", "structured_outputs", "reasoning"],
      tierNote: "MoE Reasoning & Tools"
    },
    {
      id: "qwen-2.5-72b",
      provider: "Qwen",
      name: "Qwen 2.5 72B Instruct",
      inputPer1M: 0.12,
      cachedInputPer1M: 0.06,
      outputPer1M: 0.39,
      cacheWriteMultiplier: 1.0,
      supportsBatch50: true,
      contextWindow: 131072,
      maxOutput: 8192,
      capabilities: ["tool_calling", "structured_outputs"],
      tierNote: "Budget Dense Open Model"
    }
  ];

  var WORKLOAD_PRESETS = {
    rag_support_copilot: {
      label: "RAG Support Copilot",
      inputTokens: 4500,
      outputTokens: 650,
      requestsPerMonth: 250000,
      cachedHitRatePct: 70,
      cachedInputSharePct: 75,
      batchMode: false,
      sampleText: "System: You are a B2B SaaS support engineer. Answer strictly from retrieved runbooks and return JSON with citation_ids and resolution_steps.\n\nRetrieved Chunks:\n[DOC-104] Configure webhook retry backoff with exponential jitter...\n[DOC-209] Verify TLS 1.3 certificate chain and SPF/DMARC alignment..."
    },
    code_review_agent: {
      label: "PR Code Review Agent",
      inputTokens: 18000,
      outputTokens: 1800,
      requestsPerMonth: 50000,
      cachedHitRatePct: 60,
      cachedInputSharePct: 65,
      batchMode: false,
      sampleText: "Diff hunk: + const csp = \"default-src 'none'; connect-src 'none'\";\nCheck for SSRF, XSS, missing input bounds, and schema regressions."
    },
    batch_doc_extraction: {
      label: "Async Batch ETL (1M Docs)",
      inputTokens: 3200,
      outputTokens: 450,
      requestsPerMonth: 1000000,
      cachedHitRatePct: 80,
      cachedInputSharePct: 70,
      batchMode: true,
      sampleText: "{\"schema\":\"invoice_v2\",\"fields\":[\"vendor_name\",\"tax_id\",\"line_items\",\"subtotal_usd\",\"currency\"]}"
    },
    long_context_audit: {
      label: "160K Long-Context Audit",
      inputTokens: 160000,
      outputTokens: 4000,
      requestsPerMonth: 10000,
      cachedHitRatePct: 50,
      cachedInputSharePct: 85,
      batchMode: false,
      sampleText: "Full repository architecture specification, compliance matrix, and quarterly SLA audit dossier."
    }
  };

  var SCALE_TIERS = [10000, 50000, 100000, 500000, 1000000, 5000000, 10000000];

  function toFiniteNumber(val, fallback) {
    var n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function roundTo(val, digits) {
    var factor = Math.pow(10, digits || 2);
    return Math.round(val * factor) / factor;
  }

  function formatUsd(val) {
    var num = toFiniteNumber(val, 0);
    if (Math.abs(num) >= 1000) {
      return "$" + num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (Math.abs(num) >= 1) {
      return "$" + num.toFixed(2);
    }
    if (Math.abs(num) >= 0.01) {
      return "$" + num.toFixed(4);
    }
    return "$" + num.toFixed(6);
  }

  function formatCompactNumber(val) {
    var num = toFiniteNumber(val, 0);
    if (num >= 1000000) {
      return (num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 1) + "M";
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(num % 1000 === 0 ? 0 : 1) + "K";
    }
    return String(Math.round(num));
  }

  function csvEscape(cell) {
    var str = String(cell === null || cell === undefined ? "" : cell);
    if (/[",\n\r]/.test(str)) {
      return "\"" + str.replace(/"/g, "\"\"") + "\"";
    }
    return str;
  }

  function cloneModelWithRates(model, customRates) {
    var override = customRates && customRates[model.id] ? customRates[model.id] : null;
    var inputPer1M = override && Number.isFinite(Number(override.inputPer1M)) && Number(override.inputPer1M) >= 0
      ? Number(override.inputPer1M)
      : model.inputPer1M;
    var cachedInputPer1M = override && Number.isFinite(Number(override.cachedInputPer1M)) && Number(override.cachedInputPer1M) >= 0
      ? Number(override.cachedInputPer1M)
      : model.cachedInputPer1M;
    var outputPer1M = override && Number.isFinite(Number(override.outputPer1M)) && Number(override.outputPer1M) >= 0
      ? Number(override.outputPer1M)
      : model.outputPer1M;
    return {
      id: model.id,
      provider: model.provider,
      name: model.name,
      inputPer1M: inputPer1M,
      cachedInputPer1M: cachedInputPer1M,
      outputPer1M: outputPer1M,
      cacheWriteMultiplier: model.cacheWriteMultiplier || 1.0,
      supportsBatch50: Boolean(model.supportsBatch50),
      contextWindow: model.contextWindow,
      maxOutput: model.maxOutput,
      capabilities: model.capabilities.slice(),
      tierNote: model.tierNote
    };
  }

  function estimateTextTokens(text) {
    var raw = String(text || "");
    var chars = raw.length;
    if (chars === 0) {
      return {
        estimatedTokens: 0,
        chars: 0,
        words: 0,
        cjkChars: 0,
        codeSymbols: 0,
        profile: "empty"
      };
    }

    var cjkMatches = raw.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g);
    var cjkChars = cjkMatches ? cjkMatches.length : 0;
    var symbolMatches = raw.match(/[{}\[\]();:=<>+\-*/"'`\\|&$#@!]/g);
    var codeSymbols = symbolMatches ? symbolMatches.length : 0;
    var asciiNonCjk = Math.max(0, chars - cjkChars);
    var codeDensity = codeSymbols / Math.max(1, chars);
    var charsPerToken = codeDensity >= 0.08 ? 3.2 : 4.0;
    var cjkTokens = cjkChars * 1.45;
    var nonCjkTokens = asciiNonCjk / charsPerToken;
    var estimatedTokens = Math.max(1, Math.ceil(cjkTokens + nonCjkTokens));
    var words = raw.trim() ? raw.trim().split(/\s+/).length : 0;
    var profile = cjkChars > chars * 0.15
      ? "cjk-mixed"
      : (codeDensity >= 0.08 ? "json-or-code" : "english-prose");

    return {
      estimatedTokens: estimatedTokens,
      chars: chars,
      words: words,
      cjkChars: cjkChars,
      codeSymbols: codeSymbols,
      profile: profile
    };
  }

  function computeFinopsScore(model) {
    var blended = 0.75 * model.inputPer1M + 0.25 * model.outputPer1M;
    var costScore;
    if (blended <= 0) {
      costScore = 45;
    } else {
      // Log-scaled cost efficiency aligned with llm-api-pricing-context-radar-mcp (0-45 pts)
      var logVal = Math.log10(Math.max(0.05, blended));
      // 0.10 -> -1 -> ~43; 1.0 -> 0 -> ~27; 10.0 -> 1 -> ~11; 30+ -> 0
      costScore = clamp(roundTo(27 - logVal * 16, 1), 0, 45);
    }

    var ctxScore = model.contextWindow >= 1000000 ? 17 : (model.contextWindow >= 200000 ? 14 : (model.contextWindow >= 128000 ? 12 : 8));
    var outScore = model.maxOutput >= 32000 ? 8 : (model.maxOutput >= 16000 ? 6 : 4);
    var headroomScore = ctxScore + outScore; // 0-25 pts

    var capWeights = {
      tool_calling: 6,
      structured_outputs: 5,
      vision: 4,
      reasoning: 3,
      prompt_caching: 2
    };
    var capScore = 0;
    for (var i = 0; i < model.capabilities.length; i += 1) {
      capScore += capWeights[model.capabilities[i]] || 0;
    }
    capScore = clamp(capScore, 0, 20);

    var completenessScore = 10; // verified catalog metadata + active status + batch/cache metadata
    return clamp(Math.round(costScore + headroomScore + capScore + completenessScore), 0, 100);
  }

  function compareModelCosts(options) {
    var opts = options || {};
    var inputTokens = toFiniteNumber(opts.inputTokens, 4500);
    var outputTokens = toFiniteNumber(opts.outputTokens, 650);
    var requestsPerMonth = toFiniteNumber(opts.requestsPerMonth, 250000);
    var cachedHitRatePct = clamp(toFiniteNumber(opts.cachedHitRatePct, 0), 0, 98);
    var cachedInputSharePct = clamp(toFiniteNumber(opts.cachedInputSharePct, 75), 0, 100);
    var batchMode = Boolean(opts.batchMode);
    var providerFilter = String(opts.providerFilter || "ALL");
    var minContextWindow = Math.max(0, toFiniteNumber(opts.minContextWindow, 0));
    var requireTools = Boolean(opts.requireTools);
    var requireReasoning = Boolean(opts.requireReasoning);
    var sortBy = String(opts.sortBy || "monthly_optimized");
    var customRates = opts.customRates || {};

    if (inputTokens < 0 || outputTokens < 0) {
      return { ok: false, error: "Input and output token counts must be non-negative." };
    }
    if (inputTokens === 0 && outputTokens === 0) {
      return { ok: false, error: "Enter at least 1 input or output token to calculate API cost." };
    }
    if (requestsPerMonth < 1) {
      return { ok: false, error: "Monthly request volume must be at least 1." };
    }

    var effectiveCacheRatio = (cachedHitRatePct / 100) * (cachedInputSharePct / 100);
    var uncachedInputTokensPerReq = inputTokens * (1 - effectiveCacheRatio);
    var cachedInputTokensPerReq = inputTokens * effectiveCacheRatio;

    var rows = [];
    for (var i = 0; i < DEFAULT_MODELS.length; i += 1) {
      var m = cloneModelWithRates(DEFAULT_MODELS[i], customRates);
      if (providerFilter !== "ALL" && m.provider !== providerFilter) {
        continue;
      }
      if (m.contextWindow < minContextWindow) {
        continue;
      }
      if (requireTools && m.capabilities.indexOf("tool_calling") < 0) {
        continue;
      }
      if (requireReasoning && m.capabilities.indexOf("reasoning") < 0) {
        continue;
      }

      var totalReqTokens = inputTokens + outputTokens;
      var fitsContext = totalReqTokens <= m.contextWindow && outputTokens <= m.maxOutput;
      var perReqUncached = (inputTokens / 1e6) * m.inputPer1M + (outputTokens / 1e6) * m.outputPer1M;

      var hasCaching = m.capabilities.indexOf("prompt_caching") >= 0;
      var optInCost = hasCaching
        ? ((uncachedInputTokensPerReq / 1e6) * m.inputPer1M + (cachedInputTokensPerReq / 1e6) * m.cachedInputPer1M)
        : ((inputTokens / 1e6) * m.inputPer1M);
      var optOutCost = (outputTokens / 1e6) * m.outputPer1M;
      var perReqOpt = optInCost + optOutCost;

      var batchApplied = batchMode && m.supportsBatch50;
      if (batchApplied) {
        perReqOpt = perReqOpt * 0.5;
      }

      var monthlyUncached = perReqUncached * requestsPerMonth;
      var monthlyOptimized = perReqOpt * requestsPerMonth;
      var annualOptimized = monthlyOptimized * 12;
      var monthlySavings = Math.max(0, monthlyUncached - monthlyOptimized);
      var savingsPct = monthlyUncached > 0 ? (monthlySavings / monthlyUncached) * 100 : 0;
      var cost10k = perReqOpt * 10000;
      var blendedPer1M = 0.75 * m.inputPer1M + 0.25 * m.outputPer1M;
      var finopsScore = computeFinopsScore(m);

      rows.push({
        id: m.id,
        provider: m.provider,
        name: m.name,
        tierNote: m.tierNote,
        inputPer1M: m.inputPer1M,
        cachedInputPer1M: m.cachedInputPer1M,
        outputPer1M: m.outputPer1M,
        blendedPer1M: roundTo(blendedPer1M, 4),
        contextWindow: m.contextWindow,
        maxOutput: m.maxOutput,
        capabilities: m.capabilities,
        supportsBatch50: m.supportsBatch50,
        batchApplied: batchApplied,
        hasCaching: hasCaching,
        fitsContext: fitsContext,
        perRequestUncachedUsd: perReqUncached,
        perRequestOptimizedUsd: perReqOpt,
        cost10kCallsUsd: cost10k,
        monthlyUncachedUsd: monthlyUncached,
        monthlyOptimizedUsd: monthlyOptimized,
        annualOptimizedUsd: annualOptimized,
        monthlySavingsUsd: monthlySavings,
        savingsPct: roundTo(savingsPct, 1),
        finopsScore: finopsScore
      });
    }

    if (rows.length === 0) {
      return { ok: false, error: "No models match the active provider/context/capability filters. Loosen a filter to compare models." };
    }

    rows.sort(function (a, b) {
      if (a.fitsContext !== b.fitsContext) {
        return a.fitsContext ? -1 : 1;
      }
      if (sortBy === "finops_score") {
        return b.finopsScore - a.finopsScore || a.monthlyOptimizedUsd - b.monthlyOptimizedUsd;
      }
      if (sortBy === "context_window") {
        return b.contextWindow - a.contextWindow || a.monthlyOptimizedUsd - b.monthlyOptimizedUsd;
      }
      return a.monthlyOptimizedUsd - b.monthlyOptimizedUsd;
    });

    var fittingRows = rows.filter(function (r) { return r.fitsContext; });
    var cheapestFit = fittingRows.length > 0 ? fittingRows[0] : rows[0];
    var bestValueFit = (fittingRows.length > 0 ? fittingRows : rows).slice().sort(function (a, b) {
      return b.finopsScore - a.finopsScore || a.monthlyOptimizedUsd - b.monthlyOptimizedUsd;
    })[0];
    var highestCostFit = (fittingRows.length > 0 ? fittingRows : rows).slice().sort(function (a, b) {
      return b.monthlyOptimizedUsd - a.monthlyOptimizedUsd;
    })[0];

    var csvLines = [
      [
        "Model ID",
        "Provider",
        "Model",
        "Input USD/1M",
        "Cached USD/1M",
        "Output USD/1M",
        "Context Window",
        "Fits Context",
        "Batch 50% Applied",
        "10K Calls USD",
        "Monthly Uncached USD",
        "Monthly Optimized USD",
        "Monthly Savings USD",
        "Annual Optimized USD",
        "FinOps Score"
      ].map(csvEscape).join(",")
    ];

    var mdLines = [
      "# LLM API Token Cost Comparison Report",
      "",
      "- **Workload:** " + Math.round(inputTokens).toLocaleString("en-US") + " input tokens + " + Math.round(outputTokens).toLocaleString("en-US") + " output tokens × " + Math.round(requestsPerMonth).toLocaleString("en-US") + " requests/month",
      "- **Optimizations:** Cache Hit Rate `" + cachedHitRatePct + "%` (across `" + cachedInputSharePct + "%` prefix share) · Batch 50% Mode: `" + (batchMode ? "ON" : "OFF") + "`",
      "- **Cheapest Fitting Model:** " + cheapestFit.name + " (" + formatUsd(cheapestFit.monthlyOptimizedUsd) + "/mo)",
      "- **Top FinOps Value Model:** " + bestValueFit.name + " (Score " + bestValueFit.finopsScore + "/100, " + formatUsd(bestValueFit.monthlyOptimizedUsd) + "/mo)",
      "",
      "| Provider | Model | In / Cached / Out ($/1M) | Context | 10K Calls | Monthly Optimized | Savings vs Uncached | FinOps Score |",
      "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |"
    ];

    for (var j = 0; j < rows.length; j += 1) {
      var r = rows[j];
      csvLines.push([
        r.id,
        r.provider,
        r.name,
        r.inputPer1M.toFixed(4),
        r.cachedInputPer1M.toFixed(4),
        r.outputPer1M.toFixed(4),
        r.contextWindow,
        r.fitsContext ? "YES" : "OVERFLOW",
        r.batchApplied ? "YES" : "NO",
        r.cost10kCallsUsd.toFixed(4),
        r.monthlyUncachedUsd.toFixed(2),
        r.monthlyOptimizedUsd.toFixed(2),
        r.monthlySavingsUsd.toFixed(2),
        r.annualOptimizedUsd.toFixed(2),
        r.finopsScore
      ].map(csvEscape).join(","));

      mdLines.push(
        "| " + r.provider +
        " | " + r.name + (r.fitsContext ? "" : " (Overflow)") +
        " | $" + r.inputPer1M.toFixed(2) + " / $" + r.cachedInputPer1M.toFixed(3) + " / $" + r.outputPer1M.toFixed(2) +
        " | " + formatCompactNumber(r.contextWindow) +
        " | " + formatUsd(r.cost10kCallsUsd) +
        " | " + formatUsd(r.monthlyOptimizedUsd) +
        " | " + formatUsd(r.monthlySavingsUsd) + " (" + r.savingsPct.toFixed(1) + "%)" +
        " | " + r.finopsScore + "/100 |"
      );
    }

    return {
      ok: true,
      workload: {
        inputTokens: inputTokens,
        outputTokens: outputTokens,
        requestsPerMonth: requestsPerMonth,
        cachedHitRatePct: cachedHitRatePct,
        cachedInputSharePct: cachedInputSharePct,
        batchMode: batchMode
      },
      models: rows,
      cheapestFit: cheapestFit,
      bestValueFit: bestValueFit,
      highestCostFit: highestCostFit,
      maxArbitrageSavingsUsd: Math.max(0, highestCostFit.monthlyOptimizedUsd - cheapestFit.monthlyOptimizedUsd),
      csvExport: csvLines.join("\n"),
      markdownExport: mdLines.join("\n")
    };
  }

  function findModelById(modelId, customRates) {
    for (var i = 0; i < DEFAULT_MODELS.length; i += 1) {
      if (DEFAULT_MODELS[i].id === modelId) {
        return cloneModelWithRates(DEFAULT_MODELS[i], customRates);
      }
    }
    return cloneModelWithRates(DEFAULT_MODELS[0], customRates);
  }

  function calculateCacheVariant(model, params) {
    var monthlyRequests = params.monthlyRequests;
    var sharedPrefixTokens = params.sharedPrefixTokens;
    var dynamicInputTokens = params.dynamicInputTokens;
    var outputTokens = params.outputTokens;
    var hitRate = clamp(params.cacheHitRatePct, 0, 99) / 100;
    var writeMultiplier = Math.max(1.0, toFiniteNumber(params.cacheWriteMultiplier, model.cacheWriteMultiplier || 1.0));
    var batchShare = model.supportsBatch50 ? clamp(params.batchSharePct, 0, 100) / 100 : 0;
    var hasCaching = model.capabilities.indexOf("prompt_caching") >= 0;

    var totalInPerReq = sharedPrefixTokens + dynamicInputTokens;
    var uncachedInUsd = ((monthlyRequests * totalInPerReq) / 1e6) * model.inputPer1M;
    var uncachedOutUsd = ((monthlyRequests * outputTokens) / 1e6) * model.outputPer1M;
    var uncachedMonthlyUsd = uncachedInUsd + uncachedOutUsd;

    var cacheWriteFactor = hasCaching ? writeMultiplier : 1.0;
    var cacheReadRate = hasCaching ? model.cachedInputPer1M : model.inputPer1M;

    var prefixMissUsd = ((monthlyRequests * sharedPrefixTokens * (1 - hitRate)) / 1e6) * model.inputPer1M * cacheWriteFactor;
    var prefixHitUsd = ((monthlyRequests * sharedPrefixTokens * hitRate) / 1e6) * cacheReadRate;
    var dynamicInUsd = ((monthlyRequests * dynamicInputTokens) / 1e6) * model.inputPer1M;

    var cachingOnlyMonthlyUsd = prefixMissUsd + prefixHitUsd + dynamicInUsd + uncachedOutUsd;

    // Batch API 50% applies to the batchShare% of traffic
    var batchMultiplier = 1 - 0.5 * batchShare;
    var batchOnlyMonthlyUsd = uncachedMonthlyUsd * batchMultiplier;
    var combinedMonthlyUsd = cachingOnlyMonthlyUsd * batchMultiplier;

    return {
      uncachedMonthlyUsd: uncachedMonthlyUsd,
      cachingOnlyMonthlyUsd: cachingOnlyMonthlyUsd,
      batchOnlyMonthlyUsd: batchOnlyMonthlyUsd,
      combinedMonthlyUsd: combinedMonthlyUsd,
      batchShareAppliedPct: roundTo(batchShare * 100, 1)
    };
  }

  function simulateCachingAndBatchRoi(options) {
    var opts = options || {};
    var model = findModelById(opts.modelId || "claude-sonnet-4", opts.customRates);
    var monthlyRequests = toFiniteNumber(opts.monthlyRequests, 250000);
    var sharedPrefixTokens = toFiniteNumber(opts.sharedPrefixTokens, 3600);
    var dynamicInputTokens = toFiniteNumber(opts.dynamicInputTokens, 900);
    var outputTokens = toFiniteNumber(opts.outputTokens, 600);
    var cacheHitRatePct = clamp(toFiniteNumber(opts.cacheHitRatePct, 75), 0, 98);
    var cacheWriteMultiplier = opts.cacheWriteMultiplier !== undefined
      ? toFiniteNumber(opts.cacheWriteMultiplier, model.cacheWriteMultiplier)
      : model.cacheWriteMultiplier;
    var batchSharePct = clamp(toFiniteNumber(opts.batchSharePct, 50), 0, 100);

    if (monthlyRequests < 1) {
      return { ok: false, error: "Monthly request count must be at least 1." };
    }
    if (sharedPrefixTokens < 0 || dynamicInputTokens < 0 || outputTokens < 0) {
      return { ok: false, error: "Token counts cannot be negative." };
    }
    if (sharedPrefixTokens + dynamicInputTokens + outputTokens <= 0) {
      return { ok: false, error: "Total tokens per request must be greater than zero." };
    }

    var sim = calculateCacheVariant(model, {
      monthlyRequests: monthlyRequests,
      sharedPrefixTokens: sharedPrefixTokens,
      dynamicInputTokens: dynamicInputTokens,
      outputTokens: outputTokens,
      cacheHitRatePct: cacheHitRatePct,
      cacheWriteMultiplier: cacheWriteMultiplier,
      batchSharePct: batchSharePct
    });

    var monthlySavings = Math.max(0, sim.uncachedMonthlyUsd - sim.combinedMonthlyUsd);
    var annualSavings = monthlySavings * 12;
    var savingsPct = sim.uncachedMonthlyUsd > 0 ? (monthlySavings / sim.uncachedMonthlyUsd) * 100 : 0;

    // Break-even hit rate: w*(1-h)*P_in + h*P_cache <= P_in => h >= (w - 1) / (w - P_cache/P_in)
    var breakEvenHitRatePct = 0;
    if (model.capabilities.indexOf("prompt_caching") >= 0 && cacheWriteMultiplier > 1.0 && model.inputPer1M > 0) {
      var ratio = model.cachedInputPer1M / model.inputPer1M;
      var denom = cacheWriteMultiplier - ratio;
      if (denom > 0) {
        breakEvenHitRatePct = clamp(roundTo(((cacheWriteMultiplier - 1.0) / denom) * 100, 1), 0, 100);
      }
    }

    var totalMonthlyTokensM = (monthlyRequests * (sharedPrefixTokens + dynamicInputTokens + outputTokens)) / 1e6;
    var effectiveBlendedPer1M = totalMonthlyTokensM > 0 ? sim.combinedMonthlyUsd / totalMonthlyTokensM : 0;
    var baselineBlendedPer1M = totalMonthlyTokensM > 0 ? sim.uncachedMonthlyUsd / totalMonthlyTokensM : 0;

    var hitRates = [0, 25, 50, 75, 90];
    var sensitivityRows = hitRates.map(function (hr) {
      var rowSim = calculateCacheVariant(model, {
        monthlyRequests: monthlyRequests,
        sharedPrefixTokens: sharedPrefixTokens,
        dynamicInputTokens: dynamicInputTokens,
        outputTokens: outputTokens,
        cacheHitRatePct: hr,
        cacheWriteMultiplier: cacheWriteMultiplier,
        batchSharePct: batchSharePct
      });
      var saved = Math.max(0, rowSim.uncachedMonthlyUsd - rowSim.combinedMonthlyUsd);
      return {
        hitRatePct: hr,
        cachingOnlyMonthlyUsd: rowSim.cachingOnlyMonthlyUsd,
        combinedMonthlyUsd: rowSim.combinedMonthlyUsd,
        monthlySavingsUsd: saved,
        savingsPct: rowSim.uncachedMonthlyUsd > 0 ? roundTo((saved / rowSim.uncachedMonthlyUsd) * 100, 1) : 0
      };
    });

    var sweepIds = ["claude-sonnet-4", "gpt-4.1", "gpt-4o", "o3-mini", "gemini-2.5-pro", "gemini-2.5-flash", "deepseek-v3"];
    var modelSweep = sweepIds.map(function (id) {
      var m = findModelById(id, opts.customRates);
      var mSim = calculateCacheVariant(m, {
        monthlyRequests: monthlyRequests,
        sharedPrefixTokens: sharedPrefixTokens,
        dynamicInputTokens: dynamicInputTokens,
        outputTokens: outputTokens,
        cacheHitRatePct: cacheHitRatePct,
        cacheWriteMultiplier: m.cacheWriteMultiplier,
        batchSharePct: batchSharePct
      });
      var mSav = Math.max(0, mSim.uncachedMonthlyUsd - mSim.combinedMonthlyUsd);
      return {
        id: m.id,
        name: m.name,
        provider: m.provider,
        uncachedMonthlyUsd: mSim.uncachedMonthlyUsd,
        combinedMonthlyUsd: mSim.combinedMonthlyUsd,
        monthlySavingsUsd: mSav,
        savingsPct: mSim.uncachedMonthlyUsd > 0 ? roundTo((mSav / mSim.uncachedMonthlyUsd) * 100, 1) : 0,
        batchSupported: m.supportsBatch50
      };
    });

    var csvLines = [
      ["Hit Rate %", "Caching-Only Monthly USD", "Caching + Batch Monthly USD", "Monthly Savings USD", "Savings %"].map(csvEscape).join(",")
    ];
    for (var s = 0; s < sensitivityRows.length; s += 1) {
      var sr = sensitivityRows[s];
      csvLines.push([
        sr.hitRatePct + "%",
        sr.cachingOnlyMonthlyUsd.toFixed(2),
        sr.combinedMonthlyUsd.toFixed(2),
        sr.monthlySavingsUsd.toFixed(2),
        sr.savingsPct.toFixed(1) + "%"
      ].map(csvEscape).join(","));
    }

    var mdLines = [
      "# Prompt Caching & Batch API 50% Discount ROI Brief",
      "",
      "- **Selected Model:** " + model.provider + " " + model.name + " (`$" + model.inputPer1M.toFixed(2) + "/1M` in, `$" + model.cachedInputPer1M.toFixed(4) + "/1M` cached, `$" + model.outputPer1M.toFixed(2) + "/1M` out)",
      "- **Traffic & Token Shape:** " + Math.round(monthlyRequests).toLocaleString("en-US") + " req/mo · " + sharedPrefixTokens + " shared prefix + " + dynamicInputTokens + " dynamic input + " + outputTokens + " output tokens",
      "- **Applied Levers:** Cache Hit Rate `" + cacheHitRatePct + "%` · Write Multiplier `" + cacheWriteMultiplier + "x` · Async Batch Traffic `" + sim.batchShareAppliedPct + "%` (50% discount)",
      "- **Uncached Baseline:** " + formatUsd(sim.uncachedMonthlyUsd) + "/mo",
      "- **Caching Only:** " + formatUsd(sim.cachingOnlyMonthlyUsd) + "/mo",
      "- **Batch API Only:** " + formatUsd(sim.batchOnlyMonthlyUsd) + "/mo",
      "- **Combined Caching + Batch:** **" + formatUsd(sim.combinedMonthlyUsd) + "/mo** (Saves **" + formatUsd(monthlySavings) + "/mo** or **" + formatUsd(annualSavings) + "/yr**, `-" + savingsPct.toFixed(1) + "%`)",
      "- **Break-Even Cache Hit Rate:** `" + breakEvenHitRatePct.toFixed(1) + "%`",
      "",
      "## Cache Hit-Rate Sensitivity",
      "",
      "| Hit Rate | Caching Only / mo | Combined + Batch / mo | Monthly Savings | Reduction |",
      "| ---: | ---: | ---: | ---: | ---: |"
    ];
    for (var k = 0; k < sensitivityRows.length; k += 1) {
      var row = sensitivityRows[k];
      mdLines.push(
        "| " + row.hitRatePct + "% | " + formatUsd(row.cachingOnlyMonthlyUsd) + " | " + formatUsd(row.combinedMonthlyUsd) + " | " + formatUsd(row.monthlySavingsUsd) + " | -" + row.savingsPct.toFixed(1) + "% |"
      );
    }

    return {
      ok: true,
      model: model,
      uncachedMonthlyUsd: sim.uncachedMonthlyUsd,
      cachingOnlyMonthlyUsd: sim.cachingOnlyMonthlyUsd,
      batchOnlyMonthlyUsd: sim.batchOnlyMonthlyUsd,
      combinedMonthlyUsd: sim.combinedMonthlyUsd,
      monthlySavingsUsd: monthlySavings,
      annualSavingsUsd: annualSavings,
      savingsPct: roundTo(savingsPct, 1),
      breakEvenHitRatePct: breakEvenHitRatePct,
      effectiveBlendedPer1M: roundTo(effectiveBlendedPer1M, 4),
      baselineBlendedPer1M: roundTo(baselineBlendedPer1M, 4),
      batchShareAppliedPct: sim.batchShareAppliedPct,
      sensitivityRows: sensitivityRows,
      modelSweep: modelSweep,
      csvExport: csvLines.join("\n"),
      markdownExport: mdLines.join("\n")
    };
  }

  function estimateRagContextTco(options) {
    var opts = options || {};
    var model = findModelById(opts.modelId || "gemini-2.5-flash", opts.customRates);
    var systemPromptTokens = Math.max(0, toFiniteNumber(opts.systemPromptTokens, 1400));
    var topKChunks = Math.max(0, toFiniteNumber(opts.topKChunks, 8));
    var tokensPerChunk = Math.max(0, toFiniteNumber(opts.tokensPerChunk, 550));
    var historyTurns = Math.max(0, toFiniteNumber(opts.historyTurns, 4));
    var tokensPerTurn = Math.max(0, toFiniteNumber(opts.tokensPerTurn, 250));
    var userQueryTokens = Math.max(0, toFiniteNumber(opts.userQueryTokens, 180));
    var expectedOutputTokens = Math.max(0, toFiniteNumber(opts.expectedOutputTokens, 550));
    var monthlyRequests = toFiniteNumber(opts.monthlyRequests, 1000000);
    var retryOverheadPct = clamp(toFiniteNumber(opts.retryOverheadPct, 5), 0, 100);
    var cacheHitRatePct = clamp(toFiniteNumber(opts.cacheHitRatePct, 65), 0, 98);
    var batchSharePct = clamp(toFiniteNumber(opts.batchSharePct, 25), 0, 100);
    var infraOverheadMonthlyUsd = Math.max(0, toFiniteNumber(opts.infraOverheadMonthlyUsd, 150));

    if (monthlyRequests < 1000 || monthlyRequests > 100000000) {
      return { ok: false, error: "Monthly request volume must be between 1,000 and 100,000,000 (10K–10M target range)." };
    }

    var retrievedContextTokens = topKChunks * tokensPerChunk;
    var historyTokens = historyTurns * tokensPerTurn;
    var totalInputTokens = systemPromptTokens + retrievedContextTokens + historyTokens + userQueryTokens;
    var totalRequestTokens = totalInputTokens + expectedOutputTokens;
    if (totalRequestTokens <= 0) {
      return { ok: false, error: "RAG context and output tokens must total greater than zero." };
    }

    var retryFactor = 1 + retryOverheadPct / 100;
    var contextUtilizationPct = (totalRequestTokens / model.contextWindow) * 100;
    var headroomTokens = model.contextWindow - totalRequestTokens;
    var outputFits = expectedOutputTokens <= model.maxOutput;
    var contextStatus = "OPTIMAL";
    if (!outputFits || headroomTokens < 0) {
      contextStatus = "OVERFLOW";
    } else if (contextUtilizationPct >= 85) {
      contextStatus = "CRITICAL";
    } else if (contextUtilizationPct >= 65) {
      contextStatus = "HIGH";
    }

    function computeForVolume(vol) {
      var effectiveReqs = vol * retryFactor;
      var sim = calculateCacheVariant(model, {
        monthlyRequests: effectiveReqs,
        sharedPrefixTokens: systemPromptTokens,
        dynamicInputTokens: retrievedContextTokens + historyTokens + userQueryTokens,
        outputTokens: expectedOutputTokens,
        cacheHitRatePct: cacheHitRatePct,
        cacheWriteMultiplier: model.cacheWriteMultiplier,
        batchSharePct: batchSharePct
      });
      var monthlyApiUsd = sim.combinedMonthlyUsd;
      var uncachedApiUsd = sim.uncachedMonthlyUsd;
      var monthlyTcoUsd = monthlyApiUsd + infraOverheadMonthlyUsd;
      return {
        monthlyRequests: vol,
        label: formatCompactNumber(vol) + " req/mo",
        uncachedApiUsd: uncachedApiUsd,
        monthlyApiUsd: monthlyApiUsd,
        infraOverheadMonthlyUsd: infraOverheadMonthlyUsd,
        monthlyTotalTcoUsd: monthlyTcoUsd,
        annualTotalTcoUsd: monthlyTcoUsd * 12,
        costPer1kRequestsUsd: (monthlyTcoUsd / vol) * 1000
      };
    }

    var current = computeForVolume(monthlyRequests);
    var scaleCurve = SCALE_TIERS.map(computeForVolume);

    var contextFitMatrix = DEFAULT_MODELS.map(function (rawM) {
      var m = cloneModelWithRates(rawM, opts.customRates);
      var util = (totalRequestTokens / m.contextWindow) * 100;
      var fits = totalRequestTokens <= m.contextWindow && expectedOutputTokens <= m.maxOutput;
      var volSim = calculateCacheVariant(m, {
        monthlyRequests: monthlyRequests * retryFactor,
        sharedPrefixTokens: systemPromptTokens,
        dynamicInputTokens: retrievedContextTokens + historyTokens + userQueryTokens,
        outputTokens: expectedOutputTokens,
        cacheHitRatePct: cacheHitRatePct,
        cacheWriteMultiplier: m.cacheWriteMultiplier,
        batchSharePct: batchSharePct
      });
      return {
        id: m.id,
        provider: m.provider,
        name: m.name,
        contextWindow: m.contextWindow,
        maxOutput: m.maxOutput,
        utilizationPct: roundTo(util, 1),
        fits: fits,
        monthlyApiUsd: volSim.combinedMonthlyUsd,
        monthlyTotalTcoUsd: volSim.combinedMonthlyUsd + infraOverheadMonthlyUsd
      };
    });

    var csvLines = [
      [
        "Scale Tier",
        "Monthly Requests",
        "Uncached API USD",
        "Optimized API USD",
        "Vector/Gateway Infra USD",
        "Monthly Total TCO USD",
        "Annual Total TCO USD",
        "All-In USD per 1K Requests"
      ].map(csvEscape).join(",")
    ];
    for (var i = 0; i < scaleCurve.length; i += 1) {
      var row = scaleCurve[i];
      csvLines.push([
        row.label,
        row.monthlyRequests,
        row.uncachedApiUsd.toFixed(2),
        row.monthlyApiUsd.toFixed(2),
        row.infraOverheadMonthlyUsd.toFixed(2),
        row.monthlyTotalTcoUsd.toFixed(2),
        row.annualTotalTcoUsd.toFixed(2),
        row.costPer1kRequestsUsd.toFixed(4)
      ].map(csvEscape).join(","));
    }

    var monthlySavingsUsd = Math.max(0, current.uncachedApiUsd - current.monthlyApiUsd);
    var cfoBriefLines = [
      "# CFO AI FinOps Budget & RAG TCO Brief",
      "",
      "## Executive Summary",
      "- **Primary Model:** " + model.provider + " " + model.name + " (`" + formatCompactNumber(model.contextWindow) + "` context / `" + formatCompactNumber(model.maxOutput) + "` max output)",
      "- **Target Volume:** **" + Math.round(monthlyRequests).toLocaleString("en-US") + " requests/month** (with `" + retryOverheadPct + "%` retry/guardrail overhead)",
      "- **Context Budget per Request:** `" + totalInputTokens.toLocaleString("en-US") + "` input + `" + expectedOutputTokens.toLocaleString("en-US") + "` output = **" + totalRequestTokens.toLocaleString("en-US") + " tokens** (`" + contextUtilizationPct.toFixed(1) + "%` of context window — **" + contextStatus + "**)",
      "- **Monthly API Spend (Optimized):** " + formatUsd(current.monthlyApiUsd) + " (vs. " + formatUsd(current.uncachedApiUsd) + " uncached; saves **" + formatUsd(monthlySavingsUsd) + "/mo** via " + cacheHitRatePct + "% caching + " + batchSharePct + "% batch)",
      "- **Monthly All-In TCO (API + $" + infraOverheadMonthlyUsd.toFixed(0) + " Infra):** **" + formatUsd(current.monthlyTotalTcoUsd) + "/mo** (**" + formatUsd(current.annualTotalTcoUsd) + "/yr** · `" + formatUsd(current.costPer1kRequestsUsd) + "` per 1K requests)",
      "",
      "## Token Budget Breakdown",
      "- System & Tool Schemas (Cacheable Prefix): `" + systemPromptTokens.toLocaleString("en-US") + "` tokens",
      "- Retrieved RAG Chunks (" + topKChunks + " × " + tokensPerChunk + "): `" + retrievedContextTokens.toLocaleString("en-US") + "` tokens",
      "- Conversation History (" + historyTurns + " turns × " + tokensPerTurn + "): `" + historyTokens.toLocaleString("en-US") + "` tokens",
      "- User Query + Output Completion: `" + (userQueryTokens + expectedOutputTokens).toLocaleString("en-US") + "` tokens",
      "",
      "## 10K to 10M Monthly Scale Projection",
      "",
      "| Monthly Volume | Uncached API | Optimized API | Infra Overhead | Total Monthly TCO | Annual TCO | Cost / 1K Req |",
      "| --- | ---: | ---: | ---: | ---: | ---: | ---: |"
    ];
    for (var j = 0; j < scaleCurve.length; j += 1) {
      var sc = scaleCurve[j];
      cfoBriefLines.push(
        "| " + sc.label +
        " | " + formatUsd(sc.uncachedApiUsd) +
        " | " + formatUsd(sc.monthlyApiUsd) +
        " | " + formatUsd(sc.infraOverheadMonthlyUsd) +
        " | " + formatUsd(sc.monthlyTotalTcoUsd) +
        " | " + formatUsd(sc.annualTotalTcoUsd) +
        " | " + formatUsd(sc.costPer1kRequestsUsd) + " |"
      );
    }

    return {
      ok: true,
      model: model,
      breakdown: {
        systemPromptTokens: systemPromptTokens,
        retrievedContextTokens: retrievedContextTokens,
        historyTokens: historyTokens,
        userQueryTokens: userQueryTokens,
        totalInputTokens: totalInputTokens,
        expectedOutputTokens: expectedOutputTokens,
        totalRequestTokens: totalRequestTokens
      },
      contextUtilizationPct: roundTo(contextUtilizationPct, 1),
      headroomTokens: headroomTokens,
      contextStatus: contextStatus,
      outputFits: outputFits,
      current: current,
      monthlySavingsUsd: monthlySavingsUsd,
      scaleCurve: scaleCurve,
      contextFitMatrix: contextFitMatrix,
      csvExport: csvLines.join("\n"),
      cfoMarkdownBrief: cfoBriefLines.join("\n")
    };
  }

  var api = {
    DEFAULT_MODELS: DEFAULT_MODELS,
    WORKLOAD_PRESETS: WORKLOAD_PRESETS,
    SCALE_TIERS: SCALE_TIERS,
    estimateTextTokens: estimateTextTokens,
    computeFinopsScore: computeFinopsScore,
    compareModelCosts: compareModelCosts,
    simulateCachingAndBatchRoi: simulateCachingAndBatchRoi,
    estimateRagContextTco: estimateRagContextTco,
    formatUsd: formatUsd,
    formatCompactNumber: formatCompactNumber
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.LlmFinopsEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
