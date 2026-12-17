# Checkout Store

Mobile-first single page app to buy a product with a credit card through a payment gateway
(sandbox), with its own API for stock, transactions, customers and deliveries.

> Status: **in progress.** Base project (architecture, product catalogue, CI/CD) is done; the
> checkout flow is being built feature by feature through pull requests.

| | |
|---|---|
| Web app | _pending deploy URL_ |
| API docs (Swagger) | _pending deploy URL_ `/api/docs` |

## Stack

| Layer | Tech |
|---|---|
| Frontend | React 19, Vite, Redux Toolkit (Flux), CSS with flexbox/grid (mobile first) |
| Backend | NestJS 12 (ESM), TypeScript, TypeORM, PostgreSQL |
| Tests | Jest + Testing Library (front), Jest + ts-jest (back), 80% threshold enforced |
| Infra | Docker, GitHub Actions, GHCR, Dokploy (VPS on AWS EC2) |

## Business flow

`1. Product page → 2. Card / delivery info → 3. Summary → 4. Final status → 5. Product page`

## Architecture

### Backend: hexagonal (ports & adapters) + Railway Oriented Programming

```
backend/src
├── shared/
│   ├── domain/            result.ts (ROP), domain-error.ts
│   └── infrastructure/    result-to-http.ts (Result → HTTP status)
├── modules/
│   ├── products/
│   │   ├── domain/        Product entity + ProductRepository port
│   │   ├── application/   use cases → Promise<Result<T, DomainError>>
│   │   └── infrastructure/
│   │       ├── http/          controller (driving adapter)
│   │       └── persistence/   TypeORM repository (driven adapter)
│   └── quotes/            calculateQuote (fees) reused by transactions
├── database/              idempotent seeder with dummy products
└── config/                env validation, TypeORM options
```

- Controllers only translate HTTP ⇄ use cases; there is no business logic in them.
- Use cases depend on ports (interfaces), never on TypeORM or HTTP clients, so they are tested
  with in-memory adapters.
- Business errors travel on the failure track (`err(...)`) instead of exceptions; the HTTP edge maps
  `NOT_FOUND → 404`, `VALIDATION → 400`, `CONFLICT → 409`, `GATEWAY → 502`.

### Frontend

```
frontend/src
├── app/                 store (Redux Toolkit) and typed hooks
├── features/products/   slice, API adapter, ProductPage, ProductCard
├── shared/              http client, money formatting
└── config/env.ts        the only file that reads import.meta.env
```

## Data model

Planned model (✅ = implemented):

```mermaid
erDiagram
  PRODUCT ||--o{ TRANSACTION : "is bought in"
  CUSTOMER ||--o{ TRANSACTION : pays
  TRANSACTION ||--o| DELIVERY : "is delivered by"

  PRODUCT {
    uuid id PK
    string name
    text description
    int price_in_cents
    string currency
    int stock
    string image_url
  }
  CUSTOMER {
    uuid id PK
    string full_name
    string email
    string phone
  }
  TRANSACTION {
    uuid id PK
    string reference UK
    uuid product_id FK
    uuid customer_id FK
    int quantity
    int amount_in_cents
    int base_fee_in_cents
    int delivery_fee_in_cents
    string status "PENDING | APPROVED | DECLINED | ERROR"
    string gateway_transaction_id
  }
  DELIVERY {
    uuid id PK
    uuid transaction_id FK
    string address
    string city
    string status
  }
```

- ✅ `products`
- ⏳ `customers`, `transactions`, `deliveries`

## API

| Method | Path | Description | Status |
|---|---|---|---|
| GET | `/api/health` | Health check | ✅ |
| GET | `/api/products` | List products with stock | ✅ |
| GET | `/api/products/:id` | Product detail (404 if missing, 400 if not a UUID) | ✅ |
| GET | `/api/quotes?productId=&quantity=` | Payment summary: product amount + base fee + delivery fee (400 invalid, 404 missing product, 409 not enough stock) | ✅ |

Interactive docs: `/api/docs` (Swagger / OpenAPI).

## Running locally

Requirements: Node 26+, and Docker or a local PostgreSQL.

```bash
# Option A: everything in Docker
docker compose up --build        # web: http://localhost:8080  api: http://localhost:3000/api

# Option B: dev servers
docker compose up -d db
cd backend && cp .env.example .env && npm install && npm run start:dev
cd frontend && npm install && npm run dev   # http://localhost:5173 (proxies /api)
```

## Tests and coverage

```bash
cd backend && npm run test:cov
cd frontend && npm run test:cov
```

Jest fails the run if any global metric drops below **80%**, both locally and in CI.

| App | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| Backend | 100% | 88.7% | 100% | 100% |
| Frontend | 100% | 100% | 100% | 100% |

## CI/CD

- **CI** (`.github/workflows/ci.yml`, every pull request): lint, typecheck, tests with coverage
  threshold and a Docker build check for both apps. The coverage report is published as an artifact
  and in the job summary.
- **CD** (`.github/workflows/cd.yml`, every push to `main`): runs CI, builds the images, pushes them
  to GHCR (`:latest` and `:<sha>`) and triggers the Dokploy redeploy webhooks, then smoke-tests
  `/api/health`.

Required GitHub configuration:

| Type | Name | Purpose |
|---|---|---|
| Variable | `PUBLIC_API_URL` | Public API origin baked into the web bundle |
| Secret | `DOKPLOY_API_WEBHOOK` | Dokploy deploy webhook for the API service |
| Secret | `DOKPLOY_WEB_WEBHOOK` | Dokploy deploy webhook for the web service |

## Security

- Card data is tokenized in the browser with the gateway's public key; the API never receives or
  stores card numbers or CVC.
- Secrets live only in environment variables (Dokploy / GitHub Secrets), never in the repository.
- API: `helmet` security headers, strict CORS, global validation with whitelisting.
- Web: nginx with CSP, HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- Containers run as non-root users.

## Use of AI

This project was built with an AI coding assistant as a pair programmer:

- **Used for:** project scaffolding, test generation, Docker and CI/CD configuration, and security
  review.
- **Decided and reviewed by me:** architecture, data model, the payment flow and every change before
  committing.
- `AGENTS.md` contains the project rules the assistant must follow (architecture, ROP, ESM imports,
  money in cents, no secrets).
