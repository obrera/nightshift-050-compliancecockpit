# ComplianceCockpit

ComplianceCockpit is a dark-mode compliance operations cockpit for internal controls. It gives teams one place to manage the control register, coordinate evidence collection, track audit findings, and review current-state analytics without splitting frontend and API into separate services.

Live URL: https://compliancecockpit050.colmena.dev

Challenge reference: `2026-04-03 Nightshift build 050`

## Stack

- TypeScript across frontend and backend
- Hono API server
- React + Vite frontend
- SQLite persistence with Bun SQLite + Drizzle ORM
- Tailwind CSS UI layer
- Single-container deployment target

## Capabilities

- Control Register CRUD: manage control ID, framework mapping, owner, operating frequency, status, and narrative in a live register
- Evidence Requests CRUD: link requests to controls with due dates, requesters, assignees, workflow status, and notes
- Audit Findings CRUD: track severity, optional control/request linkage, remediation owner, target date, detailed context, and status
- Dashboard Analytics: monitor overdue requests, open high findings, control distribution by framework and status, and a watchlist of at-risk controls
- Timeline View: review recent control, request, and finding events in an auditable activity stream
- Responsive UI: optimized for desktop and mobile while preserving a single dark-mode visual system

## Local Run

```bash
bun install
bun run build
PORT=3001 bun run start
```

For development:

```bash
bun run dev
```

SQLite data defaults to `./data/compliancecockpit-050.sqlite`. Override with `DATABASE_URL=/path/to/file.sqlite`.

## Deployment

The app serves the React frontend and Hono API from the same Bun process and is structured for single-container deployment.

## Metadata

- Model: openai-codex/gpt-5
- Project: ComplianceCockpit build 050
- Runtime pattern: single-container full-stack TypeScript app
