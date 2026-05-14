# 🎭 Playwright Agentic Testing Framework

[![Playwright Tests](https://github.com/MBaddam/Playwright-Agentic/actions/workflows/playwright.yml/badge.svg)](https://github.com/MBaddam/Playwright-Agentic/actions)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)
[![Playwright](https://img.shields.io/badge/Playwright-1.52-green.svg)](https://playwright.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **AI-Powered Test Automation** — A production-ready framework that leverages AI agents to plan, generate, execute, and self-heal Playwright tests for **Web** and **API** testing.

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                   🎭 Agent Orchestrator                      │
│              Plan → Generate → Heal Pipeline                 │
├──────────────┬──────────────┬──────────────┬─────────────────┤
│  🗺️ Planner  │ ⚡ Generator  │  🔧 Healer   │  🤖 AI Engine  │
│  Explores    │  Creates     │  Auto-fixes  │  OpenAI/Azure  │
│  app & plans │  test code   │  failures    │  GPT-4o        │
├──────────────┴──────────────┴──────────────┴─────────────────┤
│                    Core Framework Layer                       │
├────────────────────┬─────────────────────────────────────────┤
│  🌐 Web Testing    │  🔌 API Testing                        │
│  • Page Inspector  │  • REST Client                          │
│  • Self-Healing    │  • Schema Validator                     │
│  • Smart Locators  │  • Chainable Assertions                 │
│  • Visual Testing  │  • Performance Tracking                 │
├────────────────────┴─────────────────────────────────────────┤
│  📊 Reporting  │  🔄 CI/CD  │  📝 Logging  │  🏭 Data Factory│
└──────────────────────────────────────────────────────────────┘
```

## ✨ Key Features

### 🤖 AI-Powered Agents
| Agent | Purpose | Input | Output |
|-------|---------|-------|--------|
| **🗺️ Planner** | Explores app, discovers elements, creates test plans | URL + objective | Markdown specs in `specs/` |
| **⚡ Generator** | Transforms plans into executable Playwright tests | Spec files | Test files in `tests/` |
| **🔧 Healer** | Runs tests, diagnoses failures, auto-repairs code | Failing tests | Fixed + passing tests |

### 🌐 Web Testing
- **AI Page Inspector** — Automatically discovers interactive elements and recommends locator strategies
- **Self-Healing Locators** — 4-strategy healing: attribute fallback → text matching → proximity → AI-powered
- **Smart Locator Priority** — Role > Label > Placeholder > TestId > Text > CSS
- **Visual Regression** — Screenshot comparison with configurable thresholds
- **Accessibility Testing** — ARIA roles, keyboard navigation, focus management

### 🔌 API Testing
- **Fluent API Client** — Chainable HTTP methods with built-in timing
- **Schema Validation** — JSON Schema Draft-07 with format validation (AJV)
- **API Chains** — Multi-step API scenarios with variable extraction: `POST → extract ID → GET → assert`
- **Performance Assertions** — Response time thresholds per endpoint

### 🔄 CI/CD Ready
- **GitHub Actions** — Multi-browser matrix, artifact upload, report publishing
- **Nightly Runs** — Scheduled regression testing
- **Manual Triggers** — Run specific projects on-demand
- **Report Aggregation** — Merged HTML reports across browsers

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- npm 9+

### Installation

```bash
# Clone the repository
git clone https://github.com/MBaddam/Playwright-Agentic.git
cd Playwright-Agentic

# Install dependencies
npm install

# Install Playwright browsers
npx playwright install --with-deps

# Configure environment
cp .env.example .env
# Edit .env with your API keys
```

### Run Tests

```bash
# Run all tests
npm test

# Run web tests only (all browsers)
npm run test:web

# Run API tests only
npm run test:api

# Run with UI mode (interactive)
npm run test:ui

# Run with trace recording
npm run test:trace

# View HTML report
npm run report
```

### Use AI Agents

```bash
# 🗺️ Plan: Explore app and generate test plan
npm run agent:plan -- https://your-app.com "Test the checkout flow"

# ⚡ Generate: Create tests from a plan
npm run agent:generate -- specs/web/checkout.md

# 🔧 Heal: Auto-fix failing tests
npm run agent:heal

# 🎭 Full Pipeline: Plan → Generate → Heal
npm run agent:run -- https://your-app.com
```

---

## 📁 Project Structure

```
Playwright-Agentic/
├── .github/
│   ├── agents/                    # Agent definitions (Planner, Generator, Healer)
│   │   ├── planner.md
│   │   ├── generator.md
│   │   └── healer.md
│   └── workflows/
│       └── playwright.yml         # CI/CD pipeline
├── src/
│   ├── agents/                    # AI Agent implementations
│   │   ├── planner.agent.ts       # 🗺️ App exploration & test planning
│   │   ├── generator.agent.ts     # ⚡ Test code generation from plans
│   │   ├── healer.agent.ts        # 🔧 Auto-repair failing tests
│   │   └── orchestrator.ts        # 🎭 Pipeline coordinator
│   ├── core/                      # Framework core
│   │   ├── ai-engine.ts           # OpenAI/Azure AI integration
│   │   ├── browser-manager.ts     # Browser lifecycle management
│   │   ├── config.ts              # Environment configuration
│   │   └── logger.ts              # Structured logging (Winston)
│   ├── web/                       # Web testing modules
│   │   ├── page-inspector.ts      # AI-powered page analysis
│   │   ├── locator-strategies.ts  # Smart locator generation
│   │   ├── self-healing.ts        # Self-healing locator engine
│   │   └── visual-validator.ts    # Visual regression testing
│   ├── api/                       # API testing modules
│   │   ├── api-client.ts          # HTTP client + assertions
│   │   ├── schema-validator.ts    # JSON Schema validation
│   │   └── api-chain.ts           # Chainable API test builder
│   ├── cli/
│   │   └── agent-cli.ts           # CLI for agent commands
│   ├── reporting/
│   │   └── report-aggregator.ts   # Multi-format report generation
│   └── utils/
│       ├── data-factory.ts        # Test data generation
│       ├── retry.ts               # Smart retry with backoff
│       └── environment.ts         # Multi-environment config
├── specs/                         # Test plans (Markdown)
│   ├── web/
│   │   └── todomvc-operations.md
│   └── api/
│       └── rest-api-crud.md
├── tests/                         # Playwright test files
│   ├── fixtures/
│   │   └── agentic.fixture.ts     # Custom fixtures with self-healing
│   ├── web/
│   │   ├── seed.spec.ts           # Seed test for agents
│   │   ├── todo-app.spec.ts       # Core functionality tests
│   │   ├── self-healing.spec.ts   # Self-healing demonstrations
│   │   └── accessibility.spec.ts  # Accessibility tests
│   └── api/
│       ├── seed.api.spec.ts       # API seed test
│       ├── users-crud.spec.ts     # Users CRUD operations
│       └── posts-crud.spec.ts     # Posts CRUD + chaining
├── playwright.config.ts           # Multi-project configuration
├── package.json
├── tsconfig.json
├── .env.example
└── .gitignore
```

---

## 🔧 Self-Healing in Action

The framework uses a **4-layer healing strategy** when locators break:

```
┌─────────────────────────────────────────────────────────┐
│  Locator Fails → Self-Healing Engine Activates          │
├─────────────────────────────────────────────────────────┤
│  Layer 1: Attribute Fallback                            │
│    Try ID, data-testid, name variations                 │
│    Confidence: 80%                                      │
├─────────────────────────────────────────────────────────┤
│  Layer 2: Text Matching                                 │
│    Find element by visible text content                 │
│    Confidence: 75%                                      │
├─────────────────────────────────────────────────────────┤
│  Layer 3: DOM Proximity                                 │
│    Search within parent/sibling context                 │
│    Confidence: 70%                                      │
├─────────────────────────────────────────────────────────┤
│  Layer 4: AI-Powered Healing                            │
│    Send page HTML to LLM for intelligent matching       │
│    Confidence: Variable (validated before use)          │
└─────────────────────────────────────────────────────────┘
```

---

## 🔌 API Chain Example

```typescript
import { apiChain } from '../../src/api/api-chain';

test('Full CRUD lifecycle', async ({ request }) => {
  await apiChain(request)
    .post('/posts', { title: 'New Post', body: 'Content', userId: 1 })
    .assertStatus(201)
    .extractField('id', 'postId')
    .get('/posts/${postId}')
    .assertStatus(200)
    .assertField('title', 'New Post')
    .put('/posts/${postId}', { title: 'Updated', body: 'New Content', userId: 1 })
    .assertStatus(200)
    .delete('/posts/${postId}')
    .assertStatus(200)
    .execute();
});
```

---

## ⚙️ Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `AI_PROVIDER` | AI provider (`openai` or `azure-openai`) | `openai` |
| `OPENAI_API_KEY` | OpenAI API key | — |
| `OPENAI_MODEL` | AI model to use | `gpt-4o` |
| `BASE_URL` | Web app URL | `https://demo.playwright.dev/todomvc` |
| `API_BASE_URL` | API base URL | `https://jsonplaceholder.typicode.com` |
| `ENABLE_SELF_HEALING` | Enable self-healing locators | `true` |
| `MAX_HEAL_RETRIES` | Max healing attempts per test | `3` |
| `LOG_LEVEL` | Logging level | `info` |

### Multi-Project Setup

The framework runs tests across **6 projects**:

| Project | Type | Browser/Engine |
|---------|------|---------------|
| `web-chromium` | Web | Chromium |
| `web-firefox` | Web | Firefox |
| `web-webkit` | Web | WebKit/Safari |
| `web-mobile-chrome` | Web (Mobile) | Pixel 5 emulation |
| `web-mobile-safari` | Web (Mobile) | iPhone 13 emulation |
| `api` | API | N/A (HTTP only) |

---

## 📊 Reporting

After test execution:

```bash
# View interactive HTML report
npm run report

# Generate aggregated report
npm run report:generate
```

Reports include:
- Test results per project/browser
- Self-healing statistics (attempts, success rate, strategies used)
- Response time metrics for API tests
- Screenshots and traces for failures
- Trend analysis across runs

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

---

## 📜 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

<p align="center">
  Built with 🎭 <a href="https://playwright.dev">Playwright</a> + 🤖 AI Agents
</p>
