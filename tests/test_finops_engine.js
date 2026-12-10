(function () {
  "use strict";

  var Engine = typeof globalThis !== "undefined" && globalThis.LlmFinopsEngine
    ? globalThis.LlmFinopsEngine
    : require("../src/js/finops-engine.js");

  function assert(cond, msg) {
    if (!cond) {
      throw new Error("ASSERTION FAILED: " + msg);
    }
  }

  function assertIncludes(haystack, needle, msg) {
    if (String(haystack).indexOf(needle) < 0) {
      throw new Error("ASSERTION FAILED (" + msg + "): expected " + JSON.stringify(needle) + " in:\n" + haystack);
    }
  }

  // Test 1: Multi-model catalog coverage & exact cost math
  assert(Engine.DEFAULT_MODELS.length === 14, "Expected 14 models in catalog");
  var providers = {};
  Engine.DEFAULT_MODELS.forEach(function (m) { providers[m.provider] = true; });
  ["OpenAI", "Anthropic", "Google", "DeepSeek", "Llama", "Qwen"].forEach(function (p) {
    assert(providers[p] === true, "Missing provider " + p);
  });

  var cmp = Engine.compareModelCosts({
    inputTokens: 10000,
    outputTokens: 2000,
    requestsPerMonth: 10000,
    cachedHitRatePct: 0,
    cachedInputSharePct: 0,
    batchMode: false
  });
  assert(cmp.ok === true, "compareModelCosts succeeded");
  assert(cmp.models.length === 14, "All 14 models returned");
  var gpt4o = cmp.models.filter(function (m) { return m.id === "gpt-4o"; })[0];
  // 10k req * 10k in = 100M in * $2.50 = $250; 10k req * 2k out = 20M out * $10.00 = $200 => $450
  assert(Math.abs(gpt4o.monthlyUncachedUsd - 450) < 0.01, "GPT-4o 10k-call cost must be $450, got " + gpt4o.monthlyUncachedUsd);
  assertIncludes(cmp.csvExport, "Model ID,Provider,Model", "CSV header present");
  assertIncludes(cmp.markdownExport, "# LLM API Token Cost Comparison Report", "Markdown header present");

  // Custom rate override test
  var customCmp = Engine.compareModelCosts({
    inputTokens: 10000,
    outputTokens: 2000,
    requestsPerMonth: 10000,
    customRates: { "gpt-4o": { inputPer1M: 1.0, cachedInputPer1M: 0.5, outputPer1M: 2.0 } }
  });
  var gpt4oCustom = customCmp.models.filter(function (m) { return m.id === "gpt-4o"; })[0];
  assert(Math.abs(gpt4oCustom.monthlyUncachedUsd - 140) < 0.01, "Custom GPT-4o rate should yield $140, got " + gpt4oCustom.monthlyUncachedUsd);

  // Test 2: Offline token estimator (prose, JSON/code, CJK)
  var proseEst = Engine.estimateTextTokens("Hello world, this is a standard English sentence for token estimation.");
  var jsonEst = Engine.estimateTextTokens("{\"a\":[1,2,3],\"b\":{\"c\":\"val\",\"d\":true}}");
  var cjkEst = Engine.estimateTextTokens("これは日本語のトークン推定テストです。");
  assert(proseEst.estimatedTokens > 10 && proseEst.profile === "english-prose", "Prose estimation failed");
  assert(jsonEst.estimatedTokens > 8 && jsonEst.profile === "json-or-code", "JSON estimation failed");
  assert(cjkEst.cjkChars > 10 && cjkEst.profile === "cjk-mixed", "CJK estimation failed");

  // Test 3: Prompt Caching hit-rate & Batch API 50% ROI simulator
  var sim = Engine.simulateCachingAndBatchRoi({
    modelId: "claude-sonnet-4",
    monthlyRequests: 100000,
    sharedPrefixTokens: 4000,
    dynamicInputTokens: 1000,
    outputTokens: 500,
    cacheHitRatePct: 80,
    cacheWriteMultiplier: 1.25,
    batchSharePct: 100
  });
  assert(sim.ok === true, "Caching & Batch simulator succeeded");
  // Uncached: 100k * (5000 in = 500M * $3 = $1500) + (500 out = 50M * $15 = $750) = $2250
  assert(Math.abs(sim.uncachedMonthlyUsd - 2250) < 0.05, "Uncached baseline must be $2250, got " + sim.uncachedMonthlyUsd);
  // Batch 100% cuts combined in half relative to cachingOnly
  assert(Math.abs(sim.combinedMonthlyUsd * 2 - sim.cachingOnlyMonthlyUsd) < 0.05, "100% batch must halve cachingOnly cost");
  assert(sim.breakEvenHitRatePct > 15 && sim.breakEvenHitRatePct < 30, "Anthropic 1.25x write break-even hit rate should be ~21.7%, got " + sim.breakEvenHitRatePct);
  assert(sim.sensitivityRows.length === 5, "Expected 5 hit-rate sensitivity rows");
  assertIncludes(sim.markdownExport, "# Prompt Caching & Batch API 50% Discount ROI Brief", "ROI markdown title present");

  // Test 4: RAG Context Window & 10K-10M TCO Estimator + Overflow detection
  var ragOverflow = Engine.estimateRagContextTco({
    modelId: "gpt-4o",
    systemPromptTokens: 5000,
    topKChunks: 150,
    tokensPerChunk: 1000,
    historyTurns: 10,
    tokensPerTurn: 500,
    userQueryTokens: 500,
    expectedOutputTokens: 2000,
    monthlyRequests: 1000000
  });
  assert(ragOverflow.ok === true, "RAG overflow scenario still returns structured breakdown");
  assert(ragOverflow.contextStatus === "OVERFLOW", "162,500 tokens must trigger OVERFLOW on 128K GPT-4o, got " + ragOverflow.contextStatus);
  assert(ragOverflow.scaleCurve.length === 7, "Scale curve must cover 7 tiers from 10K to 10M");
  assert(ragOverflow.scaleCurve[0].monthlyRequests === 10000 && ragOverflow.scaleCurve[6].monthlyRequests === 10000000, "Scale curve must span 10K to 10M");
  assertIncludes(ragOverflow.cfoMarkdownBrief, "# CFO AI FinOps Budget & RAG TCO Brief", "CFO brief title present");
  assertIncludes(ragOverflow.csvExport, "10K req/mo", "CSV includes 10K tier");
  assertIncludes(ragOverflow.csvExport, "10M req/mo", "CSV includes 10M tier");

  // Check Gemini 2.5 Flash fits the exact same 162.5K payload
  var ragFits = Engine.estimateRagContextTco({
    modelId: "gemini-2.5-flash",
    systemPromptTokens: 5000,
    topKChunks: 150,
    tokensPerChunk: 1000,
    historyTurns: 10,
    tokensPerTurn: 500,
    userQueryTokens: 500,
    expectedOutputTokens: 2000,
    monthlyRequests: 1000000
  });
  assert(ragFits.contextStatus === "OPTIMAL", "162.5K tokens must be OPTIMAL on 1M Gemini 2.5 Flash");

  // Test 5: Invalid inputs return structured errors
  var badCmp = Engine.compareModelCosts({ inputTokens: 0, outputTokens: 0, requestsPerMonth: 100 });
  var badRag = Engine.estimateRagContextTco({ monthlyRequests: 100 });
  assert(badCmp.ok === false, "Zero tokens must fail validation");
  assert(badRag.ok === false, "Sub-1000 monthly requests must fail RAG validation");

  print("ALL_JS_TESTS_PASSED=5");
})();
