# Architecture of @kabeleced/dom

## 1. Purpose

A small TypeScript library that wraps DOM element lookup in objects. A selector (id or XPath) is passed to the constructor, and the DOM is passed in when the element is requested. Results are always arrays, so callers never get `null`.

- Package: `@kabeleced/dom` 1.1.0 on npm, MIT license
- Runtime dependencies: none
- Output: CommonJS, ES2015 (`es6`), with type declarations

## 2. Structure

```
src/            interfaces (I*.ts), implementations, index.ts (public API)
test/           Mocha/Chai tests with jsdom, each suite in .js and .ts
dist/           build output, the only content of the published package
                (besides package.json, README, LICENSE)
tsconfig.json   compiler settings
eslint.config.js ESLint + Prettier rules
.github/        CI workflow (GitHub Actions, build and test)
```

## 3. Design

```mermaid
classDiagram
    class IElement~T~ { <<interface>> element(document) T[] }
    class IElements~T~ { <<interface>> elements(document) T[] }
    class IElementById~T~ { <<interface>> id() string }
    class IElementByXPath~T~ { <<interface>> xPath() string }
    class IElementsByXPath~T~ { <<interface>> xPath() string }
    IElement <|-- IElementById
    IElement <|-- IElementByXPath
    IElements <|-- IElementsByXPath
    IElementById <|.. ElementById
    IElementByXPath <|.. ElementByXPath
    IElementsByXPath <|.. ElementsByXPath
```

| Class | DOM API | Result |
|---|---|---|
| `ElementById` | `getElementById` | 0 or 1 element |
| `ElementByXPath` | `evaluate`, first ordered node | 0 or 1 element |
| `ElementsByXPath` | `evaluate`, ordered snapshot | 0 to n elements |

Behavior to be aware of:

- **Caching:** the first non-empty result is kept for the lifetime of the object. A later call with a different or changed `document` returns the old elements.
- **Shared array:** callers receive the internal cache array and can modify it.
- **Type safety:** the generic type is a cast only; nothing is checked at runtime.
- **Globals:** the XPath classes need a global `XPathResult` (tests use `jsdom-global`).

## 4. Build and test today

| Script | Action |
|---|---|
| `lint` | `tsc --noEmit`, then ESLint (`lint:fix` applies fixes) |
| `build` | lint, delete `dist`, compile |
| `test` | build, then Mocha |
| `preversion` / `postversion` | test / push commits and tags |

Publishing has no script or CI step.

### Current state
With the committed `package-lock.json` (TypeScript 3.7.5), `npm ci` and `npm test` pass on Node 22 (18 tests).

### Known problems

1. TypeScript 3.x cannot parse current `@types/node` declarations. Without the lock file a fresh install does not compile, so upgrades of these packages need care.
2. The toolchain is several major versions old, and the lock file uses the old format (version 1).

## 5. Target: automated build and deployment (proposed)

Deployment means publishing to npm. GitHub Actions has replaced Travis. Every dependency update is built and tested; a version is published only if the package itself changes.

```mermaid
flowchart LR
    A[Dependabot PR] --> B[ci.yml: install, lint, build, test]
    B --> C[Merge into master]
    C --> D[release.yml: build, test, compare with npm]
    D -->|package differs| E[Publish to npm and tag]
    D -->|identical| F[Stop]
```

### `dependabot.yml`
Security updates cover vulnerabilities only. New releases, such as a newer TypeScript, need version updates:

```yaml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
```

A major upgrade that breaks the build shows up as a failed PR and needs a manual fix.

### `ci.yml`
- Runs on every pull request to `master` and on pushes to `master`.
- `npm ci`, lint without `--fix`, build, test.
- Required status check, so a broken update cannot be merged.

### `release.yml`
- Trigger: push to `master`.
- Node 24 (trusted publishing needs npm 11.5.1 or newer).
- Permissions: `contents: write` (tag), `id-token: write` (publish).
- `concurrency` group, so two merges cannot release at the same time.
- Steps: `npm ci`, build, test, package check, then publish only if changed.
- Version: the one in `package.json` if it is higher than npm's latest (manual minor or major release), otherwise latest plus one patch. It is set in the workflow and recorded as a git tag, with no commit back to `master`.

### Package check
Pack the new build and npm's latest version with `npm pack` and compare the contents:

- Ignored: line endings (1.1.0 was published with CRLF) and the `package.json` fields `version`, `devDependencies`, `scripts`, `gitHead`.
- Counted: everything else, including compiled code, type declarations, README and LICENSE.

So a TypeScript upgrade publishes only if it changes the compiled output. In a trial against 1.1.0, the only difference was the README, so the first run would publish 1.1.1.

### Authentication
Use npm trusted publishing (OIDC), so no token is stored in GitHub. npm revoked all classic tokens in December 2025.

### One-time setup
1. GitHub: enable Dependabot alerts and security updates.
2. npm: register `kabeleced77/dom` with workflow `release.yml` as trusted publisher, and allow `npm publish` (not only staged publishing). Do the first publish within 48 hours, or the configuration is removed.
3. GitHub: protect `master` and require the CI check.

### Constraints
- Merges are manual. A merge made by a workflow using `GITHUB_TOKEN` would not trigger the release.
- Any push to `master` that changes the package is released, not only Dependabot merges.

## 6. Steps

1. Done: `ci.yml` added, `.travis.yml` removed, README corrected.
2. Add the package check (`scripts/`) and `release.yml`; configure npm and GitHub.
3. Enable version updates with `dependabot.yml`.
4. Later: upgrade the toolchain, remove duplicate tests, revisit caching.
