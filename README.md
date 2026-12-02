# Semestrálny projekt - Programovanie v Pythone

**Študent:** Markiian Liashkevych  
**Názov projektu:** Baracholka.sk – Inzertný portál a bazár (REST API)

Podrobné a aktuálne znenie zadania je na stránke predmetu:  
https://marek-horvath.github.io/python/projekt/

## Zadanie

Navrhnite a implementujte vlastný individuálny projekt v jazyku Python. Téma je voľná, projekt však musí riešiť konkrétny problém alebo poskytovať ucelenú funkcionalitu.

Projekt musí zmysluplne kombinovať minimálne **3 technologické oblasti**, napríklad:

- skriptovanie, súbory alebo automatizácia;
- GUI alebo webové používateľské rozhranie;
- HTTP a externé API;
- databáza;
- spracovanie alebo vizualizácia dát;
- web scraping alebo automatizácia prehliadača;
- web backend;
- iná primeraná Python technológia.

Samotný import knižnice sa nepočíta. Každá zvolená technológia musí riešiť reálnu časť projektu.

## Míľniky a hodnotenie

| Časť | Termín | Body |
| --- | --- | ---: |
| MVP - prvá funkčná verzia | 6. týždeň semestra | 30 |
| Finálna aplikácia | 11.-13. týždeň semestra | 40 |
| Technická dokumentácia PDF | finálne odovzdanie | 20 |
| Približne 5-minútové video | finálne odovzdanie | 10 |
| **Spolu** | | **100** |

MVP musí obsahovať reálny spustiteľný kód a základ hlavnej funkcionality. Nestačí prázdna štruktúra, mockup ani dokument s návrhom.

## Požadovaný obsah repozitára

- zdrojový kód rozdelený do zmysluplných modulov;
- tento `README.md` doplnený o informácie o projekte;
- `pyproject.toml` alebo `requirements.txt`;
- `.gitignore`;
- `.env.example`, ak projekt používa konfiguračné premenné;
- testy primerané typu projektu;
- potrebné assets alebo malé datasety;
- finálna technická dokumentácia v PDF, odporúčane v rozsahu približne 10-15 strán.

Video necommitujte ako veľký binárny súbor do Git repozitára. Spôsob jeho odovzdania bude oznámený samostatne.

## Pravidlá práce

- Commitujte priebežne. Jeden veľký commit na konci sa nepovažuje za priebežnú prácu.
- Projekt musí byť možné spustiť na inom počítači podľa návodu v README.
- Necommitujte heslá, API kľúče, tokeny, osobné dáta ani obsah súboru `.env`.
- Nepoužívajte hardcoded absolútne cesty závislé od vášho počítača.
- Ošetrite neplatné vstupy a bežné chybové situácie.
- Uprednostnite menší funkčný a kvalitný projekt pred veľkým nefunkčným riešením.

## Použitie AI

AI nástroje sú povolené. Za celý odovzdaný projekt však zodpovedáte vy. Musíte rozumieť použitému kódu, vedieť ho vysvetliť, upraviť a obhájiť svoje technické rozhodnutia.

Výraznejšie použitie AI, externých šablón, tutoriálov alebo prevzatého kódu uveďte v dokumentácii. Nepochopenie podstatnej časti riešenia môže viesť k bodovej penalizácii alebo k nesplneniu podmienok predmetu.

## Výskumné spracovanie

Odovzdaný projekt môže byť použitý na pedagogický alebo vedecký výskum. Pred spracovaním budú odstránené priame identifikátory študenta a výsledky budú prezentované iba v anonymizovanej alebo súhrnnej podobe.

---

## O projekte

### Názov projektu

**Baracholka.sk** – inzertný portál (bazár) pre nákup a predaj vecí z druhej ruky s bezpečnou platbou a doručením.

### Autor

Markiian Liashkevych

### Krátky popis

Baracholka.sk je webová aplikácia, v ktorej používatelia pridávajú inzeráty a kupujú tovar od iných používateľov. Kupujúci platí kartou cez Stripe, peniaze drží platforma a predajca dostane výplatu až po doručení zásielky. Ak sa zásielka vráti, kupujúcemu sa peniaze automaticky vrátia a inzerát sa znova zverejní.

Projekt tvoria tri časti:
- **REST API** (FastAPI) – hlavná logika aplikácie,
- **webový frontend** (React) – rozhranie pre kupujúcich a predajcov,
- **admin panel** (SQLAdmin) – moderovanie inzerátov, správa doručení a výplat.

### Čo projekt rieši

- **Bezpečný nákup bez osobného stretnutia:** platba je zadržaná, kým tovar nepríde (escrow), takže kupujúci neriskuje, že zaplatí za nedoručený tovar.
- **Kontrola obsahu:** nový alebo upravený inzerát sa v katalógu zobrazí až po schválení administrátorom.
- **Ochrana dát:** inzerát môže upraviť alebo zmazať iba jeho autor, doručenie vidí iba kupujúci a predajca.

### Funkcionalita

- **Používatelia:**
  - registrácia a prihlásenie (OAuth2 password flow, JWT),
  - heslá hashované cez bcrypt,
  - IBAN v profile (je potrebný pred pridaním inzerátu).
- **Inzeráty:**
  - pridanie, úprava a zmazanie,
  - až 5 fotiek (JPEG, PNG, WebP, max. 5 MB) uložených v Cloudinary; obsah súboru sa kontroluje, či je to naozaj obrázok,
  - vyhľadávanie v názve a popise, filtre podľa kategórie a ceny, stránkovanie.
- **Moderácia:**
  - nový inzerát má stav `pending` a nie je verejný,
  - neschválený alebo zamietnutý inzerát sa nedá zobraziť ani kúpiť,
  - počas schvaľovania sa inzerát nedá upraviť,
  - úprava schváleného alebo zamietnutého inzerátu (aj pridanie fotky) ho vráti na schválenie.
- **Platby (Stripe Checkout):**
  - presné sumy v centoch, doprava je samostatná položka,
  - webhooky sú idempotentné: opakovaná udalosť Stripe nič nezaplatí ani nevráti dvakrát,
  - ak dvaja kupujúci zaplatia za ten istý tovar naraz, neskoršia platba sa automaticky refunduje.
- **Doručenie (Packeta, simulované):**
  - výber výdajného miesta / Z-BOXu a cena dopravy podľa hmotnosti tovaru,
  - po zaplatení sa vytvorí zásielka s číslom,
  - doručené → platba sa dokončí a predajcovi vznikne výplata,
  - vrátené → kupujúcemu sa vrátia peniaze cez Stripe a inzerát sa znova zverejní.
- **Výplaty:** po doručení vznikne výplata pre predajcu; administrátor ju po prevode na IBAN označí ako vyplatenú.
- **Admin panel** (samostatná aplikácia na porte 8001, prístup iba pre rolu `ADMIN`):
  - používatelia (vyhľadávanie),
  - inzeráty (schváliť / zamietnuť),
  - platby (iba prehľad),
  - doručenia (v preprave / pripravené na výdaj / doručené / vrátené),
  - výplaty (označiť ako vyplatené / zamietnuť).
- **Obmedzenie počtu požiadaviek** (slowapi) na endpointoch, napr. prihlásenie a registrácia 5 požiadaviek za minútu.

#### Prečo je Packeta simulovaná

Packeta neposkytuje testové prostredie a prístup k jej API vyžaduje podpísanú zmluvu. Preto je API modelované triedou `MockPacketaClient` (`app/service/packeta_service.py`). Rozhranie zodpovedá reálnym operáciám (overenie výdajného miesta, cenník, vytvorenie zásielky), takže v produkcii stačí nahradiť mock klientom nad `httpx`. Zmenu stavu doručenia (`app/service/delivery_service.py`) volá webhook `/api/v1/delivery/packeta_webhook` (s overením tokenu, pripravený pre reálnu integráciu) a v ukážke ju vykonáva administrátor v admin paneli.

### Použité technologické oblasti

1. **Web backend** – FastAPI, Pydantic v2, Uvicorn:
   - REST API s automatickou dokumentáciou (Swagger, `/docs`),
   - validácia vstupov a výstupov cez Pydantic schémy,
   - JWT autentifikácia a kontrola oprávnení na úrovni endpointov.
2. **Databázy** – PostgreSQL 15, SQLAlchemy 2, Alembic:
   - entity `User`, `Item`, `ItemImage`, `Delivery`, `Payment`, `Payout` s väzbami a kaskádovým mazaním,
   - verzovanie schémy cez Alembic migrácie (spúšťajú sa automaticky pri štarte API).
3. **HTTP a externé API:**
   - **Stripe** – Checkout Session, webhooky s overením podpisu, refundácie,
   - **Cloudinary** – ukladanie fotiek,
   - **Packeta** – simulovaný klient a webhook s overením tokenu.
4. **Používateľské rozhranie:**
   - webový frontend v Reacte (TypeScript, Vite, React Router),
   - admin panel v Pythone (SQLAdmin).
5. **Skriptovanie a automatizácia:**
   - Docker Compose (databáza, API, admin panel, frontend, Stripe CLI) s healthcheckom databázy,
   - skript `seed.py` s ukážkovými dátami, skript na vytvorenie administrátora.

### Požiadavky

- Docker a Docker Compose
- Stripe účet v testovacom režime (testovacie kľúče)
- Cloudinary účet (bezplatný) – potrebný iba na nahrávanie fotiek
- Voliteľne, na spúšťanie testov a vývoj bez Dockeru: Python 3.12, Node.js 20+

### Inštalácia

```bash
git clone <adresa repozitára>
cd markiian-liashkevych
cp .env.example .env
```

### Konfigurácia

Hodnoty sa nastavujú v súbore `.env` (šablóna je v `.env.example`):

| Premenná | Popis |
| --- | --- |
| `SECRET_KEY` | kľúč na podpisovanie JWT |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | prístup k databáze; databáza sa vytvorí pri prvom štarte |
| `DATABASE_URL` | iba pre spustenie bez Dockeru (Docker Compose si adresu skladá sám) |
| `STRIPE_SECRET_KEY` | Stripe Dashboard → Developers → API keys (test mode) |
| `STRIPE_WEBHOOK_SECRET` | hodnota `whsec_...`, ktorú vypíše `stripe listen` (pozri nižšie) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary dashboard |
| `PACKETA_WEBHOOK_SECRET` | ľubovoľný reťazec; Packeta ho posiela v hlavičke `X-Packeta-Token` |
| `PUBLIC_API_URL` | adresa frontendu, kam Stripe presmeruje po platbe (Docker: `http://localhost:3000`) |
| `ADMIN_SECRET_KEY` | kľúč pre session admin panelu |
| `ADMIN_HTTPS_ONLY` | `true`, ak admin panel beží cez HTTPS |

### Spustenie

```bash
docker compose up --build
```

Spustia sa kontajnery:

| Služba | Adresa | Popis |
| --- | --- | --- |
| `frontend` | http://localhost:3000 | webová aplikácia (nginx) |
| `api` | http://localhost:8000/docs | REST API a Swagger; pri štarte spustí `alembic upgrade head` |
| `admin` | http://localhost:8001/admin | admin panel (dostupný iba z lokálneho počítača) |
| `db` | `localhost:5432` | PostgreSQL 15, dáta sa ukladajú vo volume `postgres_data` |

**Ukážkové dáta** (25 schválených inzerátov, 3 inzeráty čakajúce na schválenie, 10 objednávok v rôznych stavoch):

```bash
docker compose exec api python seed.py
```

| E-mail | Rola | Heslo |
| --- | --- | --- |
| `admin@baracholka.sk` | administrátor | `password123` |
| `predajca@baracholka.sk` | predajca | `password123` |
| `kupujuci@baracholka.sk` | kupujúci | `password123` |

Iný (už zaregistrovaný) účet sa dá povýšiť na administrátora:

```bash
docker compose exec api python -m app.scripts.create_admin <email>
```

**Stripe webhooky lokálne** – služba `stripe` (Stripe CLI) preposiela udalosti zo Stripe do API. Spúšťa sa iba s profilom `stripe`:

```bash
docker compose --profile stripe up --build
docker compose logs stripe   # vypíše "Your webhook signing secret is whsec_..."
```

Hodnotu `whsec_...` vlož do `STRIPE_WEBHOOK_SECRET` v `.env` a kontajnery vytvor nanovo, aby načítali novú hodnotu (`restart` zmenený `.env` nenačíta):

```bash
docker compose up -d api admin
```

### Základné použitie

1. Na http://localhost:3000 sa zaregistruj, v profile nastav IBAN a pridaj inzerát s fotkami.
2. V admin paneli (http://localhost:8001/admin, účet `admin@baracholka.sk`) inzerát v sekcii *Inzeráty* schváľ – až potom sa zobrazí v katalógu.
3. Pod iným účtom (napr. `kupujuci@baracholka.sk`) inzerát otvor, vyber výdajné miesto Packeta a zaplať testovacou kartou `4242 4242 4242 4242` (ľubovoľný budúci dátum a CVC).
4. Po platbe sa objednávka zobrazí v *Moje objednávky* so stavom doručenia.
5. V admin paneli v sekcii *Doručenia* zmeň stav na *Doručené* – predajcovi vznikne výplata, ktorú v sekcii *Výplaty* označíš ako vyplatenú. Pri stave *Vrátené* sa kupujúcemu vrátia peniaze a inzerát sa znova zverejní.

API sa dá vyskúšať aj priamo v Swaggeri (http://localhost:8000/docs) – prihlásenie cez tlačidlo **Authorize** (do poľa `username` sa zadáva e-mail).

### Testy

**Backend** (129 testov, pytest) – bežia na SQLite v pamäti, Stripe, Packeta a Cloudinary sú nahradené fake objektmi, takže netreba kľúče ani sieť:

```bash
pip install -r requirements.txt
python -m pytest
```

Pokrývajú autentifikáciu a hraničné prípady JWT, prístupové práva, moderáciu inzerátov, celý platobný proces (opakované webhooky, dvaja kupujúci naraz, neúspešná refundácia), doručenie a vrátenie zásielky, výplaty a admin panel.

**Frontend** (41 testov, Vitest + Testing Library):

```bash
cd frontend
npm install
npm test
```

### Štruktúra projektu

```
app/
├── admin/          # admin panel (SQLAdmin): prihlásenie, pohľady a akcie
├── api/
│   ├── deps.py     # DB session a aktuálny používateľ
│   └── v1/endpoints/  # auth, users, items, delivery, payments
├── core/           # konfigurácia, databáza, JWT a bcrypt, rate limiter
├── models/         # SQLAlchemy modely
├── schemas/        # Pydantic schémy
├── scripts/        # create_admin.py
├── service/        # Packeta (mock), zmeny stavu doručenia, Cloudinary
└── main.py         # FastAPI aplikácia
alembic/            # migrácie databázy
frontend/           # React frontend (vlastný README)
tests/              # pytest testy
seed.py             # ukážkové dáta
docker-compose.yml
```

### Obmedzenia

- Packeta je simulovaná (nemá testové prostredie, API vyžaduje zmluvu).
- Výplata predajcovi sa neodosiela automaticky: administrátor peniaze prevedie na IBAN a výplatu označí ako vyplatenú. Automatizácia by bola možná cez Stripe Connect.
- Sumy sú v databáze uložené ako `Float`; vhodnejší by bol typ `Numeric`.

## Zdroje a použité nástroje

1. FastAPI: https://fastapi.tiangolo.com/
2. SQLAlchemy 2.0: https://docs.sqlalchemy.org/
3. Alembic: https://alembic.sqlalchemy.org/
4. Stripe API a Stripe CLI: https://docs.stripe.com/
5. SQLAdmin: https://aminalaee.github.io/sqladmin/
6. React: https://react.dev/, Vite: https://vite.dev/
7. Docker a Docker Compose: https://docs.docker.com/
8. AI nástroje:
   - Antigravity – konzultácia architektúry, ladenie chýb pri serializácii Pydantic schém,
   - Claude (Claude Code) – celý webový frontend (React), jeho Docker konfigurácia (nginx), služba Stripe CLI v Docker Compose, pomoc pri časti backendu (pravidlá moderácie inzerátov a ich testy, logovanie chýb Cloudinary) a kontrola projektu.

   Backend (API, databáza, platby, doručenie, admin panel) som približne na 90 % napísal sám.
