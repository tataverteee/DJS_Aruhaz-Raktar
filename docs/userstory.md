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

- A felhasználó bejelentkezik / POST

- A felhasználó lekérdezi a készletet / GET
- A felhasználó a vásárló adatait megtekinti / GET
- A felhasználó a vásárló adatait rögzíti / POST
- A felhasználó a vásárló megrendelését rögzíti / POST
- A felhasználó vásárlói megrendeléseket megtekint / GET

- A felhasználó látja a kiadásra váró megrendeléseket / GET
- A felhasználó áru kiadást rögzít / POST
- A felhasználó áru átvételt rögzít / POST
- A felhasználó a raktárban lévő áru mozgatását rögzíti / POST

- A felhasználó módosítja a termékek listáját / POST
- A felhasználó módosítja a terméktípusok listáját / POST
- A felhasználó a raktárba rendelhető termékeket megtekinti / GET
- A felhasználó terméket rendel a raktárba / POST
- A felhasználó a többi felhasználó adatait megtekinti / GET
- A felhasználó új felhasználót regisztrál / POST
- A felhasználó felhasználót töröl / POST
- A felhasználó felhasználót módosít / POST
- A felhasználó megtekinti a tevékenységi naplót / GET
- A felhasználó kimutatásokat készít és megtekint / GET
