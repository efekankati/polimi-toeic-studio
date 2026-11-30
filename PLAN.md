# Polimi TOEIC 4-Skills Prep Studio — Implementation Plan

## Phase 1: Project Scaffold, SQLite, iOS HTTPS LAN Server & Settings
- [x] Define `ARCHITECTURE.md` and `PLAN.md`.
- [x] Initialize TypeScript full-stack workspace (`React 19 + Vite 6 + Tailwind CSS + Framer Motion + Express + node:sqlite + @google/genai + node-forge`).
- [x] Implement `src/server/certs.ts`: pure-JS X.509 Local Root CA + SAN TLS leaf certificate (`<= 397 days` validity for iOS Safari compliance, dynamic LAN IPv4 SANs) + 1-tap `/api/certs/root-ca.crt` profile endpoint.
- [x] Implement `src/server/db.ts`: SQLite WAL database storing app settings (BYOK API key server-only, editable model IDs, `thinkingLevel` per stage, Ultra-Budget toggle, Polimi target preset), question bank, attempts, multi-agent verification logs, SHA-256 AI cache, TTS cache, SRS flashcards, and granular token telemetry (`input`, `cachedInput`, `thinking`, `output` tokens + USD cost).
- [x] Build Apple HIG PWA shell (`manifest.json`, `viewport-fit=cover`, safe-area insets, Light/Dark adaptive mode, frosted bottom tab bar on iPhone / sidebar on desktop) and the **Settings & API Cost Tracker** screen.

## Phase 2: TOEIC Listening & Reading Engine (Parts 1–7) + Seed Bank + AI Generator
- [x] Implement official non-linear ETS raw-to-scaled conversion curves (`src/shared/etsScoring.ts`: `0–100` raw → `5–495` scaled per section, `10–990` total).
- [x] Author comprehensive zero-cost starter bank (`src/server/seedBank.ts`) covering all 7 L&R Parts, Speaking Q1–11, Writing Q1–8, and 30 Polimi TENG questions.
- [x] Build L&R Exam & Drill Player (`src/client/components/lr/LrSimulator.tsx`) with Mock Mode, Study Mode, Question Navigator, and responsive Part 7 split-pane / mobile segmented reader.
- [x] Implement On-Demand AI Question & Multi-Speaker TTS Generator (`src/lib/agents/testGenerator.ts`, `src/lib/agents/ttsService.ts`) + `npm run seed:mock` CLI supporting the **Gemini Batch API** (50% token discount).

## Phase 3: Speaking (Q1–11) & Writing (Q1–8) Exam Simulators
- [x] Build `src/client/utils/safariAudio.ts`: iOS Safari-resilient `MediaRecorder` (`audio/mp4` / `audio/aac` / `audio/webm` auto-selection), user-gesture audio unlock, real-time Web Audio RMS waveform & silence/clipping detector.
- [x] Build **TOEIC Speaking Simulator** (`src/client/components/speaking/SpeakingSimulator.tsx`) with exact ETS countdowns, 45s Q8 schedule reader, 2× Q10 audio prompt rule, and Retry & Compare playback.
- [x] Build **TOEIC Writing Simulator** (`src/client/components/writing/WritingSimulator.tsx`) with shared 8:00 Q1–5 pool, live target-word checker, 10:00 locked Q6–7 emails, and 30:00 Q8 essay editor.

## Phase 4: Cost-Optimized 4-Stage Multi-Agent Gemini Scoring System
- [x] Create byte-stable static rubric & calibration prompts in `/src/lib/agents/prompts/` (`examinerPrompt.ts`, `auditorPrompt.ts`, `italianCoachPrompt.ts`, `generatorPrompt.ts`) for implicit context-caching discounts.
- [x] Implement **Stage 0 (`stage0Preflight.ts`)**, **Stage 1 (`examinerAgent` — `gemini-3.5-flash-lite`, `thinkingLevel: "low"`)**, **Stage 2 (`auditorAgent` — `gemini-4-hydrogen` multimodal QA + single-pass arbitration + conditional `abs(scoreDelta) >= 1.5` `high`-thinking tie-breaker + Ultra-Budget routing)**, and **Stage 3 (`italianCoachAgent` — `gemini-3.5-flash-lite`, `thinkingLevel: "minimal"`, text-only)**.
- [x] Build **Verified Results & Collapsible Multi-Agent Verification Log Sheet** (`src/client/components/results/MultiAgentResultSheet.tsx`).

## Phase 5: Polimi Target Dashboard, Analytics, SRS Mistake Notebook & TENG Sprint
- [x] Build **Home Dashboard** (`src/client/components/home/HomeDashboard.tsx`) with Apple-Fitness-style **Polimi Goal Rings**.
- [x] Build **Review & Weakness Radar** (`src/client/components/review/ReviewNotebook.tsx`) with SRS Mistake Notebook (`Again / Hard / Good / Easy`).
- [x] Build **Polimi TENG Sprint Mode** (`src/client/components/teng/TengSprintSimulator.tsx`).
- [x] Verify TypeScript compilation, Vite production build, Batch CLI, and HTTPS server endpoints.
