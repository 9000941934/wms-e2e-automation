# WMS E2E Automation

End-to-end automation suite for Warehouse Management System (WMS) workflows, including order creation tooling and Playwright E2E tests.

## 🏗️ Architecture

```
wms-e2e-automation/
├── order-integration/   # Java CLI tool — posts orders to Oracle DB + TIBCO EMS
│   ├── pom.xml
│   ├── src/main/java/
│   ├── lib/             # tibjms.jar dependency
│   ├── certs/           # SSL/TLS certificates for EMS
│   └── generated/       # XML output files per order
├── e2e/                 # Playwright E2E test suite
│   ├── tests/           # Test spec files
│   ├── pages/           # Page Object Models
│   ├── fixtures/        # Test fixtures
│   ├── assertions/      # Custom assertion modules
│   ├── config/          # Environment/test configuration
│   └── utils/           # Shared helper utilities
├── docs/                # Project documentation
│   ├── knowledge/       # WMS domain knowledge base
│   └── TODO.md          # Incremental delivery tracker
└── .github/             # GitHub Copilot agents & instructions
    ├── agents/          # Custom agent definitions
    ├── copilot-instructions.md
    └── AGENTS.md
```

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+ (for Playwright tests)
- **Java** 11+ (for order integration tool)
- **Maven** 3.6+ (for building Java tool)
- **Git** (for version control)

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd wms-e2e-automation

# Install Playwright dependencies
cd e2e
npm install
npx playwright install

# Build Java order integration tool
cd ../order-integration
mvn clean package
```

### Running Tests

```bash
cd e2e

# Run all tests
npx playwright test

# Run specific test file
npx playwright test tests/wms/waving.spec.ts

# Run in headed mode
npx playwright test --headed

# Run in debug mode
npx playwright test --debug

# Open test report
npx playwright show-report
```

### Order Integration (Java CLI)

```bash
cd order-integration

# Post orders to specific environment
java -jar target/order-integration-*.jar -e INT.json

# Use custom CSV file
java -jar target/order-integration-*.jar -e APP02.json custom-orders.csv
```

## 🌍 Environments

Available environment configurations (JSON files in `order-integration/`):

| Environment | File | Description |
|-------------|------|-------------|
| INT | INT.json | Integration environment |
| UAT | UAT.json | User Acceptance Testing |
| APP02-10 | APP02.json, APP04.json, etc. | Application environments |
| OCI variants | App02_OCI.json, UAT_OCI.json | Oracle Cloud Infrastructure |
| STRESS | STRESS.json, STROCI.json | Performance testing |

## 📦 Order Types

| Type | Shipment Prefix | Template | Description |
|------|----------------|----------|-------------|
| CO   | F              | CO.xml   | Customer Order |
| HAF  | FH             | HAF.xml  | Home After Fulfillment |
| CDP  | FD             | CDP.xml  | Customer Direct Pickup |
| TRU  | FO             | TRU.xml  | Transfer Unit |

## 📋 Project Status

See [docs/TODO.md](docs/TODO.md) for the full incremental delivery tracker.

**Current Status:**
- ✅ Inc 1–6: Complete (core engine, web UI, DB, EMS, E2E suite)
- 🚧 Inc 7: WMS Waving module automation — in progress (13 units)
- 📅 Inc 8–11: Picking, Packing, Shipping, Full pipeline — planned

## 🤖 GitHub Copilot Agent System

This project uses specialized GitHub Copilot agents for WMS automation development. See [.github/AGENTS.md](.github/AGENTS.md) for the complete agent system documentation.

### Available Agents

| Agent | Purpose | Invocation |
|-------|---------|------------|
| **Lead Agent** | Feature orchestration, TODO.md management | `@lead-agent` |
| **WMS Test Planner** | Create structured test plans | `@wms-test-planner` |
| **WMS Researcher** | Look up domain knowledge | `@wms-researcher` |
| **WMS Domain Researcher** | Extract authoritative WMS behavior | `@wms-domain-researcher` |
| **WMS Coder** | Implement units (page objects, fixtures) | `@wms-coder` |
| **WMS Tester** | Write and execute tests | `@wms-tester` |
| **WMS Bug Diagnostician** | Diagnose bugs before fixes | `@wms-bug-diagnostician` |
| **UI Code Analyzer** | Analyze frontend/UI code | `@ui-code-analyzer` |

### Quick Agent Examples

```bash
# Start new feature
@wms-test-planner Plan tests for picking module
@wms-domain-researcher Get picking knowledge
@lead-agent Start implementing picking automation

# Debug failing test
@wms-tester Run tests/wms/picking.spec.ts
@wms-bug-diagnostician Diagnose [attach bug report]

# Analyze UI component
@ui-code-analyzer /audit pages/picking-station.page.ts
```

## 📚 Documentation

- **[AGENTS.md](.github/AGENTS.md)** — Agent system reference
- **[copilot-instructions.md](.github/copilot-instructions.md)** — Workspace instructions
- **[docs/knowledge/](docs/knowledge/)** — WMS domain knowledge base
- **[docs/TODO.md](docs/TODO.md)** — Project delivery tracker
- **[e2e/README.md](e2e/README.md)** — Playwright test suite docs

## 🧪 Testing Conventions

### Page Object Model (POM)
- One page object per WMS module
- Locators as properties (not inline)
- Actions only (no assertions in page objects)
- Assertions live in spec files

### Locator Strategy (Priority)
1. `getByRole()` — semantic, accessible
2. `getByLabel()`, `getByText()` — stable content
3. `getByTestId()` — when no semantic option exists
4. `page.locator()` — last resort

### TypeScript Standards
- Strict mode always enabled
- No `any` types allowed
- Constants in dedicated files (no magic strings)
- Proper typing for all fixtures and page objects

### Test Organization
- Serial execution for WMS tests (modules have side effects)
- 120s timeout for WMS operations
- Environment-specific test organization
- Clean state per test via fixtures

## 🔍 Domain Knowledge Protocol

**Before writing any WMS automation code:**

1. Consult WMS Researcher or Domain Researcher agent
2. Read `docs/knowledge/<module>.md`
3. Verify assertion strategy exists
4. Check for order type variants
5. Flag gaps before proceeding

**Never guess WMS behavior.** If it's not in `docs/knowledge/`, it's a knowledge gap.

## 🐛 Bug Fix Workflow

```
1. @wms-tester Run [spec] → fails
2. @wms-tester Generate bug report
3. @wms-bug-diagnostician Diagnose [bug]
4. @lead-agent Create fix unit in TODO.md
5. @wms-coder Implement fix
6. @wms-tester Validate fix
```

## 🤝 Contributing

1. **Before implementing**: Consult relevant agents for planning and domain knowledge
2. **Follow conventions**: Use POM patterns, TypeScript strict mode, proper locators
3. **Update docs**: Keep `docs/TODO.md` and `docs/knowledge/` current
4. **Write tests**: All features must have E2E test coverage
5. **No assumptions**: Flag knowledge gaps, never guess WMS behavior

## 📝 License

Internal Macy's project — not for external distribution.

## 🆘 Support

For questions or issues:
1. Check [docs/knowledge/](docs/knowledge/) for domain-specific guidance
2. Review [.github/AGENTS.md](.github/AGENTS.md) for agent capabilities
3. Consult `@wms-researcher` for WMS behavior questions
4. Check [docs/TODO.md](docs/TODO.md) for current project status
