# ScanAble — Production-Grade WCAG 2.2 Website Accessibility Auditor

**ScanAble** is an enterprise-grade web application built in **Next.js (App Router)** designed to perform deep, multi-page, JavaScript-rendered accessibility audits strictly against the **W3C WCAG 2.2 Success Criteria** (Levels A, AA, and AAA).

---

## Key Features

1. **Live Headless Chromium DOM Crawler**:
   - Renders modern SPAs (React, Next.js, Vue, Angular) and dynamic client-side content using Puppeteer.
   - Breadth-First Search (BFS) crawler with configurable depth (1–50), maximum page safety caps, and anti-looping canonicalization.
   - Strict **SSRF Protection** filtering private IPv4/IPv6 ranges, link-local addresses, and cloud provider metadata endpoints.

2. **Automated & Custom WCAG 2.2 Engine**:
   - Powered by `axe-core` + modular **WCAG 2.2 custom rule analyzers**:
     - *2.5.8 Target Size (Minimum)* (24x24 CSS pixel check)
     - *2.4.11 / 2.4.12 Focus Not Obscured* (Sticky header/footer overlap detection)
     - *2.4.13 Focus Appearance* (Perimeter thickness & contrast validation)
     - *2.5.7 Dragging Movements* (Single-pointer alternatives)
     - *3.2.6 Consistent Help* (Structural landmark placement)
     - *3.3.7 Redundant Entry* (Form autofill & repetition verification)
     - *3.3.8 / 3.3.9 Accessible Authentication* (Password manager paste & cognitive puzzle checks)

3. **Deterministic Scoring Engine**:
   - Base 100 with weighted issue penalties (Critical = 10, Serious = 6, Moderate = 3, Minor = 1), normalized by page count.
   - Independent percentage breakdowns across all 4 WCAG Principles: **Perceivable**, **Operable**, **Understandable**, and **Robust**.
   - Clear distinction between **Automated Findings** and **Manual Review Required**.

4. **AI-Assisted Remediation**:
   - Generates plain-English explanations of why issues affect users with disabilities.
   - Provides production-ready corrected HTML/CSS/ARIA code snippets and developer verification procedures.
   - Graceful contextual offline fallbacks ensuring 100% audit uptime regardless of API key availability.

5. **Multi-Tenant User Isolation & Persistence**:
   - Authentication using **JWT** (HTTP-only cookie + Bearer token support) and **bcrypt** password hashing.
   - Persistent database schema for **Neon PostgreSQL** via **Prisma ORM**.
   - Strict tenant isolation: users can only view, export, or delete their own scans.

6. **Multi-Format Exports**:
   - **JSON**: Full telemetry payload.
   - **CSV**: Tabular spreadsheet export for Jira, Excel, and ticketing workflows.
   - **PDF / Printable Report**: Professional executive accessibility compliance audit report.

---

## ScanAble Visual Identity

The interface features:
- **Editorial Serif Display Headings** (`Playfair Display`) alongside clean geometric sans (`Inter`)
- **Subtle Technical Blue Background Grid**
- **Cyan / Electric Blue accents** (`#0066FF`, `#00C2FF`, `#0A192F`)
- **Rounded modern cards** (`rounded-2xl`, `rounded-xl`), ultra-crisp borders, and soft diffuse shadows
- **High-density technical badges** (`font-mono text-xs uppercase tracking-wider`)

---

## Getting Started

### 1. Prerequisites
- **Node.js**: v18+ or v20+
- **PostgreSQL / Neon Database** (Optional for local test; in-memory fallback enabled out of the box)

### 2. Environment Configuration
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Configure your variables in `.env`:
```env
PORT=3000
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require"
JWT_SECRET="scanable_jwt_secret_wcag_22_enterprise_key_secure_2026"
OPENAI_API_KEY="" # Optional for AI remediation
```

### 3. Install & Initialize
```bash
npm install
npx prisma generate
```

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Project Structure

```text
newWcag/
├── prisma/
│   └── schema.prisma              # Neon PostgreSQL schema models
├── scripts/
│   └── seed.js                    # Demo audit seeder
├── src/
│   ├── app/                       # Next.js App Router (Pages & API Handlers)
│   │   ├── api/                   # REST Endpoints (auth, scans, settings, seed)
│   │   ├── auth/                  # Login & Register views
│   │   ├── scans/                 # Live progress & Audit Results Dashboard
│   │   ├── history/               # Historical scans explorer
│   │   ├── settings/              # Crawler & WCAG preferences
│   │   ├── layout.tsx             # Root layout & navbar
│   │   └── page.tsx               # Scan Hero Landing
│   ├── components/                # Modular ScanAble UI components
│   │   ├── ScoreGauge.tsx         # Circular audit score indicator
│   │   ├── SeverityCard.tsx       # Critical / Serious / Moderate / Minor cards
│   │   ├── PrincipleBar.tsx       # 4 WCAG principle breakdown bars
│   │   ├── ViolationCard.tsx      # Accordion with code fixes & verification
│   │   ├── ManualReviewCard.tsx   # Subjective criteria checklist
│   │   ├── PageDrilldown.tsx      # Page-by-page drill-down explorer
│   │   └── CodeBlock.tsx          # Copyable code snippet block
│   ├── lib/
│   │   ├── accessibility/         # axe-core + custom WCAG 2.2 checks + scorer
│   │   ├── ai/                    # AI explanation & remediation service
│   │   ├── auth/                  # JWT tokens & bcrypt password hashing
│   │   ├── crawler/               # Puppeteer BFS crawler & DOM renderer
│   │   ├── db/                    # Prisma client & repository storage
│   │   ├── export/                # JSON, CSV, and PDF report generator
│   │   └── security/              # SSRF shield & private IP blocking
│   └── types/
│       └── audit.ts               # Domain TypeScript interfaces
└── package.json
```

---

## WCAG 2.2 Conformance Principle

> [!NOTE]
> ScanAble evaluates programmatically testable WCAG 2.2 success criteria with deterministic scoring. Subjective criteria (such as *1.3.2 Meaningful Sequence* and *2.4.3 Focus Order*) are highlighted in the dedicated **Manual Review Checklist** to ensure honest, credible compliance audits without false 100% claims.
