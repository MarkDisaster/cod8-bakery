# Pekařství Lembas — nasazení a provoz

Pro toho, kdo řešení nasazuje nebo provozuje. Popis řešení a spuštění lokálně je v [README](README.md).

## Nasazení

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
- Prohlížeč pro administraci: Chrome 114+ nebo Safari 17+ (menu „Více“ používá Popover API).
  Tablet: aktuální Chrome (150+) kvůli chování klávesnice v rozdělené obrazovce.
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

Serverový kód je JavaScript (PocketBase JSVM jiný nespustí). Moduly v `pb_hooks/lib/` mají
`// @ts-check` a kontroluje je `tsc -p pocketbase/jsconfig.json` v rámci `npm run typecheck`.
