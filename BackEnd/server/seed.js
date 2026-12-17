// Mintaadatok: az adatbázis létrehozása és feltöltése.
//
//   cd BackEnd
//   npm run seed      -> törli és újra létrehozza a database/database.sqlite fájlt
//
// A szerver is ezt hívja, ha induláskor nincs adatbázisfájl.
// Minden adat rögzített (nincs véletlen), így a fájl bármikor ugyanígy újragenerálható.
// Bejelentkezés: admin / admin, a többi felhasználó jelszava: jelszo123
//
// A készletmozgásokat, megrendeléseket és beszerzéseket egy kis "szimuláció" állítja elő
// ugyanazokkal a szabályokkal, mint az API (services/), majd a végén ellenőrizzük, hogy
// minden stimmel: készlet = raktárhelyek összege = készletmozgások összege, a foglalás
// sosem nagyobb a készletnél, és sehol nem lett negatív a készlet.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sequelize from './db.js'
import {
  User,
  Megye,
  Varos,
  Ugyfel,
  Fizetesimod,
  ItemType,
  Item,
  ItemLocation,
  StockMovement,
  PurchaseOrder,
  PurchaseOrderItem,
  Szamla,
  Szamlatetel,
  ActionLog,
  Report,
} from './models/index.js'
import { addDays } from './dates.js'
import { salePrice } from './services/inventory.js'
import { customerError } from './services/customers.js'
import { REPORT_TYPES, generateReport } from './services/statistics.js'

// ---- Törzsadatok ---------------------------------------------------------------

const JELSZO = 'jelszo123'

// [userId, felhasználónév, jelszó, szerepkör]
const FELHASZNALOK = [
  [1, 'admin', 'admin', 'admin'],
  [2, 'raktaros1', JELSZO, 'warehouse'],
  [3, 'vendeg1', JELSZO, 'guest'],
  [4, 'menedzser1', JELSZO, 'manager'],
  [5, 'raktaros2', JELSZO, 'warehouse'],
  [6, 'vendeg2', JELSZO, 'guest'],
]

const MEGYEK = [
  'Budapest',
  'Bács-Kiskun',
  'Baranya',
  'Békés',
  'Borsod-Abaúj-Zemplén',
  'Csongrád-Csanád',
  'Fejér',
  'Győr-Moson-Sopron',
  'Hajdú-Bihar',
  'Heves',
  'Jász-Nagykun-Szolnok',
  'Komárom-Esztergom',
  'Nógrád',
  'Pest',
  'Somogy',
  'Szabolcs-Szatmár-Bereg',
  'Tolna',
  'Vas',
  'Veszprém',
  'Zala',
]

// [irányítószám, település, megye]
const VAROSOK = [
  ['1011', 'Budapest', 'Budapest'],
  ['1052', 'Budapest', 'Budapest'],
  ['1066', 'Budapest', 'Budapest'],
  ['1073', 'Budapest', 'Budapest'],
  ['1085', 'Budapest', 'Budapest'],
  ['1095', 'Budapest', 'Budapest'],
  ['1111', 'Budapest', 'Budapest'],
  ['1117', 'Budapest', 'Budapest'],
  ['1138', 'Budapest', 'Budapest'],
  ['1146', 'Budapest', 'Budapest'],
  ['2000', 'Szentendre', 'Pest'],
  ['2030', 'Érd', 'Pest'],
  ['2040', 'Budaörs', 'Pest'],
  ['2100', 'Gödöllő', 'Pest'],
  ['2400', 'Dunaújváros', 'Fejér'],
  ['2500', 'Esztergom', 'Komárom-Esztergom'],
  ['2600', 'Vác', 'Pest'],
  ['2700', 'Cegléd', 'Pest'],
  ['2800', 'Tatabánya', 'Komárom-Esztergom'],
  ['3100', 'Salgótarján', 'Nógrád'],
  ['3300', 'Eger', 'Heves'],
  ['3525', 'Miskolc', 'Borsod-Abaúj-Zemplén'],
  ['3700', 'Kazincbarcika', 'Borsod-Abaúj-Zemplén'],
  ['4024', 'Debrecen', 'Hajdú-Bihar'],
  ['4026', 'Debrecen', 'Hajdú-Bihar'],
  ['4200', 'Hajdúszoboszló', 'Hajdú-Bihar'],
  ['4400', 'Nyíregyháza', 'Szabolcs-Szatmár-Bereg'],
  ['5000', 'Szolnok', 'Jász-Nagykun-Szolnok'],
  ['5600', 'Békéscsaba', 'Békés'],
  ['6000', 'Kecskemét', 'Bács-Kiskun'],
  ['6500', 'Baja', 'Bács-Kiskun'],
  ['6720', 'Szeged', 'Csongrád-Csanád'],
  ['6722', 'Szeged', 'Csongrád-Csanád'],
  ['7100', 'Szekszárd', 'Tolna'],
  ['7400', 'Kaposvár', 'Somogy'],
  ['7621', 'Pécs', 'Baranya'],
  ['8000', 'Székesfehérvár', 'Fejér'],
  ['8200', 'Veszprém', 'Veszprém'],
  ['8900', 'Zalaegerszeg', 'Zala'],
  ['9021', 'Győr', 'Győr-Moson-Sopron'],
  ['9400', 'Sopron', 'Győr-Moson-Sopron'],
  ['9700', 'Szombathely', 'Vas'],
]

// [cégnév, név, irsz, település, utca, adószám, e-mail, telefon]
// Az 1-es az áruház saját cége (a megrendelések eladója). A 2–19. vásárló a rendszer
// indulásakor került be, a 20–25. a rendszerben lett rögzítve (lásd ESEMENYEK).
const UGYFELEK = [
  ['D-J-S New-Ark Kft.', 'New-Ark Áruház', '1095', 'Budapest', 'Raktár utca 5.', '26754312-2-43', 'info@djs-newark.example.com', '0613456789'],
  [null, 'Kiss Péter', '1111', 'Budapest', 'Bartók Béla út 12.', null, 'kiss.peter@example.com', '06301234567'],
  [null, 'Nagy Anna', '4024', 'Debrecen', 'Piac utca 20.', null, 'nagy.anna@example.com', '06205554321'],
  ['Kovács Építő Kft.', 'Kovács László', '6720', 'Szeged', 'Kárász utca 8.', '13579246-2-06', 'rendeles@kovacsepito.example.com', '0662345678'],
  [null, 'Szabó Erzsébet', '3525', 'Miskolc', 'Széchenyi István út 33.', null, 'szabo.erzsebet@example.net', '06703216549'],
  ['Horváth és Társa Bt.', 'Horváth Gábor', '7621', 'Pécs', 'Király utca 15.', '24681357-2-02', 'horvath.gabor@example.org', '06209876543'],
  [null, 'Tóth Katalin', '9021', 'Győr', 'Baross Gábor út 4.', null, 'toth.katalin@example.com', '06301112233'],
  [null, 'Varga Tamás', '4400', 'Nyíregyháza', 'Kossuth tér 2.', null, 'varga.tamas@example.com', '06704445566'],
  ['Molnár Kertészet Kft.', 'Molnár Zsófia', '6000', 'Kecskemét', 'Rákóczi út 21.', '11223344-2-03', 'info@molnarkert.example.com', '0676555123'],
  [null, 'Farkas Bence', '8000', 'Székesfehérvár', 'Fő utca 9.', null, 'farkas.bence@example.net', '06307778899'],
  [null, 'Balogh Ildikó', '9700', 'Szombathely', 'Fő tér 30.', null, 'balogh.ildiko@example.com', '06209990011'],
  ['Papp és Fia Kft.', 'Papp István', '5000', 'Szolnok', 'Baross utca 7.', '55667788-2-16', 'papp.istvan@example.org', '0656555221'],
  [null, 'Takács Réka', '2800', 'Tatabánya', 'Fő tér 5.', null, 'takacs.reka@example.com', '06301239876'],
  [null, 'Juhász Márton', '7400', 'Kaposvár', 'Fő utca 18.', null, 'juhasz.marton@example.net', '06706667788'],
  ['Lakatos Bútor Kft.', 'Lakatos Ernő', '2030', 'Érd', 'Budai út 40.', '99887766-2-13', 'iroda@lakatosbutor.example.com', '0623123456'],
  [null, 'Mészáros Judit', '8200', 'Veszprém', 'Óváros tér 3.', null, 'meszaros.judit@example.com', '06203334455'],
  [null, 'Oláh Dániel', '5600', 'Békéscsaba', 'Andrássy út 10.', null, 'olah.daniel@example.com', '06308887766'],
  ['Simon Gépház Kft.', 'Simon Attila', '8900', 'Zalaegerszeg', 'Kossuth Lajos utca 25.', '44332211-2-20', 'szerviz@simongephaz.example.com', '0692555443'],
  [null, 'Fekete Lilla', '9400', 'Sopron', 'Várkerület 50.', null, 'fekete.lilla@example.org', '06701230987'],
  [null, 'Szilágyi Bálint', '3300', 'Eger', 'Dobó István tér 1.', null, 'szilagyi.balint@example.com', '06304561237'],
  [null, 'Török Hajnalka', '1052', 'Budapest', 'Váci utca 22.', null, 'torok.hajnalka@example.com', '06209871234'],
  ['Németh Szerviz Bt.', 'Németh Krisztián', '1117', 'Budapest', 'Október huszonharmadika utca 6.', '77665544-1-43', 'info@nemethszerviz.example.com', '06309998877'],
  [null, 'Pintér Anikó', '2100', 'Gödöllő', 'Szabadság tér 4.', null, 'pinter.aniko@example.net', '06706543210'],
  [null, 'Vass Gergely', '6722', 'Szeged', 'Tisza Lajos körút 41.', null, 'vass.gergely@example.com', '06301472583'],
  [null, 'Bodnár Tímea', '4026', 'Debrecen', 'Bethlen utca 11.', null, 'bodnar.timea@example.com', '06203692581'],
]
const SAJAT_CEG = 1
const ELSO_RENDSZERBEN_ROGZITETT_UGYFEL = 20

const FIZETESI_MODOK = ['Készpénz', 'Bankkártya', 'Átutalás', 'Utánvét']

// [név, haszonkulcs]
const TIPUSOK = [
  ['Kötőelemek', 0.45],
  ['Kéziszerszámok', 0.35],
  ['Elektromos gépek', 0.25],
  ['Festékek', 0.3],
  ['Ragasztók', 0.4],
  ['Világítás', 0.35],
  ['Villanyszerelés', 0.3],
  ['Vízszerelés', 0.3],
  ['Munkavédelem', 0.5],
  ['Kerti eszközök', 0.35],
]

// [név, típus (TIPUSOK sorszáma 1-től), beszerzési ár (Ft), alapértelmezett hely, nyitókészlet [[hely, db]]]
const TERMEKEK = [
  ['Csavar M6x40 (100 db/doboz)', 1, 890, 'A-01', [['A-01', 40], ['R-01', 20]]],
  ['Csavar M8x60 (50 db/doboz)', 1, 1150, 'A-02', [['A-02', 45]]],
  ['Facsavar 4x40 (200 db/doboz)', 1, 1290, 'A-03', [['A-03', 50]]],
  ['Tipli 8 mm (100 db)', 1, 650, 'A-04', [['A-04', 70]]],
  ['Alátét M8 (100 db)', 1, 420, 'A-05', [['A-05', 80]]],
  ['Kalapács 500 g', 2, 2490, 'B-01', [['B-01', 25]]],
  ['Csavarhúzó készlet 6 részes', 2, 3290, 'B-02', [['B-02', 20]]],
  ['Vízmérték 60 cm', 2, 2790, 'B-03', [['B-03', 15]]],
  ['Mérőszalag 5 m', 2, 1590, 'B-04', [['B-04', 40]]],
  ['Fogó készlet 3 részes', 2, 4990, 'B-05', [['B-05', 12]]],
  ['Akkus fúró-csavarozó 18 V', 3, 24990, 'C-01', [['C-01', 6], ['R-03', 4]]],
  ['Sarokcsiszoló 125 mm', 3, 15990, 'C-02', [['C-02', 8]]],
  ['Szúrófűrész 650 W', 3, 18490, 'C-03', [['C-03', 6]]],
  ['Ütvefúró 750 W', 3, 16990, 'C-04', [['C-04', 7]]],
  ['Beltéri falfesték fehér 10 l', 4, 6490, 'D-01', [['D-01', 25], ['R-02', 15]]],
  ['Zománcfesték fehér 0,75 l', 4, 2890, 'D-02', [['D-02', 30]]],
  ['Festőhenger 18 cm', 4, 990, 'D-03', [['D-03', 50]]],
  ['Ecsetkészlet 5 részes', 4, 1490, 'D-04', [['D-04', 35]]],
  ['Szerelőragasztó 290 ml', 5, 1290, 'D-05', [['D-05', 60]]],
  ['Szilikon tömítő fehér 280 ml', 5, 990, 'D-06', [['D-06', 70]]],
  ['Pillanatragasztó 3 g', 5, 450, 'D-07', [['D-07', 100]]],
  ['LED izzó E27 9 W', 6, 690, 'E-01', [['E-01', 150]]],
  ['LED fénycső 120 cm', 6, 2190, 'E-02', [['E-02', 40]]],
  ['Mozgásérzékelős lámpa', 6, 5490, 'E-03', [['E-03', 12]]],
  ['Hosszabbító 5 m, 3 aljzatos', 7, 2390, 'E-04', [['E-04', 30]]],
  ['Villanykapcsoló fehér', 7, 890, 'E-05', [['E-05', 80]]],
  ['Kábel MT 3x1,5 (méter)', 7, 390, 'E-06', [['E-06', 500]]],
  ['Csaptelep mosdóhoz', 8, 8990, 'F-01', [['F-01', 10]]],
  ['Teflonszalag 12 m', 8, 290, 'F-02', [['F-02', 120]]],
  ['PVC cső 32 mm (2 m)', 8, 1190, 'F-03', [['F-03', 60]]],
  ['Munkavédelmi kesztyű (pár)', 9, 590, 'F-04', [['F-04', 200]]],
  ['Védőszemüveg', 9, 1290, 'F-05', [['F-05', 45]]],
  // új termék: még nincs készlete és raktárhelye, a 5. beszerzéssel van megrendelve
  ['Kerti locsolótömlő 25 m', 10, 6990, null, []],
]

// ---- Események (időrendben, budapesti idő szerint) ------------------------------
//  regisztracio: új felhasználó         { ki, user }
//  ugyfel:       új vásárló rögzítése    { ki, vevo }
//  rendeles:     vásárlói megrendelés    { id, ki, vevo, fizmod, tetelek: [[termék, db]], teljesites? }
//  kiadas:       áru kiadás              { rendeles, ki, tetelek: [[termék, db, hely?]] }
//  beszerzes:    termék rendelése a raktárba { id, ki, tetelek: [[termék, db]] }
//  atvetel:      áru átvétel             { ki, tetelek: [[termék, db, hely?]] }
//  mozgatas:     áru mozgatás            { ki, termek, db, honnan, hova }
//  kimutatas:    kimutatás készítése     { id, ki, tipus, from, to }
const NYITAS = '2026-09-01 08:00' // a nyitókészlet felvétele
const ESEMENYEK = [
  ['2026-09-01 07:30', 'regisztracio', { ki: 'admin', user: 2 }],
  ['2026-09-01 07:32', 'regisztracio', { ki: 'admin', user: 3 }],
  ['2026-09-01 07:34', 'regisztracio', { ki: 'admin', user: 4 }],
  ['2026-09-01 07:36', 'regisztracio', { ki: 'admin', user: 5 }],
  ['2026-09-01 07:38', 'regisztracio', { ki: 'admin', user: 6 }],
  ['2026-09-08 10:20', 'rendeles', { id: 1, ki: 'vendeg1', vevo: 2, fizmod: 2, tetelek: [[6, 1], [9, 2], [31, 5]] }],
  ['2026-09-09 09:10', 'kiadas', { rendeles: 1, ki: 'raktaros1', tetelek: [[6, 1], [9, 2], [31, 5]] }],
  ['2026-09-12 11:05', 'rendeles', { id: 2, ki: 'vendeg1', vevo: 4, fizmod: 3, tetelek: [[1, 20], [3, 15], [4, 10], [11, 2]] }],
  ['2026-09-14 10:00', 'beszerzes', { id: 1, ki: 'admin', tetelek: [[1, 100], [3, 60], [22, 200], [31, 150]] }],
  ['2026-09-14 13:30', 'kiadas', { rendeles: 2, ki: 'raktaros1', tetelek: [[1, 20], [3, 15], [4, 10], [11, 2]] }],
  ['2026-09-18 10:00', 'atvetel', { ki: 'raktaros1', tetelek: [[1, 100], [3, 60], [22, 200], [31, 150]] }],
  ['2026-09-19 15:40', 'rendeles', { id: 3, ki: 'vendeg2', vevo: 3, fizmod: 1, tetelek: [[15, 2], [17, 2], [18, 1]] }],
  ['2026-09-21 09:30', 'kiadas', { rendeles: 3, ki: 'raktaros2', tetelek: [[15, 2], [17, 2], [18, 1]] }],
  ['2026-09-26 10:45', 'rendeles', { id: 4, ki: 'vendeg1', vevo: 9, fizmod: 3, tetelek: [[31, 40], [32, 10], [29, 20]] }],
  ['2026-09-28 08:50', 'kiadas', { rendeles: 4, ki: 'raktaros1', tetelek: [[31, 40], [32, 10], [29, 20]] }],
  ['2026-10-03 14:15', 'rendeles', { id: 5, ki: 'vendeg2', vevo: 5, fizmod: 2, tetelek: [[22, 10], [26, 4], [25, 1]] }],
  ['2026-10-05 09:30', 'beszerzes', { id: 2, ki: 'admin', tetelek: [[11, 12], [12, 10], [14, 8]] }],
  ['2026-10-05 10:40', 'kiadas', { rendeles: 5, ki: 'raktaros2', tetelek: [[22, 10], [26, 4], [25, 1]] }],
  ['2026-10-09 11:00', 'atvetel', { ki: 'raktaros1', tetelek: [[11, 12], [12, 10], [14, 8]] }],
  ['2026-10-10 09:55', 'rendeles', { id: 6, ki: 'vendeg1', vevo: 12, fizmod: 3, tetelek: [[11, 5], [12, 3], [14, 2], [2, 10]] }],
  ['2026-10-12 08:40', 'kiadas', { rendeles: 6, ki: 'raktaros1', tetelek: [[11, 5], [12, 3], [14, 2], [2, 10]] }],
  ['2026-10-14 14:30', 'ugyfel', { ki: 'vendeg2', vevo: 20 }],
  ['2026-10-17 16:20', 'rendeles', { id: 7, ki: 'vendeg2', vevo: 7, fizmod: 4, tetelek: [[28, 1], [29, 2], [30, 3]] }],
  ['2026-10-19 09:15', 'kiadas', { rendeles: 7, ki: 'raktaros2', tetelek: [[28, 1], [29, 2], [30, 3]] }],
  ['2026-10-24 10:30', 'rendeles', { id: 8, ki: 'vendeg1', vevo: 15, fizmod: 3, tetelek: [[3, 20], [19, 12], [21, 10], [10, 2]] }],
  ['2026-10-26 08:45', 'kiadas', { rendeles: 8, ki: 'raktaros1', tetelek: [[3, 20], [19, 12], [21, 10], [10, 2]] }],
  ['2026-10-27 11:00', 'beszerzes', { id: 3, ki: 'admin', tetelek: [[15, 40], [16, 30], [17, 60], [20, 80]] }],
  ['2026-10-29 13:15', 'ugyfel', { ki: 'vendeg1', vevo: 21 }],
  ['2026-10-30 10:00', 'atvetel', { ki: 'raktaros2', tetelek: [[15, 20, 'D-01'], [15, 20, 'R-02'], [16, 30], [17, 60], [20, 50]] }],
  ['2026-10-31 13:10', 'rendeles', { id: 9, ki: 'vendeg2', vevo: 10, fizmod: 2, tetelek: [[13, 1], [8, 1], [9, 1]] }],
  ['2026-11-02 09:00', 'kimutatas', { id: 1, ki: 'menedzser1', tipus: 'sales', from: '2026-10-01', to: '2026-10-31' }],
  ['2026-11-02 09:20', 'kiadas', { rendeles: 9, ki: 'raktaros2', tetelek: [[13, 1], [8, 1], [9, 1]] }],
  ['2026-11-06 14:00', 'rendeles', { id: 10, ki: 'admin', vevo: 18, fizmod: 3, tetelek: [[11, 4], [12, 4], [14, 3], [23, 10]] }],
  ['2026-11-09 09:05', 'kiadas', { rendeles: 10, ki: 'raktaros1', tetelek: [[11, 4], [12, 4], [14, 3], [23, 10]] }],
  ['2026-11-10 08:30', 'mozgatas', { ki: 'raktaros1', termek: 15, db: 10, honnan: 'R-02', hova: 'D-01' }],
  ['2026-11-13 15:25', 'rendeles', { id: 11, ki: 'vendeg1', vevo: 2, fizmod: 1, tetelek: [[15, 3], [16, 2], [17, 1], [20, 2]] }],
  ['2026-11-14 09:40', 'kiadas', { rendeles: 11, ki: 'raktaros2', tetelek: [[15, 3], [16, 2], [17, 1], [20, 2]] }],
  ['2026-11-16 14:00', 'beszerzes', { id: 4, ki: 'admin', tetelek: [[13, 10], [24, 20], [28, 12]] }],
  ['2026-11-20 10:00', 'atvetel', { ki: 'raktaros1', tetelek: [[20, 30]] }],
  ['2026-11-20 11:25', 'ugyfel', { ki: 'vendeg2', vevo: 22 }],
  ['2026-11-20 11:30', 'rendeles', { id: 12, ki: 'vendeg2', vevo: 22, fizmod: 3, tetelek: [[27, 150], [26, 20], [25, 6], [23, 8]] }],
  ['2026-11-23 08:55', 'kiadas', { rendeles: 12, ki: 'raktaros1', tetelek: [[27, 150], [26, 20], [25, 6], [23, 8]] }],
  ['2026-11-24 10:15', 'atvetel', { ki: 'raktaros2', tetelek: [[13, 4], [28, 12]] }],
  ['2026-11-25 16:05', 'rendeles', { id: 13, ki: 'vendeg1', vevo: 16, fizmod: 2, tetelek: [[24, 2], [22, 6]] }],
  ['2026-11-26 09:00', 'kiadas', { rendeles: 13, ki: 'raktaros2', tetelek: [[24, 2], [22, 6]] }],
  ['2026-11-27 10:20', 'ugyfel', { ki: 'vendeg1', vevo: 23 }],
  ['2026-11-28 10:50', 'rendeles', { id: 14, ki: 'vendeg2', vevo: 6, fizmod: 3, tetelek: [[1, 30], [2, 15], [5, 25], [7, 4]] }],
  ['2026-11-30 08:40', 'kiadas', { rendeles: 14, ki: 'raktaros1', tetelek: [[1, 30], [2, 15], [5, 25], [7, 4]] }],
  ['2026-12-02 13:35', 'rendeles', { id: 15, ki: 'vendeg1', vevo: 20, fizmod: 4, tetelek: [[6, 2], [10, 1], [32, 2]] }],
  ['2026-12-03 08:20', 'mozgatas', { ki: 'raktaros1', termek: 1, db: 10, honnan: 'R-01', hova: 'A-01' }],
  ['2026-12-03 08:35', 'mozgatas', { ki: 'raktaros1', termek: 27, db: 200, honnan: 'E-06', hova: 'R-03' }],
  ['2026-12-03 08:50', 'mozgatas', { ki: 'raktaros1', termek: 11, db: 4, honnan: 'R-03', hova: 'C-01' }],
  ['2026-12-03 09:30', 'kiadas', { rendeles: 15, ki: 'raktaros2', tetelek: [[6, 2], [10, 1], [32, 2]] }],
  ['2026-12-03 14:10', 'rendeles', { id: 16, ki: 'vendeg2', vevo: 4, fizmod: 3, tetelek: [[1, 25], [3, 30], [11, 3], [13, 2]] }],
  // részleges kiadás: a fúróból 1 db, a szúrófűrészből még semmi
  ['2026-12-04 09:10', 'kiadas', { rendeles: 16, ki: 'raktaros1', tetelek: [[1, 25], [3, 30], [11, 1]] }],
  ['2026-12-04 10:30', 'beszerzes', { id: 5, ki: 'admin', tetelek: [[33, 30], [2, 50], [9, 40]] }],
  ['2026-12-04 15:40', 'ugyfel', { ki: 'vendeg1', vevo: 24 }],
  ['2026-12-04 15:45', 'rendeles', { id: 17, ki: 'vendeg1', vevo: 24, fizmod: 1, tetelek: [[17, 2], [18, 2], [15, 4]], teljesites: '2026-12-08' }],
  ['2026-12-05 11:20', 'rendeles', { id: 18, ki: 'vendeg2', vevo: 11, fizmod: 2, tetelek: [[24, 3], [22, 12], [28, 1]] }],
  ['2026-12-05 12:30', 'ugyfel', { ki: 'vendeg2', vevo: 25 }],
  ['2026-12-05 16:00', 'kimutatas', { id: 2, ki: 'menedzser1', tipus: 'stock', from: '2026-11-01', to: '2026-11-30' }],
]

// Sikertelen bejelentkezések a naplóban: [időpont, felhasználónév]
const SIKERTELEN_BELEPESEK = [
  ['2026-10-12 08:31', 'raktaros1'],
  ['2026-11-20 08:10', 'teszt'],
  ['2026-11-28 10:41', 'vendeg2'],
]

// ---- Segédfüggvények -----------------------------------------------------------

// "ÉÉÉÉ-HH-NN óó:pp" budapesti idő -> Date (2026. október 25-ig nyári időszámítás)
function ido(s) {
  const [nap, ora] = s.split(' ')
  const eltolas = nap >= '2026-03-29' && nap < '2026-10-25' ? '+02:00' : '+01:00'
  const d = new Date(`${nap}T${ora}:00${eltolas}`)
  if (Number.isNaN(d.getTime())) throw new Error(`Hibás időpont a mintaadatokban: ${s}`)
  return d
}

const percel = (d, perc) => new Date(d.getTime() + perc * 60 * 1000)
const hiba = (uzenet) => {
  throw new Error(`Hibás mintaadat: ${uzenet}`)
}

// Rögzített, egyedi "UUID" a naplósorokhoz (így a mintaadatbázis mindig ugyanaz)
const sorszamUuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

// ---- Szimuláció ------------------------------------------------------------------

function szimulacio() {
  const felhasznalo = (nev) => {
    const f = FELHASZNALOK.find((x) => x[1] === nev)
    if (!f) hiba(`ismeretlen felhasználó: ${nev}`)
    return { userId: f[0], username: f[1], role: f[3] }
  }

  const termekek = TERMEKEK.map(([name, tipus, price, hely], i) => ({
    id: i + 1,
    typeid: tipus,
    name,
    price,
    storageplace: hely,
    stock: 0,
  }))
  const termek = (id) => termekek[id - 1] ?? hiba(`ismeretlen termék: #${id}`)
  const eladasiAr = (t) => salePrice(t.price, TIPUSOK[t.typeid - 1][1])
  const helyek = new Map(termekek.map((t) => [t.id, new Map()])) // termék -> (hely -> db)

  const mozgasok = []
  const beszerzesek = []
  const beszerzesSorok = []
  const rendelesek = []
  const rendelesSorok = []
  const naplo = [] // { ido, user, action, details, status }
  const kimutatasok = []

  const mozgas = (m) => mozgasok.push({ id: mozgasok.length + 1, orderid: null, fromplace: null, toplace: null, ...m })
  const naploz = (mikor, user, action, details, status = 'OK') => naplo.push({ ido: mikor, user, action, details, status })

  // Ugyanazok a szabályok, mint a services/inventory.js-ben
  function berak(t, hely, db) {
    const h = helyek.get(t.id)
    h.set(hely, (h.get(hely) ?? 0) + db)
    t.stock += db
    if (!t.storageplace) t.storageplace = hely
  }
  function rendezettHelyek(t) {
    const elso = (hely) => (hely === t.storageplace ? 0 : 1)
    return [...helyek.get(t.id)]
      .filter(([, db]) => db > 0)
      .sort(([a], [b]) => elso(a) - elso(b) || a.localeCompare(b))
  }
  function kivesz(t, db, hely) {
    const h = helyek.get(t.id)
    const forras = hely ? [[hely, h.get(hely) ?? 0]] : rendezettHelyek(t)
    const van = forras.reduce((s, [, x]) => s + x, 0)
    if (van < db) hiba(`nincs elég készlet: #${t.id} ${t.name} ${hely ?? ''} (van: ${van}, kellene: ${db})`)
    const levett = []
    let maradek = db
    for (const [hol, x] of forras) {
      if (maradek === 0) break
      const most = Math.min(x, maradek)
      if (x === most) h.delete(hol)
      else h.set(hol, x - most)
      levett.push({ location: hol, quantity: most })
      maradek -= most
    }
    t.stock -= db
    return levett
  }
  function athelyez(t, db, honnan, hova) {
    const h = helyek.get(t.id)
    const van = h.get(honnan) ?? 0
    if (van < db) hiba(`nincs elég készlet a(z) ${honnan} helyen: #${t.id} (van: ${van}, kellene: ${db})`)
    if (van === db) h.delete(honnan)
    else h.set(honnan, van - db)
    h.set(hova, (h.get(hova) ?? 0) + db)
    if (van === db && t.storageplace === honnan) t.storageplace = hova
  }
  const foglalt = (itemId) =>
    rendelesSorok.filter((s) => s.cikkszam === itemId).reduce((s, x) => s + x.mennyiseg - x.kiadott, 0)
  const tetelLista = (tetelek) => tetelek.map(([id, db]) => `#${id} ${termek(id).name}: ${db} db`).join('; ')

  // Nyitókészlet
  const admin = felhasznalo('admin')
  for (const [i, [, , , , nyito]] of TERMEKEK.entries()) {
    const t = termekek[i]
    for (const [hely, db] of nyito) {
      berak(t, hely, db)
      mozgas({ type: 'nyito', itemid: t.id, quantity: db, toplace: hely, userid: admin.userId, createdAt: ido(NYITAS) })
    }
  }

  let elozo = ido(NYITAS).getTime() - 60 * 60 * 1000
  for (const [mikorSzoveg, tipus, e] of ESEMENYEK) {
    const mikor = ido(mikorSzoveg)
    if (mikor.getTime() < elozo) hiba(`az események nincsenek időrendben (${mikorSzoveg})`)
    elozo = mikor.getTime()
    const user = felhasznalo(e.ki)

    if (tipus === 'regisztracio') {
      const [id, nev, , szerep] = FELHASZNALOK.find((f) => f[0] === e.user) ?? hiba(`nincs #${e.user} felhasználó`)
      naploz(mikor, user, 'user_register', `#${id} ${nev} (${szerep})`)
    } else if (tipus === 'ugyfel') {
      if (e.vevo < ELSO_RENDSZERBEN_ROGZITETT_UGYFEL) hiba(`a #${e.vevo} vásárló az indulásakor került be`)
      naploz(mikor, user, 'customer_create', `#${e.vevo} ${UGYFELEK[e.vevo - 1][1]}`)
    } else if (tipus === 'rendeles') {
      if (e.id !== rendelesek.length + 1) hiba(`a megrendelések sorszáma nem folytonos (#${e.id})`)
      if (e.vevo === SAJAT_CEG || !UGYFELEK[e.vevo - 1]) hiba(`hibás vásárló: #${e.vevo}`)
      if (new Set(e.tetelek.map(([id]) => id)).size !== e.tetelek.length) hiba(`ismétlődő termék a #${e.id} megrendelésben`)
      for (const [id, db] of e.tetelek) {
        const t = termek(id)
        const szabad = t.stock - foglalt(id)
        if (db > szabad) hiba(`#${e.id} megrendelés: nincs elég szabad készlet: #${id} (szabad: ${szabad}, kellene: ${db})`)
      }
      const kelt = mikorSzoveg.slice(0, 10)
      const teljesites = e.teljesites ?? kelt
      rendelesek.push({
        id: e.id,
        eladoid: SAJAT_CEG,
        vevoid: e.vevo,
        fizetesimodid: e.fizmod,
        keltdatum: kelt,
        teljesitesdatum: teljesites,
        fizeteshatardate: addDays(teljesites, 8),
        userid: user.userId,
      })
      let osszeg = 0
      for (const [id, db] of e.tetelek) {
        const egysegar = eladasiAr(termek(id))
        rendelesSorok.push({ id: rendelesSorok.length + 1, rendelesid: e.id, cikkszam: id, mennyiseg: db, egysegar, kiadott: 0 })
        osszeg += db * egysegar
      }
      naploz(
        mikor,
        user,
        'customer_order_create',
        `#${e.id} megrendelés, vásárló: #${e.vevo} ${UGYFELEK[e.vevo - 1][1]}, végösszeg: ${osszeg} Ft`,
      )
    } else if (tipus === 'kiadas') {
      for (const [id, db, hely] of e.tetelek) {
        const sor = rendelesSorok.find((s) => s.rendelesid === e.rendeles && s.cikkszam === id)
        if (!sor) hiba(`a #${id} termék nem szerepel a #${e.rendeles} megrendelésben`)
        if (db > sor.mennyiseg - sor.kiadott) hiba(`a #${e.rendeles} megrendelés #${id} tételéből túl sok a kiadás`)
        const t = termek(id)
        for (const l of kivesz(t, db, hely)) {
          mozgas({
            type: 'kiadas',
            itemid: id,
            quantity: l.quantity,
            fromplace: l.location,
            orderid: e.rendeles,
            userid: user.userId,
            createdAt: mikor,
          })
        }
        sor.kiadott += db
      }
      naploz(mikor, user, 'goods_issue', `#${e.rendeles} megrendelés: ${tetelLista(e.tetelek)}`)
    } else if (tipus === 'beszerzes') {
      if (e.id !== beszerzesek.length + 1) hiba(`a beszerzések sorszáma nem folytonos (#${e.id})`)
      beszerzesek.push({ id: e.id, userid: user.userId, createdAt: mikor })
      for (const [id, db] of e.tetelek) {
        beszerzesSorok.push({
          id: beszerzesSorok.length + 1,
          purchaseid: e.id,
          itemid: id,
          quantity: db,
          received: 0,
          price: termek(id).price,
        })
      }
      naploz(mikor, user, 'purchase_create', `#${e.id} beszerzési rendelés: ${tetelLista(e.tetelek)}`)
    } else if (tipus === 'atvetel') {
      const reszek = []
      for (const [id, db, hely] of e.tetelek) {
        const t = termek(id)
        const hova = hely ?? t.storageplace ?? hiba(`a #${id} terméknek nincs raktárhelye`)
        berak(t, hova, db)
        mozgas({ type: 'atvetel', itemid: id, quantity: db, toplace: hova, userid: user.userId, createdAt: mikor })
        // a legrégebbi nyitott beszerzési rendelésekhez (FIFO)
        let maradek = db
        for (const sor of beszerzesSorok.filter((s) => s.itemid === id && s.received < s.quantity)) {
          if (maradek === 0) break
          const most = Math.min(sor.quantity - sor.received, maradek)
          sor.received += most
          maradek -= most
        }
        reszek.push(`#${id} ${t.name}: ${db} db -> ${hova}`)
      }
      naploz(mikor, user, 'goods_receipt', reszek.join('; '))
    } else if (tipus === 'mozgatas') {
      const t = termek(e.termek)
      athelyez(t, e.db, e.honnan, e.hova)
      mozgas({
        type: 'mozgatas',
        itemid: t.id,
        quantity: e.db,
        fromplace: e.honnan,
        toplace: e.hova,
        userid: user.userId,
        createdAt: mikor,
      })
      naploz(mikor, user, 'goods_movement', `#${t.id} ${t.name}: ${e.db} db, ${e.honnan} -> ${e.hova}`)
    } else if (tipus === 'kimutatas') {
      if (!REPORT_TYPES[e.tipus]) hiba(`ismeretlen kimutatás típus: ${e.tipus}`)
      kimutatasok.push({ id: e.id, type: e.tipus, from: e.from, to: e.to, userid: user.userId, createdAt: mikor })
      naploz(mikor, user, 'report_create', `#${e.id} ${REPORT_TYPES[e.tipus]} (${e.from} – ${e.to})`)
    } else {
      hiba(`ismeretlen eseménytípus: ${tipus}`)
    }
  }

  // Be- és kijelentkezések: minden felhasználó minden napján az első művelete előtt
  // be-, az utolsó után kijelentkezik
  const napok = new Map()
  for (const n of naplo) {
    const kulcs = `${n.user.userId}|${n.ido.toLocaleDateString('sv-SE', { timeZone: 'Europe/Budapest' })}`
    const nap = napok.get(kulcs) ?? { user: n.user, elso: n.ido, utolso: n.ido }
    if (n.ido < nap.elso) nap.elso = n.ido
    if (n.ido > nap.utolso) nap.utolso = n.ido
    napok.set(kulcs, nap)
  }
  for (const nap of napok.values()) {
    naploz(percel(nap.elso, -7), nap.user, 'login', 'Sikeres bejelentkezés.')
    naploz(percel(nap.utolso, 25), nap.user, 'logout', 'Kijelentkezés.')
  }
  for (const [mikor, nev] of SIKERTELEN_BELEPESEK) {
    const f = FELHASZNALOK.find((x) => x[1] === nev)
    naploz(
      ido(mikor),
      f ? { userId: f[0], username: f[1] } : { userId: null, username: nev },
      'login',
      'Sikertelen bejelentkezés: hibás felhasználónév vagy jelszó.',
      'HIBA',
    )
  }

  // ---- Ellenőrzés ----
  for (const t of termekek) {
    const h = helyek.get(t.id)
    const helyeken = [...h.values()].reduce((s, x) => s + x, 0)
    if (helyeken !== t.stock) hiba(`#${t.id}: a készlet (${t.stock}) nem egyezik a raktárhelyek összegével (${helyeken})`)
    for (const [hely, db] of h) if (db <= 0) hiba(`#${t.id}: nem pozitív mennyiség a(z) ${hely} helyen`)

    const sajat = mozgasok.filter((m) => m.itemid === t.id)
    const fokonyv = sajat.reduce((s, m) => s + (m.type === 'kiadas' ? -m.quantity : m.type === 'mozgatas' ? 0 : m.quantity), 0)
    if (fokonyv !== t.stock) hiba(`#${t.id}: a készlet (${t.stock}) nem egyezik a készletmozgásokkal (${fokonyv})`)
    const helyFokonyv = new Map()
    for (const m of sajat) {
      if (m.toplace) helyFokonyv.set(m.toplace, (helyFokonyv.get(m.toplace) ?? 0) + m.quantity)
      if (m.fromplace) helyFokonyv.set(m.fromplace, (helyFokonyv.get(m.fromplace) ?? 0) - m.quantity)
    }
    for (const hely of new Set([...helyFokonyv.keys(), ...h.keys()])) {
      if ((helyFokonyv.get(hely) ?? 0) !== (h.get(hely) ?? 0)) hiba(`#${t.id}: a(z) ${hely} hely nem egyezik a mozgásokkal`)
    }
    if (foglalt(t.id) > t.stock) hiba(`#${t.id}: a foglalt mennyiség nagyobb a készletnél`)
  }
  for (const s of beszerzesSorok) {
    if (s.received < 0 || s.received > s.quantity) hiba(`beszerzési tétel #${s.id}: hibás beérkezett mennyiség`)
  }
  for (const s of rendelesSorok) {
    if (s.kiadott < 0 || s.kiadott > s.mennyiseg) hiba(`megrendelés-tétel #${s.id}: hibás kiadott mennyiség`)
    const ki = mozgasok
      .filter((m) => m.type === 'kiadas' && m.orderid === s.rendelesid && m.itemid === s.cikkszam)
      .reduce((x, m) => x + m.quantity, 0)
    if (ki !== s.kiadott) hiba(`megrendelés-tétel #${s.id}: a kiadott mennyiség nem egyezik a mozgásokkal`)
  }

  naplo.sort((a, b) => a.ido - b.ido)
  return { termekek, helyek, mozgasok, beszerzesek, beszerzesSorok, rendelesek, rendelesSorok, naplo, kimutatasok }
}

// ---- Betöltés ----------------------------------------------------------------------

// Az adatbázis ellenőrzése betöltés után (SQL szinten is)
async function adatbazisEllenorzes() {
  const [termekek] = await sequelize.query(`
    SELECT i.id, i.stock,
      COALESCE((SELECT SUM(l.quantity) FROM itemlocations l WHERE l.itemid = i.id), 0) AS helyeken,
      COALESCE((SELECT SUM(CASE m.type WHEN 'kiadas' THEN -m.quantity WHEN 'mozgatas' THEN 0 ELSE m.quantity END)
                FROM stockmovements m WHERE m.itemid = i.id), 0) AS fokonyv,
      COALESCE((SELECT SUM(t.mennyiseg - t.kiadott) FROM szamlatetelek t WHERE t.cikkszam = i.id), 0) AS foglalt
    FROM items i`)
  for (const t of termekek) {
    if (t.stock !== t.helyeken || t.stock !== t.fokonyv || t.foglalt > t.stock || t.stock < 0) {
      hiba(`az adatbázisban a #${t.id} termék készlete nem konzisztens: ${JSON.stringify(t)}`)
    }
  }
  const [fk] = await sequelize.query('PRAGMA foreign_key_check')
  if (fk.length) hiba(`idegen kulcs hiba: ${JSON.stringify(fk)}`)
  const [[integritas]] = await sequelize.query('PRAGMA integrity_check')
  if (integritas.integrity_check !== 'ok') hiba(`integritási hiba: ${JSON.stringify(integritas)}`)
}

// Az adatbázis (újra)létrehozása a mintaadatokkal. A meglévő táblák tartalma elvész!
export async function seedDatabase() {
  // vásárlók ellenőrzése ugyanazzal a szabállyal, mint az API
  for (const [i, [cegnev, nev, irsz, varos, utca, adoszam, email, telefon]] of UGYFELEK.entries()) {
    const h = customerError({ cegnev: cegnev ?? '', nev, irsz, varos, utca, adoszam: adoszam ?? '', email, telefon })
    if (h) hiba(`#${i + 1} vásárló: ${h}`)
    if (!VAROSOK.some(([z, v]) => z === irsz && v === varos)) hiba(`#${i + 1} vásárló: nincs ilyen település: ${irsz} ${varos}`)
  }
  const sz = szimulacio()

  fs.mkdirSync(path.dirname(sequelize.options.storage), { recursive: true })
  await sequelize.sync({ force: true })

  await sequelize.transaction(async (transaction) => {
    const o = { transaction }
    await User.bulkCreate(
      FELHASZNALOK.map(([userId, username, password, role]) => ({ userId, username, password, role })),
      o,
    )
    await Megye.bulkCreate(MEGYEK.map((megye, i) => ({ id: i + 1, megye })), o)
    await Varos.bulkCreate(
      VAROSOK.map(([irszam, varos, megye], i) => ({ id: i + 1, irszam, varos, megyeid: MEGYEK.indexOf(megye) + 1 })),
      o,
    )
    await Ugyfel.bulkCreate(
      UGYFELEK.map(([cegnev, nev, irsz, varos, cim, adoszam, email, telefonszam], i) => ({
        id: i + 1,
        cegnev,
        nev,
        varosid: VAROSOK.findIndex(([z, v]) => z === irsz && v === varos) + 1,
        cim,
        adoszam,
        email,
        telefonszam,
      })),
      { ...o, validate: true },
    )
    await Fizetesimod.bulkCreate(FIZETESI_MODOK.map((megnev, i) => ({ id: i + 1, megnev })), o)
    await ItemType.bulkCreate(TIPUSOK.map(([name, profitkey], i) => ({ id: i + 1, name, profitkey })), o)
    await Item.bulkCreate(
      sz.termekek.map((t) => ({
        id: t.id,
        typeid: t.typeid,
        name: t.name,
        stock: t.stock,
        storageplace: t.storageplace,
        price: t.price,
      })),
      o,
    )
    const helySorok = []
    for (const t of sz.termekek) {
      const sajat = [...sz.helyek.get(t.id)].sort(([a], [b]) => a.localeCompare(b))
      for (const [storageplace, quantity] of sajat) helySorok.push({ itemid: t.id, storageplace, quantity })
    }
    await ItemLocation.bulkCreate(helySorok.map((h, i) => ({ id: i + 1, ...h })), o)
    await PurchaseOrder.bulkCreate(sz.beszerzesek, o)
    await PurchaseOrderItem.bulkCreate(sz.beszerzesSorok, o)
    await Szamla.bulkCreate(sz.rendelesek, o)
    await Szamlatetel.bulkCreate(sz.rendelesSorok, o)
    await StockMovement.bulkCreate(sz.mozgasok, o)
    await ActionLog.bulkCreate(
      sz.naplo.map((n, i) => ({
        id: i + 1,
        userid: n.user.userId,
        username: n.user.username,
        action: n.action,
        status: n.status,
        serial: sorszamUuid(i + 1),
        timestamp: n.ido,
        details: n.details.slice(0, 500),
      })),
      o,
    )
  })

  // A kimutatások az API-val azonos módon készülnek, a betöltött adatokból
  for (const k of sz.kimutatasok) {
    const data = await generateReport(k.type, { from: k.from, to: k.to })
    await Report.create({
      id: k.id,
      type: k.type,
      datefrom: k.from,
      dateto: k.to,
      userid: k.userid,
      createdAt: k.createdAt,
      data: JSON.stringify(data),
    })
  }

  await adatbazisEllenorzes()

  return {
    felhasznalo: FELHASZNALOK.length,
    megye: MEGYEK.length,
    telepules: VAROSOK.length,
    vasarlo: UGYFELEK.length,
    termektipus: TIPUSOK.length,
    termek: sz.termekek.length,
    beszerzes: sz.beszerzesek.length,
    megrendeles: sz.rendelesek.length,
    keszletmozgas: sz.mozgasok.length,
    naplobejegyzes: sz.naplo.length,
    kimutatas: sz.kimutatasok.length,
  }
}

// ---- Parancssor: npm run seed -------------------------------------------------------

const azonosFajl = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b)
const foProgram = process.argv[1] && azonosFajl(path.resolve(process.argv[1]), fileURLToPath(import.meta.url))

if (foProgram) {
  const fajl = sequelize.options.storage
  try {
    for (const f of [fajl, `${fajl}-journal`, `${fajl}-wal`, `${fajl}-shm`]) fs.rmSync(f, { force: true })
  } catch (err) {
    console.error(`Nem sikerült törölni: ${fajl} (${err.code}). Fut még a szerver? Állítsd le, és próbáld újra.`)
    process.exit(1)
  }
  try {
    const db = await seedDatabase()
    console.log(`Adatbázis létrehozva: ${fajl}`)
    console.log(
      `  ${db.felhasznalo} felhasználó, ${db.megye} megye, ${db.telepules} település, ${db.vasarlo} vásárló, ` +
        `${db.termektipus} terméktípus, ${db.termek} termék, ${db.beszerzes} beszerzés, ${db.megrendeles} megrendelés, ` +
        `${db.keszletmozgas} készletmozgás, ${db.naplobejegyzes} naplóbejegyzés, ${db.kimutatas} kimutatás`,
    )
    console.log('  Bejelentkezés: admin / admin, a többieké (raktaros1, raktaros2, vendeg1, vendeg2, menedzser1): jelszo123')
  } finally {
    await sequelize.close()
  }
}
