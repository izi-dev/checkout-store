# Checkout Store

Mobile-first single page app to buy a product with a credit card through a payment gateway
(sandbox), with its own API for stock, transactions, customers and deliveries.

| | |
|---|---|
| Web app | **https://fvargas.dezeo.cloud** (mirror: https://checkoutstore-front-ph7bj5-cf2bf2-2-24-30-225.sslip.io) |
| API docs (Swagger) | https://checkoutstore-api-roaksg-7d9fff-2-24-30-225.sslip.io/api/docs |
| Author | [Freddy Vargas](#author) |

## Stack

| Layer | Tech |
|---|---|
| Frontend | React 19, Vite, Redux Toolkit (Flux: cart and checkout), TanStack Query (server state and cache), CSS with flexbox/grid (mobile first), Inter (self-hosted) |
| Backend | NestJS 12 (ESM), TypeScript, TypeORM, PostgreSQL |
| Tests | Jest + Testing Library (front), Jest + ts-jest (back), 80% threshold enforced |
| Infra | Docker, GitHub Actions, GHCR, Dokploy (VPS on AWS EC2) |
| Formatting | Prettier, one config for both apps (`.prettierrc.json`) |

## Business flow

`1. Catalogue + cart → 2. Card / delivery info → 3. Summary → 4. Final status → 5. Catalogue`

1. **Catalogue and cart**: 18 products in 6 categories with search (accent-insensitive), category,
   price range, "in stock only" and sort filters, all kept in the URL; infinite "load more" pages
   (`GET /api/products`, `GET /api/categories`). "Agregar al carrito" adds products to a cart
   (drawer with quantities, remove and subtotal) that survives a refresh.
2. **Card and delivery** (modal): VISA / MasterCard detection, Luhn and expiry validation. The card
   is tokenized **from the browser** straight to the payment gateway with the public key; only the
   token, brand and last 4 digits are kept.
3. **Summary** (backdrop): the API prices the cart (`POST /api/quotes`): every line + base fee +
   delivery fee, charged once per order. The customer accepts the gateway's end-user policy and personal data authorization.
4. **Payment**: `POST /api/transactions` (with an `Idempotency-Key`)
   1. prices the order again on the server (client amounts are never accepted),
   2. creates the transaction in **PENDING** with its lines and reserves the stock of every line
      atomically (all or nothing; rows are locked in id order so two carts never deadlock),
   3. charges the card through the gateway (with fresh, single-use acceptance tokens),
   4. stores the result. The web polls `GET /api/transactions/:id`, which syncs PENDING
      transactions with the gateway, until the status is final. The gateway also notifies the
      final status to `POST /api/payments/events` (signed webhook), so an order is finalized even
      if the customer closes the browser.
5. **Final status → product page**: if APPROVED the stock stays taken and the delivery moves to
   `PREPARING` and the cart is emptied; DECLINED / ERROR / VOIDED release the stock of every line and
   cancel the delivery (the cart stays, to try another card). Back in the store, the cached
   catalogue is invalidated so the stock is fetched again.

The cart (product ids, quantities and a display snapshot) and the checkout progress (step,
delivery data, card token and last 4, idempotency key, transaction id) are persisted in `localStorage`, so a refresh resumes where the customer was,
including polling a payment in progress.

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
│   ├── quotes/            calculateQuote (fees) reused by transactions
│   ├── transactions/      create/get transaction, payment config
│   │   ├── domain/        Transaction + TransactionRepository and PaymentGateway ports
│   │   └── infrastructure/
│   │       ├── gateway/       HTTP payment gateway adapter (integrity signature, timeouts)
│   │       ├── http/          controllers + DTOs
│   │       └── persistence/   SQL transactions: stock reservation / release
│   ├── customers/         customer upsert by email, masked read endpoint
│   └── deliveries/        delivery status machine (PREPARING → SHIPPED → DELIVERED)
├── database/              migrations + idempotent seeder with dummy products
└── config/                env validation, TypeORM, fees and gateway options
```

- Controllers only translate HTTP ⇄ use cases; there is no business logic in them.
- Use cases depend on ports (interfaces), never on TypeORM or HTTP clients, so they are tested
  with in-memory adapters.
- Stock is reserved with a single conditional `UPDATE … SET stock = stock - :q WHERE stock >= :q`
  inside the same SQL transaction that creates the payment, so concurrent orders can never
  oversell; finalizing is also conditional (`WHERE status = 'PENDING'`) so it happens exactly once.
- Business errors travel on the failure track (`err(...)`) instead of exceptions; the HTTP edge maps
  `NOT_FOUND → 404`, `VALIDATION → 400`, `CONFLICT → 409`, `GATEWAY → 502`.

### Frontend

```
frontend/src
├── app/                 store (Redux Toolkit), TanStack Query client, persistence
├── features/products/   queries (infinite catalogue, categories), URL filters, catalogue UI
├── features/cart/       cart slice, header bag, drawer, "added" toast
├── features/checkout/   checkout, quote, payment config and transaction slices; lazy-loaded
│                        form, summary and status screens; card tokenizer; polling hook
├── shared/              http client, UI (Modal, Backdrop, ProductImage, icons), money formatting
└── config/env.ts        the only file that reads import.meta.env
```

- **Server state** (products, categories) lives in TanStack Query: cached per filter combination,
  previous results kept while new filters load, 4xx errors are not retried. **Client state** (cart,
  checkout, quote, payment) lives in Redux.
- Performance: the checkout is a separate chunk loaded on intent (hovering the cart); product photos
  are lazy, responsive (`srcset`) and served as AVIF/WebP by the image CDN; skeletons keep the
  layout stable while loading. Animations respect `prefers-reduced-motion`.
- Product photos: [Unsplash](https://unsplash.com) (free license).

## Data model

```mermaid
erDiagram
  PRODUCT ||--o{ TRANSACTION_ITEM : "is bought in"
  TRANSACTION ||--|{ TRANSACTION_ITEM : contains
  CUSTOMER ||--o{ TRANSACTION : pays
  TRANSACTION ||--o| DELIVERY : "is delivered by"

  PRODUCT {
    uuid id PK
    string name
    text description
    bigint price_in_cents
    string currency
    int stock "CHECK >= 0"
    string image_url
    string category
    string brand
    bigint compare_at_price_in_cents
    numeric rating
  }
  TRANSACTION_ITEM {
    uuid id PK
    uuid transaction_id FK
    uuid product_id FK
    string product_name
    int quantity "CHECK > 0"
    bigint unit_price_in_cents
    bigint amount_in_cents
  }
  CUSTOMER {
    uuid id PK
    string full_name
    string email UK
    string phone
  }
  TRANSACTION {
    uuid id PK
    string reference UK "shown to the customer"
    string idempotency_key UK
    uuid customer_id FK
    string currency
    bigint product_amount_in_cents
    bigint base_fee_in_cents
    bigint delivery_fee_in_cents
    bigint total_in_cents
    string status "PENDING | APPROVED | DECLINED | VOIDED | ERROR"
    string status_message
    string gateway_transaction_id
    timestamptz created_at
  }
  DELIVERY {
    uuid id PK
    uuid transaction_id FK, UK
    string recipient_name
    string phone
    string address
    string city
    string region
    string status "AWAITING_PAYMENT | PREPARING | SHIPPED | DELIVERED | CANCELLED"
  }
```

- Money is stored as integer cents (`bigint`), never floats; the transaction keeps the price it was
  charged at, line by line.
- The schema is owned by migrations (`backend/src/database/migrations`), applied on boot;
  `synchronize` is off. The repository tests run those migrations on a real PostgreSQL engine
  (PGlite), so the SQL is tested without Docker.

## API

| Method | Path | Description | Status |
|---|---|---|---|
| GET | `/api/health` | Health check | ✅ |
| GET | `/api/products` | Paged catalogue: `search`, `category`, `minPrice`/`maxPrice` (cents), `inStock`, `sort` (featured, price_asc, price_desc, rating, name), `page`, `pageSize` (≤ 48) | ✅ |
| GET | `/api/categories` | Categories with product counts | ✅ |
| GET | `/api/products/:id` | Product detail (404 if missing, 400 if not a UUID) | ✅ |
| POST | `/api/quotes` | Prices a cart `{ items: [{ productId, quantity }] }` (1–20 products, 1–100 units each): lines + base fee + delivery fee. Changes nothing. 400 / 404 / 409 | ✅ |
| GET | `/api/payments/config` | Public key, tokenization URL and legal documents to accept (no secrets) | ✅ |
| POST | `/api/transactions` | Create and charge a transaction. Header `Idempotency-Key` (8–64 chars). Body: `items` (the cart), customer, delivery, `cardToken`, `termsAccepted`. 400 / 404 / 409 | ✅ |
| GET | `/api/transactions/:id` | Transaction status and lines (syncs PENDING with the gateway) | ✅ |
| POST | `/api/payments/events` | Gateway webhook (`transaction.updated`). Verifies the SHA-256 checksum with `PAYMENT_EVENTS_SECRET` (401 if invalid), then finalizes the order once | ✅ |
| GET | `/api/customers/:id` | Customer with masked email and phone | ✅ |
| GET | `/api/deliveries/:id` | Delivery status and address (masked phone) | ✅ |
| PATCH | `/api/deliveries/:id` | Back office: `{ "status": "SHIPPED" \| "DELIVERED" }`, requires `X-Admin-Key` | ✅ |

Interactive docs: `/api/docs` (Swagger / OpenAPI), with every DTO, header and error response.

Sandbox test cards: `4242 4242 4242 4242` (approved) and `4111 1111 1111 1111` (declined), any
future expiry and any 3-digit CVC.

## Running locally

Requirements: Node 26+, and Docker or a local PostgreSQL.

```bash
# Option A: everything in Docker
docker compose up --build        # web: http://localhost:8080  api: http://localhost:3000/api

# Option B: dev servers
docker compose up -d db
cd backend && cp .env.example .env    # fill the PAYMENT_* sandbox values (never commit them)
npm install && npm run start:dev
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
| Backend (156 tests) | 99.4% | 87.9% | 99.5% | 99.6% |
| Frontend (143 tests) | 98.9% | 95.8% | 96.8% | 99.3% |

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

Runtime environment (Dokploy): the API needs the variables in `backend/.env.example`
(`DATABASE_URL`, `PAYMENT_*`, `ADMIN_API_KEY`, `CORS_ORIGIN`); the web container accepts
`CSP_CONNECT_SRC` with the exact API and payment gateway origins.

## Security

- Card data is tokenized in the browser with the gateway's public key; the API, the Redux store
  and `localStorage` never see card numbers or CVC. The DTO rejects unknown fields, so a client
  cannot even send them by mistake.
- Amounts are always computed on the server; the request has no price fields.
- Payments are idempotent (`Idempotency-Key`): double clicks and retries never charge twice.
- Requests to the gateway are signed (integrity signature), have a timeout and never log bodies.
- Personal data is masked in public responses; delivery updates require an admin key compared in
  constant time.
- Secrets live only in environment variables (Dokploy / GitHub Secrets), never in the repository.
- API: `helmet` security headers, strict CORS, global validation with whitelisting.
- Web: nginx with CSP (configurable `connect-src`), HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- Containers run as non-root users.

## Use of AI

This project was built with an AI coding assistant as a pair programmer:

- **Used for:** project scaffolding, test generation, Docker and CI/CD configuration, and security
  review.
- **Decided and reviewed by me:** architecture, data model, the payment flow and every change before
  committing.
- `AGENTS.md` contains the project rules the assistant must follow (architecture, ROP, ESM imports,
  money in cents, no secrets).

## Author

**Freddy Vargas**: Senior Full Stack Software Engineer & Tech Lead (Node.js/NestJS, Go, React/Next.js, AWS).
Based in Cartagena de Indias, Colombia, working 100% remote.

- 10+ years designing and evolving transactional platforms, payments and microservices in fintech,
  banking and e-commerce (Evertec, Bancolombia, Zulu, Merqueo, UBITS).
- Backend with Node.js / TypeScript (NestJS, Express) and Go; frontend with React, Next.js and Vue.
- AWS (Lambda, ECS/EKS, SQS/SNS, RDS, S3), PostgreSQL, Docker, Kubernetes, Terraform and CI/CD.
- Hexagonal / Clean Architecture, TDD, application security (OWASP, OAuth2/JWT) and observability.
- Technical lead and mentor for semi-senior and junior developers.
- Open source maintainer under `izi-dev` with more than 153,000 installs
  (`nova-field-date-picker`, `nova-conditional-field`, `nova-key-value-suggestion-field`).
- Systems Engineering, Fundación Universitaria Tecnológico Comfenalco.

[LinkedIn](https://www.linkedin.com/in/fvargas29) · [GitHub](https://github.com/izi-dev) · fjvargas0629@gmail.com
