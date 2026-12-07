# Collector

Zelfstandig Node.js 22 ESM JavaScript-project. Houd de status-UI sober, alleen-lezen en op loopback; geen frontendframework, publieke beheer-API of machinebediening toevoegen zonder opdracht.

- Vendorcode onder vendor/appcalor is een vastgelegde bronversie. Wijzig die niet los van het compatibiliteitsplan en snapshotmanifest.
- AppCalor-configuratie, gatewaylocks, bronsignaturen en opslagformaten moeten compatibel blijven.
- Geen secrets of status/bufferbestanden committen. Geen echte machine- of databaseacties starten als onderdeel van npm test.
- Gebruik tijdelijke OS-mappen voor tests en screenshots.
- Controleer npm test, npm run lint en npm run build; controleer UI mobiel en desktop.
- Echte integratie, duurtest en VPS-overname zijn afzonderlijke operationele stappen. Respecteer bestaande buffers en fail-closed gatewaylocks.

