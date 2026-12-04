# API tesztelés

Ez a dokumentum leírja, hogyan tesztelhető a raktárkezelő backend API-ja: melyik végpontot ki hívhatja, mit kell küldeni neki, és hogyan futtatható a teljes teszt egy paranccsal.

## Szerepkörök

| Betű | Szerepkör | `role` érték | Megjegyzés |
|:-:|---|---|---|
| `V` | Vendég | `guest` | vásárlók és megrendelések rögzítése |
| `R` | Raktáros | `warehouse` | raktári műveletek |
| `M` | Menedzser | `manager` | **jogai megegyeznek az adminéval** |
| – | Admin | `admin` | ugyanaz, mint a menedzser; a tesztben csak az előkészítéshez kell |

A jogosultságokat a `permissions.js` tartalmazza. A menedzser és az admin ugyanazt a teljes listát kapja (`ALL_PERMISSIONS`), így egy új jog mindkettőhöz automatikusan bekerül.

---

## Gyors teszt: `api-test.mjs`

Egyetlen paranccsal végigpróbál minden végpontot token nélkül és mindhárom szerepkörrel, lefuttatja az érvényesítéseket és egy felhasználó-életciklust.

### Helye

```
BackEnd/
├── package.json
├── api-test.mjs        ← ide
└── server/
    ├── server.js
    ├── auth.js
    ├── permissions.js
    ├── validate.js
    └── routes/
```

A szkript semmit nem importál a projektből, ezért máshonnan is futtatható, de itt a legkényelmesebb.

### Futtatás

Követelmény: Node 18+, és a backend fusson.

```bash
node api-test.mjs               # minden szerepkör + érvényesítések + életciklus
node api-test.mjs vendeg        # csak egy szerepkör: vendeg | raktaros | menedzser
node api-test.mjs admin         # csak az érvényesítések és az életciklus
```

Más cím vagy token (PowerShellben):

```powershell
$env:BASE_URL="http://localhost:3000"; node api-test.mjs
$env:ADMIN_TOKEN="69420"; node api-test.mjs
```

### Gomb a VS Code-ban

A `package.json`-ba:

```json
"scripts": {
  "test:api": "node api-test.mjs",
  "test:api:vendeg": "node api-test.mjs vendeg",
  "test:api:raktaros": "node api-test.mjs raktaros",
  "test:api:menedzser": "node api-test.mjs menedzser"
}
```

Ezután az **NPM Scripts** panelben mindegyik mellett lesz egy ▶ gomb.

### Mit csinál

1. **Előkészítés:** létrehozza a `vendeg1`, `raktaros1` és `menedzser1` felhasználót (jelszó: `jelszo123`), majd bejelentkezik velük. Ha már léteznek, a 409-et nem tekinti hibának.
2. **Jogosultsági mátrix:** minden végpontot meghív token nélkül (401-et vár) és mindhárom szerepkörrel. Ahol van joga, 2xx-et vár, ahol nincs, 403-at.
3. **Érvényesítések:** hibás adatokkal küld kéréseket, és ellenőrzi a hibakódot (lásd lent).
4. **Felhasználó-életciklus:** indulás előtt törli a korábbi `teszt_user...` felhasználókat, majd egy egyedi nevű felhasználót létrehoz, módosít és töröl.

### Példa kimenet

```
Jogosultsági mátrix  (http://localhost:3000)

Végpont                                             nincs  V  R  M
GET  /api/stock                                       ✓    ✓  ✓  ✓
POST /api/stock/movein                                ✓    ✓  ✓  ✓
...

Érvényesítések
  ✓ rossz jelszó (401)
  ...

Felhasználó-életciklus
  ✓ létrehozás (201)
  ✓ módosítás (200)
  ✓ törlés (200)

Minden teszt sikeres.
```

Hiba esetén a szkript a végén összesít, és 1-es kilépési kóddal áll meg.

---

## Végpontok

A `✅` jelöli, ki hívhatja a végpontot. Token nélkül mindegyik 401-et ad. A **test.http** oszlop a kézi teszt sorára mutat (VS Code-ban `Ctrl`+kattintás).

### Készlet

| Funkció | Végpont | Jog | V | R | M | Törzs / paraméter | test.http |
|---|---|---|:-:|:-:|:-:|---|:-:|
| Készlet lekérdezése | `GET /api/stock` | `stock_view` | ✅ | ✅ | ✅ | — | [L92](test.http#L92) |
| Áru átvétel | `POST /api/stock/movein` | `goods_receipt_create` | ❌ | ✅ | ✅ | `{ items: [{ productId, quantity }] }` | [L96](test.http#L96) |
| Áru kiadás | `POST /api/stock/moveout` | `goods_issue_create` | ❌ | ✅ | ✅ | `{ orderId, items: [...] }` | [L103](test.http#L103) |
| Áru mozgatása | `POST /api/stock/movement` | `goods_movement_create` | ❌ | ✅ | ✅ | `{ productId, quantity, fromLocation, toLocation }` | [L110](test.http#L110) |

### Termékek

| Funkció | Végpont | Jog | V | R | M | Törzs / paraméter | test.http |
|---|---|---|:-:|:-:|:-:|---|:-:|
| Termék módosítása | `POST /api/items/:id` | `product_list_edit` | ❌ | ❌ | ✅ | `{ name, ... }` | [L127](test.http#L127) |
| Terméktípus módosítása | `POST /api/items/types/:id` | `product_type_list_edit` | ❌ | ❌ | ✅ | `{ name }` | [L134](test.http#L134) |

### Beszerzés és megrendelések

| Funkció | Végpont | Jog | V | R | M | Törzs / paraméter | test.http |
|---|---|---|:-:|:-:|:-:|---|:-:|
| Raktárba rendelhető termékek | `GET /api/purchase/products` | `product_order_to_warehouse` | ❌ | ❌ | ✅ | — | [L144](test.http#L144) |
| Termék rendelése a raktárba | `POST /api/purchase` | `product_order_to_warehouse` | ❌ | ❌ | ✅ | `{ items: [...] }` | [L148](test.http#L148) |
| Vásárlói megrendelések | `GET /api/purchase/customerbuy` | `customer_order_view` | ✅ | ✅ | ✅ | — | [L155](test.http#L155) |
| Kiadásra váró megrendelések | `GET /api/purchase/customerbuy/pending` | `pending_orders_view` | ❌ | ✅ | ✅ | — | [L159](test.http#L159) |
| Vásárlói megrendelés rögzítése | `POST /api/purchase/customerbuy` | `customer_order_create` | ✅ | ❌ | ✅ | `{ customerId, items: [...] }` | [L163](test.http#L163) |

### Vásárlók

| Funkció | Végpont | Jog | V | R | M | Törzs / paraméter | test.http |
|---|---|---|:-:|:-:|:-:|---|:-:|
| Vásárlók keresése | `GET /api/profiles/customers` | `customer_data_view` | ✅ | ❌ | ✅ | `?nev=&email=&telefon=...` (min. 2 karakter) | [L181](test.http#L181) |
| Vásárló rögzítése | `POST /api/profiles/customers/upload` | `customer_data_create` | ✅ | ❌ | ✅ | `{ name, email?, phone?, address? }` | [L185](test.http#L185) |

### Felhasználók

| Funkció | Végpont | Jog | V | R | M | Törzs / paraméter | test.http |
|---|---|---|:-:|:-:|:-:|---|:-:|
| Felhasználók listája | `GET /api/profiles/users` | `user_view` | ❌ | ❌ | ✅ | válaszban `id` is | [L38](test.http#L38) |
| Új felhasználó | `POST /api/profiles/users/register` | `user_register` | ❌ | ❌ | ✅ | `{ username, password, role }` | [L71](test.http#L71) |
| Felhasználó módosítása | `POST /api/profiles/users/:id` | `user_edit` | ❌ | ❌ | ✅ | `{ username?, role? }` | [L78](test.http#L78) |
| Felhasználó törlése | `POST /api/profiles/users/:id/delete` | `user_delete` | ❌ | ❌ | ✅ | — | [L85](test.http#L85) |

### Statisztika és napló

| Funkció | Végpont | Jog | V | R | M | Törzs / paraméter | test.http |
|---|---|---|:-:|:-:|:-:|---|:-:|
| Statisztikák | `GET /api/statistics` | `statistics_manage` | ❌ | ❌ | ✅ | — | [L195](test.http#L195) |
| Kimutatások listája | `GET /api/statistics/reports` | `statistics_manage` | ❌ | ❌ | ✅ | — | [L199](test.http#L199) |
| Új kimutatás | `POST /api/statistics/reports` | `statistics_manage` | ❌ | ❌ | ✅ | `{ type, from?, to? }` (ÉÉÉÉ-HH-NN) | [L203](test.http#L203) |
| Tevékenységi napló | `GET /api/activity` | `activity_log_view` | ❌ | ❌ | ✅ | `?user=&action=&from=&to=&page=&limit=` | [L210](test.http#L210) |

---

## Érvényesítések

Ezeket a gyors teszt adminnal futtatja.

| Eset | Végpont | Várt kód |
|---|---|:-:|
| Rossz jelszó | `POST /api/login` | 401 |
| Foglalt felhasználónév | `POST /api/profiles/users/register` | 409 |
| Kiadás `orderId` nélkül | `POST /api/stock/moveout` | 400 |
| Mozgatás azonos forrás- és célhellyel | `POST /api/stock/movement` | 400 |
| Megrendelés üres tétellistával | `POST /api/purchase/customerbuy` | 400 |
| Megrendelés 0 mennyiséggel | `POST /api/purchase/customerbuy` | 400 |
| Kimutatás hibás dátummal | `POST /api/statistics/reports` | 400 |
| Termék nem szám azonosítóval | `POST /api/items/abc` | 400 |
| Terméktípus azonosító nélkül | `POST /api/items/types` | 400 |

A tételek (`items`) minden elemében a `productId` és a `quantity` pozitív egész szám kell legyen. A dátumok formátuma `ÉÉÉÉ-HH-NN`, és a `from` nem lehet későbbi, mint a `to`.

---

## A `server.js` követelményei

A tesztek csak akkor működnek, ha a `server.js` így néz ki. A sorrend számít:

```js
app.use(express.json())          // ← a routerek ELŐTT

app.use('/api/stock', stockRouter)
app.use('/api/items', itemsRouter)
app.use('/api/purchase', purchaseRouter)
app.use('/api/profiles', profilesRouter)
app.use('/api/statistics', statisticsRouter)
app.use('/api/activity', activityRouter)
```

A régi, közvetlenül a `server.js`-be írt útvonalakat (`/api/statistics`, `/api/reports`, `/api/customers`, `/api/orders`) törölni kell, mert elnyelhetik a routerek kéréseit.

---

## Hibaelhárítás

| Tünet | Ok | Megoldás |
|---|---|---|
| `A szerver nem érhető el` | nem fut a backend, vagy rossz a cím | indítsd el (`npm start`), vagy állítsd be a `BASE_URL`-t |
| Egy végpont **404** minden szerepkörre | a router nincs bekötve, vagy rossz címen van | `app.use('/api/...', ...)` a `server.js`-ben |
| Érvényes POST-ra **400** | az `express.json()` a router után van | tedd az `express.json()`-t a routerek elé |
| Egy szerepkör oszlopa hiányzik („Kihagyott szerepkörök") | a tesztfelhasználó nem jött létre, vagy más a jelszava | nézd meg a kiírt okot; ha más a jelszava, töröld a felhasználót |
| „a regisztráció válaszában nincs user.id" | régi `profiles.js` fut | cseréld le, és **indítsd újra a backendet** |
| Életciklus: létrehozás **409** | régi tesztfelhasználó maradt | az új szkript ezt automatikusan takarítja |

---

## Kézi teszt: `test.http`

Egy-egy kérés kipróbálásához a `test.http` fájl is használható (**REST Client** vagy **httpYac** bővítménnyel, a kérés fölötti „Send Request" gombbal). Felülről lefelé futtasd: előbb a tesztfelhasználók létrehozását, utána a szerepkörös kéréseket.

A dokumentumban szereplő sorszámok a mostani `test.http`-hez tartoznak. Ha a fájlba új kérést szúrsz be, eltolódnak.
