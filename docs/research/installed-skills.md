# Installed Skills Registry

## Source A: osmontero/opencode-skills
**Repository**: https://github.com/osmontero/opencode-skills  
**Commit**: `main` branch (cloned 2026-12-04)  
**License**: MIT  
**Installation**: Sparse checkout → copy to `.opencode/skills/`  
**Selected Skills**: 14/14 available

| Skill | Path | Purpose |
|-------|------|---------|
| designing-frontend-interfaces | `.opencode/skills/designing-frontend-interfaces` | UI design, art direction, aesthetic decisions |
| designing-user-experience | `.opencode/skills/designing-user-experience` | User flows, states, accessibility, mobile behavior |
| building-accessible-interfaces | `.opencode/skills/building-accessible-interfaces` | WCAG, keyboard, screen readers, ARIA |
| applying-themes | `.opencode/skills/applying-themes` | Color/type systems, contrast verification |
| reviewing-interface-quality | `.opencode/skills/reviewing-interface-quality` | UI audit, polish, AI-generated detection |
| reviewing-security | `.opencode/skills/reviewing-security` | Security review, untrusted input, secrets |
| investigating-performance | `.opencode/skills/investigating-performance` | Profiling, optimization, bundle analysis |
| brainstorming | `.opencode/skills/brainstorming` | Idea → design → spec workflow |
| systematic-debugging | `.opencode/skills/systematic-debugging` | Root cause analysis, bug investigation |
| test-driven-development | `.opencode/skills/test-driven-development` | TDD workflow, test-first implementation |
| testing-webapps | `.opencode/skills/testing-webapps` | Playwright browser testing |
| verifying-before-completion | `.opencode/skills/verifying-before-completion` | Evidence-based completion verification |
| writing-plans | `.opencode/skills/writing-plans` | Implementation plan creation |
| subagent-driven-development | `.opencode/skills/subagent-driven-development` | Parallel agent coordination |

**Duplicates/Overlaps**: None — this is the primary skill set.

---

## Source B: addyosmani/agent-skills
**Repository**: https://github.com/addyosmani/agent-skills  
**Commit**: `main` branch (cloned 2026-12-04)  
**License**: MIT  
**Installation**: Sparse checkout → copy to `.opencode/skills/`  
**Selected Skills**: 7/10 available (3 not found in repo)

| Skill | Path | Purpose | Duplicate Decision |
|-------|------|---------|-------------------|
| constraint-driven-development | `.opencode/skills/constraint-driven-development` | Quality bar as contract, threshold enforcement | **Kept** — unique: enforces quality thresholds via CONSTRAINTS.md |
| idea-refine | `.opencode/skills/idea-refine` | Divergent/convergent ideation | **Kept** — unique: structured ideation before design |
| spec-driven-development | `.opencode/skills/spec-driven-development` | PRD/spec creation before coding | **Kept** — unique: spec artifacts, capability maps |
| planning-and-task-breakdown | `.opencode/skills/planning-and-task-breakdown` | Work decomposition, parallel task planning | **Kept** — unique: task breakdown, estimation |
| frontend-ui-engineering | `.opencode/skills/frontend-ui-engineering` | Production UI implementation | **Kept** — unique: implementation focus vs design |
| code-review-and-quality | `.opencode/skills/code-review-and-quality` | Multi-axis code review | **Kept** — unique: review process, not design |
| using-agent-skills | `.opencode/skills/using-agent-skills` | Skill loading/usage patterns | **Kept** — meta-skill for skill management |

**Not Found in Repo** (excluded):
- web-performance → covered by `investigating-performance` (Source A)
- web-accessibility → covered by `building-accessible-interfaces` (Source A)
- ship → covered by `verifying-before-completion` + `code-review-and-quality`
- test-driven-development → duplicate of Source A (Source A version preferred)

---

## Source C: joshuadavidthomas/agent-skills
**Repository**: https://github.com/joshuadavidthomas/agent-skills  
**Commit**: `main` branch (cloned 2026-12-04)  
**License**: MIT  
**Installation**: Full clone → copy to `.opencode/skills/`  
**Selected Skills**: 6/25 available

| Skill | Path | Purpose | Duplicate Decision |
|-------|------|---------|-------------------|
| frontend-design-principles | `.opencode/skills/frontend-design-principles` | Non-generic UI design, aesthetic directions | **Kept** — unique: aesthetic direction catalog, signature definition |
| coding-standards | `.opencode/skills/coding-standards` | Architecture-level code review | **Kept** — unique: design-level review, not style |
| crafting-effective-readmes | `.opencode/skills/crafting-effective-readmes` | Audience-matched README writing | **Kept** — unique: documentation quality |
| feature-planning-artifacts | `.opencode/skills/feature-planning-artifacts` | Staged planning artifacts | **Kept** — unique: design discussion, structure outline |
| writing-plans | `.opencode/skills/writing-plans` | Implementation plans with gates | **Duplicate** — Source A version preferred (more OpenCode-native) |
| researching-codebases | `.opencode/skills/researching-codebases` | Parallel sub-agent codebase research | **Kept** — unique: sub-agent coordination for research |

**Rejected from Source C** (19 skills):
- coolify-compose, diataxis, english-please, grug-brained-dev, html-artifacts, improve, improving-prompts, jj, llm-wiki, reducing-entropy, roadmap, roadmap-to-improve-plans, rust, salsa, skill-authoring, svelte5, sveltekit, writing, writing-cli-skills, writing-error-messages
- **Reason**: Not relevant to this project (backend infra, docs frameworks, Rust, Svelte, writing style, skill authoring)

---

## Source D: VoltAgent/awesome-agent-skills
**Repository**: https://github.com/VoltAgent/awesome-agent-skills  
**Commit**: `main` branch (cloned 2026-12-04)  
**License**: MIT  
**Installation**: Catalog only — **no skills installed**  
**Purpose**: Discovery catalog for official skills from Vercel, Anthropic, SerpApi, Crawlbase, TestMu, etc.

**Relevant Official Skills Identified** (for future consideration):

| Skill | Source | When to Add |
|-------|--------|-------------|
| anthropics/frontend-design | Anthropic | If Source A/C design skills insufficient |
| anthropics/webapp-testing | Anthropic | If Playwright skill needs enhancement |
| serpapi/serpapi-web-search | SerpApi | When real web search provider needed (requires API key) |
| crawlbase/crawl-markdown | Crawlbase | When web research needs live crawling (requires API key) |
| testmu-ai/cypress-skill | TestMu AI | If Cypress preferred over Playwright |
| vercel/vercel-cli | Vercel | When Vercel deployment automation needed |
| vercel/vercel-deployments | Vercel | When CI/CD pipeline needs Vercel-specific logic |

**Decision**: Do not install now. All current needs covered by Sources A-C. Add only when specific capability gap emerges and credentials are configured.

---

## Source E: Visual Component Libraries (Evaluated, Not Installed as Skills)

| Library | URL | License | Evaluation | Decision |
|---------|-----|---------|------------|----------|
| Radix UI Primitives | https://www.radix-ui.com/primitives | MIT | Accessible, headless, composable, SSR-safe | **Use directly** (npm install) |
| shadcn/ui | https://ui.shadcn.com/ | MIT | Copy-paste components on Radix, Tailwind-native | **Use as reference** (copy components, not install) |
| Motion (Framer Motion) | https://motion.dev/ | MIT | Animation library, React-native, reduced-motion support | **Use directly** (npm install) |
| React Three Fiber | https://r3f.docs.pmnd.rs/ | MIT | React renderer for Three.js, SSR-compatible | **Use directly** (npm install) |
| Drei | https://drei.docs.pmnd.rs/ | MIT | R3F helpers (globe, effects, loaders) | **Use directly** (npm install) |
| Lucide Icons | https://lucide.dev/ | ISC | Clean, consistent icon set, tree-shakeable | **Use directly** (npm install) |
| MapLibre GL JS | https://maplibre.org/maplibre-gl-js/docs/ | BSD-2 | Open-source map renderer, OSM tiles, no key | **Use directly** (npm install) |
| React Bits | https://reactbits.dev/ | MIT | Visual effects components (carousel, hover, etc.) | **Reference only** — copy specific patterns |

**Installation Method**: All via `pnpm add` in project — not as OpenCode skills. Skills are for agent workflows; libraries are for runtime.

---

## Security Notes

- No skill installs global packages, modifies shell config, or requests credentials
- All skills copied via `cp` — no execution of skill scripts during install
- Skill source URLs and commits recorded for auditability
- Removal: `rm -rf .opencode/skills/<skill-name>`

---

## Removal Instructions

To remove all project-local skills:
```bash
rm -rf .opencode/skills
```

To remove a specific skill:
```bash
rm -rf .opencode/skills/<skill-name>
```

To re-install from source:
```bash
# Source A
cd /tmp && git clone --filter=blob:none --no-checkout https://github.com/osmontero/opencode-skills.git
cd opencode-skills && git sparse-checkout init --cone && git sparse-checkout set skills/<skill-name>
git checkout && cp -r skills/<skill-name> /home/samprit/Code/travallo/.opencode/skills/

# Source B
cd /tmp && rm -rf agent-skills && git clone https://github.com/addyosmani/agent-skills.git
cp -r agent-skills/<skill-name> /home/samprit/Code/travallo/.opencode/skills/

# Source C
cd /tmp && rm -rf agent-skills && git clone https://github.com/joshuadavidthomas/agent-skills.git
cp -r agent-skills/<skill-name> /home/samprit/Code/travallo/.opencode/skills/
```