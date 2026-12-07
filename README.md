# Collector

Zelfstandig Node.js 22-project voor de AppCalor-collector, met een kleine alleen-lezen statuspagina. Geen SvelteKit, frontendbuild of runtime-imports uit de AppCalor-werkmap. AppCalor blijft de plek voor machineconfiguratie, registers en intervallen.

## 1. Installeren en veilig bekijken

```powershell
cd C:\Programmeren\Collector
npm ci
npm test
npm run lint
npm run build
npm run demo
```

Open http://127.0.0.1:3100. **DEMO** gebruikt uitsluitend voorbeeldgegevens in geheugen: geen database, machineverbinding of schrijfacties. Op deze Windows-host kan PowerShell npm.ps1 blokkeren; gebruik dan overal npm.cmd in plaats van npm. Stop met Ctrl+C. Stop demo voordat je de echte collector op dezelfde poort start.

De statuspagina toont heartbeat, draaitijd, uitleesresultaten per machine, laatste meettijd, opslagmomenten en bufferachterstand. De pagina ververst iedere 5 seconden. Na 60 seconden zonder heartbeat geldt de collector als onbereikbaar. Een bereikbare HTTP-server betekent niet automatisch dat metingen slagen; `/healthz` geeft alleen 200 bij een recente actieve collector met geregistreerde machines, anders 503. Historische machinetellers komen uit de bestaande collector; na een configuratiewijziging kunnen eerder geregistreerde machines tot herstart zichtbaar blijven.

## 2. Configureer een gecontroleerde test

Kopieer [.env.collector.example](.env.collector.example) naar `.env.collector` en vul **zelf expliciete testinstellingen** in. Er worden geen bestaande secrets gekopieerd. Gebruik een testproject en een testgateway.

- `MONGODB_URI` / `DB_NAME`: AppCalor-configuratiebron (bij voorkeur afzonderlijke testconfiguratie).
- `MONGODB_URI_SEMS` / `DB_NAME_SEMS`: historie; MongoDB replica set of Atlas is vereist voor transacties.
- `DB_NAME_COLLECTOR`: optionele geisoleerde latest/status/lockdatabase; moet gelijk zijn aan `DB_NAME_SEMS`.
- Configureer databasekeuze en gateway-allowlist **identiek in AppCalor en Collector** als ze dezelfde gateways gebruiken. Een andere lockdatabase is geen veilige manier om parallel op dezelfde gateway te testen.
- `COLLECTOR_PROJECT_IDS`: expliciete projectselectie; geen automatische selectie van alle projecten.
- `COLLECTOR_BUFFER_DIR`: eigen persistente privemap; nooit gelijktijdig delen tussen processen.
- `COLLECTOR_UI_PORT`: standaard 3100. Host staat bewust vast op 127.0.0.1.
- `COLLECTOR_DNS_SERVERS`: optionele lokale DNS-override.

Start niet naast een andere collector voor dezelfde projecten. Controleer bestaande gatewaylocks; deze vervallen bewust niet automatisch op leeftijd.

```powershell
npm run collector -- once
npm start
```

**once is geen dry-run:** leest echte machines en schrijft latest/historie. `npm start` start de collector en UI samen. Sluiten van het browsertabblad stopt de collector niet; Ctrl+C in de terminal wel. Bij een procescrash verdwijnt ook de statusserver; de pagina meldt dan verlies van verbinding en markeert eerdere informatie als verouderd.

Alleen de UI starten, bijvoorbeeld om de laatste status van een gestopte collector te bekijken:

```powershell
npm run ui
npm run collector -- status
npm run collector -- locks
```

`ui` start geen metingen. Niet tegelijk met `npm start` op dezelfde poort draaien. De UI leest alleen het lokale statusbestand en blijft dus ook bij MongoDB-uitval beschikbaar zolang het proces draait. Proceslogs blijven in de terminal/PM2; de UI geeft algemene meldingen in plaats van mogelijk gevoelige driverdetails.

## 3. Gerichte tests en duurtest

`npm test`: planning, gatewayuitsluiting, foutafhandeling, bufferherstart, transactierollback, deduplicatie/replay, databasekeuze, statusouderdom en HTTP-beveiliging. Mocks en tijdelijke bestanden; geen echte gateways of databases.

`npm run lint` en `npm run build` controleren JavaScript-syntax en bronintegriteit. Dit is bewust **geen ESLint-configuratie of bundelbuild**; de app heeft geen compilatiestap.

Optionele echte MongoDB-test: kopieer [.env.collector-test.example](.env.collector-test.example) naar `.env.collector-test`, configureer een aparte replica-setdatabase waarvan de naam begint met `collector_test_`, en voer `npm run test:mongo` uit. De test schrijft unieke testrecords en laat die staan; hij verwijdert geen collecties.

Duurtest (handmatig, 24-48 uur):
1. Controleer dat metingen en timestamps in AppCalor overeenkomen.
2. Test database-uitval: opslagproblemen zichtbaar, buffer begrensd, herstel verwerkt bundels zonder dubbele historie. Bij configuratieleesfouten pauzeert bestaande code nieuwe machineopdrachten.
3. Test gateway-uitval. Een onzekere busafsluiting kan een blijvende lock opleveren; geen automatische unlock.
4. Test gecontroleerde herstart: niet-bevestigde bundels blijven behouden.
5. Controleer geheugen, schijfruimte, bufferachterstand en uitleestijd.
6. Stop voor verdere configuratie- of hostwissels en controleer openstaande acties.

Voorzichtig: lange uitlees-/databaseacties kunnen de bestaande heartbeat vertragen. 'Onbereikbaar' betekent daarom 'geen recente heartbeat', niet het bewijs dat het proces dood is. Geef nooit locks vrij op basis van alleen deze UI.

## 4. Later naar de VPS

Geen deployment is automatisch uitgevoerd.

1. Regel private bereikbaarheid van gateways (bijvoorbeeld VPN) en MongoDB. Publiceer Modbus niet rechtstreeks op internet.
2. Installeer dezelfde Node.js 22-runtime, kopieer het project zonder lokale secrets/buffers en voer `npm ci --omit=dev` uit.
3. Maak aparte credentials en een persistente buffermap buiten de deploymentmap. Linux: procesmap 0700, secrets 0600; draai als eigen niet-rootgebruiker.
4. Stop de oude collector aantoonbaar. Laat de buffer waar mogelijk eerst leeglopen. Als overzetten nodig is, kopieer bundels pas na volledige stop en behandel buffer-eigenaarschap en gatewaylocks expliciet; een eigenaar van een andere host wordt niet automatisch overgenomen.
5. Gebruik precies een instantie onder PM2:
   `pm2 start ecosystem.config.cjs`, `pm2 save`, vervolgens `pm2 startup` en volg de hostinstructie.
6. Stel logrotatie/schijfcontrole in. Controleer gecontroleerde reboot en herstel. Geen cluster of overlappende deployment.
7. Bekijk de UI via SSH-tunnel: `ssh -L 3100:127.0.0.1:3100 gebruiker@vps`, daarna http://127.0.0.1:3100.

PM2 is hostgereedschap, geen appdependency. De meegeleverde configuratie herstart na procesuitval; een degraded maar draaiende collector wordt niet blind herstart. Bij geforceerd stoppen kunnen gatewaylocks terecht blijven staan.

Archivering is geen automatisch geplande taak. `npm run archive -- --bundled --limit=100` geeft een preview. `--apply` wijzigt data; pas uitvoeren na controle van de preview en gewenste bewaartermijnen.

## Bronversie en onderhoud

De noodzakelijke AppCalor-broncode staat ongewijzigd in [vendor/appcalor](vendor/appcalor), inclusief bestaande collectortests. [snapshot.json](vendor/appcalor/snapshot.json) legt SHA-256-hashes vast. De bronwerkmap had niet-gecommitte wijzigingen; daarom identificeren de hashes de exacte versie, niet alleen de Git-commit.

```powershell
npm run verify:source
npm run verify:source -- C:\Programmeren\AppCalor
```

De tweede opdracht signaleert afwijkingen tussen deze vaste versie en AppCalor. Geen automatische synchronisatie en geen runtime-afhankelijkheid van die map. Dit is een expliciete eerste extractiestap: behandel vendorcode niet als een tweede onafhankelijk te ontwikkelen implementatie. Bij wijzigingen aan gatewaylocks, bronsignaturen, configuratieschema's of opslagformaten moeten beide projecten gecontroleerd dezelfde compatibele versie krijgen. Een gezamenlijk versioneerbaar package kan een vervolgstap zijn zodra de extractie praktisch is bewezen.

De vendorcode bevat enkele gedeelde schrijfhelpers omdat bestaande modules ze importeren. De collector gebruikt het uitleespad; de status-UI biedt geen schrijf-, herstel- of configuratie-endpoints.

Niet automatisch uitgevoerd: echte MongoDB-/gateway-integratie, duurtest, VPS-deployment en overschakeling van bestaande processen.

