# Baracholka.sk

A REST API for a second-hand marketplace with **escrow payments**. A buyer pays through Stripe. The money is held until Packeta confirms delivery, and only then is the seller paid out. If the parcel comes back, the buyer is refunded automatically and the item is listed again.

Built with FastAPI, PostgreSQL, Stripe, Packeta and Cloudinary.

## Features

- **Accounts:** registration and login with JWT; passwords hashed with bcrypt.
- **Listings:**
  - create, edit and delete items;
  - up to 5 photos per item (max 5 MB each), stored on Cloudinary, with the file contents checked to be real images;
  - search, price and category filters, pagination.
- **Moderation:** new items are `pending` and stay hidden until they are accepted.
- **Escrow checkout (Stripe):**
  - exact amounts in cents;
  - a single active checkout session per buyer;
  - idempotent webhooks, so a repeated Stripe event never charges or refunds twice;
  - if two buyers pay for the same item at once, the late payment is refunded automatically.
- **Delivery (Packeta):**
  - the buyer creates a delivery draft before paying;
  - a webhook protected by a shared token tracks the parcel;
  - delivered → the payment is completed and a payout is created for the seller;
  - returned → the buyer is refunded and the item goes back on sale.
- **Payouts:** sellers add an IBAN, and a payout is created automatically after delivery.
- **Rate limiting** with slowapi on every public endpoint (login: 5 requests/minute).

## Tech stack

| Area | Tools |
| --- | --- |
| Web framework | FastAPI, Pydantic v2, Uvicorn |
| Database | PostgreSQL 15, SQLAlchemy 2, Alembic |
| Payments | Stripe Checkout, webhooks, refunds |
| Delivery | Packeta webhook |
| File storage | Cloudinary |
| Auth | PyJWT, bcrypt |
| Tests | pytest, FastAPI `TestClient`, SQLite in memory |
| Infrastructure | Docker, Docker Compose |

## Order flow

```mermaid
sequenceDiagram
    actor Buyer
    participant API
    participant Stripe
    participant Packeta

    Buyer->>API: POST /delivery/create-delivery/{item_id}
    Buyer->>API: POST /payments/create-checkout-session/{item_id}
    API->>Stripe: create Checkout Session
    Buyer->>Stripe: pays
    Stripe->>API: webhook checkout.session.completed
    API->>API: payment = paid, item = sold, delivery gets a tracking number
    Packeta->>API: webhook status 7 (delivered)
    API->>API: payment = completed, payout for the seller = pending
    Note over Packeta,API: status 10 (returned): Stripe refund and the item is listed again
```

## Running with Docker

### Requirements

- Docker and Docker Compose
- Stripe test keys, and optionally the [Stripe CLI](https://docs.stripe.com/stripe-cli) for local webhooks
- A Cloudinary account (free tier), needed only for photo uploads

### 1. Configure the environment

```bash
git clone https://github.com/MARCIAN456/Baracholka.sk.git
cd Baracholka.sk
cp .env.example .env
```

Fill in `.env`:

| Variable | Where to get it |
| --- | --- |
| `SECRET_KEY` | `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Any values; the database is created on first start |
| `STRIPE_SECRET_KEY` | Stripe Dashboard → Developers → API keys (test mode) |
| `STRIPE_WEBHOOK_SECRET` | Printed by `stripe listen` (see step 5) |
| `CLOUDINARY_*` | Cloudinary dashboard (needed only for photo uploads) |
| `PACKETA_WEBHOOK_SECRET` | Any random string |
| `PUBLIC_API_URL` | Base URL for Stripe success and cancel redirects (default `http://localhost:8000`) |

> `DATABASE_URL` in `.env` is used only when running **without** Docker.
> Docker Compose builds its own URL that points to the `db` container.

### 2. Build and start

```bash
docker compose up --build -d
```

This starts two containers:

- `db`: PostgreSQL 15. Data is kept in the `postgres_data` volume.
- `api`: waits until the database is healthy, runs `alembic upgrade head` and starts the server on port 8000.

### 3. Check that it works

```bash
docker compose ps                  # both containers should be "running"
docker compose logs -f api         # follow the API logs (Ctrl+C to exit)
curl http://localhost:8000/health  # {"status":"ok", ...}
```

| URL | What |
| --- | --- |
| http://localhost:8000/docs | Swagger UI |
| http://localhost:8000/redoc | ReDoc |
| http://localhost:8000/health | Health check |

### 4. Load demo data (optional)

```bash
docker compose exec api python seed.py
```

### 5. Receive Stripe webhooks locally

```bash
stripe listen --forward-to localhost:8000/api/v1/payments/webhook
```

Put the printed `whsec_...` value into `STRIPE_WEBHOOK_SECRET` in `.env`, then recreate the container so it reads the new value:

```bash
docker compose up -d api
```

(`docker compose restart` does **not** reload `.env`.)

### Useful commands

| Command | What it does |
| --- | --- |
| `docker compose down` | Stop the containers; database data is kept |
| `docker compose down -v` | Stop and **delete all database data** |
| `docker compose up --build -d` | Rebuild after changing `requirements.txt` |
| `docker compose exec api alembic upgrade head` | Apply new migrations manually |
| `docker compose exec api python -m pytest` | Run the tests inside the container |

## Running without Docker

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

`DATABASE_URL` in `.env` must point to a running PostgreSQL instance. All settings are listed in [`.env.example`](../.env.example).

## API overview

All endpoints are under `/api/v1`. Full schemas are in Swagger at `/docs`.

| Method | Path | Auth | Description |
| --- | --- | :-: | --- |
| POST | `/auth/register` | | Create an account |
| POST | `/auth/login` | | Get a JWT (OAuth2 password form) |
| GET | `/user/me` | ✓ | Your profile |
| PATCH | `/user/me/iban` | ✓ | Set an IBAN; required before selling |
| GET | `/items/` | | List accepted, unsold items with search, filters and pagination |
| GET | `/items/get-item-by-id/{id}` | | Item details |
| GET | `/items/get_my_items` | ✓ | Your items |
| POST | `/items/create-item` | ✓ | Create an item |
| PATCH | `/items/update-item/{id}` | ✓ | Update your item |
| DELETE | `/items/{id}` | ✓ | Delete your item |
| POST | `/items/{id}/images` | ✓ | Upload photos |
| DELETE | `/items/{id}/images/{image_id}` | ✓ | Delete a photo |
| POST | `/delivery/create-delivery/{item_id}` | ✓ | Create or update a delivery draft |
| GET | `/delivery/my` | ✓ | Your deliveries as a buyer or seller |
| GET | `/delivery/{id}` | ✓ | Delivery details, visible to the buyer or seller only |
| POST | `/delivery/packeta_webhook` | token | Packeta status updates |
| POST | `/payments/create-checkout-session/{item_id}` | ✓ | Start a Stripe checkout |
| POST | `/payments/webhook` | signature | Stripe events |
| GET | `/payments/payouts/my` | ✓ | Your payouts |

## Tests

```bash
pip install -r requirements.txt
python -m pytest
```

The tests run on in-memory SQLite. Stripe, Packeta and Cloudinary are replaced with fakes, so no keys or network access are needed. 70+ tests cover:

- authentication and JWT edge cases (expired token, foreign signature, unknown user);
- access control (users cannot see or change other people's items and deliveries);
- the full payment flow, including duplicate webhooks, two buyers paying at once and failed refunds;
- the Packeta delivered and returned flows, and payout creation.

## Project structure

```
app/
├── api/
│   ├── deps.py     # DB session and current-user dependencies
│   └── v1/endpoints/   # auth, users, items, delivery, payments
├── core/           # settings, database, security (JWT, bcrypt), rate limiter
├── models/         # SQLAlchemy models
├── schemas/        # Pydantic request and response models
├── service/        # Cloudinary integration
└── main.py         # FastAPI app
alembic/            # Database migrations
tests/              # pytest suite
seed.py             # Demo data
```

## Roadmap

- Admin panel for moderation and payouts (in progress)
- More RESTful route names (`/items/{id}` instead of `/items/get-item-by-id/{id}`)
- Store money as `Decimal`/`Numeric` instead of `Float`
- CI with GitHub Actions (tests on every push)
- Public demo deployment

## About

Built as a semester project for the *Programming in Python* course at the Technical University of Košice (TUKE).
