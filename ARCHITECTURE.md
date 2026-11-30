# Polimi TOEIC 4-Skills Prep Studio — Architecture

## 1. System Overview
**Polimi TOEIC 4-Skills Prep Studio** is a local-first, privacy-preserving full-stack TypeScript application built for an **Italian native speaker** preparing for **Politecnico di Milano (Polimi)** English certification requirements via the official **4-Skill ETS TOEIC** (Listening & Reading 10–990 + Speaking & Writing 0–400, plus Polimi TENG 30Q/15m Sprint).

It runs 100% locally on a Windows/macOS/Linux host bound to `0.0.0.0`, serving an installable **Apple Human Interface Guidelines (iOS) Progressive Web App** over **HTTPS** so **iPhone Safari** on the same Wi-Fi network has full `MediaRecorder` / `getUserMedia` microphone access, safe-area inset support (`Dynamic Island` & `Home Indicator`), and offline-cached study persistence.

---

## 2. Directory & Module Layout

```text
polimi-toeic-studio/
├── ARCHITECTURE.md               # System design, data flow, and cost-control invariants
├── PLAN.md                       # 5-Phase execution roadmap & verification checklist
├── README.md                     # Setup, BYOK Gemini config, iPhone HTTPS 3-step guide, prompt customization
├── package.json                  # Scripts: dev, dev:https, build, start, seed:mock, test
├── tsconfig.json                 # Strict TypeScript config shared across client, server, and agents
├── vite.config.ts                # Vite + React + proxy/middleware integration
├── public/
│   ├── manifest.json             # iOS/PWA standalone manifest
│   └── icons/                    # Apple touch icons & vector app emblems
├── storage/                      # Local gitignored runtime artifacts (zero cloud dependency)
│   ├── polimi_toeic.db           # SQLite database (WAL mode)
│   ├── certs/                    # Auto-generated iOS-compliant Root CA + <=397-day SAN Leaf TLS certs
│   ├── recordings/               # Saved user Speaking audio files (.m4a / .webm / .wav)
│   └── tts/                      # Permanently cached multi-accent TOEIC TTS audio files
└── src/
    ├── shared/
    │   ├── types.ts              # Shared TypeScript interfaces (ETS tasks, rubrics, presets, telemetry)
    │   ├── etsScoring.ts         # Non-linear ETS L&R 0-100 -> 5-495 curve & S&W 0-200 conversions
    │   └── polimiPresets.ts      # Magistrale (785 / 310), Laurea (650 / 280), TENG (24/30), Custom
    ├── lib/
    │   └── agents/
    │       ├── prompts/          # Byte-stable static system prompts for implicit Gemini context caching
    │       │   ├── examinerPrompt.ts      # Stage 1 ETS Rubric + Calibration Anchors
    │       │   ├── auditorPrompt.ts       # Stage 2 Cross-Model Adversarial QA + Arbitration Rubric
    │       │   ├── italianCoachPrompt.ts  # Stage 3 Italian L1 Interference & Phonetic Upgrade Coach
    │       │   └── generatorPrompt.ts     # Authentic ETS Business Context Item & Script Generator
    │       ├── schemas.ts        # Concise @google/genai Type JSON schemas (bounded token output)
    │       ├── stage0Preflight.ts# Deterministic local audio/word-count/target-word validator ($0)
    │       ├── geminiClient.ts   # Server-only @google/genai wrapper, SHA-256 dedup, token/cost logger
    │       ├── pipeline.ts       # 4-Stage Orchestrator (Stage 0 -> Stage 1 -> Stage 2 [+Escalation] -> Stage 3)
    │       ├── ttsService.ts     # gemini-3.8-flash-lite-tts multi-accent synthesizer + permanent disk cache
    │       └── testGenerator.ts  # On-demand & Gemini Batch API (50% off) mock pack generator
    ├── server/
    │   ├── db.ts                 # SQLite schema, migrations, settings store, SRS & telemetry queries
    │   ├── seedBank.ts           # Complete zero-cost starter bank (Parts 1-7, Speaking Q1-11, Writing Q1-8, TENG)
    │   ├── certs.ts              # Pure-JS X.509 Root CA + SAN TLS generator (<=397d Apple rule) + mkcert support
    │   ├── index.ts              # Express server (0.0.0.0 HTTP + HTTPS + Vite integration + static PWA)
    │   └── seedMockCli.ts        # `npm run seed:mock` CLI using Gemini Batch API (50% token discount)
    └── client/
        ├── App.tsx               # Adaptive iOS Tab Bar (mobile) / macOS Sidebar (desktop) + Dark/Light theme
        ├── utils/
        │   ├── api.ts            # Typed API client (relative paths for seamless LAN/HTTPS support)
        │   └── safariAudio.ts    # iOS Safari MediaRecorder MIME negotiation + WebAudio waveform & unlock
        └── components/
            ├── layout/           # Frosted glass navbars, safe-area containers, iOS sheets & segmented controls
            ├── home/             # Polimi Goal Rings (Apple Fitness style), streak, quick launch, HTTPS helper
            ├── lr/               # TOEIC Parts 1-7 Player (split-pane P7 reader, question sheet, Mock vs Study)
            ├── speaking/         # Speaking Q1-11 Simulator (exact ETS prep/speak timers, waveform, Q10 2x audio)
            ├── writing/          # Writing Q1-8 Simulator (8m Q1-5 pool, 10m Q6-7 locked emails, 30m Q8 essay)
            ├── teng/             # Polimi TENG 30 Q / 15 min Sprint Simulator
            ├── results/          # Verified Score Card, Italian L1 Coach Cards, Collapsible Multi-Agent Log
            ├── review/           # SRS Mistake Notebook (Again/Hard/Good/Easy) + 19-Part Weakness Radar
            └── settings/         # BYOK API Key vault, Model & thinkingLevel editors, Ultra-Budget toggle, Cost Tracker
```

---

## 3. Cost-Optimized 4-Stage Multi-Agent Verification Pipeline

```mermaid
flowchart TD
    A["User Submission (Raw Audio or Text)"] --> B["Stage 0: Local Deterministic Pre-Flight ($0)"]
    B -->|"Blank / Silent Audio"| X["Block API Call & Prompt Re-Record ($0 Wasted)"]
    B -->|"Valid + Exact Metrics (Duration / Word Count / Target Words)"| H["SHA-256 Deduplication Cache Lookup (SQLite)"]
    H -->|"Cache Hit"| Z["Return Verified Result Instantly ($0)"]
    H -->|"Cache Miss"| C["Stage 1: Primary ETS Examiner (gemini-3.5-flash-lite, thinkingLevel=low)"]
    C --> D["Stage 2: Cross-Model Adversarial Auditor & Arbitrator (gemini-4-hydrogen)"]
    D -->|"abs(scoreDelta) >= 1.5 (Rare Edge Case, Max 1)"| E["Conditional Tie-Breaker Pass (gemini-4-hydrogen, thinkingLevel=high)"]
    D -->|"Approved or Adjusted (< 1.5 delta)"| F["Stage 3: Italian-Native Performance Coach (gemini-3.5-flash-lite, thinkingLevel=minimal, Text-Only)"]
    E --> F
    F --> G["Persist Audit Log, Token Telemetry, SRS Traps & Return to iOS UI"]
```

### Cost-Control Invariants
1. **Explicit `thinkingLevel` on Every Call:** Prevents Gemini 4's default `high` thinking budget from inflating output-token charges when `low` or `medium` suffices.
2. **Dynamic Auditor Routing & Ultra-Budget Mode:**
   - High-weight tasks (`Speaking Q8–11`, `Writing Q6–8`, or Full Mock): `gemini-4-hydrogen` at `thinkingLevel: "medium"`.
   - Short drills (`Speaking Q1–7`, `Writing Q1–5`): `gemini-4-hydrogen` at `thinkingLevel: "low"` (or `gemini-3.8-flash` at `"low"` when **Ultra-Budget Mode** is enabled), escalating to `"medium"` only if Stage 1 `confidence < 0.85` or score sits within ±15 points of the active Polimi threshold.
3. **Implicit Context Caching Byte-Stability:** Every prompt in `src/lib/agents/prompts/` places the unchanging ETS rubric descriptors + calibration anchors in `systemInstruction` and dynamic task/submission data strictly in `contents`.
4. **Text-Only Stage 3:** Audio blobs and visual schedules are never re-uploaded to `italianCoachAgent`; it consumes only the verified transcript/text and Agent 2's calibrated findings.
5. **Permanent TTS & SHA-256 Result Caching:** Generated TTS audio is hashed by `(text + voice + accent + model)` to `/storage/tts/*.wav` and SQLite; AI evaluations are hashed by `SHA256(taskId + payloadHash + modelConfig)`.
