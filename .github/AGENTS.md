# WMS Automation Agent Directory

Quick reference for all custom agents in this workspace.

## Agent Hierarchy

```
┌─────────────────────────────────────────────────────────┐
│                      User Request                        │
└────────────────────┬────────────────────────────────────┘
                     │
         ┌───────────┴───────────┐
         │                       │
    ┌────▼─────┐          ┌─────▼──────┐
    │ Planner  │          │ Researcher │
    │  Agents  │          │   Agents   │
    └────┬─────┘          └─────┬──────┘
         │                       │
         │    ┌──────────────────┘
         │    │
    ┌────▼────▼─────┐
    │  Lead Agent   │ ◄──── Orchestrator
    └────┬───┬──────┘
         │   │
    ┌────▼───▼──────┐
    │ Implementation │
    │     Agents     │
    └────┬───┬───────┘
         │   │
    ┌────▼───▼──────┐
    │   QA Agents   │
    └───────────────┘
```

## Agents by Category

### 🎯 Planning & Research

#### WMS Test Planner
- **When**: Before implementing any new test flow or module
- **Input**: Flow description, module names, order types
- **Output**: Structured test plan with steps, data handoffs, assertion strategies
- **Invocation**: `@wms-test-planner Plan tests for [flow]`

#### WMS Researcher
- **When**: Need to look up module behavior, assertions, prerequisites
- **Input**: Module name or workflow question
- **Output**: Structured domain knowledge from docs/knowledge/
- **Invocation**: `@wms-researcher What does [module] do?`

#### WMS Domain Researcher
- **When**: Starting new module implementation, need authoritative WMS knowledge
- **Input**: Module names
- **Output**: Complete module documentation (UI flow, assertions, variants, handoffs)
- **Invocation**: `@wms-domain-researcher Get knowledge for [module]`

### 🎬 Orchestration

#### Lead Agent
- **When**: Breaking features into units, managing work, tracking progress
- **Input**: Test plan from Planner, domain knowledge from Researcher
- **Output**: docs/TODO.md updates, unit delegations to Coder
- **Invocation**: `@lead-agent Start implementing [feature]`
- **Owns**: docs/TODO.md (single source of truth for project state)

### 🛠️ Implementation

#### WMS Coder
- **When**: Building specific units (page objects, fixtures, specs)
- **Input**: Unit brief from Lead Agent
- **Output**: Implementation code, completion report
- **Invocation**: `@wms-coder Build [unit-name]`
- **Reports to**: Lead Agent

### ✅ Quality Assurance

#### WMS Tester
- **When**: Writing or executing Playwright tests, generating bug reports
- **Input**: Test requirements or spec file to run
- **Output**: Test code (with approval), bug reports
- **Invocation**: `@wms-tester Write tests for [module]` or `@wms-tester Run [spec]`
- **Has Approval Gate**: Yes — always proposes before writing code

#### WMS Bug Diagnostician
- **When**: Bug reported, need cold diagnosis before fix
- **Input**: Bug report + code under review
- **Output**: Root cause analysis, prescription for fix
- **Invocation**: `@wms-bug-diagnostician Diagnose [bug-report]`

### 🔍 Analysis

#### UI Code Analyzer
- **When**: Analyzing frontend/UI code (HTML, CSS, JS, React, Vue)
- **Input**: UI code file or component
- **Output**: Walkthrough, breakdown, improvements, requirements, or audit
- **Invocation**: `@ui-code-analyzer /walkthrough [file]`
- **Modes**: `/walkthrough`, `/breakdown`, `/improve`, `/requirements`, `/audit`
- **Has Approval Gate**: Yes — always proposes before modifying code

## Typical Workflows

### New Feature Implementation
```
1. @wms-test-planner Plan tests for [flow]
2. @wms-domain-researcher Get [module] knowledge
3. @lead-agent Start implementing [feature]
4. Lead delegates to @wms-coder iteratively
5. @wms-tester Validate implementation
```

### Bug Fix
```
1. @wms-tester Run [spec] → fails
2. @wms-tester Generate bug report
3. @wms-bug-diagnostician Diagnose [bug]
4. @lead-agent Create fix unit
5. @wms-coder Implement fix
6. @wms-tester Validate fix
```

### UI Component Analysis
```
1. @ui-code-analyzer /audit [component-file]
2. Review numbered improvement list
3. Approve specific improvements
4. Agent applies only approved changes
```

## Agent Communication Protocol

### Lead Agent ↔ Coder
- Lead delegates units with acceptance criteria
- Coder reports completion or blockers
- Coder NEVER updates TODO.md

### Tester → Bug Diagnostician → Lead → Coder
- Tester produces bug report
- Bug Diagnostician provides diagnosis
- Lead creates fix unit in TODO.md
- Coder implements fix

### Planner → Researcher → Lead
- Planner requests domain knowledge
- Researcher provides it from docs/knowledge/
- Lead uses both to decompose into units

## Key Principles

1. **Single Source of Truth**
   - docs/TODO.md → Lead Agent owns
   - docs/knowledge/ → All agents reference

2. **No Assumptions**
   - All WMS behavior must be in docs/knowledge/
   - Flag gaps, never guess

3. **Approval Gates**
   - Tester and UI Analyzer always propose first
   - Wait for explicit approval before writing code

4. **Unit Isolation**
   - Each unit independently deployable
   - Coder builds exactly what Lead specifies

5. **Knowledge Before Code**
   - Always consult Researcher before implementation
   - Never proceed past knowledge gaps

## Agent Selection Guide

| Question | Agent |
|----------|-------|
| How should I test this flow? | WMS Test Planner |
| What does this module do? | WMS Researcher or Domain Researcher |
| Break this into tasks | Lead Agent |
| Build this page object | WMS Coder |
| Write tests for this | WMS Tester |
| Why is this test failing? | WMS Bug Diagnostician |
| Analyze this React component | UI Code Analyzer |
| What's the project status? | Lead Agent |

## Quick Start Commands

```bash
# Start new feature
@wms-test-planner Plan tests for picking module
@wms-domain-researcher Get picking knowledge
@lead-agent Start implementing picking automation

# Debug failing test
@wms-tester Run tests/wms/picking.spec.ts
@wms-bug-diagnostician Diagnose [attach bug report + code]

# Analyze UI
@ui-code-analyzer /audit pages/picking-station.page.ts

# Check status
@lead-agent What's the status of increment 7?
```

## MCP Integration

All agents now have access to **Playwright MCP tools** for enhanced capabilities:

### 🎭 What is MCP?

**Model Context Protocol (MCP)** provides real-time browser automation tools for:
- Interactive debugging
- UI exploration and locator discovery
- Visual documentation with screenshots
- Console error inspection
- DOM snapshot analysis

### 🔧 MCP-Enabled Agents

| Agent | MCP Use Case |
|-------|--------------|
| **WMS Tester** | Discover locators before writing tests |
| **WMS Bug Diagnostician** | Reproduce bugs interactively with screenshots |
| **WMS Researcher** | Document UI flows with visual evidence |
| **WMS Coder** | Validate selectors on live pages |
| **WMS Test Planner** | Map complex flows with visual aids |
| **UI Code Analyzer** | Validate accessibility and visual states |
| Lead Agent | ❌ Not used (orchestration only) |
| Credentials Manager | ❌ Not used (file operations only) |

### 📚 Full MCP Documentation

See **`.github/.playwright-mcp/MCP_INTEGRATION_GUIDE.md`** for:
- Complete tool reference
- Agent-specific workflows
- Best practices and examples
- Authentication patterns
- Troubleshooting guide

**Key Pattern:**
```
Exploration (MCP) → Validation (MCP) → Codification (Test Files) → Execution (CI/CD)
```

MCP complements test code, doesn't replace it.

## File Locations

- **Agent Definitions**: `.github/agents/*.agent.md`
- **Workspace Instructions**: `.github/copilot-instructions.md`
- **Project Status**: `docs/TODO.md`
- **Domain Knowledge**: `docs/knowledge/*.md`
- **Test Code**: `e2e/`
