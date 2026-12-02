# Baracholka.sk – Frontend

Webové rozhranie (SPA) pre REST API Baracholka.sk. Je postavené podľa dizajnu
z Figma súboru „Baracholka.sk – Web Design“ a komunikuje s existujúcim FastAPI
backendom – **backend sa kvôli frontendu nemení**.

**Technológie:** React 19, TypeScript, Vite, React Router, CSS Modules, Vitest + Testing Library.
Bez UI knižníc a bez globálneho state managera – dáta sa načítavajú cez `fetch`.

## Spustenie

Predpoklady: Node.js 20+ a bežiaci backend (`docker compose up` v koreňovom priečinku).

```bash
cd frontend
cp .env.example .env      # VITE_API_URL=http://localhost:8000/api/v1
npm install
npm run dev               # http://localhost:5173
```

Backend už má v CORS povolený `http://localhost:5173` (`app/core/config.py`).

### Návrat zo Stripe po platbe

Backend posiela Stripe adresy `{PUBLIC_API_URL}/api/v1/payments/success|cancel`.
Aby sa používateľ po platbe vrátil do frontendu, nastav v **.env backendu**:

```
PUBLIC_API_URL=http://localhost:5173
```

a vytvor kontajner API nanovo (`docker compose up -d api` – samotný `restart` nenačíta zmenené premenné z `.env`). Frontend má pre tieto cesty vlastné
stránky („Ďakujeme, platba prebehla!“ / „Platba bola zrušená“). Je to iba zmena
konfigurácie, nie kódu. Stav platby aj tak potvrdzuje Stripe webhook
(`stripe listen --forward-to localhost:8000/api/v1/payments/webhook`).

## Príkazy

| Príkaz | Popis |
|---|---|
| `npm run dev` | vývojový server s hot reloadom |
| `npm run build` | kontrola typov (`tsc`) + produkčný build do `dist/` |
| `npm run preview` | lokálne spustenie produkčného buildu |
| `npm test` | testy (Vitest, jsdom) |
| `npm run lint` | statická kontrola (oxlint) |

## Stránky a API

| Cesta | Stránka | Volania API |
|---|---|---|
| `/` | Katalóg – kategórie, cena od/do, vyhľadávanie, stránkovanie (filtre sú v URL) | `GET /items/` |
| `/inzerat/:id` | Detail inzerátu, galéria, predajca, podobné inzeráty | `GET /items/get-item-by-id/{id}`, `GET /items/?category=` |
| `/prihlasenie`, `/registracia` | Prihlásenie / registrácia | `POST /auth/login` (form data), `POST /auth/register`, `GET /user/me` |
| `/pridat`, `/upravit/:id` | Pridanie / úprava inzerátu s fotkami | `POST /items/create-item`, `PATCH /items/update-item/{id}`, `POST/DELETE /items/{id}/images` |
| `/objednavka/:id` | Doručenie (výdajné miesto Packeta) → platba Stripe | `POST /delivery/create-delivery/{id}`, `POST /payments/create-checkout-session/{id}` |
| `/objednavky` | Nákupy a predaje so stavom doručenia | `GET /delivery/my?role=buyer|seller` |
| `/moje-inzeraty` | Moje inzeráty, stav schválenia, mazanie | `GET /items/get_my_items`, `DELETE /items/{id}` |
| `/profil` | Profil, IBAN, história výplat | `GET /user/me`, `PATCH /user/me/iban`, `GET /payments/payouts/my` |

Stránky okrem katalógu a detailu vyžadujú prihlásenie – neprihláseného používateľa
presmerujú na `/prihlasenie?next=…` a po prihlásení ho vrátia späť.

## Štruktúra

```
src/
  api/          client.ts (fetch, JWT, chyby), index.ts (všetky endpointy), types.ts (schémy backendu)
  auth/         AuthProvider, useAuth, RequireAuth
  components/   Layout (hlavička, pätička), ui (Button, Badge, polia, Tabs, Pagination…), ItemCard, StatusTracker
  hooks/        useAsync – načítanie dát s loading/error stavom
  lib/          format.ts (ceny, dátumy, štítky), validation.ts (pravidlá ako v Pydantic), shipping.ts
  pages/        jednotlivé stránky
  styles/       tokens.css (farby a typografia z Figma), global.css
```

## Ako to funguje

- **Autentifikácia:** `POST /auth/login` vráti JWT, ten sa uloží do `localStorage`
  a posiela sa v hlavičke `Authorization: Bearer …`. Pri odpovedi 401 sa používateľ odhlási.
- **Chyby:** `client.ts` prevádza odpovede FastAPI na `ApiError`. Známe správy backendu
  sú preložené do slovenčiny, chyby validácie (422) sa zobrazia pri konkrétnom poli.
- **Validácia:** formuláre kontrolujú rovnaké limity ako backend (meno 5–30 znakov,
  heslo ≥ 8, názov ≤ 30, popis 30–2000, max. 5 fotiek do 5 MB, telefón, IBAN), aby
  používateľ videl chybu ešte pred odoslaním.
- **Pridanie inzerátu** vyžaduje nastavený IBAN (požiadavka backendu) – formulár na to upozorní.

## Obmedzenia (vyplývajú z API)

- Packeta API nie je napojené (vyžaduje zmluvu), preto je zoznam výdajných miest pevný
  (`src/lib/shipping.ts`) a ceny dopravy sú rovnaké ako v `MockPacketaClient`.
- API nemá úpravu profilu, zmenu hesla ani obľúbené – tieto prvky dizajnu nie sú implementované.
- `DeliveryResponse` neobsahuje názov tovaru, preto stránka objednávok dočítava inzeráty podľa `item_id`.
- `PayoutResponse` neobsahuje tovar, výplaty sa preto zobrazujú bez názvu predmetu.
- Upravený zamietnutý inzerát zostáva zamietnutý – stav mení iba administrátor.
