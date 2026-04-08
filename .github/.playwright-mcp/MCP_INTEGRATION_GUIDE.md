# Playwright MCP Integration Guide

This guide documents how WMS automation agents leverage Playwright Model Context Protocol (MCP) tools for enhanced testing, debugging, and exploration.

## What is Playwright MCP?

The `@playwright/mcp` server provides **real-time browser automation tools** that agents can use to:
- Navigate and interact with live WMS applications
- Capture DOM snapshots and screenshots
- Inspect elements and extract locators
- Debug test failures interactively
- Document UI flows with visual evidence

**Key Difference from Test Code:**
- **Test files** → Static automation scripts for CI/CD
- **MCP tools** → Interactive browser control for exploration and debugging

## Available MCP Tools

### Navigation & Inspection
- `mcp_playwright_browser_navigate` - Go to URL
- `mcp_playwright_browser_snapshot` - Get current DOM structure
- `mcp_playwright_browser_take_screenshot` - Capture visual state
- `mcp_playwright_browser_console_messages` - Read browser console

### Interaction
- `mcp_playwright_browser_click` - Click elements
- `mcp_playwright_browser_fill_form` - Fill input fields
- `mcp_playwright_browser_type` - Type text
- `mcp_playwright_browser_press_key` - Keyboard events
- `mcp_playwright_browser_select_option` - Dropdown selection

### Advanced
- `mcp_playwright_browser_evaluate` - Execute JavaScript
- `mcp_playwright_browser_wait_for` - Wait for conditions
- `mcp_playwright_browser_hover` - Hover over elements
- `mcp_playwright_browser_drag` - Drag and drop
- `mcp_playwright_browser_file_upload` - Upload files

### Session Management
- `mcp_playwright_browser_tabs` - Manage browser tabs
- `mcp_playwright_browser_navigate_back` - Navigate history
- `mcp_playwright_browser_close` - Close browser
- `mcp_playwright_browser_resize` - Change viewport

## Agent-Specific MCP Usage

### 🧪 WMS Tester

**Use MCP for Pre-Implementation Exploration:**

```markdown
1. Navigate to module under test
2. Take snapshot to discover locators
3. Experiment with interactions
4. Then write stable test code
```

**Example Workflow:**
```
User: "Write tests for Atlas Manifest Package"

Agent:
1. mcp_playwright_browser_navigate → Atlas URL
2. mcp_playwright_browser_snapshot → inspect form fields
3. Identify stable selectors (name="packageNbr", role="button")
4. Write test code with discovered locators
```

**When to Use:**
- ✅ New module (no existing page object)
- ✅ Flaky locator debugging
- ✅ Complex UI interactions
- ❌ When stable page object already exists

---

### 🔍 WMS Bug Diagnostician

**Use MCP for Interactive Debugging:**

```markdown
1. Reproduce failure scenario in browser
2. Take screenshots at failure point
3. Evaluate JS to inspect state
4. Extract error details from console
5. Diagnose with real-time evidence
```

**Example Workflow:**
```
User: "Diagnose why waving spec fails at line 42"

Agent:
1. mcp_playwright_browser_navigate → Waving screen
2. mcp_playwright_browser_fill_form → enter order data
3. mcp_playwright_browser_click → wave button
4. mcp_playwright_browser_console_messages → check for JS errors
5. mcp_playwright_browser_take_screenshot → capture failure state
6. Provide diagnosis with visual proof
```

**When to Use:**
- ✅ Test fails with unclear error
- ✅ Intermittent/timing issues
- ✅ Need visual evidence for bug report
- ❌ When stack trace is sufficient

---

### 📚 WMS Researcher

**Use MCP for UI Flow Documentation:**

```markdown
1. Navigate through module manually
2. Screenshot each step
3. Extract button/field labels from DOM
4. Update docs/knowledge/ with findings
```

**Example Workflow:**
```
User: "Document the picking module flow"

Agent:
1. mcp_playwright_browser_navigate → Picking screen
2. mcp_playwright_browser_snapshot → extract field names
3. mcp_playwright_browser_take_screenshot → step 1 visual
4. mcp_playwright_browser_click → next button
5. Repeat for all steps
6. Write structured docs/knowledge/picking.md with visuals
```

**When to Use:**
- ✅ New module (no docs/knowledge/ entry)
- ✅ UI redesign (docs need update)
- ✅ Complex multi-step flows
- ❌ Well-documented module

---

### 🛠️ WMS Coder

**Use MCP for Locator Discovery:**

```markdown
1. Navigate to page being implemented
2. Snapshot to discover semantic selectors
3. Test interactions before codifying
4. Write page object with validated locators
```

**Example Workflow:**
```
Lead: "Build PackingPage page object"

Agent:
1. mcp_playwright_browser_navigate → Packing screen
2. mcp_playwright_browser_snapshot → find role="button" name="Pack"
3. mcp_playwright_browser_click → test button works
4. Write PackingPage with validated getByRole("button", {name: "Pack"})
```

**When to Use:**
- ✅ Building brand new page object
- ✅ Unsure of best locator strategy
- ✅ Complex UI with dynamic elements
- ❌ Implementing from clear spec with known selectors

---

### 🎯 WMS Test Planner

**Use MCP for Flow Analysis:**

```markdown
1. Navigate through test scenario
2. Screenshot each decision point
3. Identify data dependencies
4. Plan test steps with visual map
```

**Example Workflow:**
```
User: "Plan tests for full order pipeline"

Agent:
1. mcp_playwright_browser_navigate → Order creation
2. Screenshot + note order ID handoff
3. Navigate → Waving
4. Screenshot + note wave status assertion
5. Continue through Picking → Packing → Shipping
6. Create test plan with visual flow diagram
```

**When to Use:**
- ✅ Complex multi-module flows
- ✅ New feature with unclear steps
- ✅ Need visual flow documentation
- ❌ Simple single-module test

---

### 🎨 UI Code Analyzer

**Use MCP for Visual Validation:**

```markdown
1. Render component in browser
2. Screenshot different states
3. Compare actual vs. expected
4. Validate accessibility
```

**Example Workflow:**
```
User: "/audit picking-button.component.ts"

Agent:
1. mcp_playwright_browser_navigate → page with component
2. mcp_playwright_browser_take_screenshot → default state
3. mcp_playwright_browser_hover → hover state
4. mcp_playwright_browser_evaluate → check ARIA attributes
5. Report accessibility issues with screenshots
```

**When to Use:**
- ✅ Visual regression concerns
- ✅ Accessibility audit
- ✅ Component state validation
- ❌ Pure code review (no visual checks needed)

---

### 🎬 Lead Agent

**MCP is NOT used by Lead Agent**

Lead delegates to specialized agents who use MCP. Lead focuses on:
- Task decomposition
- Progress tracking (docs/TODO.md)
- Delegation to Coder/Tester/Researcher

---

### 🔐 Credentials Manager

**MCP is NOT used by Credentials Manager**

Credentials Manager operates on:
- `.env` files
- JSON configs
- Base64 encoding/decoding

No browser interaction needed.

---

## Best Practices

### ✅ DO Use MCP When:
- Exploring new/undocumented UI
- Debugging flaky or unclear failures
- Discovering stable locators
- Generating visual documentation
- Testing complex interactions before codifying

### ❌ DON'T Use MCP When:
- Writing tests for CI/CD (use `.spec.ts` files)
- Page object already exists with stable locators
- Clear error messages already point to issue
- Simple read-only operations (use semantic_search)

### 🎯 MCP Workflow Pattern

```
1. Exploration Phase (MCP)
   ↓
2. Validation (MCP screenshots/console)
   ↓
3. Codification (Write .spec.ts or page object)
   ↓
4. Execution (npx playwright test)
```

**MCP complements test code, doesn't replace it.**

---

## Authentication for MCP Sessions

When using MCP to interact with WMS apps:

```typescript
// Option 1: Use cookie seeding (from cookieSeeding.ts)
mcp_playwright_browser_evaluate({
  script: "document.cookie = 'auth=...'"
});

// Option 2: Navigate to login page first
mcp_playwright_browser_navigate({ url: wmsLoginUrl });
mcp_playwright_browser_fill_form({ username, password });
mcp_playwright_browser_click({ selector: "button[type='submit']" });
```

Reference `.env` files for credentials (same as test fixtures).

---

## Reporting MCP-Enhanced Outputs

When using MCP, always include:

### For Bug Reports:
```
## MCP Evidence
- Screenshot: [attach]
- Console errors: [paste]
- DOM snapshot: [key elements]
```

### For Documentation:
```
## Visual Flow
1. Step 1: [screenshot] - User enters order ID
2. Step 2: [screenshot] - System validates order
...
```

### For Diagnoses:
```
## Interactive Debugging
Reproduced via MCP:
1. Navigated to [URL]
2. Filled [field] with [value]
3. Clicked [button]
4. Error observed: [screenshot + console]
Root cause: [precise reason]
```

---

## Troubleshooting

### MCP Tool Not Found
```
Error: mcp_playwright_browser_navigate not available
```
**Solution:** Search for tool first:
```
tool_search_tool_regex("mcp_playwright")
```

### Browser Session Lost
```
Error: No active browser session
```
**Solution:** Navigate first to initialize:
```
mcp_playwright_browser_navigate({ url: "..." })
```

### Timeout on MCP Call
```
Error: Timeout waiting for element
```
**Solution:** Use explicit waits:
```
mcp_playwright_browser_wait_for({
  selector: "...",
  state: "visible",
  timeout: 30000
})
```

---

## Examples by Agent

### WMS Tester Example
```
Task: Write test for Atlas Manifest Package

Step 1 (MCP Exploration):
- Navigate to Atlas → Manifest Package
- Snapshot DOM → find input[name="packageNbr"]
- Test interaction → confirm button enables

Step 2 (Code Generation):
- Write atlas-manifest-package.page.ts with discovered locators
- Write atlas-manifest-package.spec.ts
- Propose to user (approval gate)

Step 3 (Execution):
- Run: npx playwright test atlas-manifest-package.spec.ts
- Report results
```

### WMS Bug Diagnostician Example
```
Bug: "Waving test fails at expect(status).toBe('WAVED')"

Step 1 (MCP Reproduction):
- Navigate to Waving page
- Fill order form with test data
- Click "Wave" button
- Screenshot result page
- Check console for errors

Step 2 (Diagnosis):
- Status shows "PENDING" not "WAVED"
- Console: "Error: Wave job not started"
- Root cause: Test didn't wait for async wave job

Step 3 (Prescription):
- Add wave status poller before assertion
- Use db-query-helpers to wait for status=90
```

---

## Conclusion

MCP tools **enhance agent capabilities** without replacing core test infrastructure. Use MCP for exploration, debugging, and documentation — then codify stable automation in `.spec.ts` files for CI/CD.

**MCP = Interactive debugging + Exploration**  
**Test Files = Production automation**

Both work together for robust WMS test coverage.
