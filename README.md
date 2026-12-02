# Pekařství Lembas — objednávky předem

Rozšíření webu malé pekárny o objednávky pečiva předem. Lidé dnes volají, aby si zamluvili chleba,
a pekař každý večer ručně počítá, co napéct. Řešení přidává objednávky na webu a výrobní list,
aniž by pekárna měnila to, co už používá.

> Pekařství Lembas je smyšlená pekárna, ale vychází ze skutečné. Výchozí stav i rozsah řešení
> vycházejí z komunikace s klientem. Kontakty, objednávky i účty jsou testovací.

## Výchozí stav pekárny

| Část                        | Stav                                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------ |
| Web (statický HTML, `web/`) | čte ceník a tabuli „Dnes pečeme“ z PocketBase                                              |
| PocketBase, kolekce `obsah` | jeden záznam s JSON poli `cenik` a `tabule` — názvy polí patří původnímu webu, proto česky |
| Pokladna KASAmax            | sortiment a ceny prodejny                                                                  |

## Co přibylo

- **Objednávka na webu** (`apps/pre-order/` → build do `pocketbase/pb_public/pre-order/`) — modul
  v ceníku webu: výběr dne, množství u položek, okno vyzvednutí, jméno, telefon a nepovinný e-mail
  pro potvrzení. Bez platby, bez registrace. Web nabízí tři dny, kdy se peče, od dneška podle
  otevírací doby: zavřené dny (v Plánu pečení nebo podle otevírací doby) přeskočí, dnešek zmizí po
  zavření. Den, na který není co objednat, ukáže ceník bez „+“ s „zatím jen v prodejně“.
  Předvybraný je první den, na který jde objednat.
- **Administrace** (`apps/admin/` → build do `pocketbase/pb_public/admin/`) — pro tablet na prodejně.
  Čtyři obrazovky řeší zadání:
   - **K výdeji** — kdo si přijde a co mu dát, „Vydáno“ jedním klepnutím,
   - **Nová objednávka** — zápis objednávky z telefonu,
   - **Plán pečení** — kolik kusů jde objednat a kolik upéct navíc na pult. **Výchozí plán** se nastaví
     jednou a platí pro každý den, kdy je otevřeno; jednotlivý den se upravuje, jen když se liší
     (jiné kusy, jiná uzávěrka, zavřeno),
   - **Výrobní list** — co upéct, rozdělené podle času vyzvednutí, k tisku.

   Dvě jsou podpůrné:
   - **Otevírací doba** — dva řádky, „Pondělí – pátek“ a „Víkendy a státní svátky“, každý
     „Zavřeno“, nebo od–do (výchozí po–pá 7–13, víkendy a svátky zavřeno); v zavřený den web
     ukáže „nepečeme“, po zavření dnešní den z výběru zmizí,
   - **Nabídka na webu** — ceník a „Dnes pečeme“ na jednom místě a nové položky z pokladny.
     Pekárna ceník a tabuli už spravuje v administraci od studia, které jí dělalo web; k té
     přístup nemám, proto je tu její odhad. Bez něj by nešlo předvést, že skrytá položka nejde
     objednat a že cenu určuje pokladna. Při nasazení by šlo o druhou fázi.

- **Serverová logika** (`pocketbase/pb_hooks/`) — API, kontrola kapacity v transakci,
  synchronizace s KASAmax každých 15 minut, potvrzovací e-mail, noční mazání starých objednávek.

### Pravidla, která drží server

- Kapacita se hlídá v jedné SQLite transakci — souběžné objednávky nepřeprodají naplánované kusy
  (integrační test: 30 souběžných objednávek na 5 kusů → vytvořeno přesně 5).
- Opakované odeslání nevytvoří duplikát: klient posílá `clientKey`, server vrátí existující
  objednávku; stejný klíč s jiným obsahem odmítne. Když odpověď nedorazí (výpadek sítě, timeout),
  modul košík nemění a klíč drží i přes obnovení stránky, takže další pokus je tatáž objednávka.
- Ochrana proti zneužití: skryté pole proti robotům, rate limiting, max. 3 aktivní objednávky na
  telefon a den, limity kusů. Účty personálu zakládá jen superuser.
- Den bez vlastního plánu se řídí výchozím plánem: web na něj bere objednávky do 17:00 předchozího
  dne. První objednávka dni založí vlastní plán jako kopii výchozího plánu (ve stejné transakci),
  takže pozdější změna výchozího plánu nepohne s kusy, se kterými už někdo počítá. Veřejný formulář
  takto založí den nejvýš 14 dní dopředu; v zavřený den se nepeče, dokud ho personál nenastaví.
- Uzávěrka objednávek je nastavitelná po dnech, nejpozději do začátku posledního okna vyzvednutí
  a do zavření podle otevírací doby; v zavřený den (víkend nebo státní svátek včetně Velkého
  pátku a Velikonočního pondělí, pokud jsou zavřené) web objednávky nebere. Personál může
  zapsat objednávku i po uzávěrce, po zavření i v zavřený den.
- „Dnes“ a uzávěrky se počítají v pražském čase nezávisle na časovém pásmu serveru.
- Objednávka si u každé položky drží cenu, za kterou byla sjednána; pozdější změna ceny v pokladně
  ji nezmění.
- Okna vyzvednutí se nabízejí jen ta, která spadají do otevírací doby dne (zavírá-li se v 11, okno
  11–13 se nenabídne). Okna sama jsou pevná (7–9, 9–11, 11–13).
- Pokladna je zdroj pravdy pro název a cenu — pojistka objednávek: zákazník objedná za cenu,
  kterou pokladna namarkuje, a neobjedná, co se přestalo prodávat. Nová položka z pokladny čeká
  v adminu na rozhodnutí „Zobrazit na webu“ / „Nezobrazovat“.
- Potvrzovací e-mail odchází přes Resend API (s `RESEND_API_KEY`), jinak přes SMTP nastavené
  v PocketBase; bez obojího se neposílá. Jeho selhání objednávku neruší.

## Architektura a rozhodnutí

| Rozhodnutí                                              | Proč                                                                                                                                                                     |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rozšířit stávající PocketBase, ne stavět nový backend   | pekárna nemění hosting ani web; přibudou migrace, hooky a jeden blok v `index.html`                                                                                      |
| Preact + TypeScript + Vite                              | malý bundle pro modul vložený do cizího webu, typová kontrola, standardní build                                                                                          |
| Bulletproof React a sdílený balíček `@lembas/shared`    | dvě aplikace sdílejí typy API a validaci; funkce adminu se navzájem neimportují a hlídá to ESLint                                                                        |
| Čisté CSS se sémantickými tokeny, bez Tailwindu         | modul se vkládá do webu pekárny — žádné globální utility kolidující s jejich styly                                                                                       |
| Admin jako PWA vedle KASAmax na jednom tabletu          | app shell bez adresního řádku, rozdělená obrazovka s pokladnou                                                                                                           |
| Název a cenu určuje pokladna KASAmax, web si je stahuje | cena se zadává na jednom místě a zákazník objedná za to, co pokladna namarkuje. Opačným směrem to nejde: objednávka poslaná přes API se na pokladně neukáže (vyzkoušeno) |
| Výmaz osobních údajů 30 dní po dni vyzvednutí           | GDPR — minimalizace údajů; zrušenou objednávku může personál smazat hned                                                                                                 |

## Struktura

```
apps/                    # Preact + TypeScript, sestavuje Vite; struktura podle Bulletproof React
  admin/src/
    api/endpoints/
    components/ui/  components/common/
    features/            # auth, layout, new-order, offer, opening-hours, pickup, production, quotas
    constants/  hooks/  routes/  utils/
  pre-order/src/
    api/  config/  components/ui/
    features/            # cart, checkout, day-picker, menu
    store/  utils/
packages/shared/src/     # @lembas/shared: api/  hooks/  orders/  utils/
pocketbase/
  pb_migrations/         # 1: původní `obsah`, 2: předobjednávky, personál a pravidla
  pb_hooks/              # *.pb.js routy a cron; lib/ domain/ data/ services/ i18n/
  pb_public/             # výstup buildu (není v gitu)
web/                     # web pekárny; přidaný blok na konci index.html (+ zmínka o objednávkách v textech)
tests/server/            # pravidla serveru
tests/integration/       # proti skutečnému PocketBase
.github/workflows/       # CI: kontroly, testy, build, integrační testy
```

Serverový kód je JavaScript (PocketBase JSVM jiný nespustí). Moduly v `pb_hooks/lib/` mají
`// @ts-check` a kontroluje je `tsc -p pocketbase/jsconfig.json` v rámci `npm run typecheck`.

## Spuštění lokálně

Potřeba: Node 26 (`engines` a `.nvmrc`; `nvm install 26 && nvm use`),
[PocketBase 0.40](https://pocketbase.io/docs/) (binárka do `pocketbase/`). Web pekárny je statické HTML ve složce `web/`.

```bash
cp .env.example .env   # doplnit PB_SUPERUSER_*, STAFF_*, POS_API_KEY, POS_UNIT_ID
npm install
npm run build          # admin a modul do pocketbase/pb_public/
```

První start — migrace čtou `.env` (účet personálu, napojení na pokladnu):

```bash
cd pocketbase && set -a && . ../.env && set +a && ./pocketbase serve --http=127.0.0.1:8090
cd pocketbase && set -a && . ../.env && set +a && ./pocketbase superuser upsert "$PB_SUPERUSER_EMAIL" "$PB_SUPERUSER_PASSWORD"
cd web && python3 -m http.server 8780
```

- web: http://localhost:8780
- administrace: http://localhost:8090/admin/pickup (účet `STAFF_EMAIL` / `STAFF_PASSWORD`)
- PocketBase dashboard: http://localhost:8090/\_/

Web má adresu serveru objednávek zapsanou v `web/index.html` a ta vede na nasazenou ukázku
(`https://adm.lembas.marek.media`). Pro lokální zkoušení ji tam na pěti místech vraťte na
`http://127.0.0.1:8090`.

Vývoj (API se přes Vite posílá na PocketBase), kontroly a testy:

```bash
npm run dev:admin
npm run dev:pre-order
npm run check              # Prettier + ESLint + TypeScript (aplikace, shared, testy, pb_hooks)
npm test                   # Vitest projekt unit: pravidla serveru a logika aplikací
npm run test:integration   # Vitest projekt integration: skutečný PocketBase v dočasné složce
```

Před commitem kontroluje změněné soubory lefthook (Prettier + ESLint). Na GitHubu totéž
spouští CI (`.github/workflows/ci.yml`) včetně integračních testů proti staženému PocketBase.

## Nasazení u pekárny

Ukázka běží na Railway ze dvou služeb: PocketBase podle `Dockerfile` (build obou aplikací, binárka
PocketBase s ověřeným SHA-256, data na volume `/pb/pb_data`, proměnné z `.env.example` v nastavení
služby) a statický web ze složky `web/`.

- `npm run build`; admin i modul vydává PocketBase z `pb_public/`. Na web se vloží jen blok na konci
  `index.html` (konfigurace + `…/pre-order/pre-order.css` a `…/pre-order/pre-order.js`).
  Cache řeší `pb_hooks/static.pb.js`: soubory s otiskem v názvu na rok, ostatní s revalidací.
- Web musí běžet na HTTPS (`crypto.randomUUID()` vyžaduje zabezpečený kontext).
- Za reverzní proxy nastavit v PocketBase důvěryhodnou hlavičku s IP klienta (Settings → Trusted
  proxy; na Railway `X-Real-IP`). Jinak by rate limit sdíleli všichni návštěvníci a živé obnovování
  seznamu K výdeji by selhalo („Invalid realtime client“), protože proxy střídá vnitřní adresy.
- Potvrzovací e-maily: Railway na plánech Free, Trial a Hobby blokuje odchozí SMTP, proto ukázka
  posílá přes HTTPS API Resendu (`pb_hooks/mail.pb.js`). Stačí proměnná `RESEND_API_KEY` ve službě
  a v PocketBase (Settings → Mail) odesílatel na doméně ověřené v Resendu. Na hostingu bez blokace
  jde místo toho nastavit SMTP v PocketBase dashboardu. Klíč ani heslo nikdy do kódu.
- Lhůtu mazání objednávek mění `ORDER_RETENTION_DAYS` (výchozí 30 dní); při změně upravit i text
  zásad v `ochrana-osobnich-udaju.html`, kde je lhůta napsaná.
- Tablet: aktuální Chrome (150+) kvůli chování klávesnice v rozdělené obrazovce.
- Pekárna doplní do `apps/pre-order/public/ochrana-osobnich-udaju.html` své identifikační údaje.

## API

| Metoda    | Cesta                                                  | Kdo a k čemu                           |
| --------- | ------------------------------------------------------ | -------------------------------------- |
| GET       | `/api/bakery/days`                                     | veřejné — tři dny, kdy se peče, a stav |
| GET       | `/api/bakery/availability?date=`                       | veřejné — co a kolik jde objednat      |
| POST      | `/api/bakery/orders`                                   | veřejné — nová objednávka              |
| GET / PUT | `/api/bakery/staff/day`                                | personál — plán pečení dne             |
| GET / PUT | `/api/bakery/staff/default-day`                        | personál — výchozí plán                |
| GET / PUT | `/api/bakery/staff/opening-hours`                      | personál — otevírací doba              |
| GET       | `/api/bakery/staff/production?date=`                   | personál — výrobní list                |
| GET       | `/api/bakery/staff/pickup?date=`                       | personál — objednávky k výdeji         |
| POST      | `/api/bakery/staff/orders/{id}/status`                 | personál — změna stavu objednávky      |
| POST      | `/api/bakery/staff/pos/sync`                           | personál — načíst pokladnu teď         |
| GET       | `/api/bakery/staff/pos/status`                         | personál — stav napojení na pokladnu   |
| POST      | `/api/bakery/staff/products/{id}/publish` · `/dismiss` | personál — nová položka z pokladny     |

Stav objednávky (vydáno, zrušeno, vráceno) se mění jen přes endpoint `…/status`: obnovení zrušené
objednávky znovu bere naplánované kusy, proto se kapacita ověřuje na jednom místě. API kolekce `orders`
změny nepřijímá; smazat jde jen zrušenou objednávku.
