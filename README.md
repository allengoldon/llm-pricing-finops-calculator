# DevPulse LLM Pricing & FinOps Calculator Studio

**100% Client-Side Zero-Upload LLM Token Cost Comparator, Prompt Caching & Batch API ROI Simulator, and RAG Context Window & Monthly 10K–10M TCO Estimator**

Live Studio: `https://allengoldon.github.io/llm-pricing-finops-calculator/`

## Modules

1. **Multi-Model Cost Comparator** (`tools/llm-model-cost-comparator/`) — Compare per-request, 10K-call, monthly, and annual inference spend across OpenAI (`GPT-4o`, `GPT-4.1`, `o3-mini`), Anthropic (`Claude Sonnet 4`, `Claude Opus 4`, `Claude Haiku 3.5`), Google (`Gemini 2.5 Pro`, `Gemini 2.5 Flash`), DeepSeek (`V3`, `R1`), Meta (`Llama 4 Maverick/Scout`), and Alibaba (`Qwen 3 / 2.5`), with local token estimation and editable reference rates.
2. **Prompt Caching & Batch API 50% ROI Simulator** (`tools/prompt-caching-batch-roi/`) — Model cache hit-rates (0%–98%), shared prefix vs. dynamic tokens, cache write multipliers, break-even hit-rate, and async Batch API 50% discounts.
3. **RAG Context Window & 10K–10M TCO Estimator** (`tools/rag-context-tco-estimator/`) — Size system prompt + top-K retrieved chunks + conversation history against model context limits and project monthly/annual TCO from 10K to 10M requests with CSV and CFO Markdown Brief exports.

## Security & Architecture

- **Strict CSP:** `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; manifest-src 'self'; connect-src 'none'; base-uri 'self'; form-action 'self'`
- **Zero External CDNs / Zero Trackers / Zero `innerHTML`:** Pure local CSS and vanilla JavaScript using `document.createElement` and `textContent` exclusively.
- **Companion Live Pricing Radar MCP:** [llm-api-pricing-context-radar-mcp](https://github.com/allengoldon/llm-api-pricing-context-radar-mcp) queries live OpenRouter & LiteLLM pricing feeds via zero-clone `uvx`.

## Build & Verification

```bash
python3 -B scripts/build_site.py
python3 -B -m unittest discover -s tests -v
```
