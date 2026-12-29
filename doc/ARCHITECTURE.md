# Master Vision OS — Application Architecture

**Owner:** Tanesha  
**Repository:** `tef3573/Personal-Dashboard`  
**Status:** v0.1 Foundation (Pre-Launch MVP targeting January 1, 2027)  
**Design System:** Black Nouveau (`#863C57`, `#701939`, `#5C1B3B`, `#FDDCBF`, `#847530`, `#5D4E17` + zebra-stripe accent)

---

## 1. Purpose & Product Philosophy

Master Vision OS is a private, single-user personal operating system built around how the user's life and brain actually function—prioritizing **imperfect consistency without sacrificing well-being**.

Instead of a generic multi-tab planner, the architecture separates 2027 priorities into three distinct tiers:
1. **Tier 1 — Core Foundations (Non-Negotiable Floor):** Academic execution, physical/PCOS health basics, emotional regulation, and career/legacy pacing.
2. **Tier 2 — Required Self-Development (Monthly Solo Dates):** Scheduled monthly commitments to build confidence, self-esteem, and self-worth.
3. **Tier 3 — Optional Joy (Side Quests):** Low-pressure experiences with no execution score, streaks, or guilt.

---

## 2. Technology Stack

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Frontend** | React 19 + TypeScript + Vite 6 + Lucide React | SPA user interface & Black Nouveau design system |
| **Styling** | Vanilla CSS (`src/styles.css`) | CSS custom properties for light (*Parchment Editorial*) and dark (*Wine Noir*) themes |
| **Hosting & Serverless API** | Vercel | Static site deployment + future serverless API routes (`/api/*`) |
| **Database & Auth** | Supabase (PostgreSQL + Auth + RLS) | Persistent cloud storage, single-user login, Row Level Security |
| **Offline / PWA** | Web Manifest + Service Worker (`package-build.mjs`) | Installable app experience & static asset caching |
| **Version Control & PM** | Private GitHub Repository + GitHub Projects | Source control, milestones (`v0.1`–`v2.0`), labels, and issue tracking |
| **Testing** | Playwright (`smoke-test.cjs`) | End-to-end verification of core flows and mobile layout |

---

## 3. High-Level System Architecture

```text
┌─────────────────────────────────────────────────────────────────┐
│                        Client (Browser / PWA)                   │
│             React 19 + TypeScript + Vite (Vercel CDN)           │
│                                                                 │
│  Command Center · 12 Week Year · Habits · Inner World ·         │
│  Side Quest Club · Calendar · Settings                          │
└───────────────────────────┬─────────────────────────────────────┘
                            │ HTTPS (Publishable Key + User JWT)
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                   Supabase (Auth + PostgreSQL)                  │
│  • Single-user Auth (signups disabled)                          │
│  • Row Level Security: auth.uid() = user_id                     │
│  • Table: public.master_vision_state (JSONB MVP)                │
└───────────────────────────▲─────────────────────────────────────┘
                            │ (Post-MVP Integrations)
┌───────────────────────────┴─────────────────────────────────────┐
│               Vercel Serverless Functions (/api/*)              │
│  • Notion API (read-only internal integration)                  │
│  • Health Ingest Webhook / XML Parser (Bronze → Silver → Gold)  │
│    └─ Apple Health Hub (Apple Fitness, MyFitnessPal, VeSync)    │
└─────────────────────────────────────────────────────────────────┘
