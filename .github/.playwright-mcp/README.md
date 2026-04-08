# Playwright MCP Integration

This folder contains documentation for Playwright Model Context Protocol (MCP) integration with WMS automation agents.

## What's Here

- **[MCP_INTEGRATION_GUIDE.md](MCP_INTEGRATION_GUIDE.md)** — Complete reference guide for using Playwright MCP tools across all WMS agents

## Quick Overview

MCP provides **real-time browser automation tools** that agents can use for:
- 🔍 **Exploration** — Discover locators and UI structure before writing tests
- 🐛 **Debugging** — Reproduce failures interactively with visual evidence
- 📸 **Documentation** — Capture screenshots and DOM snapshots for knowledge base
- ✅ **Validation** — Test selectors and interactions before codifying

## How Agents Use MCP

| Agent | Primary MCP Use |
|-------|-----------------|
| WMS Tester | Locator discovery for new modules |
| WMS Bug Diagnostician | Interactive failure reproduction |
| WMS Researcher | UI flow documentation with screenshots |
| WMS Coder | Selector validation before implementation |
| WMS Test Planner | Visual flow mapping |
| UI Code Analyzer | Accessibility & visual validation |

## Configuration

MCP server is configured in `.vscode/mcp.json`:

```json
{
  "servers": {
    "playwright": {
      "command": "npx",
      "args": ["@playwright/mcp"]
    }
  }
}
```

## Available Tools

All Playwright MCP tools follow the pattern `mcp_playwright_browser_*`:

### Navigation & Inspection
- `navigate` - Go to URL
- `snapshot` - Get DOM structure
- `take_screenshot` - Capture visual state
- `console_messages` - Read console logs

### Interaction
- `click` - Click elements
- `fill_form` - Fill inputs
- `type` - Type text
- `press_key` - Keyboard events
- `select_option` - Dropdowns

### Advanced
- `evaluate` - Run JavaScript
- `wait_for` - Wait conditions
- `hover` - Hover elements
- `drag` - Drag & drop

## Tool Discovery

Before using MCP tools, agents must load them:

```javascript
tool_search_tool_regex("mcp_playwright")
```

This loads all Playwright MCP tools into the agent's context.

## Best Practices

### ✅ Use MCP For:
- Exploring new/unknown UI structures
- Debugging unclear test failures
- Documenting flows with visual evidence
- Validating selectors before writing code

### ❌ Don't Use MCP For:
- Writing CI/CD test automation (use `.spec.ts` files)
- Simple code reviews
- Operating on well-documented modules with stable tests

## Workflow Pattern

```
MCP Exploration → Visual Validation → Code Generation → CI/CD Execution
```

**MCP is for discovery and debugging. Test files are for production automation.**

## Examples

### Tester: Discover Locators
```
1. mcp_playwright_browser_navigate → Module screen
2. mcp_playwright_browser_snapshot → Extract semantic selectors
3. Write page object with discovered getByRole() locators
```

### Bug Diagnostician: Debug Failure
```
1. mcp_playwright_browser_navigate → Failing scenario
2. mcp_playwright_browser_click → Reproduce issue
3. mcp_playwright_browser_take_screenshot → Capture failure
4. mcp_playwright_browser_console_messages → Check errors
5. Diagnose with visual proof
```

### Researcher: Document Flow
```
1. mcp_playwright_browser_navigate → Step 1
2. mcp_playwright_browser_take_screenshot → Visual
3. mcp_playwright_browser_snapshot → Extract labels
4. Repeat for all steps
5. Write docs/knowledge/ with visuals
```

## Getting Started

1. **Read the full guide:** [MCP_INTEGRATION_GUIDE.md](MCP_INTEGRATION_GUIDE.md)
2. **Understand agent-specific usage** for your role
3. **Follow the workflow pattern:** Explore → Validate → Codify
4. **Load tools before use:** `tool_search_tool_regex("mcp_playwright")`

## Support

For questions or issues with MCP integration:
1. Review the integration guide
2. Check tool availability with `tool_search_tool_regex`
3. Verify `.vscode/mcp.json` configuration
4. Consult agent-specific sections in the guide

---

**Remember:** MCP enhances agents for exploration and debugging. Production test automation still lives in `.spec.ts` files for CI/CD execution.
