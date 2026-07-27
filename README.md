# PageLens — SEO & Metadata Audit Tool

PageLens is a client-side web application that fetches any public web page, parses its HTML, and produces an SEO score with a detailed breakdown of metadata, structure, and accessibility issues. Audits are persisted to a Supabase database so you can revisit recent reports.

---

## Table of Contents

1. [Environment Setup & Startup](#environment-setup--startup)
2. [Scripts](#scripts)
3. [Testing](#testing)
4. [API Schema Blueprint](#api-schema-blueprint)
5. [Design Decisions Log](#design-decisions-log)

---

## Environment Setup & Startup

### Prerequisites

- **Node.js** 18 or newer
- **npm** (ships with Node)

### Supabase configuration

A Supabase project is provisioned for this app. The following environment variables must be present in a `.env` file at the project root (already populated in the hosted environment):

```env
VITE_SUPABASE_URL=<your-project-url>
VITE_SUPABASE_ANON_KEY=<your-anon-key>
```

These are read by the Vite build and exposed to the browser client. No service-role key is used in the frontend.

### Install dependencies

```bash
npm install
```

### Run the development server

```bash
npm run dev
```

The app is served at the URL printed in the terminal (typically `http://localhost:5173`).

### Build for production

```bash
npm run build
npm run preview
```

---

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot module replacement. |
| `npm run build` | Type-check and bundle the app into `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm run typecheck` | Run the TypeScript compiler in no-emit mode. |
| `npm test` | Run the Vitest test suite once. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run lint` | Run ESLint over the source tree. |

---

## Testing

The test suite lives in `src/lib/parser.test.ts` and targets the HTML parsing engine with structured, mocked fixtures.

### What is covered

1. **Happy path** — a well-formed page with complete metadata produces correct metrics, zero issues, and a perfect score.
2. **Missing metadata** — pages lacking a description, viewport, language, canonical link, Open Graph tags, favicon, or structured data each raise the expected issue.
3. **Malformed metadata** — overlong titles/descriptions, multiple `<h1>` elements, short titles, thin content, and unparseable `href` values are detected and reported.
4. **Boundary cases** — empty and whitespace-only documents throw a `ParseError`; fragments without a doctype still parse.
5. **Score weighting** — `computeScore` deducts 15 per error, 7 per warning, and 2 per info issue, floored at 0.

### How tests are structured

Fixtures are inline HTML strings kept in the test file so the suite is self-contained and deterministic — no network calls are made. The jsdom environment provides a `DOMParser` implementation, wired up in `src/test/setup.ts`. Each `describe` block groups a category of behavior; each `it` makes a single assertion about the parser output.

### Run the suite

```bash
npm test
```

---

## API Schema Blueprint

PageLens does not expose a custom HTTP API. It reads pages directly from the public web and persists results to Supabase. The contract below documents both the **audit data model** and the **Supabase table schema**.

### Audit report shape (TypeScript)

This is the `AuditReport` object produced by the parser and stored as the `report` JSONB column.

```ts
interface AuditReport {
  url: string;              // the audited page URL
  fetchedAt: string;        // ISO 8601 timestamp
  loadTimeMs: number;       // measured fetch + parse duration
  score: number;            // 0-100 SEO score
  htmlBytes: number;        // size of the fetched document
  metrics: AuditMetrics;   // extracted page metrics
  issues: SeoIssue[];       // ordered list of detected issues
}

interface AuditMetrics {
  title: string;
  titleLength: number;
  description: string;
  descriptionLength: number;
  h1Count: number;
  h2Count: number;
  imageCount: number;
  imagesWithoutAlt: number;
  linkCount: number;
  internalLinks: number;
  externalLinks: number;
  wordCount: number;
  hasViewport: boolean;
  hasCharset: boolean;
  hasLang: boolean;
  lang: string;
  hasOpenGraph: boolean;
  hasCanonical: boolean;
  hasFavicon: boolean;
  hasStructuredData: boolean;
}

interface SeoIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  rule: string;             // machine-readable rule name, e.g. "missing-title"
  message: string;          // human-readable description
}
```

### Supabase table: `audits`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | Primary key, default `gen_random_uuid()` | Unique audit identifier. |
| `url` | `text` | `NOT NULL` | The audited page URL. |
| `score` | `integer` | `NOT NULL` | 0-100 SEO score. |
| `report` | `jsonb` | `NOT NULL` | The full `AuditReport` payload. |
| `created_at` | `timestamptz` | `NOT NULL`, default `now()` | When the audit was saved. |

**Index:** `audits_created_at_idx` on `created_at DESC` for fast history listing.

### Row Level Security

The app has no sign-in screen, so the table is single-tenant and intentionally public. Four separate CRUD policies are scoped to `anon, authenticated`:

```sql
CREATE POLICY "anon_select_audits" ON audits FOR SELECT
  TO anon, authenticated USING (true);

CREATE POLICY "anon_insert_audits" ON audits FOR INSERT
  TO anon, authenticated WITH CHECK (true);

CREATE POLICY "anon_update_audits" ON audits FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "anon_delete_audits" ON audits FOR DELETE
  TO anon, authenticated USING (true);
```

### Client operations

| Operation | Supabase call |
| --- | --- |
| Save an audit | `supabase.from('audits').insert({ url, score, report }).select().maybeSingle()` |
| List recent audits | `supabase.from('audits').select('*').order('created_at', { ascending: false }).limit(12)` |

---

## Design Decisions Log

Three architectural compromises shaped this build.

### 1. Client-side parsing vs. a server-side proxy

**Decision:** Parsing runs entirely in the browser using `DOMParser`, with no custom backend or edge function in the audit path.

**Trade-off:** This keeps the architecture simple, deploys as a static bundle, and avoids cold-start latency — but it exposes the app to CORS restrictions on sites that do not send permissive headers, and it means the anon Supabase key is present in the client bundle. The compromise was acceptable for an audit tool aimed at public pages, but a production scale-out would proxy fetches through a Supabase edge function to bypass CORS and keep request volume server-side.

### 2. Single-tenant storage with open RLS vs. per-user ownership

**Decision:** The `audits` table has no `user_id` column and uses `USING (true)` policies scoped to `anon, authenticated`.

**Trade-off:** This avoids building an entire authentication flow (sign-up, sign-in, session management) that the product does not yet need, and lets the anon-key frontend read and write history immediately. The cost is that all visitors share one audit history — there is no per-user isolation. If multi-user scoping becomes a requirement, the migration path is to add a `user_id uuid NOT NULL DEFAULT auth.uid()` column, build the auth UI, and replace the open policies with ownership checks — a non-trivial but well-scoped change.

### 3. Severity-weighted scoring vs. a calibrated model

**Decision:** The SEO score starts at 100 and deducts fixed points per issue (15 for errors, 7 for warnings, 2 for info), floored at 0.

**Trade-off:** A fixed-weight model is transparent, easy to test, and explainable to a non-technical user ("each error costs 15 points"). It does not reflect the relative importance of specific rules — a missing `<title>` and a missing canonical link both cost the same within their severity band. A more sophisticated model would weight individual rules or benchmark against a corpus of real pages, but that introduces opacity and tuning burden that a v1 tool cannot justify.
