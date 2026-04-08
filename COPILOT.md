# COPILOT.md — GitHub Copilot Integration Guide

This document explains how GitHub Copilot agents are configured and used in the WMS E2E Automation project.

## Agent System Overview

This project uses a structured agent orchestration system where specialized agents handle different aspects of WMS Playwright automation development.

### Agent Flow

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

## Agent Definitions

All agent definitions are located in `.github/agents/` as `.agent.md` files.

### Planning & Research

#### WMS Test Planner
- **File**: `.github/agents/wms-test-planner.agent.md`
- **Purpose**: Creates structured test plans from flow descriptions before implementation
- **When to use**: Before implementing any new test flow or module
- **Invocation**: `@wms-test-planner Plan tests for [module/flow]`
- **Output**: Test plan with step sequences, data handoffs, assertion strategies

#### WMS Researcher
- **File**: `.github/agents/wms-researcher.agent.md`
- **Purpose**: Looks up domain knowledge from docs/knowledge/
- **When to use**: Need module behavior, assertions, prerequisites
- **Invocation**: `@wms-researcher What does [module] do?`
- **Output**: Structured domain knowledge from knowledge base

#### WMS Domain Researcher
- **File**: `.github/agents/wms-domain-researcher.agent.md`
- **Purpose**: Extracts authoritative WMS behavior for module implementation
- **When to use**: Starting new module implementation, defining assertion strategies
- **Invocation**: `@wms-domain-researcher Get [module] knowledge`
- **Output**: Complete module documentation (UI flow, assertions, variants, handoffs)

### Orchestration

#### Lead Agent
- **File**: `.github/agents/lead-agent.agent.md`
- **Purpose**: Orchestrates feature development, manages TODO.md
- **When to use**: Breaking features into units, managing work, tracking progress
- **Invocation**: `@lead-agent Start implementing [feature]`
- **Owns**: `docs/TODO.md` (single source of truth for project state)

### Implementation

#### WMS Coder
- **File**: `.github/agents/wms-coder.agent.md`
- **Purpose**: Implements specific units (page objects, fixtures, specs)
- **When to use**: Building well-defined units from Lead agent
- **Invocation**: `@wms-coder Build [unit-name]`
- **Reports to**: Lead Agent

### Quality Assurance

#### WMS Tester
- **File**: `.github/agents/wms-tester.agent.md`
- **Purpose**: Writes and executes Playwright tests, generates bug reports
- **When to use**: Writing or executing tests
- **Invocation**: `@wms-tester Write tests for [module]` or `@wms-tester Run [spec]`
- **Has Approval Gate**: Yes (proposes before writing code)

#### WMS Bug Diagnostician
- **File**: `.github/agents/wms-bug-diagnostician.agent.md`
- **Purpose**: Performs cold diagnosis of bugs before fixes
- **When to use**: Bug reported, need root cause analysis
- **Invocation**: `@wms-bug-diagnostician Diagnose [bug-report]`
- **Output**: Root cause analysis and prescription for fix

### Analysis

#### UI Code Analyzer
- **File**: `.github/agents/ui-code-analyzer.agent.md`
- **Purpose**: Analyzes frontend/UI code with walkthroughs, breakdowns, audits
- **When to use**: Understanding or reviewing UI components
- **Invocation**: `@ui-code-analyzer /walkthrough [file]`
- **Modes**: `/walkthrough`, `/breakdown`, `/improve`, `/requirements`, `/audit`
- **Has Approval Gate**: Yes (proposes before modifying code)

## Workspace Instructions

Workspace-level instructions are in `.github/copilot-instructions.md`. This file is automatically loaded by GitHub Copilot for all conversations in this workspace.

### Key Instructions Include:

- Agent orchestration model
- When to use each agent
- Project conventions (POM, locator strategy, TypeScript standards)
- Domain knowledge protocol
- Approval gate rules
- Memory and state management

## Configuration Files

### `.github/copilot-instructions.md`
Workspace-level instructions loaded automatically. Contains:
- Agent orchestration overview
- Project conventions
- When to use each agent
- Workflow examples

### `.github/AGENTS.md`
Quick reference documentation. Contains:
- Agent hierarchy visualization
- Agent categories and responsibilities
- Typical workflows
- Agent communication protocol
- Quick start commands

### `.github/agents/*.agent.md`
Individual agent definition files. Each contains:
- Description (for agent picker discovery)
- Tools available to agent
- Responsibilities and constraints
- Behavioral rules
- Output formats

## Tool Configuration

Agents use tool aliases for common operations:

| Tool Alias | Purpose |
|------------|---------|
| `read` | Read file contents |
| `edit` | Edit/modify files |
| `search` | Search files or text |
| `execute` | Run shell commands |
| `agent` | Invoke other agents as subagents |
| `todo` | Manage task lists |
| `web` | Fetch URLs and web search |

Agents are configured with minimal tool sets based on their responsibilities to maintain focus.

## Key Files and Their Owners

| File/Directory | Owner | Purpose |
|----------------|-------|---------|
| `docs/TODO.md` | Lead Agent | Single source of truth for project state |
| `docs/knowledge/` | All Agents (read-only) | WMS domain knowledge base |
| `.github/agents/` | User/Team | Agent definitions |
| `.github/copilot-instructions.md` | User/Team | Workspace instructions |
| `e2e/tests/` | WMS Coder/Tester | Test implementation |
| `e2e/pages/` | WMS Coder | Page Object Models |

## Approval Gates

Some agents have mandatory approval gates to prevent unintended code changes:

### WMS Tester
- Always proposes test code as numbered list before writing
- Waits for user approval: "all", "1,3,5", or "skip"
- Only writes approved items

### UI Code Analyzer
- Always proposes improvements as numbered list
- Waits for user approval before applying changes
- Shows diff summary after applying

## Best Practices

### 1. Always Consult Domain Knowledge First
```bash
@wms-researcher What does waving module do?
# OR
@wms-domain-researcher Get waving module knowledge
```

### 2. Plan Before Implementing
```bash
@wms-test-planner Plan tests for picking flow
# Then:
@lead-agent Start implementing picking automation
```

### 3. Let Lead Agent Orchestrate
```bash
# Don't manually break down work
# Instead:
@lead-agent Start implementing [feature-from-test-plan]
```

### 4. Diagnose Before Fixing
```bash
# When test fails:
@wms-tester Generate bug report for [failing-test]
@wms-bug-diagnostician Diagnose [attach-bug-report]
# Then Lead creates fix unit and delegates to Coder
```

### 5. Never Edit TODO.md Directly
The Lead Agent owns `docs/TODO.md`. Never manually edit it — always work through the Lead Agent.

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
3. Approve specific improvements: "1,3,5"
4. Agent applies only approved changes
```

## Troubleshooting

### Agent Not Found
- Ensure `.github/agents/*.agent.md` files exist
- Check frontmatter has required field: `description`
- Restart VS Code or reload window

### Agent Not Behaving As Expected
- Review agent definition in `.github/agents/[agent-name].agent.md`
- Check `description` field contains relevant keywords
- Update agent definition and reload window

### Approval Gate Not Working
- Check agent has approval gate documented in constraints
- Ensure you're providing explicit approval: "all", "1,3", "skip"
- Ambiguous responses like "ok" or "looks good" may trigger re-confirmation

## Customizing Agents

To modify an agent's behavior:

1. Edit `.github/agents/[agent-name].agent.md`
2. Update `description` (affects discoverability)
3. Modify `tools` array (constrains capabilities)
4. Update behavioral rules and constraints
5. Save file and reload VS Code window

Example:
```yaml
---
description: "Use when [trigger scenario]. [Agent capabilities]."
name: "Agent Name"
tools: [read, edit, search]
argument-hint: "What to provide when invoking"
---
```

## Migration from Claude

This project was previously configured for Claude. Key changes:

- Moved from `.claude/agents/` to `.github/agents/`
- Converted `.md` to `.agent.md` format
- Simplified frontmatter (removed Claude-specific fields)
- Updated workspace instructions
- Removed Claude memory system references

All agent logic and workflows remain the same — only the configuration format changed.

## Further Reading

- [README.md](README.md) — Project overview and quick start
- [.github/AGENTS.md](.github/AGENTS.md) — Agent directory and quick reference
- [docs/TODO.md](docs/TODO.md) — Current project status
- [docs/knowledge/](docs/knowledge/) — WMS domain knowledge base
