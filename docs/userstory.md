# User Story

## Jogosultságok áttekintése

| Funkció | Vendég | Raktáros | Admin |
|---------|:------:|:--------:|:-----:|
| Bejelentkezés (`POST`) | ✅ | ✅ | ✅ |
| Készlet lekérdezése (`GET`) | ✅ | ✅ | ✅ |
| Vásárlói adatok megtekintése (`GET`) | ✅ | ❌ | ✅ |
| Vásárlói adatok rögzítése (`POST`) | ✅ | ❌ | ✅ |
| Vásárlói megrendelés rögzítése (`POST`) | ✅ | ❌ | ✅ |
| Vásárlói megrendelések megtekintése (`GET`) | ✅ | ✅ | ✅ |
| Kiadásra váró megrendelések megtekintése (`GET`) | ❌ | ✅ | ✅ |
| Áru átvétel rögzítése (`POST`) | ❌ | ✅ | ✅ |
| Áru kiadás rögzítése (`POST`) | ❌ | ✅ | ✅ |
| Raktárban lévő áru mozgatásának rögzítése (`POST`) | ❌ | ✅ | ✅ |
| Termékek listájának módosítása (`POST`) | ❌ | ❌ | ✅ |
| Terméktípusok listájának módosítása (`POST`) | ❌ | ❌ | ✅ |
| Raktárba rendelhető termékek megtekintése (`GET`) | ❌ | ❌ | ✅ |
| Termék rendelése a raktárba (`POST`) | ❌ | ❌ | ✅ |
| Felhasználók adatainak megtekintése (`GET`) | ❌ | ❌ | ✅ |
| Új felhasználó regisztrálása (`POST`) | ❌ | ❌ | ✅ |
| Felhasználó adatainak módosítása (`POST`) | ❌ | ❌ | ✅ |
| Felhasználó törlése (`POST`) | ❌ | ❌ | ✅ |
| Tevékenységi napló megtekintése (`GET`) | ❌ | ❌ | ✅ |
| Statisztikák, kimutatások megtekintése és készítése (`GET`) | ❌ | ❌ | ✅ |

---

## Vendég – profil

- A felhasználó bejelentkezik / POST
- A felhasználó lekérdezi a készletet / GET
- A felhasználó a vásárló adatait megtekinti / GET
- A felhasználó a vásárló adatait rögzíti / POST
- A felhasználó a vásárló megrendelését rögzíti / POST
- A felhasználó vásárlói megrendeléseket megtekint / GET

---

## Raktáros – profil

- A felhasználó bejelentkezik / POST
- A felhasználó látja a kiadásra váró megrendeléseket / GET
- A felhasználó vásárlói megrendeléseket megtekint / GET
- A felhasználó áru kiadást rögzít / POST
- A felhasználó áru átvételt rögzít / POST
- A felhasználó lekérdezi a készletet / GET
- A felhasználó a raktárban lévő áru mozgatását rögzíti / POST

---

## Admin – profil

- A felhasználó bejelentkezik / POST `/api/login`

- A felhasználó lekérdezi a készletet / GET `/api/stock`
- A felhasználó a vásárló adatait megtekinti / GET `/api/profiles/customers`
- A felhasználó a vásárló adatait rögzíti / POST `/api/profiles/customers/upload`
- A felhasználó a vásárló megrendelését rögzíti / POST `/api/purchase/customerbuy`
- A felhasználó vásárlói megrendeléseket megtekint / GET `/api/purchase/customerbuy`

- A felhasználó látja a kiadásra váró megrendeléseket / GET `/api/purchase/customerbuy/pending`
- A felhasználó áru kiadást rögzít / POST `/api/stock/moveout`
- A felhasználó áru átvételt rögzít / POST `/api/stock/movein`
- A felhasználó a raktárban lévő áru mozgatását rögzíti / POST `/api/stock/movement`

- A felhasználó módosítja a termékek listáját / POST `/api/items/:id`
- A felhasználó módosítja a terméktípusok listáját / POST `/api/items/types/:id`
- A felhasználó a raktárba rendelhető termékeket megtekinti / GET `/api/purchase/products`
- A felhasználó terméket rendel a raktárba / POST `/api/purchase`
- A felhasználó a többi felhasználó adatait megtekinti / GET `/api/profiles/users`
- A felhasználó új felhasználót regisztrál / POST `/api/profiles/users/register`
- A felhasználó felhasználót töröl / POST `/api/profiles/users/:id/delete`
- A felhasználó felhasználót módosít / POST `/api/profiles/users/:id`
- A felhasználó megtekinti a tevékenységi naplót / GET `/api/activity`
- A felhasználó statisztikai adatokat megtekint / GET `/api/statistics`
- A felhasználó kimutatásokat készít / POST `/api/statistics/reports`
- A felhasználó kimutatásokat megtekint / GET `/api/statistics/reports`