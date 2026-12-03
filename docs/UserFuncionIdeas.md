# User Story

## Jogosultságok áttekintése

| Funkció | Vendég | Raktáros | Admin |
|---------|:------:|:--------:|:-----:|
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

---

## Vendég – profil

- A felhasználó bejelentkezik / POST
- A felhasználó lekérdezi a termékkészletet / GET
- A felhasználó a vásárló adatait tekinti meg / GET
- A felhasználó a vásárló adatait rögzíti / POST
- A felhasználó a vásárló megrendelését rögzíti / POST
- A felhasználó vásárlói megrendeléseket tekint meg / GET


---

## Raktáros – profil

- A felhasználó bejelentkezik / POST
- A felhasználó látja a kiadásra váró megrendeléseket / GET
- A felhasználó vásárlói megrendeléseket tekint meg / GET
- A felhasználó áru kiadást rögzít  / POST
- A felhasználó áru átvételt rögzít / POST
- A felhasználó lekérdezi a raktárkészletet / GET
- A felhasználó a raktárban lévő áru mozgatását rögzíti / POST

--- 

## Admin – profil

- A felhasználó bejelentkezik

- A felhasználó lekérdezi a termékkészletet / GET
- A felhasználó a vásárló adatait tekinti meg / GET
- A felhasználó a vásárló adatait rögzíti / POST
- A felhasználó a vásárló megrendelését rögzíti / POST
- A felhasználó vásárlói megrendeléseket tekint meg / GET

- A felhasználó látja a kiadásra váró megrendeléseket / GET
- A felhasználó vásárlói megrendeléseket tekint meg / GET
- A felhasználó áru kiadást rögzít  / POST
- A felhasználó áru átvételt rögzít / POST
- A felhasználó lekérdezi a raktárkészletet / GET
- A felhasználó a raktárban lévő áru mozgatását rögzíti / POST


- A felhasználó módosítja a termékek listáját / POST
- A felhasználó módosítja a terméktípusok listáját / POST
- A felhasználó a raktárba rendelhető termékeket megtekinti / GET
- A felhasználó terméket rendel a raktárba / POST
- A felhasználó a többi felhasználó adatait megtekinti / GET
- A felhasználó új felhasználót regisztrál / POST
- A felhasználó új felhasználót töröl / POST
- A felhasználó új felhasználót módosit / POST
- A felhasználó megtekinti a tevékenységi naplót / GET
- A felhasználó kimutatásokat csinál és tekint meg / GET
