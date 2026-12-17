# Project rules for AI assistants

- Monorepo: `backend/` (NestJS 12, ESM, TypeScript) and `frontend/` (React 19 + Vite + Redux Toolkit).
- Backend follows hexagonal architecture per module: `domain/` (entities, ports, no framework imports
  except DI tokens), `application/` (use cases returning `Result<T, DomainError>`), `infrastructure/`
  (`http/` driving adapters, `persistence/` and gateways as driven adapters).
- Use cases never throw for business errors: they return `err(...)`. Only the HTTP edge converts a
  `Result` into an HTTP response (`unwrapOrThrow`).
- Backend imports are ESM: relative imports end with `.js`. Interfaces injected in constructors are
  imported with `import type`.
- Money is always an integer amount in cents.
- Never commit secrets or real keys; configuration comes from environment variables (`.env.example`).
- Card data never reaches our backend: the browser tokenizes it with the gateway's public key.
- Every change keeps coverage above 80% (Jest enforces it). Run `npm run lint && npm run typecheck &&
  npm run test:cov` in the app you touched.
- Do not use the payment provider's brand name in code, docs or commit messages.
