#  Polimi TOEIC 4-Skills Prep Studio

A local-first, privacy-preserving **Progressive Web App (iOS Apple HIG)** + **Cost-Optimized 4-Stage Multi-Agent Gemini Grader** engineered for an **Italian native speaker** preparing for **Politecnico di Milano's (Polimi)** 4-skill TOEIC requirement:
- **Laurea Magistrale (M.Sc.):** Listening & Reading **≥ 785 / 990** AND Speaking & Writing **≥ 310 / 400**
- **English Laurea (B.Sc.):** Listening & Reading **≥ 650 / 990** AND Speaking & Writing **≥ 280 / 400**
- **Bonus Polimi TENG Sprint:** 30 Questions in 15 minutes (**≥ 24 / 30** to clear English OFA)

Ships with a complete **$0 starter exam bank** (all 7 L&R Parts, all 11 Speaking tasks, all 8 Writing tasks, and 30 TENG items) playable immediately offline before adding an API key.

---

## 1. Quick Start & Commands

```bash
npm install

# Standard local HTTP mode (Desktop + LAN)
npm run dev

# Local HTTPS mode for iPhone Safari Microphone & Add-to-Home-Screen PWA
npm run dev:https

# Offline Mock Pack Generator via Gemini Batch API (50% Token Discount!)
npm run seed:mock

# Run TypeScript typecheck + Vite production build + verification suite
npm test
npm run build
```

---

## 2. BYOK Gemini API Key, Models & Thinking Budgets

1. Launch the app and open the **Settings** tab (or create `.env.local` with `GEMINI_API_KEY=AIza...`).
2. Paste your key in **BYOK Gemini API Key (Server-Only Vault)** and tap **Save & Verify Key**. Your key is stored strictly in local SQLite (`storage/polimi_toeic.db`) on the Node.js backend and is **never** bundled or exposed to the browser.
3. Every agent's model ID and explicit `thinkingLevel` (`minimal` | `low` | `medium` | `high`) is editable live in **Settings → Multi-Agent Models & Thinking Budgets**:
   - **Stage 0 — Pre-Flight Validator:** Local TypeScript (`$0` — blocks blank/silent audio and validates exact word counts + mandatory Q1–5 target words/inflections).
   - **Stage 1 — Primary Examiner:** `gemini-3.5-flash-lite` (`thinkingLevel: "low"`).
   - **Stage 2 — Adversarial Auditor & Arbitrator:** `gemini-4-hydrogen` (`thinkingLevel: "medium"` on Speaking Q8–11, Writing Q6–8 & Full Mocks; `"low"` on short drills with auto-escalation to `"medium"` when Stage 1 `confidence < 0.85` or score is borderline Polimi; single conditional `"high"` tie-breaker only if `abs(scoreDelta) >= 1.5`).
   - **Ultra-Budget Mode Toggle:** Uses `gemini-3.8-flash` (`"low"`) as Auditor on short drills while preserving `gemini-4-hydrogen` on high-weight Speaking Q11 & Writing Q6–8.
   - **Stage 3 — Italian L1 Coach:** `gemini-3.5-flash-lite` (`thinkingLevel: "minimal"`, strictly text-only).
   - **TTS Audio Synthesizer:** `gemini-3.8-flash-lite-tts` (permanently cached to `/storage/tts/*.wav`).

---

## 3. iPhone Safari Local Wi-Fi HTTPS & PWA Setup (3 Steps)

iOS Safari blocks `navigator.mediaDevices.getUserMedia` (microphone recording) on LAN IPs over plain HTTP. `npm run dev:https` automatically generates an Apple-compliant X.509 **Local Root CA** + **SAN TLS certificate** (`≤ 365 days` validity) matching your PC's Wi-Fi IP (printed in the terminal, or check `ipconfig` on Windows):

1. **Install the Local Root CA on iPhone:** With your PC and iPhone on the same Wi-Fi, run `npm run dev:https` and open `http://<YOUR_PC_LAN_IP>:3002/api/certs/root-ca.crt` in **iPhone Safari** -> tap **Allow** to download the configuration profile.
2. **Trust the Profile in iOS:** Open iPhone **Settings → General → VPN & Device Management** → install *Polimi TOEIC Studio Local Root CA*, then go to **Settings → General → About → Certificate Trust Settings** and toggle **ON** full trust for the root certificate.
3. **Install the Standalone iOS PWA:** Visit `https://<YOUR_PC_LAN_IP>:5174` in Safari -> tap **Share → Add to Home Screen**. Launch **Polimi TOEIC** from your Home Screen with full Dynamic Island safe-area layout and microphone access enabled! *(Alternative: if you use Tailscale, `tailscale serve https / http://127.0.0.1:5174` also provides zero-config HTTPS).*

---

## 4. Inspecting or Customizing Multi-Agent System Prompts

All static system instructions are organized for **90–95% Gemini implicit prefix-caching discounts** inside [`src/lib/agents/prompts/`](file:///C:/Users/efeka/.gemini/antigravity/scratch/polimi-toeic-studio/src/lib/agents/prompts):
- [`src/lib/agents/prompts/examinerPrompt.ts`](file:///C:/Users/efeka/.gemini/antigravity/scratch/polimi-toeic-studio/src/lib/agents/prompts/examinerPrompt.ts) — Official ETS Speaking (0–3 / 0–5) & Writing (0–3 / 0–4 / 0–5) descriptors, verbatim disfluency transcription rules, and calibration anchors.
- [`src/lib/agents/prompts/auditorPrompt.ts`](file:///C:/Users/efeka/.gemini/antigravity/scratch/polimi-toeic-studio/src/lib/agents/prompts/auditorPrompt.ts) — Cross-model multimodal verification & single-pass arbitration rules.
- [`src/lib/agents/prompts/italianCoachPrompt.ts`](file:///C:/Users/efeka/.gemini/antigravity/scratch/polimi-toeic-studio/src/lib/agents/prompts/italianCoachPrompt.ts) — Italian L1 interference detector (false friends, preposition calques, tense/null-subject traps, Italian phonetic habits) + `/` pause and `**BOLD**` stress shadowing script rules.
- [`src/lib/agents/prompts/generatorPrompt.ts`](file:///C:/Users/efeka/.gemini/antigravity/scratch/polimi-toeic-studio/src/lib/agents/prompts/generatorPrompt.ts) — On-demand & Batch API business TOEIC item writer.
