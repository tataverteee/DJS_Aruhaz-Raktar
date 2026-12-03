# StockAid – Fejlesztői kézikönyv (API végpontok)

Ez a dokumentum a BackEnd összes végpontját, azok szerepét és a hozzájuk tartozó jogosultságokat írja le. A jogosultsági alap a `userstory.md`.

## 1. Áttekintés

- **Technológia:** Node.js + Express, `import { Router } from 'express'` (ES modulok)
- **Route-fájlok:** `server/routes/` (`items.js`, `stock.js`, `purchase.js`, `profiles.js`, `statistics.js`)
- **Alap útvonal:** minden végpont az `/api` alatt van, a route-fájl neve adja a második tagot (pl. `stock.js` → `/api/stock`)
- **Jogosultság-ellenőrzés:** `requirePermission('<jog_neve>')` middleware az `../auth.js`-ből
- **Jelenlegi állapot:** a végpontok **dummy** választ adnak (`{ message: '...' }`), üzleti logika még nincs

## 2. Szerepkörök

| Szerepkör | Feladata |
|---|---|
| **Vendég** | Termékkészletet néz, vásárlói megrendelést és vásárlói adatokat rögzít |
| **Raktáros** | Raktárkészletet néz, áru átvételt, kiadást és mozgatást rögzít |
| **Admin** | Mindent láthat és csinálhat: termék- és terméktípus-lista módosítása, raktárba rendelés, felhasználó-regisztráció, statisztikák |

Mindhárom szerepkör bejelentkezéssel kezdi a munkát.

## 3. Jogosultsági mátrix

| Funkció | Vendég | Raktáros | Admin |
|---|:---:|:---:|:---:|
| Termékkészlet lekérdezése | ✅ | ❌ | ✅ |
| Vásárlói megrendelés rögzítése | ✅ | ❌ | ✅ |
| Vásárlói adatok rögzítése | ✅ | ❌ | ✅ |
| Raktárkészlet lekérdezése | ❌ | ✅ | ✅ |
| Áru átvétel rögzítése | ❌ | ✅ | ✅ |
| Áru kiadás rögzítése | ❌ | ✅ | ✅ |
| Raktárban lévő áru mozgatásának rögzítése | ❌ | ✅ | ✅ |
| Termékek listájának módosítása | ❌ | ❌ | ✅ |
| Terméktípusok listájának módosítása | ❌ | ❌ | ✅ |
| Termék rendelése a raktárba | ❌ | ❌ | ✅ |
| Új felhasználó regisztrálása | ❌ | ❌ | ✅ |
| Statisztikák, kimutatások megtekintése és készítése | ❌ | ❌ | ✅ |

## 4. Végpontok összefoglalója

| Metódus | Útvonal | Szerep | Jog | Futtathatja |
|---|---|---|---|---|
| GET | `/api/items` | Termékkészlet lekérdezése | `product_stock_view` | Vendég, Admin |
| POST | `/api/items/:id` | Termék módosítása | `product_list_edit` | Admin |
| POST | `/api/items/types/:id` | Terméktípus módosítása | `product_type_list_edit` | Admin |
| POST | `/api/purchase` | Vásárlói megrendelés rögzítése | `customer_order_create`  | Vendég, Admin |
| GET | `/api/stock` | Raktárkészlet lekérdezése | `warehouse_stock_view` | Raktáros, Admin |
| POST | `/api/stock/order` | Termék rendelése a raktárba | `product_order_to_warehouse` | Admin |
| POST | `/api/stock/movein` | Áru átvétel rögzítése | `goods_receipt_create` | Raktáros, Admin |
| POST | `/api/stock/moveout` | Áru kiadás rögzítése | `goods_issue_create` | Raktáros, Admin |
| POST | `/api/stock/movement` | Raktáron belüli mozgatás rögzítése | `goods_movement_create` | Raktáros, Admin |
| GET | `/api/profiles/customers` | Vásárlói adatok lekérdezése | `customer_data_create` | Vendég, Admin |
| POST | `/api/profiles/customers/upload` | Vásárlói adatok rögzítése | `customer_data_create` | Vendég, Admin |
| POST | `/api/profiles/users/register` | Új felhasználó regisztrálása | `user_register` | Admin |
| GET | `/api/statistics` | Statisztikák, kimutatások | `statistics_view`  | Admin |

## 5. Végpontok részletesen

### 5.1 Termékek – `items.js` (`/api/items`)

#### `GET /api/items`
Termékkészlet (termékek listája) lekérdezése.
- **Jog:** `product_stock_view`
- **Szerepkör:** Vendég, Admin
- **Válasz:** a termékek listája *(jelenleg dummy `{ message }`)*

#### `POST /api/items/:id`
Egy termék módosítása.
- **Jog:** `product_list_edit`
- **Szerepkör:** Admin
- **Paraméter:** `:id`, a módosítandó termék azonosítója
- **Válasz:** a módosítás eredménye *(jelenleg dummy)*

#### `POST /api/items/types/:id`
Egy terméktípus módosítása.
- **Jog:** `product_type_list_edit`
- **Szerepkör:** Admin
- **Paraméter:** `:id`, a módosítandó terméktípus azonosítója
- **Válasz:** a módosítás eredménye *(jelenleg dummy)*

### 5.2 Vásárlói megrendelés – `purchase.js` (`/api/purchase`)

#### `POST /api/purchase`
Vásárlói megrendelés rögzítése.
- **Jog:** `customer_order_create` *(javasolt)*
- **Szerepkör:** Vendég, Admin
- **Törzs:** a megrendelés adatai *(a mezők még nincsenek rögzítve)*

### 5.3 Raktár – `stock.js` (`/api/stock`)

#### `GET /api/stock`
Raktárkészlet lekérdezése.
- **Jog:** `warehouse_stock_view`
- **Szerepkör:** Raktáros, Admin

#### `POST /api/stock/order`
Termék rendelése a raktárba (korábban: `/api/purchase/itembuy`).
- **Jog:** `product_order_to_warehouse`
- **Szerepkör:** Admin
- **Nyitott pont:** a végponton jelenleg **nincs `requirePermission`**, így bárki hívhatja

#### `POST /api/stock/movein`
Áru átvétel rögzítése.
- **Jog:** `goods_receipt_create`
- **Szerepkör:** Raktáros, Admin

#### `POST /api/stock/moveout`
Áru kiadás rögzítése.
- **Jog:** `goods_issue_create`
- **Szerepkör:** Raktáros, Admin

#### `POST /api/stock/movement`
A raktárban lévő áru mozgatásának rögzítése.
- **Jog:** `goods_movement_create`
- **Szerepkör:** Raktáros, Admin

### 5.4 Profilok – `profiles.js` (`/api/profiles`)

#### `GET /api/profiles/customers`
Vásárlói adatok lekérdezése. Az ügyfélrögzítő képernyő ezt használja a hasonló ügyfelek élő keresésére rögzítés közben.
- **Jog:** `customer_data_create`
- **Szerepkör:** Vendég, Admin
- **Lekérdezési paraméterek (tervezett):** `nev`, `cegnev`, `irsz`, `varos`, `utca`, `adoszam`, `email`, `telefon`, a keresés ezek alapján szűr
- **Nyitott pont:** nincs `requirePermission`; a user story-ban nincs külön „lekérdezés" funkció, érdemes felvenni

#### `POST /api/profiles/customers/upload`
Vásárlói adatok rögzítése.
- **Jog:** `customer_data_create`
- **Szerepkör:** Vendég, Admin
- **Törzs (tervezett, az űrlap alapján):**

```json
{
  "cegnev": "string(40)",
  "nev": "string(40), kötelező",
  "irsz": "string(4), kötelező",
  "megye": "string(30), kötelező",
  "varos": "string(30), kötelező",
  "utca": "string(50)",
  "adoszam": "string(13)",
  "email": "string(50), kötelező",
  "telefon": "string(11), kötelező"
}
```

- **Adatbázis:** az `ugyfelek` táblába kerül. A `varosid`-t az irányítószám és a város alapján a `varosok` táblából kell feloldani, a `cim` oszlop az `utca`, a `telefonszam` oszlop a `telefon` mező.
- **Nyitott pont:** nincs `requirePermission`

#### `POST /api/profiles/users/register`
Új felhasználó regisztrálása.
- **Jog:** `user_register`
- **Szerepkör:** Admin
- **Nyitott pont:** nincs `requirePermission`, ezért most bárki regisztrálhat felhasználót. Ez a legsürgősebb javítandó pont.

### 5.5 Statisztikák – `statistics.js` (`/api/statistics`)

#### `GET /api/statistics`
Statisztikák, kimutatások megtekintése és készítése.
- **Jog:** `statistics_view` *(javasolt)*
- **Szerepkör:** Admin
- **Nyitott pont:** nincs `requirePermission`

## 6. Adatmodell (ügyfelek)

```
Megyek    (id PK autoinc, megye varchar(30))
Varosok   (id PK autoinc, irszam varchar(4), varos varchar(30), megye FK → Megyek.id)
ugyfelek  (id PK autoinc, cegnev varchar(40), nev varchar(40), varosid FK → Varosok.id,
           cim varchar(50), adoszam varchar(13), email varchar(50), telefonszam varchar(11))
```

## 7. Frontend kapcsolat

Az `UgyfelRogzites.vue` képernyő a következőket használja:

| Művelet | Végpont |
|---|---|
| Hasonló ügyfelek élő keresése | `GET /api/profiles/customers` |
| Ügyfél rögzítése | `POST /api/profiles/customers/upload` |

A komponens `searchUrl` propja alapértelmezetten `/api/ugyfelek/hasonlo`. Ezt át kell állítani `/api/profiles/customers`-re, vagy a route-ot kell a komponens elvárásához igazítani. A keresés találatait a komponens ebben a formában várja:

```js
{ id, cegnev, nev, irsz, megye, varos, utca, adoszam, email, telefon, egyezes: ['email', 'varos'] }
```