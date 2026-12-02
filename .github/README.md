# Baracholka.sk

A second-hand marketplace with **escrow payments**. A buyer pays through Stripe. The money is held until the parcel is delivered, and only then is the seller paid out. If the parcel comes back, the buyer is refunded automatically and the item is listed again.

The project has three parts:

- **REST API** (FastAPI): the core logic;
- **web frontend** (React): the interface for buyers and sellers;
- **admin panel** (SQLAdmin): moderation, deliveries and payouts.

Built with FastAPI, PostgreSQL, Stripe, Cloudinary, React and Docker.

## Features

- **Accounts:** registration and login with JWT; passwords hashed with bcrypt.
- **Listings:**
  - create, edit and delete items;
  - up to 5 photos per item (max 5 MB each), stored on Cloudinary, with the file contents checked to be real images;
  - search, price and category filters, pagination.
- **Moderation:**
  - new items are `pending` and stay hidden until an admin accepts them;
  - items that are not accepted cannot be viewed or bought;
  - an item cannot be edited while it is under review;
  - editing an accepted or rejected item (or adding a photo) sends it back to review.
- **Escrow checkout (Stripe):**
  - exact amounts in cents;
  - a single active checkout session per buyer;
  - idempotent webhooks, so a repeated Stripe event never charges or refunds twice;
  - if two buyers pay for the same item at once, the late payment is refunded automatically.
- **Delivery (Packeta, simulated):**
  - the buyer picks a pickup point or Z-BOX before paying; shipping is priced by item weight;
  - after payment a parcel with a tracking number is created;
  - the admin changes the delivery status (a token-protected Packeta webhook is ready for a real integration);
  - delivered → the payment is completed and a payout is created for the seller;
  - returned → the buyer is refunded and the item goes back on sale.
- **Payouts:** sellers add an IBAN. A payout is created automatically after delivery, and the admin marks it as paid after the bank transfer.
- **Admin panel** (separate app on port 8001, `ADMIN` role only):
  - users (search);
  - items (accept / reject);
  - payments (read-only);
  - deliveries (in transit / ready for pickup / delivered / returned);
  - payouts (mark as paid / reject).
- **Rate limiting** with slowapi on every public endpoint (login: 5 requests/minute).

## Tech stack

| Area | Tools |
| --- | --- |
| Web framework | FastAPI, Pydantic v2, Uvicorn |
| Database | PostgreSQL 15, SQLAlchemy 2, Alembic |
| Payments | Stripe Checkout, webhooks, refunds |
| Delivery | Packeta (mock client and webhook) |
| File storage | Cloudinary |
| Auth | PyJWT, bcrypt |
| Admin panel | SQLAdmin |
| Frontend | React 19, TypeScript, Vite, React Router, CSS Modules |
| Tests | pytest, FastAPI `TestClient`, SQLite in memory; Vitest, Testing Library |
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
    Packeta->>API: status 7 (delivered), set by the admin in the demo
    API->>API: payment = completed, payout for the seller = pending
    Note over Packeta,API: status 10 (returned): Stripe refund and the item is listed again
```

### Why Packeta is simulated

Packeta has no sandbox, and its API requires a signed contract. The API is therefore modelled by `MockPacketaClient` (`app/service/packeta_service.py`). Its interface matches the real operations (pickup point check, price list, parcel creation), so in production it can be replaced by a real client built on `httpx`. Status changes (`app/service/delivery_service.py`) are triggered by the `/api/v1/delivery/packeta_webhook` webhook or, in the demo, by the admin in the admin panel.

## Running with Docker

### Requirements

- Docker and Docker Compose
- Stripe test keys (the [Stripe CLI](https://docs.stripe.com/stripe-cli) runs as a Docker service)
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
| `PUBLIC_API_URL` | Frontend URL that Stripe redirects to after payment (Docker: `http://localhost:3000`, `npm run dev`: `http://localhost:5173`) |
| `ADMIN_SECRET_KEY` | Session key of the admin panel; generate it like `SECRET_KEY` |
| `ADMIN_HTTPS_ONLY` | `true` when the admin panel is served over HTTPS |

> `DATABASE_URL` in `.env` is used only when running **without** Docker.
> Docker Compose builds its own URL that points to the `db` container.

### 2. Build and start

```bash
docker compose up --build -d
```

This starts four containers:

| Service | URL | What |
| --- | --- | --- |
| `frontend` | http://localhost:3000 | Web app (built with Vite, served by nginx) |
| `api` | http://localhost:8000/docs | REST API; waits for the database, runs `alembic upgrade head` |
| `admin` | http://localhost:8001/admin | Admin panel (bound to `127.0.0.1` only) |
| `db` | `localhost:5432` | PostgreSQL 15; data is kept in the `postgres_data` volume |

### 3. Check that it works

```bash
docker compose ps                  # all containers should be "running"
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

This creates 25 accepted items, 3 items waiting for review, 10 orders in different states, and these accounts:

| Email | Role | Password |
| --- | --- | --- |
| `admin@baracholka.sk` | admin | `password123` |
| `predajca@baracholka.sk` | seller (has an IBAN) | `password123` |
| `kupujuci@baracholka.sk` | buyer | `password123` |

To make another registered account an admin:

```bash
docker compose exec api python -m app.scripts.create_admin <email>
```

### 5. Receive Stripe webhooks locally

The `stripe` service (Stripe CLI) forwards Stripe events to the API. It starts only with the `stripe` profile:

```bash
docker compose --profile stripe up -d --build
docker compose logs stripe   # prints "Your webhook signing secret is whsec_..."
```

Put the printed `whsec_...` value into `STRIPE_WEBHOOK_SECRET` in `.env`, then recreate the containers so they read the new value:

```bash
docker compose up -d api admin
```

(`docker compose restart` does **not** reload `.env`.)

### Useful commands

| Command | What it does |
| --- | --- |
| `docker compose down` | Stop the containers; database data is kept |
| `docker compose down -v` | Stop and **delete all database data** |
| `docker compose up --build -d` | Rebuild after changing `requirements.txt` or the frontend |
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

## Usage

1. Open http://localhost:3000, register, add an IBAN in your profile and create an item with photos.
2. In the admin panel (http://localhost:8001/admin, `admin@baracholka.sk`), accept the item under *Inzeráty*. Only then does it appear in the catalogue.
3. As another user (for example `kupujuci@baracholka.sk`), open the item, pick a Packeta pickup point and pay with the test card `4242 4242 4242 4242` (any future date and CVC).
4. The order appears under *Moje objednávky* with its delivery status.
5. In the admin panel, set the delivery to *Doručené*: a payout is created for the seller, which you mark as paid under *Výplaty*. Setting *Vrátené* refunds the buyer and lists the item again.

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
| GET | `/items/get_my_items/{id}` | ✓ | One of your items, in any moderation status |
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
| GET | `/payments/success`, `/payments/cancel` | | Stripe redirect targets |
| GET | `/payments/payouts/my` | ✓ | Your payouts |

## Tests

### Backend (129 tests)

```bash
pip install -r requirements.txt
python -m pytest
```

The tests run on in-memory SQLite. Stripe, Packeta and Cloudinary are replaced with fakes, so no keys or network access are needed. They cover:

- authentication and JWT edge cases (expired token, foreign signature, unknown user);
- access control (users cannot see or change other people's items and deliveries);
- the full payment flow, including duplicate webhooks, two buyers paying at once and failed refunds;
- item moderation;
- the Packeta delivered and returned flows, payouts and the admin panel.

### Frontend (41 tests)

```bash
cd frontend
npm install
npm test        # Vitest
npm run lint    # oxlint
```

## Project structure

```
app/
├── admin/          # admin panel (SQLAdmin): login, views and actions
├── api/
│   ├── deps.py     # DB session and current-user dependencies
│   └── v1/endpoints/   # auth, users, items, delivery, payments
├── core/           # settings, database, security (JWT, bcrypt), rate limiter
├── models/         # SQLAlchemy models
├── schemas/        # Pydantic request and response models
├── scripts/        # create_admin.py
├── service/        # Packeta mock, delivery status changes, Cloudinary
└── main.py         # FastAPI app
alembic/            # Database migrations
frontend/           # React frontend (see frontend/README.md)
tests/              # pytest suite
seed.py             # Demo data
```

## Roadmap

- Automatic seller payouts with Stripe Connect (today the admin transfers the money and marks the payout as paid)
- Real Packeta integration once there is a contract
- More RESTful route names (`/items/{id}` instead of `/items/get-item-by-id/{id}`)
- Store money as `Decimal`/`Numeric` instead of `Float`
- CI with GitHub Actions (tests on every push)
- Public demo deployment

## About

Built as a semester project for the *Programming in Python* course at the Technical University of Košice (TUKE).
