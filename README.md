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

## Tervek

- Raktárkészlet-nyilvántartás (termékek, mennyiségek, helyek)
- Minden termékhez tárolási hely megadása
- Termékenként generált QR-kód és vonalkód
- Újrahasznosítható alap kisebb ügyviteli rendszerekhez (étterem/áruház)

## Csapat

Dobi László Márk, Jákli Milán, Salamon Botond.

## Licenc

Még nincs megadva licenc.
