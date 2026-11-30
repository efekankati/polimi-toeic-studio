import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const token = (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || process.argv[2] || '').trim();
const repoName = (process.env.REPO_NAME || process.argv[3] || 'polimi-toeic-studio').trim();
const isPrivate = process.argv.includes('--private');

if (!token) {
  console.error('Usage: GITHUB_TOKEN=ghp_xxx node scripts/publish-github.mjs [token] [repo-name] [--private]');
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'Content-Type': 'application/json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'polimi-toeic-studio-publisher',
};

async function ghApi(endpoint, options = {}) {
  const res = await fetch(`https://api.github.com${endpoint}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} on ${endpoint}: ${data.message || JSON.stringify(data)}`);
  }
  return data;
}

function git(...args) {
  return execFileSync('git', args, { cwd: rootDir, encoding: 'utf8', stdio: 'pipe' }).trim();
}

const PR_SPECS = [
  {
    head: 'feat/ios-https-certs-and-safari-audio',
    title: 'feat(ios-https): Local X.509 Root CA + SAN TLS generator & Safari MediaRecorder wrapper',
    body: `## Summary
- Generates an Apple iOS-compliant Local Root CA (\`CA:TRUE\`) and \`<= 365-day\` SAN leaf TLS certificate covering \`localhost\`, \`127.0.0.1\`, and active Wi-Fi LAN IPs so iPhone Safari unlocks \`navigator.mediaDevices.getUserMedia\`.
- Adds \`scripts/dev.mjs\` single-command \`npm run dev\` / \`npm run dev:https\` launcher.
- Implements \`SafariAudioRecorder\` with Safari-first MIME negotiation (\`audio/mp4\`, \`audio/aac\`, fallback \`audio/webm\`), live 24-bar RMS waveform metering, clipping/silence detection, and 2× prompt playback support.`,
  },
  {
    head: 'feat/toeic-lr-and-teng-engines',
    title: 'feat(lr-teng): TOEIC Listening & Reading (Parts 1–7) simulator + Polimi TENG 15m Sprint',
    body: `## Summary
- Implements \`LrSimulator\` supporting Part 1–7 targeted drills, Study Mode (replayable audio, transcripts, bilingual \`IT/EN\` explanations & false-friend notes), and Full 2-Hour Timed Mock Mode (200 questions, single-play Listening rule, flag-for-review & Question Navigator).
- Responsive Part 7 reader: side-by-side split-pane on desktop and segmented \`Passages | Questions\` switcher on iPhone.
- Adds \`TengSprintSimulator\` (30 questions / 15 minutes, \`24/30\` Politecnico di Milano English OFA pass badge).`,
  },
  {
    head: 'feat/speaking-and-writing-simulators',
    title: 'feat(sw-studio): TOEIC Speaking (Q1–11) & Writing (Q1–8) exam simulators + Verification UI',
    body: `## Summary
- **Speaking Studio (Q1–Q11):** Exact ETS prep & speaking countdown timers, 45s shared Q8 schedule reading timer, automatic 2× spoken caller prompt on Q10, and Retry & Compare playback.
- **Writing Studio (Q1–Q8):** Shared 8:00 free-navigation timer across Q1–Q5 with live target-word badges, 10:00 locked email tasks (Q6–Q7) with directive checklists, and 30:00 Opinion Essay editor (Q8, \`>= 300\` words gauge).
- **Multi-Agent Result Sheet:** Verified 0–200 ETS score + Polimi Pass/Gap badge, toggleable \`IT/EN\` L1 coaching cards, \`/\` pause + \`**BOLD**\` stress practice script, and collapsible Multi-Agent Verification Log.`,
  },
  {
    head: 'feat/cost-optimized-multi-agent-grader',
    title: 'feat(agents): 4-Stage Cost-Optimized Multi-Agent Gemini Scoring System, Cached TTS & Batch CLI',
    body: `## Summary
- **Stage 0 (\`stage0Preflight.ts\`):** Zero-cost deterministic blank/silent audio blocker, word/paragraph counter, and morphological inflection validator for Writing Q1–Q5 mandatory words.
- **Stage 1 (\`gemini-3.5-flash-lite\`):** Verbatim disfluency transcription & ETS rubric mapping (\`thinkingLevel: "low"\`).
- **Stage 2 (\`gemini-4-hydrogen\`):** Multimodal cross-model adversarial audit + single-pass arbitration, dynamic \`low -> medium\` confidence/borderline escalation, Ultra-Budget routing (\`gemini-3.8-flash\`), and conditional \`abs(scoreDelta) >= 1.5\` \`high\`-thinking tie-breaker.
- **Stage 3 (\`gemini-3.5-flash-lite\`):** Compact text-only Italian L1 interference detector & B2+/C1 upgrader.
- **Implicit Context Caching & Disk TTS Cache:** Byte-stable static prompts in \`src/lib/agents/prompts/\`, permanent WAV caching in \`ttsService.ts\`, and \`npm run seed:mock\` Gemini Batch API CLI (50% token discount).`,
  },
  {
    head: 'feat/polimi-dashboard-srs-and-pwa-shell',
    title: 'feat(pwa-ui): Apple Fitness Polimi Goal Rings, SRS Weakness Radar, BYOK Settings & Express API',
    body: `## Summary
- **Home Dashboard:** Animated Apple-Fitness-style concentric Goal Rings tracking rolling L&R (\`>= 785\` Magistrale / \`>= 650\` Laurea) and S&W (\`>= 310\` Magistrale / \`>= 280\` Laurea) scores.
- **Review & Weakness Radar:** Spaced Repetition (\`Again / Hard / Good / Easy\`) Mistake Notebook auto-populated from missed L&R items and Stage 3 Italian L1 traps + 19-bucket Weakness Radar.
- **Settings & Cost Tracker:** Server-only BYOK Gemini API key vault, live model & \`thinkingLevel\` matrix, Ultra-Budget toggle, and granular USD token telemetry.
- **PWA Shell & Express Server:** Safe-area iOS frosted tab bar / desktop sidebar + \`0.0.0.0\` HTTP/HTTPS API routes.`,
  },
  {
    head: 'fix/tailwind-ios-tokens-and-verification-suite',
    title: 'fix(build-qa): Add iOS /12 translucent opacity tokens & automated end-to-end verification suite',
    body: `## Summary
- Fixes Tailwind CSS v3 PostCSS build compilation for Apple HIG \`/12\` translucent fill utilities (\`bg-[#767680]/12\`, \`bg-[#007AFF]/12\`) and micro-elevation shadows (\`shadow-2xs\`, \`shadow-xs\`).
- Adds \`scripts/verify.ts\` asserting seed-bank completeness, non-linear ETS curves, Stage 0 blank-audio/inflection checks, \`<= 397-day\` Apple TLS leaf certificate validity, and SHA-256 deduplication.`,
  },
];

async function main() {
  const user = await ghApi('/user');
  const owner = user.login;
  console.log(`Authenticated as GitHub user: @${owner}`);

  let repo;
  try {
    repo = await ghApi(`/repos/${owner}/${repoName}`);
    console.log(`Repository ${owner}/${repoName} already exists.`);
  } catch {
    repo = await ghApi('/user/repos', {
      method: 'POST',
      body: JSON.stringify({
        name: repoName,
        description:
          'Polimi TOEIC 4-Skills Prep Studio — Local-First iOS PWA + Cost-Optimized Multi-Agent Gemini Grader',
        private: isPrivate,
        auto_init: false,
      }),
    });
    console.log(`Created repository: ${repo.html_url}`);
  }

  const authedUrl = `https://x-access-token:${encodeURIComponent(token)}@github.com/${owner}/${repoName}.git`;
  const cleanUrl = `https://github.com/${owner}/${repoName}.git`;

  try {
    git('remote', 'remove', 'origin');
  } catch {
    // ignore if origin not set
  }
  git('remote', 'add', 'origin', authedUrl);

  try {
    console.log('Pushing main + develop + 6 feature/fix branches...');
    git('push', '-u', 'origin', 'main', '--force');
    git('push', '-u', 'origin', 'develop', '--force');
    for (const pr of PR_SPECS) {
      git('push', '-u', 'origin', pr.head, '--force');
    }
  } finally {
    // Immediately scrub token from .git/config remote URL!
    git('remote', 'set-url', 'origin', cleanUrl);
  }

  console.log('\nOpening Pull Requests against main...');
  const createdPrs = [];
  for (const spec of PR_SPECS) {
    const pr = await ghApi(`/repos/${owner}/${repoName}/pulls`, {
      method: 'POST',
      body: JSON.stringify({
        title: spec.title,
        head: spec.head,
        base: 'main',
        body: spec.body,
      }),
    });
    createdPrs.push({ number: pr.number, title: pr.title, url: pr.html_url });
    console.log(`  ✓ PR #${pr.number}: ${pr.html_url}`);
  }

  console.log('\nDone! Repository and all Pull Requests are live.');
}

main().catch((err) => {
  try {
    git('remote', 'remove', 'origin');
  } catch {
    // ensure token never lingers in git config on error
  }
  console.error('Error:', err.message || err);
  process.exit(1);
});
