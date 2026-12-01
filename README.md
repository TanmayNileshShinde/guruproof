# GuruProof — A Tutor for Every Learner

> **Homingo Hackathon (Edition 01) · Track 3 · Statement C3**

**GuruProof** is an interactive, multilingual (**English**, **Hinglish**, **हिन्दी**) Socratic Coding & DSA Mastery Tutor built to prove real student understanding rather than handing out direct code answers.

## Key Capabilities

1. **Diagnostic Pre-Test & Custom Bug Analyzer**: Identifies exact conceptual misconceptions before teaching starts across interactive Java/DSA labs (`circular-linked-list`, `binary-search`, `postfix-stack`, `recursion-base`) or pasted student code.
2. **Interactive 3D Memory Trace (React Three Fiber)**: Real-time WebGL 3D visualizations (`MemoryTrace3D` & `HeroOrb3D`) contrasting buggy vs. verified data structures (`circular-linked-list`, `binary-search`, `postfix-stack`, `recursion-base`).
3. **3-Tier Socratic Hints with Anti-Spoiler Guardrail**: Progressive hints (`1 → 2 → 3`) that never leak the literal answer code, verified by an automated spoiler guardrail check.
4. **Live Grounded Documentation Citations**: Uses the **Olostep Search & Scrape APIs** (`/v1/searches` + `/v1/scrapes`) with curated DSA fallback citations (and optional Gemini / Groq enhancement).
5. **Live Fix Verification**: Executes structured test cases against student-edited code (`POST /api/verify-fix`).
6. **Blind Transfer Post-Test, Mastery Proof & n8n Automation**: Measures Pre-Test % vs. Blind Transfer Post-Test % (`+Delta%`) to generate a **Verified Mastery** report and optionally triggers an **n8n Webhook** (`N8N_WEBHOOK_URL`) for post-mastery study plans.
7. **Pedagogical Evals Suite**: Built-in evaluation metrics tracking spoiler leakage rate, diagnostic catch rate, and multilingual coverage (`GET /api/evals`).

## Tech Stack & Hackathon Disclosures

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, **Three.js + React Three Fiber (`@react-three/fiber`) + `@react-three/drei`**
- **Backend**: Express + TypeScript (local dev on port `5001`, Vercel Serverless adapter at `api/index.ts`)
- **Partner Integrations & Models**: **Olostep API** (`OLOSTEP_API_KEY` for `/v1/searches` & `/v1/scrapes`), **n8n** (`N8N_WEBHOOK_URL`), optional **Gemini 2.0 Flash** (`GEMINI_API_KEY`) / **Groq Llama 3.1** (`GROQ_API_KEY`)
- **AI Coding Assistants**: Built with Antigravity AI coding assistant using synthetic/curated educational DSA lab data (no real user PII).

## Local Setup

```bash
npm install
cp .env.example .env
# Add OLOSTEP_API_KEY to .env
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5001`
- Automated Test & Eval Suite: `npm test`
- Production Build Check: `npm run build`

## Contributors

- **Tanmay Nilesh Shinde** (`@TanmayNileshShinde`) — Backend Diagnostic Engine, Olostep Grounding, Vercel API Adapter, Automated Test & Pedagogical Eval Suite
- **Antara Parab** (`@Antara-Parab`) — Multilingual Interactive Tutor Frontend, Visual Trace Stepper, Live Code Fix Runner & Mastery Proof Scorecard
