# D-J-S New-Ark: Áruház Raktár

Egy kisebb raktár- és készletnyilvántartó rendszer áruházak számára. Nyilvántartja a termékeket, hosszabb távon pedig azt is, hogy az egyes termékek fizikailag hol találhatók, generált QR-kódok és vonalkódok segítségével.

A projekt egyben alap "template" is: egy kicsi étterem- és áruházkezelő rendszer, amelyen keresztül bemutathatók a további fejlesztési lehetőségek.

## Technológiák

| Réteg    | Technológia               |
| -------- | ------------------------- |
| Frontend | Vue 3 és Vite             |
| Backend  | Node.js és Express        |
| Adatbázis | SQLite                   |

## Projektstruktúra

```
DJS_Aruhaz-Raktar/
├── docs/
│   └── database_v0.6.dia        # Adatbázisterv (Dia diagram)
└── vue-project/
    ├── database/
    │   └── database.sqlite      # SQLite adatbázisfájl
    ├── server/
    │   ├── server.js            # Express API szerver
    │   └── db.js                # SQLite kapcsolat és lekérdezések
    └── src/
        └── components/
            └── RealRaktar.vue   # Raktár nézet
```

Az adatbázis felépítését a `docs/database_v0.6.dia` fájl dokumentálja. Megnyitható a [Dia](http://dia-installer.de/) programmal.

## Első lépések

### Előfeltételek

- [Node.js](https://nodejs.org/) (az aktuális LTS verzió ajánlott)
- npm

### Telepítés

```bash
git clone https://github.com/tataverteee/DJS_Aruhaz-Raktar.git
cd DJS_Aruhaz-Raktar/vue-project
npm install
```

### Futtatás

A backend indítása:

```bash
node server/server.js
```

A frontend indítása egy másik terminálban:

```bash
npm run dev
```

A Vite indításkor kiírja a helyi címet (általában `http://localhost:5173`).

## Hitelesítés (token alapú)

- `POST /api/login` `{ "username", "password" }` → `{ token, expiresAt, user }`
- Minden további kéréshez: `Authorization: Bearer <token>` fejléc
- `GET /api/me` – a tokenhez tartozó felhasználó
- `POST /api/logout` – a token törlése
- `POST /api/users` `{ "username", "password", "role" }` – új felhasználó (csak `user_register` joggal, pl. admin)

A tokenek a `tokens` táblában vannak, alapból 8 óráig érvényesek (`TOKEN_TTL_HOURS` környezeti változóval állítható). A végpontokat a `server/permissions.js` szerinti szerepkör-jogosultságok védik (`guest`, `warehouse`, `manager`, `admin`); jogosultság nélkül 403, token nélkül 401 a válasz.

A jelszavak a `users` táblában **sima szövegként** (plain text) vannak tárolva. Alap felhasználó: `admin` / `admin`.

## Mintaadatok

A `BackEnd/database/database.sqlite` kitalált mintaadatokkal érkezik: 25 vásárló, 33 termék 10 típusban, beszerzések, 18 vásárlói megrendelés (2026. szeptember–december), készletmozgások, tevékenységi napló és 2 kimutatás. Újra létrehozása (a meglévő adatbázisfájlt törli, ezért előtte állítsd le a backendet):

```bash
cd BackEnd
npm run seed
```

Ha az adatbázisfájl hiányzik, a backend indításkor (`npm start`) magától létrehozza ugyanezekkel az adatokkal. Másik adatbázisfájl a `DB_FILE` környezeti változóval adható meg.

| Felhasználó          | Jelszó    | Szerepkör              |
| -------------------- | --------- | ---------------------- |
| admin                | admin     | admin                  |
| raktaros1, raktaros2 | jelszo123 | warehouse (raktáros)   |
| vendeg1, vendeg2     | jelszo123 | guest (vendég)         |
| menedzser1           | jelszo123 | manager (menedzser)    |

A backend indításkor egy fix fejlesztői tokent is létrehoz az adminhoz: `69420` (`NODE_ENV=production` esetén nem).

Kézi API tesztek szerepkörönként a VS Code REST Client bővítményéhez (`humao.rest-client`):

| Fájl                     | Szerepkör | Token                                          |
| ------------------------ | --------- | ---------------------------------------------- |
| `FrontEnd/vendeg.http`   | vendég    | a fájl első kérése (`vendeg1` bejelentkezés)   |
| `FrontEnd/raktaros.http` | raktáros  | a fájl első kérése (`raktaros1` bejelentkezés) |
| `FrontEnd/admin.http`    | admin     | `69420`                                        |

A raktáros nem rögzíthet megrendelést, ezért a `raktaros.http` a kiadandó megrendelést a `69420`-as tokennel rögzíti. A használat részletei a fájlok elején olvashatók.

## Tervek

- Raktárkészlet-nyilvántartás (termékek, mennyiségek, helyek)
- Minden termékhez tárolási hely megadása
- Termékenként generált QR-kód és vonalkód
- Újrahasznosítható alap kisebb ügyviteli rendszerekhez (étterem/áruház)

## Csapat

Dobi László Márk, Jákli Milán, Salamon Botond.

## Licenc

Még nincs megadva licenc.
