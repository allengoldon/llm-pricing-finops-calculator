#!/usr/bin/env python3
"""Zero-dependency static site generator for DevPulse LLM Pricing & FinOps Calculator Studio."""

from __future__ import annotations

import hashlib
import html
import json
import os
import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[1]

SYNC_ROOT_FILES = (
    ".nojekyll",
    "index.html",
    "404.html",
    "sitemap.xml",
    "robots.txt",
    "llms.txt",
    "_headers",
    "manifest.webmanifest",
    "build-manifest.json",
)
SYNC_ROOT_DIRS = (
    "assets",
    "tools",
    "privacy",
    "about",
    "contact",
)


def rel_prefix(depth: int) -> str:
    return "./" if depth == 0 else "../" * depth


def rel_target(from_parts: list[str], to_parts: list[str]) -> str:
    from_dir = "/".join(from_parts) if from_parts else "."
    to_dir = "/".join(to_parts) if to_parts else "."
    rel = os.path.relpath(to_dir, from_dir)
    if rel == ".":
        return "./"
    return rel.rstrip("/") + "/"


def canonical_for(base_url: str, parts: list[str]) -> str:
    clean = base_url.rstrip("/")
    if not parts:
        return f"{clean}/"
    return f"{clean}/{'/'.join(parts)}/"


def write_text(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


def render_workbench_html(default_tab: str = "comparator") -> str:
    return f"""  <section id="finopsWorkbench" class="card" data-default-tab="{html.escape(default_tab)}" aria-label="Interactive LLM Pricing Comparator, Prompt Caching ROI Simulator, and RAG 10K-10M TCO Estimator">
    <div class="mode-tabs" role="tablist" aria-label="LLM FinOps Studio Modules">
      <button id="modeTabComparator" class="btn active" type="button">1. Multi-Model Token Cost Comparator</button>
      <button id="modeTabCaching" class="btn" type="button">2. Prompt Caching &amp; Batch 50% ROI</button>
      <button id="modeTabRag" class="btn" type="button">3. RAG Context &amp; 10K–10M TCO</button>
    </div>

    <!-- Panel 1: Multi-Model Token Cost Comparator -->
    <div id="panelComparator">
      <div class="toolbar-row">
        <div class="btn-group" role="group" aria-label="Workload Presets">
          <span class="muted-small">Workloads:</span>
          <button id="compPresetRagBtn" class="btn btn-sm" type="button">RAG Support Copilot</button>
          <button id="compPresetCodeBtn" class="btn btn-sm" type="button">PR Code Review</button>
          <button id="compPresetBatchBtn" class="btn btn-sm" type="button">Batch ETL (1M)</button>
          <button id="compPresetLongBtn" class="btn btn-sm" type="button">160K Long-Context</button>
        </div>
        <div class="btn-group">
          <button id="compResetRatesBtn" class="btn btn-sm" type="button">Reset Default Rates</button>
          <button id="compRunBtn" class="btn btn-primary btn-sm" type="button">Recalculate Costs</button>
        </div>
      </div>

      <div id="compErrorAlert" class="error-alert hidden" role="alert"></div>

      <div class="directive-grid">
        <div class="field-group">
          <label for="compInputTokens">Input Tokens / Request</label>
          <input id="compInputTokens" class="text-input mono" type="number" min="0" step="100" value="4500">
        </div>
        <div class="field-group">
          <label for="compOutputTokens">Output Tokens / Request</label>
          <input id="compOutputTokens" class="text-input mono" type="number" min="0" step="50" value="650">
        </div>
        <div class="field-group">
          <label for="compMonthlyRequests">Monthly Requests</label>
          <input id="compMonthlyRequests" class="text-input mono" type="number" min="1" step="1000" value="250000">
        </div>
        <div class="field-group">
          <label for="compCacheHitRate">Prompt Cache Hit Rate (%)</label>
          <input id="compCacheHitRate" class="text-input mono" type="number" min="0" max="98" step="5" value="70">
        </div>
        <div class="field-group">
          <label for="compCacheShare">Cacheable Prefix Share (%)</label>
          <input id="compCacheShare" class="text-input mono" type="number" min="0" max="100" step="5" value="75">
        </div>
        <div class="field-group">
          <label for="compProviderFilter">Provider Filter</label>
          <select id="compProviderFilter" class="select-input">
            <option value="ALL" selected>All Providers (14 Models)</option>
            <option value="OpenAI">OpenAI (GPT-4o / 4.1 / o3-mini)</option>
            <option value="Anthropic">Anthropic (Claude 4 / Haiku 3.5)</option>
            <option value="Google">Google (Gemini 2.5 Pro / Flash)</option>
            <option value="DeepSeek">DeepSeek (V3 / R1)</option>
            <option value="Llama">Meta Llama 4 (Maverick / Scout)</option>
            <option value="Qwen">Qwen (Qwen 3 / Qwen 2.5)</option>
          </select>
        </div>
        <div class="field-group">
          <label for="compMinContextFilter">Min Context Window</label>
          <select id="compMinContextFilter" class="select-input">
            <option value="0" selected>Any Context Window</option>
            <option value="128000">128K+ Tokens</option>
            <option value="200000">200K+ Tokens</option>
            <option value="1000000">1M+ Tokens</option>
          </select>
        </div>
        <div class="field-group">
          <label for="compSortSelect">Sort Ranking</label>
          <select id="compSortSelect" class="select-input">
            <option value="monthly_optimized" selected>Lowest Monthly Cost</option>
            <option value="finops_score">Highest FinOps Value Score</option>
            <option value="context_window">Largest Context Window</option>
          </select>
        </div>
      </div>

      <div class="check-row">
        <label><input id="compBatchToggle" type="checkbox"> Apply Batch API 50% Async Discount (where supported)</label>
        <label><input id="compToolsOnly" type="checkbox"> Require Tool / Function Calling</label>
        <label><input id="compReasoningOnly" type="checkbox"> Require Reasoning Mode</label>
      </div>

      <div class="kpi-grid">
        <div class="kpi-box">
          <div class="kpi-label">Cheapest Fitting Model</div>
          <div id="compCheapestValue" class="kpi-value kpi-success">$0.00</div>
          <div id="compCheapestSub" class="kpi-sub">Monthly optimized spend</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Top FinOps Value Score</div>
          <div id="compBestValue" class="kpi-value kpi-accent">0 / 100</div>
          <div id="compBestSub" class="kpi-sub">Balanced cost + context + tools</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Monthly Routing Spread</div>
          <div id="compArbitrageValue" class="kpi-value kpi-info">$0.00</div>
          <div id="compArbitrageSub" class="kpi-sub">Max vs cheapest model delta</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Fitting Models</div>
          <div id="compCountValue" class="kpi-value kpi-accent">14 / 14</div>
          <div id="compCountSub" class="kpi-sub">Context headroom verified</div>
        </div>
      </div>

      <div class="table-wrap mt-sm">
        <table class="data-table">
          <thead>
            <tr>
              <th>Model &amp; Context</th>
              <th>Input $/1M</th>
              <th>Cached $/1M</th>
              <th>Output $/1M</th>
              <th>10K Calls</th>
              <th>Monthly Spend</th>
              <th>Fit &amp; Score</th>
            </tr>
          </thead>
          <tbody id="compTableBody"></tbody>
        </table>
      </div>
      <p class="muted-small mt-xs">Reference rates per 1M tokens are editable inline for custom enterprise discounts. Verify live OpenRouter &amp; LiteLLM pricing feeds anytime via <a href="https://github.com/allengoldon/llm-api-pricing-context-radar-mcp" target="_blank" rel="noopener noreferrer">llm-api-pricing-context-radar-mcp</a>.</p>

      <div class="workbench-grid mt-md">
        <div class="editor-pane">
          <div class="editor-header">
            <label class="editor-label" for="compPromptSample">Offline Prompt Token Estimator (Zero-Upload)</label>
            <button id="compApplyEstTokensBtn" class="btn btn-sm" type="button">Apply to Input Tokens</button>
          </div>
          <textarea id="compPromptSample" class="code-textarea compact" spellcheck="false" placeholder="Paste sample system prompt, JSON schema, or RAG context to estimate token count locally..."></textarea>
          <span id="compTokenEstStat" class="muted-small">0 est. tokens</span>
        </div>
        <div class="editor-pane">
          <div class="editor-header">
            <span class="editor-label">Comparator Export</span>
            <div class="btn-group">
              <button id="compModeCsvBtn" class="btn btn-sm active" type="button">CSV Sheet</button>
              <button id="compModeMdBtn" class="btn btn-sm" type="button">Markdown Table</button>
              <button id="compCopyBtn" class="btn btn-sm" type="button">Copy</button>
              <button id="compDownloadBtn" class="btn btn-primary btn-sm" type="button">Download</button>
            </div>
          </div>
          <textarea id="compOutputArea" class="code-textarea compact output-area" readonly spellcheck="false" aria-label="Comparator CSV or Markdown Export"></textarea>
        </div>
      </div>
    </div>

    <!-- Panel 2: Prompt Caching & Batch API 50% ROI Simulator -->
    <div id="panelCaching" class="hidden">
      <div class="toolbar-row">
        <span class="muted-small">Simulate shared system/RAG prefix caching hit-rates, cache-write multipliers, and async Batch API 50% discounts.</span>
        <button id="cacheRunBtn" class="btn btn-primary btn-sm" type="button">Simulate Caching ROI</button>
      </div>

      <div id="cacheErrorAlert" class="error-alert hidden" role="alert"></div>

      <div class="directive-grid">
        <div class="field-group">
          <label for="cacheModelSelect">Target Model</label>
          <select id="cacheModelSelect" class="select-input full"></select>
        </div>
        <div class="field-group">
          <label for="cacheRequestsInput">Monthly Requests</label>
          <input id="cacheRequestsInput" class="text-input mono" type="number" min="1" step="1000" value="250000">
        </div>
        <div class="field-group">
          <label for="cachePrefixInput">Shared Cacheable Prefix (tokens)</label>
          <input id="cachePrefixInput" class="text-input mono" type="number" min="0" step="100" value="3600">
        </div>
        <div class="field-group">
          <label for="cacheDynamicInput">Dynamic Input Suffix (tokens)</label>
          <input id="cacheDynamicInput" class="text-input mono" type="number" min="0" step="50" value="900">
        </div>
        <div class="field-group">
          <label for="cacheOutputInput">Output Completion (tokens)</label>
          <input id="cacheOutputInput" class="text-input mono" type="number" min="0" step="50" value="600">
        </div>
        <div class="field-group">
          <label for="cacheHitRateInput">Cache Hit Rate (%)</label>
          <input id="cacheHitRateInput" class="text-input mono" type="number" min="0" max="98" step="5" value="75">
        </div>
        <div class="field-group">
          <label for="cacheWriteMultInput">Cache-Write Cost Multiplier (1.0x or 1.25x)</label>
          <input id="cacheWriteMultInput" class="text-input mono" type="number" min="1.0" max="2.0" step="0.05" value="1.25">
        </div>
        <div class="field-group">
          <label for="cacheBatchShareInput">Async Batch Traffic Share (% at 50% Off)</label>
          <input id="cacheBatchShareInput" class="text-input mono" type="number" min="0" max="100" step="10" value="50">
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-box">
          <div class="kpi-label">Uncached Baseline / Mo</div>
          <div id="cacheBaselineValue" class="kpi-value kpi-danger">$0.00</div>
          <div id="cacheBaselineSub" class="kpi-sub">Standard on-demand</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Optimized Spend / Mo</div>
          <div id="cacheCombinedValue" class="kpi-value kpi-success">$0.00</div>
          <div id="cacheCombinedSub" class="kpi-sub">Caching + Batch combined</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Net Monthly Savings</div>
          <div id="cacheSavingsValue" class="kpi-value kpi-accent">$0.00</div>
          <div id="cacheSavingsSub" class="kpi-sub">Annualized ROI</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Break-Even Hit Rate</div>
          <div id="cacheBreakEvenValue" class="kpi-value kpi-info">0.0%</div>
          <div id="cacheBreakEvenSub" class="kpi-sub">Minimum cache hit threshold</div>
        </div>
      </div>

      <div class="workbench-grid">
        <div>
          <h2 class="pane-title">Cache Hit-Rate Sensitivity (0%–90%)</h2>
          <div class="table-wrap mt-xs">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Hit Rate</th>
                  <th>Caching Only</th>
                  <th>Caching + Batch</th>
                  <th>Monthly Savings</th>
                </tr>
              </thead>
              <tbody id="cacheSensitivityBody"></tbody>
            </table>
          </div>
          <h2 class="pane-title mt-md">Cross-Model Caching &amp; Batch Sweep</h2>
          <div class="table-wrap mt-xs">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Uncached / Mo</th>
                  <th>Optimized / Mo</th>
                  <th>Savings</th>
                </tr>
              </thead>
              <tbody id="cacheSweepBody"></tbody>
            </table>
          </div>
        </div>

        <div class="editor-pane">
          <div class="editor-header">
            <span class="editor-label">Caching &amp; Batch ROI Export</span>
            <div class="btn-group">
              <button id="cacheModeMdBtn" class="btn btn-sm active" type="button">Markdown Brief</button>
              <button id="cacheModeCsvBtn" class="btn btn-sm" type="button">CSV Table</button>
              <button id="cacheCopyBtn" class="btn btn-sm" type="button">Copy</button>
              <button id="cacheDownloadBtn" class="btn btn-primary btn-sm" type="button">Download</button>
            </div>
          </div>
          <textarea id="cacheOutputArea" class="code-textarea output-area" readonly spellcheck="false" aria-label="Prompt Caching ROI Brief or CSV"></textarea>
        </div>
      </div>
    </div>

    <!-- Panel 3: RAG Context Window & Monthly 10K-10M Request TCO Estimator -->
    <div id="panelRag" class="hidden">
      <div class="toolbar-row">
        <div class="btn-group" role="group" aria-label="Monthly Volume Quick Tiers">
          <span class="muted-small">Monthly Volume:</span>
          <button id="ragVol10kBtn" class="btn btn-sm" type="button">10K</button>
          <button id="ragVol100kBtn" class="btn btn-sm" type="button">100K</button>
          <button id="ragVol1mBtn" class="btn btn-sm" type="button">1M</button>
          <button id="ragVol10mBtn" class="btn btn-sm" type="button">10M</button>
        </div>
        <button id="ragRunBtn" class="btn btn-primary btn-sm" type="button">Calculate RAG TCO &amp; CFO Brief</button>
      </div>

      <div id="ragErrorAlert" class="error-alert hidden" role="alert"></div>

      <div class="directive-grid">
        <div class="field-group">
          <label for="ragModelSelect">RAG Model</label>
          <select id="ragModelSelect" class="select-input full"></select>
        </div>
        <div class="field-group">
          <label for="ragSystemTokens">System + Tool Schemas (tokens)</label>
          <input id="ragSystemTokens" class="text-input mono" type="number" min="0" step="100" value="1400">
        </div>
        <div class="field-group">
          <label for="ragTopK">Retrieved Top-K Chunks</label>
          <input id="ragTopK" class="text-input mono" type="number" min="0" step="1" value="8">
        </div>
        <div class="field-group">
          <label for="ragChunkSize">Tokens / Chunk</label>
          <input id="ragChunkSize" class="text-input mono" type="number" min="0" step="50" value="550">
        </div>
        <div class="field-group">
          <label for="ragHistoryTurns">Chat History Turns</label>
          <input id="ragHistoryTurns" class="text-input mono" type="number" min="0" step="1" value="4">
        </div>
        <div class="field-group">
          <label for="ragTurnTokens">Tokens / Turn</label>
          <input id="ragTurnTokens" class="text-input mono" type="number" min="0" step="50" value="250">
        </div>
        <div class="field-group">
          <label for="ragQueryTokens">User Query (tokens)</label>
          <input id="ragQueryTokens" class="text-input mono" type="number" min="0" step="20" value="180">
        </div>
        <div class="field-group">
          <label for="ragOutputTokens">Expected Output (tokens)</label>
          <input id="ragOutputTokens" class="text-input mono" type="number" min="0" step="50" value="550">
        </div>
        <div class="field-group">
          <label for="ragMonthlyRequests">Target Monthly Requests (10K–10M)</label>
          <input id="ragMonthlyRequests" class="text-input mono" type="number" min="1000" max="100000000" step="10000" value="1000000">
        </div>
        <div class="field-group">
          <label for="ragRetryPct">Retry / Guardrail Overhead (%)</label>
          <input id="ragRetryPct" class="text-input mono" type="number" min="0" max="100" step="1" value="5">
        </div>
        <div class="field-group">
          <label for="ragCacheHitPct">System Prefix Cache Hit Rate (%)</label>
          <input id="ragCacheHitPct" class="text-input mono" type="number" min="0" max="98" step="5" value="65">
        </div>
        <div class="field-group">
          <label for="ragBatchPct">Async Batch Share (%) &amp; Infra ($/mo)</label>
          <div class="btn-group">
            <input id="ragBatchPct" class="text-input mono" type="number" min="0" max="100" step="5" value="25" aria-label="Batch Share Percent">
            <input id="ragInfraUsd" class="text-input mono" type="number" min="0" step="25" value="150" aria-label="Monthly Vector Infra USD">
          </div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-box">
          <div class="kpi-label">Tokens / RAG Request</div>
          <div id="ragTotalTokensValue" class="kpi-value kpi-accent">7,530</div>
          <div id="ragTotalTokensSub" class="kpi-sub">6,980 in + 550 out</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Context Window Usage</div>
          <div id="ragUtilValue" class="kpi-value kpi-success">0.7% (OPTIMAL)</div>
          <div id="ragUtilSub" class="kpi-sub">Headroom verified</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Monthly All-In TCO</div>
          <div id="ragMonthlyTcoValue" class="kpi-value kpi-info">$0.00</div>
          <div id="ragMonthlyTcoSub" class="kpi-sub">API + Vector/Gateway Infra</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Annualized TCO</div>
          <div id="ragAnnualTcoValue" class="kpi-value kpi-accent">$0.00</div>
          <div id="ragAnnualTcoSub" class="kpi-sub">Cost per 1K requests</div>
        </div>
      </div>

      <div class="workbench-grid">
        <div>
          <h2 class="pane-title">10K to 10M Monthly Request Scale Curve</h2>
          <div class="table-wrap mt-xs">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Volume</th>
                  <th>Uncached API</th>
                  <th>Optimized API</th>
                  <th>All-In Monthly TCO</th>
                  <th>Annual TCO</th>
                </tr>
              </thead>
              <tbody id="ragScaleBody"></tbody>
            </table>
          </div>
          <h2 class="pane-title mt-md">Cross-Model Context Fit &amp; Monthly TCO</h2>
          <div class="table-wrap mt-xs">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Context Usage</th>
                  <th>Status</th>
                  <th>Monthly TCO</th>
                </tr>
              </thead>
              <tbody id="ragFitBody"></tbody>
            </table>
          </div>
        </div>

        <div class="editor-pane">
          <div class="editor-header">
            <span class="editor-label">CFO Markdown Brief &amp; CSV Budget Export</span>
            <div class="btn-group">
              <button id="ragModeCfoBtn" class="btn btn-sm active" type="button">CFO Markdown Brief</button>
              <button id="ragModeCsvBtn" class="btn btn-sm" type="button">CSV 10K–10M Sheet</button>
              <button id="ragCopyBtn" class="btn btn-sm" type="button">Copy</button>
              <button id="ragDownloadBtn" class="btn btn-primary btn-sm" type="button">Download</button>
            </div>
          </div>
          <textarea id="ragOutputArea" class="code-textarea output-area" readonly spellcheck="false" aria-label="CFO Markdown Brief or 10K-10M TCO CSV"></textarea>
        </div>
      </div>
    </div>
  </section>"""


def render_ctas_section(products: list[dict[str, Any]]) -> str:
    cards: list[str] = []
    for item in products:
        extra = ""
        if item.get("secondary_url"):
            sec_label = item.get("secondary_label") or "Apify Store →"
            extra += f'<a class="btn btn-sm" href="{html.escape(item["secondary_url"])}" target="_blank" rel="{html.escape(item["rel"])}">{html.escape(sec_label)}</a>'
        cards.append(
            f"""      <article class="cta-card">
        <div>
          <span class="pill">{html.escape(item["badge"])}</span>
          <h3>{html.escape(item["title"])}</h3>
          <p>{html.escape(item["description"])}</p>
        </div>
        <div class="btn-group">
          <a class="btn btn-primary btn-sm" href="{html.escape(item["url"])}" target="_blank" rel="{html.escape(item["rel"])}">{html.escape(item["cta_label"])}</a>
          {extra}
        </div>
      </article>"""
        )
    return (
        '  <section aria-label="Live LLM Pricing MCP, Companion Studios and Production Kits">\n'
        '    <h2 class="section-heading">Connect Live OpenRouter/LiteLLM Pricing Radar MCP &amp; Guardrail Tooling</h2>\n'
        '    <div class="grid-3">\n'
        + "\n".join(cards)
        + "\n    </div>\n  </section>"
    )


def render_finops_reference_section() -> str:
    return """  <section class="card" aria-label="LLM FinOps Cost Optimization Playbook">
    <h2 class="pane-title">LLM FinOps Optimization Playbook &amp; Companion Architecture</h2>
    <p class="muted-small">All token math, prompt caching ROI curves, and CFO TCO models execute locally in browser memory with <code>connect-src 'none'</code>.</p>
    <div class="table-wrap mt-sm">
      <table class="data-table">
        <thead>
          <tr>
            <th>FinOps Lever</th>
            <th>Engineering Mechanism</th>
            <th>Typical Cost Impact</th>
            <th>Companion Tool / Kit</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Model Routing Arbitrage</strong></td>
            <td>Route extraction &amp; classification to Flash/DeepSeek/Qwen; reserve Opus/Pro for hard reasoning</td>
            <td>60%–92% spend reduction</td>
            <td><a href="https://github.com/allengoldon/llm-api-pricing-context-radar-mcp" target="_blank" rel="noopener noreferrer">LLM Pricing &amp; Context Radar MCP</a></td>
          </tr>
          <tr>
            <td><strong>Prompt Caching + Batch 50%</strong></td>
            <td>Pin static system prompts/schemas at prefix start + route async jobs to 24h Batch endpoints</td>
            <td>50%–85% input reduction</td>
            <td><a href="https://havsoul.gumroad.com/l/mcp-production-starter-kit" target="_blank" rel="sponsored noopener noreferrer">MCP Production Starter Kit ($29/$49)</a></td>
          </tr>
          <tr>
            <td><strong>Structured Schema &amp; TOON</strong></td>
            <td>Trim verbose JSON payloads and enforce compact schemas before inference</td>
            <td>25%–45% token reduction</td>
            <td><a href="https://allengoldon.github.io/json-schema-zod-studio/" target="_blank" rel="noopener noreferrer">JSON Schema &amp; Zod Studio</a></td>
          </tr>
          <tr>
            <td><strong>MCP Governance &amp; Caps</strong></td>
            <td>Wire zero-leak MCP configs + micro-USD budget circuit breakers across engineering teams</td>
            <td>Zero runaway API bills</td>
            <td><a href="https://allengoldon.github.io/mcp-config-studio/" target="_blank" rel="noopener noreferrer">MCP Config Studio</a> · <a href="https://havsoul.gumroad.com/l/devpulse-all-access-bundle" target="_blank" rel="sponsored noopener noreferrer">All-Access ($99/$149)</a></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>"""


def render_sister_sites_section(sisters: list[dict[str, Any]]) -> str:
    cards: list[str] = []
    for site in sisters:
        cards.append(
            f"""      <article class="card">
        <span class="pill">Zero-Upload Suite</span>
        <h3>{html.escape(site["name"])}</h3>
        <p>{html.escape(site["summary"])}</p>
        <a class="btn btn-sm" href="{html.escape(site["url"])}" target="_blank" rel="noopener noreferrer">Open Suite →</a>
      </article>"""
        )
    return (
        '  <section aria-label="DevPulse Zero-Upload Web Suites">\n'
        '    <h2 class="section-heading">Sister Zero-Upload Developer &amp; AI FinOps Suites by DevPulse Labs</h2>\n'
        '    <div class="grid-3">\n'
        + "\n".join(cards)
        + "\n    </div>\n  </section>"
    )


def render_shell(
    *,
    cfg: dict[str, Any],
    current_parts: list[str],
    body_attr: str,
    title: str,
    description: str,
    canonical_url: str,
    json_ld_blocks: list[dict[str, Any]],
    body_html: str,
) -> str:
    site = cfg["site"]
    depth = len(current_parts)
    root_rel = rel_prefix(depth)

    home_href = rel_target(current_parts, [])
    comp_href = rel_target(current_parts, ["tools", "llm-model-cost-comparator"])
    cache_href = rel_target(current_parts, ["tools", "prompt-caching-batch-roi"])
    rag_href = rel_target(current_parts, ["tools", "rag-context-tco-estimator"])
    about_href = rel_target(current_parts, ["about"])
    privacy_href = rel_target(current_parts, ["privacy"])
    contact_href = rel_target(current_parts, ["contact"])

    def active_cls(target: list[str]) -> str:
        return ' class="active"' if current_parts == target else ""

    ld_tags = "\n".join(
        f'  <script type="application/ld+json">{json.dumps(block, ensure_ascii=False)}</script>'
        for block in json_ld_blocks
    )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="{html.escape(site['csp'])}">
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="{html.escape(canonical_url)}">
  <link rel="icon" type="image/svg+xml" href="{root_rel}assets/icon.svg">
  <link rel="manifest" href="{root_rel}manifest.webmanifest">
  <link rel="stylesheet" href="{root_rel}assets/styles.css">
{ld_tags}
</head>
<body data-tool-page="{html.escape(body_attr)}">
  <header class="topbar">
    <div class="container topbar-inner">
      <a href="{html.escape(home_href)}" class="brand">
        <img src="{root_rel}assets/icon.svg" alt="DevPulse LLM Pricing and FinOps Calculator Studio icon">
        <span>{html.escape(site['short_name'])}</span>
        <span class="brand-badge">connect-src 'none'</span>
      </a>
      <nav class="nav-links" aria-label="Primary Navigation">
        <a href="{html.escape(home_href)}"{active_cls([])}>FinOps Studio</a>
        <a href="{html.escape(comp_href)}"{active_cls(["tools", "llm-model-cost-comparator"])}>Cost Comparator</a>
        <a href="{html.escape(cache_href)}"{active_cls(["tools", "prompt-caching-batch-roi"])}>Caching &amp; Batch ROI</a>
        <a href="{html.escape(rag_href)}"{active_cls(["tools", "rag-context-tco-estimator"])}>RAG 10K–10M TCO</a>
        <a href="{html.escape(about_href)}"{active_cls(["about"])}>About</a>
        <a href="{html.escape(privacy_href)}"{active_cls(["privacy"])}>Privacy</a>
        <a href="{html.escape(contact_href)}"{active_cls(["contact"])}>Contact</a>
        <button id="themeToggleBtn" class="btn btn-sm" type="button">Dark Theme</button>
      </nav>
    </div>
  </header>

  <main class="container">
{body_html}
    <section class="dp-wl-banner" aria-label="White-Label Deliverable Preview and Upgrade">
      <span class="dp-wl-kicker">Live Printable CFO Sample</span>
      <h2 class="dp-wl-title">Deliver Board-Ready AI FinOps &amp; Multi-Provider SLA Dossiers Offline</h2>
      <p class="dp-wl-desc">Inspect a real sanitized CFO cost-spread and provider SLA HTML/PDF report generated by our zero-dependency Python CLI, or automate CI LLM budget gates with one-time source ownership.</p>
      <div class="dp-wl-actions">
        <a class="dp-wl-btn dp-wl-btn-primary" href="https://allengoldon.github.io/previews/ai-finops-cfo-sla-dossier.html" target="_blank" rel="noopener noreferrer">Preview Live FinOps CFO Dossier</a>
        <a class="dp-wl-btn" href="https://havsoul.gumroad.com/l/ai-finops-provider-sla-control-pack" target="_blank" rel="noopener noreferrer">AI FinOps &amp; SLA Control Pack ($39 / $79)</a>
        <a class="dp-wl-btn" href="https://allengoldon.github.io/guides/llm-api-pricing-finops-prompt-caching-cfo-guide.html" target="_blank" rel="noopener noreferrer">Prompt Caching &amp; FinOps Playbook</a>
        <a class="dp-wl-btn" href="https://github.com/marketplace/actions/devpulse-ai-ready-pr-gate" target="_blank" rel="noopener noreferrer">GitHub Marketplace PR Gate (Free)</a>
        <a class="dp-wl-btn" href="https://havsoul.gumroad.com/l/devpulse-all-access-bundle" target="_blank" rel="noopener noreferrer">All-Access Bundle ($99 / $149)</a>
      </div>
    </section>
  </main>

  <footer class="footer">
    <div class="container footer-inner">
      <span>Built by <strong>{html.escape(site['author'])}</strong> · Strict CSP <code>default-src 'none'; connect-src 'none'</code> · Zero uploads, zero tracking.</span>
      <div class="btn-group">
        <a href="{html.escape(privacy_href)}">Zero-Upload Privacy</a>
        <a href="https://github.com/allengoldon/llm-api-pricing-context-radar-mcp" target="_blank" rel="noopener noreferrer">Pricing Radar MCP</a>
        <a href="https://allengoldon.github.io/json-schema-zod-studio/" target="_blank" rel="noopener noreferrer">JSON Schema &amp; Zod</a>
        <a href="https://allengoldon.github.io/mcp-config-studio/" target="_blank" rel="noopener noreferrer">MCP Config Studio</a>
        <a href="https://havsoul.gumroad.com/l/mcp-production-starter-kit" target="_blank" rel="sponsored noopener noreferrer">MCP Starter Kit ($29/$49)</a>
        <a href="https://havsoul.gumroad.com/l/devpulse-all-access-bundle" target="_blank" rel="sponsored noopener noreferrer">All-Access ($99/$149)</a>
      </div>
    </div>
  </footer>

  <div id="toastMsg" class="toast hidden" role="status" aria-live="polite"></div>
  <script src="{root_rel}assets/finops-engine.js" defer></script>
  <script src="{root_rel}assets/app.js" defer></script>
</body>
</html>
"""


def build_home_body(cfg: dict[str, Any]) -> str:
    return "\n".join(
        [
            """  <section class="hero">
    <h1>LLM Pricing &amp; FinOps Calculator Studio — Multi-Model Cost Comparator, Caching ROI &amp; 10K–10M RAG TCO</h1>
    <p>Compare inference spend across OpenAI (GPT-4o, GPT-4.1, o3-mini), Anthropic (Claude Sonnet 4, Opus 4, Haiku 3.5), Google (Gemini 2.5 Pro/Flash), DeepSeek (V3/R1), Llama 4, and Qwen; simulate Prompt Caching hit-rates &amp; 50% Batch API discounts; and export 10K–10M monthly RAG TCO sheets &amp; CFO Markdown Briefs — 100% locally in browser memory.</p>
    <div class="privacy-banner">
      <span><strong>Zero-Upload FinOps Guarantee:</strong> Enforced by <code>default-src 'none'; connect-src 'none'</code>. Proprietary prompt samples, RAG chunk profiles, and AI budgets never leave your browser tab.</span>
      <div class="btn-group">
        <a class="btn btn-sm" href="https://github.com/allengoldon/llm-api-pricing-context-radar-mcp" target="_blank" rel="noopener noreferrer">Live Pricing Radar MCP →</a>
        <a class="btn btn-primary btn-sm" href="https://havsoul.gumroad.com/l/devpulse-all-access-bundle" target="_blank" rel="sponsored noopener noreferrer">All-Access Bundle ($99/$149) →</a>
      </div>
    </div>
  </section>""",
            render_workbench_html("comparator"),
            render_ctas_section(cfg["featured_products"]),
            render_finops_reference_section(),
            render_sister_sites_section(cfg["sister_sites"]),
        ]
    )


def build_tool_page_body(cfg: dict[str, Any], tool: dict[str, Any]) -> str:
    return "\n".join(
        [
            f"""  <section class="hero">
    <h1>{html.escape(tool['h1'])}</h1>
    <p>{html.escape(tool['intro'])}</p>
  </section>""",
            render_workbench_html(tool["default_tab"]),
            render_ctas_section(cfg["featured_products"]),
            render_finops_reference_section(),
        ]
    )


def build_info_pages(cfg: dict[str, Any]) -> dict[str, dict[str, str]]:
    site = cfg["site"]
    return {
        "about": {
            "title": f"About — {site['name']}",
            "description": "Architecture of DevPulse LLM Pricing & FinOps Calculator Studio: 14-model token cost comparator, caching/batch ROI simulator, and 10K-10M RAG TCO CFO brief generator.",
            "body": "\n".join(
                [
                    """  <section class="hero">
    <h1>About DevPulse LLM Pricing &amp; FinOps Calculator Studio</h1>
    <p>Built by DevPulse Labs for AI engineers, FinOps analysts, LLM router architects, and CTOs forecasting monthly AI burn without uploading proprietary prompts or usage spreadsheets.</p>
  </section>
  <section class="grid-3">
    <article class="card">
      <h2 class="pane-title">1. Multi-Model Arbitrage Math</h2>
      <p class="muted-small">Benchmarks 14 models across OpenAI, Anthropic, Google, DeepSeek, Meta Llama 4, and Qwen with inline editable enterprise rates and FinOps Value Scores.</p>
    </article>
    <article class="card">
      <h2 class="pane-title">2. Caching &amp; Batch ROI Modeling</h2>
      <p class="muted-small">Separates static shared prefix tokens from dynamic queries, accounts for cache-write multipliers and break-even hit-rates, and applies 50% async Batch discounts.</p>
    </article>
    <article class="card">
      <h2 class="pane-title">3. Live Pricing Radar &amp; Guardrails</h2>
      <p class="muted-small">Pairs with <a href="https://github.com/allengoldon/llm-api-pricing-context-radar-mcp" target="_blank" rel="noopener noreferrer">LLM API Pricing &amp; Context Radar MCP</a>, <a href="https://allengoldon.github.io/json-schema-zod-studio/" target="_blank" rel="noopener noreferrer">JSON Schema &amp; Zod Studio</a>, <a href="https://allengoldon.github.io/mcp-config-studio/" target="_blank" rel="noopener noreferrer">MCP Config Studio</a>, <a href="https://havsoul.gumroad.com/l/mcp-production-starter-kit" target="_blank" rel="sponsored noopener noreferrer">MCP Starter Kit ($29/$49)</a>, and <a href="https://havsoul.gumroad.com/l/devpulse-all-access-bundle" target="_blank" rel="sponsored noopener noreferrer">All-Access Bundle ($99/$149)</a>.</p>
    </article>
  </section>""",
                    render_ctas_section(cfg["featured_products"]),
                ]
            ),
        },
        "privacy": {
            "title": f"Zero-Upload Privacy Policy — {site['name']}",
            "description": "Strict zero-upload, zero-telemetry privacy policy enforced by CSP default-src 'none' and connect-src 'none' on DevPulse LLM Pricing & FinOps Calculator Studio.",
            "body": """  <section class="hero">
    <h1>Zero-Upload Privacy Policy</h1>
    <p>Every prompt sample, token assumption, custom enterprise rate, and CFO TCO brief remains 100% inside your browser tab.</p>
  </section>
  <section class="card">
    <h2 class="pane-title">Technical Guarantees</h2>
    <ul>
      <li><strong>Strict Content Security Policy:</strong> <code>default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; manifest-src 'self'; connect-src 'none'; base-uri 'self'; form-action 'self'</code>.</li>
      <li><strong>Zero Outbound Network Calls:</strong> Zero <code>fetch()</code>, <code>XMLHttpRequest</code>, <code>navigator.sendBeacon()</code>, or WebSocket calls exist anywhere in the codebase.</li>
      <li><strong>Zero Unsafe DOM Injection:</strong> Built exclusively with <code>document.createElement</code> and <code>textContent</code> bindings with zero <code>innerHTML</code> or <code>eval()</code>.</li>
      <li><strong>Theme-Only Local Storage:</strong> Only your Light/Dark theme preference is stored in <code>localStorage</code>; financial assumptions are never saved or sent.</li>
      <li><strong>Auditable Open Source:</strong> Inspect every line on <a href="https://github.com/allengoldon/llm-pricing-finops-calculator" target="_blank" rel="noopener noreferrer">GitHub</a>.</li>
    </ul>
  </section>""",
        },
        "contact": {
            "title": f"Contact & LLM FinOps Tooling — {site['name']}",
            "description": "Connect with DevPulse Labs, run LLM API Pricing & Context Radar MCP via uvx, explore JSON Schema & MCP Config Studios, or license MCP Starter Kit ($29/$49) and All-Access Bundle ($99/$149).",
            "body": "\n".join(
                [
                    """  <section class="hero">
    <h1>Contact, Live Pricing MCP &amp; AI FinOps Kits</h1>
    <p>Combine this zero-upload browser FinOps studio with live OpenRouter/LiteLLM pricing feeds and production budget-capped MCP servers.</p>
  </section>
  <section class="card">
    <h2 class="pane-title">Direct Channels &amp; Companion Ecosystems</h2>
    <ul>
      <li><strong>GitHub Issues &amp; Source:</strong> <a href="https://github.com/allengoldon/llm-pricing-finops-calculator/issues" target="_blank" rel="noopener noreferrer">allengoldon/llm-pricing-finops-calculator Issues</a></li>
      <li><strong>LLM API Pricing &amp; Context Radar MCP:</strong> <a href="https://github.com/allengoldon/llm-api-pricing-context-radar-mcp" target="_blank" rel="noopener noreferrer">github.com/allengoldon/llm-api-pricing-context-radar-mcp</a></li>
      <li><strong>JSON Schema, Zod &amp; TOON Studio:</strong> <a href="https://allengoldon.github.io/json-schema-zod-studio/" target="_blank" rel="noopener noreferrer">allengoldon.github.io/json-schema-zod-studio/</a></li>
      <li><strong>MCP Config Studio:</strong> <a href="https://allengoldon.github.io/mcp-config-studio/" target="_blank" rel="noopener noreferrer">allengoldon.github.io/mcp-config-studio/</a></li>
      <li><strong>MCP Server &amp; Guardrail Starter Kit ($29/$49):</strong> <a href="https://havsoul.gumroad.com/l/mcp-production-starter-kit" target="_blank" rel="sponsored noopener noreferrer">havsoul.gumroad.com/l/mcp-production-starter-kit</a></li>
      <li><strong>DevPulse All-Access B2B &amp; MCP Bundle ($99/$149):</strong> <a href="https://havsoul.gumroad.com/l/devpulse-all-access-bundle" target="_blank" rel="sponsored noopener noreferrer">havsoul.gumroad.com/l/devpulse-all-access-bundle</a></li>
    </ul>
  </section>""",
                    render_ctas_section(cfg["featured_products"]),
                ]
            ),
        },
    }


def build_site(project_root: Path = PROJECT_ROOT) -> dict[str, Any]:
    cfg = json.loads((project_root / "config" / "site_config.json").read_text(encoding="utf-8"))
    site = cfg["site"]
    base_url = site["base_url"].rstrip("/")

    dist = project_root / "dist"
    if dist.exists():
        shutil.rmtree(dist)
    dist.mkdir(parents=True, exist_ok=True)

    (dist / "assets").mkdir(parents=True, exist_ok=True)
    write_text(dist / ".nojekyll", "")
    shutil.copy2(project_root / "src" / "css" / "styles.css", dist / "assets" / "styles.css")
    shutil.copy2(project_root / "src" / "js" / "finops-engine.js", dist / "assets" / "finops-engine.js")
    shutil.copy2(project_root / "src" / "js" / "app.js", dist / "assets" / "app.js")
    shutil.copy2(project_root / "src" / "assets" / "icon.svg", dist / "assets" / "icon.svg")

    headers_txt = (
        "/*\n"
        f"  Content-Security-Policy: {site['csp']}\n"
        "  X-Content-Type-Options: nosniff\n"
        "  X-Frame-Options: DENY\n"
        "  Referrer-Policy: no-referrer\n"
        "  Permissions-Policy: camera=(), microphone=(), geolocation=()\n"
    )
    write_text(dist / "_headers", headers_txt)

    manifest_obj = {
        "name": site["name"],
        "short_name": site["short_name"],
        "description": site["tagline"],
        "start_url": "./",
        "display": "standalone",
        "background_color": "#f8fafc",
        "theme_color": "#0f766e",
        "icons": [
            {
                "src": "assets/icon.svg",
                "sizes": "any",
                "type": "image/svg+xml",
                "purpose": "any",
            }
        ],
    }
    write_text(dist / "manifest.webmanifest", json.dumps(manifest_obj, indent=2) + "\n")

    sitemap_urls: list[str] = []

    home_canonical = canonical_for(base_url, [])
    home_ld = [
        {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            "name": site["name"],
            "url": home_canonical,
            "applicationCategory": "FinanceApplication",
            "operatingSystem": "Any",
            "description": site["tagline"],
            "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
            "publisher": {"@type": "Organization", "name": site["author"]},
        }
    ]
    write_text(
        dist / "index.html",
        render_shell(
            cfg=cfg,
            current_parts=[],
            body_attr="home",
            title=f"{site['name']} — Token Cost, Caching ROI & 10K-10M RAG TCO",
            description=site["tagline"],
            canonical_url=home_canonical,
            json_ld_blocks=home_ld,
            body_html=build_home_body(cfg),
        ),
    )
    sitemap_urls.append(home_canonical)

    for tool in cfg["tools"]:
        parts = ["tools", tool["slug"]]
        canon = canonical_for(base_url, parts)
        tool_ld = [
            {
                "@context": "https://schema.org",
                "@type": "SoftwareApplication",
                "name": tool["seo_title"],
                "url": canon,
                "applicationCategory": "FinanceApplication",
                "operatingSystem": "Any",
                "description": tool["description"],
                "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
            }
        ]
        write_text(
            dist / "tools" / tool["slug"] / "index.html",
            render_shell(
                cfg=cfg,
                current_parts=parts,
                body_attr=tool["tab_id"],
                title=f"{tool['seo_title']} — {site['short_name']}",
                description=tool["description"],
                canonical_url=canon,
                json_ld_blocks=tool_ld,
                body_html=build_tool_page_body(cfg, tool),
            ),
        )
        sitemap_urls.append(canon)

    info_pages = build_info_pages(cfg)
    for slug, pdata in info_pages.items():
        parts = [slug]
        canon = canonical_for(base_url, parts)
        info_ld = [
            {
                "@context": "https://schema.org",
                "@type": "WebPage",
                "name": pdata["title"],
                "url": canon,
                "description": pdata["description"],
            }
        ]
        write_text(
            dist / slug / "index.html",
            render_shell(
                cfg=cfg,
                current_parts=parts,
                body_attr="info",
                title=pdata["title"],
                description=pdata["description"],
                canonical_url=canon,
                json_ld_blocks=info_ld,
                body_html=pdata["body"],
            ),
        )
        sitemap_urls.append(canon)

    not_found_body = """  <section class="hero">
    <h1>404 — Page Not Found</h1>
    <p>The requested LLM Pricing &amp; FinOps Calculator Studio route does not exist. Jump back to one of our zero-upload FinOps tools below.</p>
    <div class="btn-group">
      <a class="btn btn-primary" href="./">Return to FinOps Studio</a>
      <a class="btn" href="tools/llm-model-cost-comparator/">Model Cost Comparator</a>
      <a class="btn" href="tools/prompt-caching-batch-roi/">Caching &amp; Batch ROI</a>
      <a class="btn" href="tools/rag-context-tco-estimator/">RAG 10K–10M TCO</a>
    </div>
  </section>"""
    write_text(
        dist / "404.html",
        render_shell(
            cfg=cfg,
            current_parts=[],
            body_attr="404",
            title=f"Page Not Found — {site['name']}",
            description="Page not found on DevPulse LLM Pricing & FinOps Calculator Studio. Return to our zero-upload LLM token cost and RAG TCO calculators.",
            canonical_url=home_canonical,
            json_ld_blocks=[],
            body_html=not_found_body,
        ),
    )

    sitemap_entries = "\n".join(f"  <url><loc>{html.escape(u)}</loc></url>" for u in sitemap_urls)
    write_text(
        dist / "sitemap.xml",
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{sitemap_entries}\n"
        "</urlset>\n",
    )

    robots_content = (
        f"# {site['name']} — AI Search & Crawler Policy\n"
        f"# LLMs index: {base_url}/llms.txt\n\n"
        "User-agent: *\nAllow: /\n\n"
        "User-agent: OAI-SearchBot\nAllow: /\n\n"
        "User-agent: ChatGPT-User\nAllow: /\n\n"
        "User-agent: PerplexityBot\nAllow: /\n\n"
        "User-agent: Claude-SearchBot\nAllow: /\n\n"
        f"Sitemap: {base_url}/sitemap.xml\n"
    )
    write_text(dist / "robots.txt", robots_content)

    llms_content = (
        f"# {site['name']}\n\n"
        f"> {site['tagline']}. 100% browser-local execution with strict default-src 'none'; connect-src 'none' CSP.\n\n"
        "## Interactive Zero-Upload LLM FinOps Calculators\n\n"
        f"- [Multi-Model Token Cost Comparator]({base_url}/tools/llm-model-cost-comparator/): Compare GPT-4o, GPT-4.1, o3-mini, Claude Sonnet 4/Opus 4/Haiku 3.5, Gemini 2.5 Pro/Flash, DeepSeek V3/R1, Llama 4 & Qwen with offline token estimation and editable 1M-token rates.\n"
        f"- [Prompt Caching Hit-Rate & Batch API 50% ROI Simulator]({base_url}/tools/prompt-caching-batch-roi/): Model cache hit rates (0%-98%), cache-write multipliers, break-even thresholds, and 50% async Batch API discounts.\n"
        f"- [RAG Context Window & Monthly 10K-10M TCO Estimator]({base_url}/tools/rag-context-tco-estimator/): Size RAG prompts + top-K chunks + chat history against context limits and export 10K-10M TCO CSVs and CFO Markdown Briefs.\n\n"
        "## Live Pricing Radar MCP, Companion Studios & Production Kits\n\n"
        "- [LLM API Pricing & Context Radar MCP](https://github.com/allengoldon/llm-api-pricing-context-radar-mcp): Query live OpenRouter & LiteLLM pricing feeds, capability matrices, 0-100 FinOps value scores, and 10K-call forecasts via zero-clone uvx MCP.\n"
        "- [DevPulse JSON Schema & Zod Studio](https://allengoldon.github.io/json-schema-zod-studio/): Convert JSON/YAML to JSON Schema Draft-2020-12, TypeScript, Zod, Pydantic v2 & benchmark TOON token compactness.\n"
        "- [DevPulse MCP Config Studio](https://allengoldon.github.io/mcp-config-studio/): Generate and validate multi-client MCP JSON configurations for Claude Desktop, Cursor, Windsurf, VS Code & Cline.\n"
        "- [MCP Server & Guardrail Production Starter Kit ($29/$49)](https://havsoul.gumroad.com/l/mcp-production-starter-kit): Python & TypeScript MCP templates with SSRF defense, rate limits, and micro-USD budget circuit breakers.\n"
        "- [DevPulse All-Access B2B & MCP Bundle ($99/$149)](https://havsoul.gumroad.com/l/devpulse-all-access-bundle): Full source code across flagship B2B kits + Unified Audit Runner + Apify MCP bridges.\n"
    )
    write_text(dist / "llms.txt", llms_content)

    file_hashes: dict[str, str] = {}
    for file_path in sorted(dist.rglob("*")):
        if file_path.is_file():
            rel = str(file_path.relative_to(dist)).replace("\\", "/")
            file_hashes[rel] = hashlib.sha256(file_path.read_bytes()).hexdigest()

    html_count = len(list(dist.rglob("*.html")))
    build_manifest = {
        "name": site["name"],
        "base_url": base_url,
        "built_at": datetime.now(timezone.utc).isoformat(),
        "page_count": html_count,
        "file_count": len(file_hashes),
        "files": file_hashes,
    }
    write_text(dist / "build-manifest.json", json.dumps(build_manifest, indent=2) + "\n")
    return build_manifest


def sync_dist_to_root(project_root: Path = PROJECT_ROOT) -> list[str]:
    dist = project_root / "dist"
    synced: list[str] = []
    for fname in SYNC_ROOT_FILES:
        src = dist / fname
        if src.is_file():
            shutil.copy2(src, project_root / fname)
            synced.append(fname)
    for dname in SYNC_ROOT_DIRS:
        src_dir = dist / dname
        dst_dir = project_root / dname
        if dst_dir.exists():
            shutil.rmtree(dst_dir)
        if src_dir.is_dir():
            shutil.copytree(src_dir, dst_dir)
            synced.append(dname)
    return synced


def main() -> int:
    info = build_site(PROJECT_ROOT)
    synced = sync_dist_to_root(PROJECT_ROOT)
    print(f"Built {info['page_count']} HTML pages ({info['file_count']} files); synced {len(synced)} entries to root.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
