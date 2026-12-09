# Contributing to Agent Factory

Thanks for your interest. Agent Factory is specified first: every behaviour is a Gherkin scenario, played against the
real stack. A change is done when its scenario passes.

## 1. Run it

Requirements: Docker with the Compose plugin, and Node.js.

```bash
git clone https://github.com/la-fabrique/agent-factory.git
cd agent-factory
echo "127.0.0.1 keycloak.memeo.local" | sudo tee -a /etc/hosts   # the demo sign-in
npm run stack:up:dev-llm-proxy   # mocked LLM, no key; console on http://localhost:8081
```

The first run builds the stack from source and takes a few minutes. Every command is in the
[developer guide](docs/development.md).

## 2. Read before you write

- [`design/vision.md`](design/vision.md): what the product does for people, and what it will not do.
- [`design/epics/`](design/epics/): the scenarios, one folder per epic. [`design/status.md`](design/status.md) shows where each one stands.
- [`design/architecture/`](design/architecture/README.md): the C4 model and the architecture decisions, with the
  options we turned down and the risks we accepted.

## 3. Pick something

- **A bug:** open an issue with the steps, or the failing scenario.
- **A new behaviour:** propose it as a scenario in a [discussion](https://github.com/la-fabrique/agent-factory/discussions)
  before writing code. A need outside the vision is discussed there first.
- **A first contribution:** look for the [`good first issue`](https://github.com/la-fabrique/agent-factory/labels/good%20first%20issue) label.

## 4. Before you open a pull request

```bash
npm run check                       # types, lint, architecture rules
npm run stack:verify -- <epic>      # the scenarios of the epic you touched
```

- Everything is in English: code, comments, commits, docs.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org/).
- A comment says *why*, never *what* the code already shows.
- CI plays every scenario, browser proofs included.

The stack is TypeScript for the services and Go for the agent registry. Contributions are under the
[Apache-2.0 license](LICENSE).
