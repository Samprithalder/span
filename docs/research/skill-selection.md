# Skill Selection Decisions

## Rejected Sources & Skills

### Source A (osmontero) — None Rejected
All 14 available skills installed. Each addresses a distinct concern.

### Source B (addyosmani) — 3 Skills Not Found / Rejected

| Skill | Status | Reason |
|-------|--------|--------|
| web-performance | Not in repo | Covered by `investigating-performance` (Source A) — same capability |
| web-accessibility | Not in repo | Covered by `building-accessible-interfaces` (Source A) — same capability |
| ship | Not in repo | Covered by `verifying-before-completion` + `code-review-and-quality` |
| test-driven-development | Duplicate | Source A version preferred — more OpenCode-native, better integrated |

### Source C (joshuadavidthomas) — 19 Skills Rejected

| Skill | Reason |
|-------|--------|
| coolify-compose | Infrastructure deployment (Coolify) — not relevant |
| diataxis | Documentation framework — overkill for project docs |
| english-please | Prose style correction — covered by coding-standards + writing-plans |
| grug-brained-dev | Complexity reduction mindset — useful but not a workflow skill |
| html-artifacts | HTML explanation generation — not needed |
| improve | Codebase survey/advisor — not needed for greenfield |
| improving-prompts | Prompt engineering for CLAUDE.md — not needed |
| jj | Jujutsu VCS — project uses Git |
| llm-wiki | Project wiki maintenance — overkill |
| reducing-entropy | Deletion-bias refactoring — not a workflow skill |
| roadmap | Roadmap generation — covered by planning-and-task-breakdown |
| roadmap-to-improve-plans | Roadmap → plans — covered by feature-planning-artifacts |
| rust | Rust guidance — project is TypeScript/Next.js |
| salsa | Salsa incremental computing — not relevant |
| skill-authoring | Skill creation — not creating skills |
| svelte5 | Svelte 5 — project uses React/Next.js |
| sveltekit | SvelteKit — project uses Next.js |
| writing | Prose doctrine — covered by crafting-effective-readmes |
| writing-cli-skills | CLI skill authoring — not relevant |
| writing-error-messages | Error message writing — covered by designing-user-experience |

### Source D (VoltAgent/awesome-agent-skills) — Catalog Only

**Decision**: Treat as discovery catalog. No skills installed.

**Reasoning**:
- 1497+ skills listed — installing indiscriminately violates "prefer one canonical skill per concern"
- Most are official vendor skills (Vercel, Anthropic, SerpApi, etc.) requiring API credentials
- Current Sources A-C cover all workflow needs: design, UX, a11y, security, performance, debugging, testing, planning, ideation, specs, code review
- Add official skills only when:
  1. Specific capability gap emerges (e.g., need Vercel deployment automation)
  2. Credentials are configured and approved
  3. No existing skill covers the need

**Official Skills to Watch** (install only if needed):
- `vercel/vercel-cli` — when CI/CD needs Vercel-specific commands
- `vercel/vercel-deployments` — when managing preview/production promotions programmatically
- `anthropics/frontend-design` — if design skills need Anthropic's specific guidance
- `anthropics/webapp-testing` — if Playwright skill needs enhancement
- `serpapi/serpapi-web-search` — when real web search needed (requires SerpApi key)
- `crawlbase/crawl-markdown` — when live web crawling needed (requires Crawlbase key)
- `testmu-ai/cypress-skill` — if team prefers Cypress over Playwright

### Source E (Visual Libraries) — Not Skills

**Decision**: Install as npm dependencies, not OpenCode skills.

**Reasoning**: These are runtime libraries, not agent workflow skills. Skills guide *how we work*; libraries are *what we build with*.

**Selected for Direct Installation** (when scaffolding):
- `@radix-ui/react-*` — primitives
- `motion` — animation
- `@react-three/fiber` + `@react-three/drei` — 3D
- `lucide-react` — icons
- `maplibre-gl` — maps
- `zod` — validation
- `@tanstack/react-query` — data fetching
- `react-hook-form` + `@hookform/resolvers` — forms

---

## Summary: Canonical Skill per Concern

| Concern | Canonical Skill | Source |
|---------|----------------|--------|
| UI Design / Art Direction | `designing-frontend-interfaces` | A |
| Aesthetic Direction Catalog | `frontend-design-principles` | C |
| User Experience / Flows | `designing-user-experience` | A |
| Accessibility | `building-accessible-interfaces` | A |
| Theming / Color System | `applying-themes` | A |
| UI Quality Review | `reviewing-interface-quality` | A |
| Security Review | `reviewing-security` | A |
| Performance Investigation | `investigating-performance` | A |
| Ideation / Brainstorming | `brainstorming` | A |
| Idea Refinement | `idea-refine` | B |
| Spec / PRD Creation | `spec-driven-development` | B |
| Planning / Task Breakdown | `planning-and-task-breakdown` | B |
| Feature Planning Artifacts | `feature-planning-artifacts` | C |
| Implementation Planning | `writing-plans` | A |
| TDD Workflow | `test-driven-development` | A |
| Code Quality Review | `code-review-and-quality` | B |
| Constraint Enforcement | `constraint-driven-development` | B |
| Systematic Debugging | `systematic-debugging` | A |
| Browser Testing | `testing-webapps` | A |
| Completion Verification | `verifying-before-completion` | A |
| Subagent Coordination | `subagent-driven-development` | A |
| Codebase Research | `researching-codebases` | C |
| Documentation Quality | `crafting-effective-readmes` | C |
| Architecture Code Review | `coding-standards` | C |
| Frontend Implementation | `frontend-ui-engineering` | B |
| Skill Management | `using-agent-skills` | B |