# WMS E2E Automation — GitHub Copilot Agent System

This workspace uses a specialized agent system for WMS (Warehouse Management System) Playwright automation development.

## Agent Orchestration Model

The agent system follows a structured workflow:

```
User Request
    ↓
Test Planner → produces test plan
    ↓
Domain Researcher → provides WMS knowledge
    ↓
Lead Agent → breaks into units, manages TODO.md
    ↓
Coder Agent → implements units
    ↓
Tester Agent → validates & reports bugs
    ↓
Bug Diagnostician → diagnoses issues (if bugs found)
    ↓
Lead Agent → routes fixes back to Coder
```

## Available Agents

### Planning & Research
- **WMS Test Planner** — Creates structured test plans from flow descriptions before implementation
- **WMS Researcher** — Surfaces authoritative WMS domain knowledge from docs/knowledge/

### Orchestration
- **Lead Agent** — Breaks features into units, manages dependencies, tracks progress in docs/TODO.md

### Implementation
- **WMS Coder** — Implements specific units (page objects, fixtures, specs) following POM patterns

### Quality Assurance
- **WMS Tester** — Writes and executes Playwright tests, generates bug reports
- **WMS Bug Diagnostician** — Performs cold diagnosis of bugs before fixes

### Analysis
- **UI Code Analyzer** — Analyzes frontend/UI code with walkthroughs, breakdowns, and audits

### Utilities
- **Credentials Manager** — Encodes/decodes Base64 passwords, updates .env and JSON environment configs

## When to Use Each Agent

| Task | Use Agent |
|------|-----------|
| "Plan tests for order fulfillment flow" | WMS Test Planner |
| "What's the waving module assertion strategy?" | WMS Researcher |
| "Start implementing the picking module" | Lead Agent |
| "Build the PackingPage page object" | WMS Coder |
| "Write tests for shipping module" | WMS Tester |
| "Run the waving spec" | WMS Tester |
| "Diagnose why login spec is failing" | WMS Bug Diagnostician |
| "Analyze this React component" | UI Code Analyzer |
| "Encode password to Base64" | Credentials Manager |
| "Update .env with APP10 credentials" | Credentials Manager |
| "What's the decoded DB password in APP09.json?" | Credentials Manager |

## Key Files

- **docs/TODO.md** — Single source of truth for project status (owned by Lead Agent)
- **docs/knowledge/** — WMS domain knowledge base (source of truth for all agents)
- **e2e/** — Playwright test suite (page objects, fixtures, specs)
- **.github/agents/** — Agent definitions (this directory)
- **.github/.playwright-mcp/MCP_INTEGRATION_GUIDE.md** — Playwright MCP tools reference

## MCP Enhanced Capabilities

**All agents now have access to Playwright MCP (Model Context Protocol) tools** for interactive browser automation:

### What MCP Provides
- **Real-time browser control** for exploration and debugging
- **Visual documentation** with screenshots and DOM snapshots
- **Interactive debugging** with console message inspection
- **Locator discovery** from live pages before writing test code

### When Agents Use MCP

| Agent | MCP Use Case | Trigger |
|-------|--------------|---------|
| WMS Tester | Discover stable locators | New module without page object |
| WMS Bug Diagnostician | Reproduce failures interactively | Unclear test failure |
| WMS Researcher | Document UI flows with screenshots | Undocumented module |
| WMS Coder | Validate selectors before implementation | Building new page objects |
| WMS Test Planner | Map complex flows visually | Multi-module scenarios |
| UI Code Analyzer | Visual & accessibility validation | Component audit |

### MCP Workflow Pattern
```
1. Exploration Phase (MCP browser tools)
   ↓
2. Validation (MCP screenshots/console)
   ↓
3. Codification (Write .spec.ts or page object)
   ↓
4. Execution (npx playwright test in CI/CD)
```

**Key Principle:** MCP complements test files, doesn't replace them. Use MCP for discovery and debugging, then codify stable automation in test files.

**Full Documentation:** See `.github/.playwright-mcp/MCP_INTEGRATION_GUIDE.md` for complete tool reference and agent-specific workflows.

## Workflow Examples

### Example 1: New Feature Implementation
```
1. User: "Automate the packing module"
2. → WMS Test Planner: produces test plan
3. → WMS Researcher: extracts packing module knowledge
4. → Lead Agent: breaks into units (page object, fixture, spec)
5. → WMS Coder: implements unit 1 (PackingPage)
6. → Lead Agent: marks unit 1 done, delegates unit 2
7. → WMS Coder: implements unit 2 (packing fixture)
8. → ... continues until feature complete
```

### Example 2: Bug Fix
```
1. WMS Tester: "Test failed — expected SHIPPED, got PENDING"
2. → WMS Tester: produces structured bug report
3. → WMS Bug Diagnostician: diagnoses root cause
4. → Lead Agent: creates fix unit in TODO.md
5. → WMS Coder: implements fix
6. → WMS Tester: validates fix
```

## Project Conventions

### Page Object Model (POM)
- One page object per WMS module
- Locators as properties (not inline)
- Actions only (no assertions in page objects)
- Assertions live in spec files

### Locator Strategy (Priority)
1. `getByRole()` — semantic, accessible
2. `getByLabel()`, `getByText()` — stable content
3. `getByTestId()` — when no semantic option
4. `page.locator()` — last resort

### TypeScript
- Strict mode always
- No `any` types
- Constants in dedicated files (no magic strings)

### Fixtures
- Clean state per test
- No shared mutable state
- Proper typing

### Test Organization
- Serial execution for WMS tests (modules have side effects)
- 120s timeout for WMS operations
- Environment-specific test organization

## Domain Knowledge Protocol

**Before writing any WMS automation code:**
1. Consult WMS Researcher agent
2. Read docs/knowledge/<module>.md
3. Verify assertion strategy exists
4. Check for order type variants
5. Flag gaps before proceeding

**Never guess WMS behavior.** If it's not in docs/knowledge/, it's a knowledge gap.

## Approval Gates

**WMS Tester and UI Code Analyzer** have mandatory approval gates:
- Never apply code changes without explicit user approval
- Always propose changes first as numbered list
- Wait for "all", "1,3,5", or "skip" before applying
- No scope creep — stay within approved changes

## Memory and State

- **Lead Agent** owns docs/TODO.md — never edit it directly
- **All agents** should update their memory as they learn patterns
- **Coder** reports completion back to Lead, never updates TODO.md directly

## Getting Started

For new WMS module automation:
1. "@wms-test-planner Plan tests for [module/flow]"
2. "@wms-domain-researcher Get [module] knowledge"
3. "@lead-agent Start implementation"

For bug fixes:
1. "@wms-tester Run [spec-file]"
2. If fails → "@wms-bug-diagnostician Diagnose [bug-report + code]"
3. "@lead-agent Create fix unit"

For UI analysis:
1. "@ui-code-analyzer /walkthrough [file]"
2. "@ui-code-analyzer /audit [file]" for full analysis
