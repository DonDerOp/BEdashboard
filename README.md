# Balansenergie All-in

Financieel overzicht, aanvullende prijzen en een eigen SOC-berekening voor het Balansenergie-dashboard.

> **Voortzetting.** Dit project gaat verder op het geweldige werk van [paqpaqpaq](https://github.com/paqpaqpaq), die Balansenergie All-in heeft bedacht en tot en met versie 7.4 heeft gebouwd in [paqpaqpaq/BEdashboard](https://github.com/paqpaqpaq/BEdashboard). Hij is geen klant van Balans Energie meer en kan de plugin daardoor niet meer testen. Vanaf versie 7.5 loopt de ontwikkeling in deze repository door. Dank, paqpaqpaq!
>
> Had je de plugin al geïnstalleerd vanaf de oude repository en blijft hij op 7.4 staan? Installeer het userscript dan één keer opnieuw via de link hieronder. Naam, instellingen en bewaarde historie blijven behouden, en updates komen daarna weer vanzelf.

**Contact.** De ontwikkelaar van deze voortzetting blijft graag anoniem, maar leest mee in het Balans Energie-topic op Tweakers. Heb je een probleem, een vraag of een suggestie? Meld een fout via [Issues](https://github.com/DonDerOp/BEdashboard/issues) en stel vragen of deel ideeën via [Discussions](https://github.com/DonDerOp/BEdashboard/discussions).

## Onofficieel — gebruik op eigen risico

- **Geen band met Balans Energie.** Balansenergie All-in is een hobbyproject van gebruikers. Het is niet gemaakt, goedgekeurd of ondersteund door Balans Energie en is daar op geen enkele manier aan gelieerd. De namen "Balans" en "Balansenergie" zijn van hun eigenaar en staan hier alleen om aan te geven voor welk dashboard de plugin bedoeld is.
- **Geen garantie.** De plugin wordt geleverd zoals hij is. Balans Energie kan het dashboard op elk moment wijzigen, waardoor onderdelen kunnen uitvallen of verkeerde waarden kunnen tonen.
- **Geen officiële cijfers en geen advies.** Alle bedragen, prognoses en vergelijkingen zijn berekeningen en ramingen. Ze zijn geen afrekening en geen financieel, fiscaal of juridisch advies. De gegevens en facturen van Balans Energie zijn leidend.
- **Eigen risico.** Je gebruikt de plugin op eigen risico. De makers zijn niet aansprakelijk voor schade, kosten of gemiste opbrengsten door het gebruik ervan.
- **Jouw gegevens.** De plugin draait in je eigen browser en stuurt niets naar de makers. Prijzen en marktgegevens haalt hij op bij Nord Pool, EnergyZero, Tenergy en, met je eigen sleutel, TenneT. Het userscript kijkt daarnaast op GitHub of er een nieuwe versie is.

## Installeren — versie 7.8 (stabiel)

De makkelijkste manier is het userscript met Tampermonkey: dat werkt zichzelf daarna bij. Gebruik één variant tegelijk (userscript óf extensie).

### Chrome en Edge met Tampermonkey

1. Installeer Tampermonkey uit de [Chrome Web Store](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo) of, in Edge, uit [Edge-add-ons](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd).
2. Sta gebruikersscripts toe. Dit is een eis van de browser, niet van deze plugin; Tampermonkey meldt het zelf als het nog niet aan staat.
   - Open `chrome://extensions` (Edge: `edge://extensions`) → **Tampermonkey** → **Details** → zet **Gebruikersscripts toestaan** aan.
   - Staat die schakelaar er niet? Zet dan op dezelfde pagina **Ontwikkelaarsmodus** aan.
3. Klik op **[Userscript installeren](https://raw.githubusercontent.com/DonDerOp/BEdashboard/main/Balansenergie-All-in.user.js)** en daarna op **Installeren**.
4. Open het Balans-dashboard. Vraagt Tampermonkey of het script `services.tenergy.nl`, `dataportal-api.nordpoolgroup.com` of `public.api.energyzero.nl` mag benaderen, kies dan **Altijd toestaan** (domein).

### Firefox met Tampermonkey

1. Installeer Tampermonkey via [addons.mozilla.org](https://addons.mozilla.org/firefox/addon/tampermonkey/).
2. Klik op **[Userscript installeren](https://raw.githubusercontent.com/DonDerOp/BEdashboard/main/Balansenergie-All-in.user.js)** en daarna op **Installeren**.
3. Open het Balans-dashboard en kies **Altijd toestaan** (domein) bij de vragen over `services.tenergy.nl`, `dataportal-api.nordpoolgroup.com` en `public.api.energyzero.nl`.

### Safari

Installeer de app Userscripts en open daarna de link **[Userscript installeren](https://raw.githubusercontent.com/DonDerOp/BEdashboard/main/Balansenergie-All-in.user.js)**.

### Zonder Tampermonkey: de extensie

De extensie werkt zichzelf niet bij; bij elke nieuwe versie download je de zip opnieuw.

- **Chrome en Edge:** download [BE_dashboard_chrome.zip](https://github.com/DonDerOp/BEdashboard/releases/latest/download/BE_dashboard_chrome.zip) en pak hem uit. Open `chrome://extensions` (Edge: `edge://extensions`), zet **Ontwikkelaarsmodus** aan en kies **Uitgepakte extensie laden**.
- **Firefox (128 of nieuwer):** download [BE_dashboard_firefox.zip](https://github.com/DonDerOp/BEdashboard/releases/latest/download/BE_dashboard_firefox.zip) en pak hem uit. Open `about:debugging#/runtime/this-firefox`, kies **Tijdelijke add-on laden** en selecteer `manifest.json`. Na een herstart van Firefox laad je hem opnieuw.

### Bijwerken

- **Tampermonkey:** gaat vanzelf, meestal binnen een dag. Sneller: Tampermonkey-menu → *Hulpprogramma's* → *Controleren op updates van userscripts*. Het dashboard toont ook een balkje zodra er een nieuwere versie is.
- **Extensie:** download de nieuwe zip, pak hem uit over de bestaande map en klik bij de extensie op **Herladen**.

[Wijzigingen](CHANGELOG.md) · [Alle releases](https://github.com/DonDerOp/BEdashboard/releases) · Het script als tekst om te plakken: open [Balansenergie-All-in.user.js](https://github.com/DonDerOp/BEdashboard/blob/main/Balansenergie-All-in.user.js) en kies *Raw* of het kopieerknopje.

Vervang de bestaande versie en herlaad het dashboard. Gebruik één hoofdvariant tegelijk: schakel de versie 6-beta en losse SOC-, BID-, EPEX- en break-even-plugins uit wanneer je deze versie installeert. De beta gebruikt een apart installatiekanaal en wordt daardoor niet automatisch vervangen door de stabiele versie. Bestaande instellingen en lokaal bewaarde historie blijven behouden in dezelfde browser en voor dezelfde installatie.

Gebruik bij een userscript de functie **Bijwerken** op je bestaande installatie. De vaste scriptnaam en sleutelopslag blijven behouden. Een bestaande TenneT-sleutel krijgt automatisch een lokale herstelkopie in dezelfde browser; een nieuwe sleutel aanmaken is voor een update niet nodig. Bij verbindingsproblemen staan onder **Details · marktgegevens en verbinding → Verbindingsinfo & aanvraaglimieten** de managernaam, versie en eventuele netwerkfoutdetails. Deel je API-sleutel niet bij een foutmelding.

## Onbalansprijzen sinds 6.8 — toestemming voor services.tenergy.nl

Balans levert sinds 18 november geen volledige onbalansprijzen meer. Versie 6.8 haalt ze zelf op: via Tenergy (actuele onbalansprijzen; per kwartier bepaald volgens de regeltoestand, ~1–2 minuten na het kwartier vastgesteld). Dit is een indicatie: de prijs die Balans zelf registreert gaat altijd voor. Daarvoor is één nieuwe netwerktoestemming nodig: **services.tenergy.nl**.

**Tampermonkey (Chrome, Edge, Firefox)**
1. De update komt vanzelf; sneller via Tampermonkey-menu → *Hulpprogramma's* → *Controleren op updates van userscripts*.
2. Open het Balans-dashboard. Tampermonkey vraagt of het script **services.tenergy.nl** mag benaderen: kies **Altijd toestaan** (domein).
3. Per ongeluk geweigerd? Tampermonkey-dashboard → script *Balansenergie All-in* → tabblad **Instellingen** → bij *XHR-beveiliging* `services.tenergy.nl` toevoegen aan de witte lijst (en uit de zwarte lijst halen). Opslaan en het dashboard herladen.

**Chrome-/Edge-extensie (zip)**
1. Download [BE_dashboard_chrome.zip](https://github.com/DonDerOp/BEdashboard/releases/latest/download/BE_dashboard_chrome.zip) en pak uit over je bestaande extensiemap (of in een nieuwe map).
2. Ga naar `chrome://extensions` (of `edge://extensions`) en klik bij *Balansenergie All-in* op **Herladen**. Nieuwe map? Dan **Uitgepakte extensie laden** en de oude verwijderen.
3. Controleer onder **Details → Sitetoegang** dat **Op alle vermelde sites** is gekozen.

**Safari (Userscripts-app)**
1. Werk het script bij of installeer het opnieuw via de userscript-link hierboven.
2. Komen er geen prijzen? Safari → *Instellingen* → *Extensies* → **Userscripts** → ook **services.tenergy.nl** toestaan (of *Altijd toestaan op elke website*).

**Controleren:** typ in de browserconsole op het dashboard `BETenergy.status()`. Bij `kwartieren` hoort een getal boven 0 te staan en bij `fout` niets.

Je eigen BIDs zijn alleen nog live te zien, in de eerste minuten van een kwartier en met het dashboard open; achteraf ophalen kan niet meer.

## Nieuw in 7.9: de jaarwisseling naar 2027 en het beste plan achteraf

Op 1 januari 2027 stopt de saldering. All-in rekent vanaf dan vanzelf met de regels van dat jaar; je hoeft niets in te stellen.

- **Teruglevering zonder energiebelasting en zonder btw.** Elk kwartier rekent met de regels van zijn eigen jaar: tot en met 31 december met saldering, vanaf 1 januari zonder. Dat geldt voor de grafieken, de prijslabels, de BID- en EPEX-lijnen, de popup van **Resultaat vandaag** en Financieel. Rond de jaarwisseling staan beide jaren dus goed in beeld. Ook de energiebelasting is die van het jaar van het kwartier.
- **Correctie thuisbatterij.** Stroom uit het net die via de accu weer wordt teruggeleverd, hoeft vanaf 2027 geen energiebelasting te betalen, als de leverancier dat corrigeert. Balans doet dat. De plugin rekent met de methode die TNO in december 2026 beoordeelde: per kwartier telt wat er tegelijk uit het net werd geladen en wat er tegelijk naar het net werd ontladen, en per maand vervalt de energiebelasting op het kleinste van 1,10 × het ontladen en het laden. Zonnestroom die je teruglevert terwijl de accu niet ontlaadt, telt niet mee. In de popup staat de correctie als eigen regel, in Financieel zit hij in de energiebelasting. Uit te zetten, en de factor aan te passen, bij **Tarieven en verliezen**.
- **Spread voor quitte.** De regel onder het omvormerverlies heet nu **spread voor quitte**: bij precies die spread speel je quitte, pas daarboven maak je winst. Hij wordt altijd all-in berekend, dus met de energiebelasting op wat er verloren gaat, en daarna omgerekend naar de prijzen die je ziet. Kaal en all-in geven daardoor altijd hetzelfde oordeel. Een voorbeeld met € 0,152 kaal inkoop en 85% rendement: in 2026 quitte bij € 0,079 erboven, in 2027 met de correctie bij € 0,113 en zonder correctie bij € 0,230.
- **Beste plan achteraf (bèta).** Een eigen pagina in het menu, direct onder Financieel. Je kiest een dag en ziet hoeveel procent van het maximum de werkelijke sturing haalde: wat de accu die dag opleverde tegenover het beste plan met dezelfde lading om middernacht, hetzelfde verbruik en dezelfde opwek, en met perfecte kennis vooraf van de prijzen. Het plan laadt en ontlaadt de accu op day-ahead of onbalans, wat het voordeligst is, en laat het huis uit de accu of uit het net op onbalans leven. Verkopen op day-ahead doet Balans niet; het plan doet het wel, en de pagina laat zien wat dat oplevert en wat het maximum zonder zou zijn. De werkelijke dag telt tegen wat Balans per markt afrekende (day-ahead, onbalans en aFRR). Je ziet waar het verschil zit (de marktkeuze of het moment van laden en ontladen), per markt wat dezelfde stroom op de andere markt had gekost, en in grafieken de lading, de prijzen met de gekozen markt en wat de accu per kwartier deed. Het maximum is een bovengrens: niemand kent een dag vooraf zo precies, en aFRR zit niet als keuze in het plan. Vanaf 2027, met de correctie thuisbatterij, is het een benadering die iets te laag kan uitvallen. Ontbreekt van een dag een onbalansprijs, dan is het maximum niet te berekenen en toont de pagina geen score en geen plan: dat zou een vertekend beeld geven. Een onbalansprijs is er alleen voor kwartieren waarin Balans zelf op onbalans afrekende en voor kwartieren die de plugin zag terwijl het dashboard open stond. Met een eigen TenneT-sleutel (in het blok Regelvermogen op Actueel, met toegang tot Settlement Prices) haalt de plugin de officiële verrekenprijzen van de afgelopen maand op. De capaciteit komt uit **Tarieven en verliezen** als je hem daar invult, anders uit de Coulombtelling op Actueel, anders van Balans (dezelfde opslag als bij Account → Omvormer en opslag); het vermogen uit je instelling of van Balans. De rekenwijze kan in de bèta nog veranderen; dezelfde dag kan in een latere versie een andere uitkomst geven.
- **Popup van Resultaat vandaag.** De regels lopen niet meer door elkaar op een smal scherm of bij een lange tekst.
- **Kwartierdata vanaf 2027.** Voor de correctie bewaart de plugin van dagen vanaf 1 januari 2027 per kwartier ook afname, teruglevering, laden en ontladen. Dagen van 2026 hoef je niet opnieuw op te halen.
- **Afgelopen 24 uur en de tegel Gemiste handel.** De pagina **Beste plan achteraf** opent met de afgelopen 24 uur, uit de metingen van het dashboard zelf; Balans verwerkt een dag pas een dag later. Op Actueel staat dezelfde uitkomst als tegel: hoeveel euro er met perfecte kennis vooraf meer te halen was.
- **Dobbelsteen-EMS.** Op **Beste plan achteraf** staat, onder de markten, voor de grap wat een accu had gedaan die elk kwartier een dobbelsteen gooit: 1 is laden op vol vermogen, 6 is ontladen op vol vermogen, bij 3 staat de accu stil en leeft het huis uit het net, en bij 2, 4 en 5 volgt hij het huis. Je ziet één worp en het gemiddelde, de beste en de slechtste van duizend worpen, naast de werkelijke sturing.
- **Verliezen in drie delen.** De tegel **Verliezen** en de popup tellen nu het verlies bij laden, het verlies bij ontladen en het eigen verbruik van de omvormer apart. Tot en met 7.8 was het één percentage van wat er geladen werd; over 24 uur klopte dat niet als de accu voller of leger eindigde.
- **Opslag Balans.** Een tegel met wat de opslag van € 0,02 per kWh over de afgelopen 24 uur kostte. Dat is geen extra bedrag: all-in zit hij al in de andere prijzen.
- **Vast contract vanaf de start van je contract.** **Met of zonder accu** vergelijkt niet meer met één vast tarief van nu, maar met de mediaan van de nieuwe vaste contracten in de maand waarin jouw contractjaar begon (bron: ACM, Monitor Consumentenmarkt Energie, vanaf januari 2025). Eén jaar vast en twee jaar vast staan naast elkaar. Had je zelf een tarief ingevuld, dan blijft dat staan; kiezen doe je bij **Tarieven en verliezen**.
- **Sneller.** De tegels van de vorige keer staan er bij het openen meteen en worden daarna ververst. De Coulombtelling rekent niet meer elke vijftien seconden alles opnieuw door, waardoor de pagina niet meer hapert.
- **Fact(uur)checker.** Saldeert vanaf 1 januari 2027 niet meer: van een factuur met dagen uit 2027 telt alleen de teruglevering tot en met 31 december mee. De correctie thuisbatterij rekent hij nog niet mee; staat die op je factuur, dan is het aantal belaste kWh daar lager.

## Nieuw in 7.7: omvormerverlies

Bij laden en ontladen gaat energie verloren in de omvormer en de accu. All-in laat zien hoeveel en wat dat kostte, zodat je niet zelf hoeft te rekenen welke spread er nodig was:

- **Resultaten.** De tabel per dag (of per maand) heeft na **Batterij (laden/ontladen)** een kolom **Omvormerverlies**: de verloren kWh met wat die kostten, en daaronder de spread die nodig was om na het verlies nog winst te maken. De tooltip geeft de berekening.
- **Actueel.** In de popup van **Resultaat vandaag** staan onder Export de verliezen van vandaag tot nu toe. Sinds 7.9 zijn dat drie delen: laden, ontladen en stilstand; zie hierboven.
- **Berekening in Resultaten.** Verlies = het verliespercentage × wat de accu laadde. Kosten = dat verlies × de gemiddelde inkoopprijs van die dag. Het bedrag zit al in je resultaat en komt er niet bij.
- **Spread voor quitte.** Daaronder staat hoeveel de verkoopprijs boven de inkoopprijs moest liggen om na het verlies quitte te spelen. Sinds 7.9 rekent die altijd all-in en geven kaal en all-in hetzelfde oordeel; zie hierboven.
- **Instellen.** Het verliespercentage is 100% min het **Rendement laden en ontladen samen** onder **Tarieven en verliezen** in Financieel. Standaard is dat 85%, dus 15% verlies; vul bijvoorbeeld 90% in voor een optimistischer schatting. De vergelijking met of zonder accu gebruikt hetzelfde rendement.

## Nieuw in 7.6: met of zonder accu (bèta)

Financieel heeft een nieuw paneel **Met of zonder accu**. Het laat zien wat hetzelfde huis met dezelfde zonnepanelen zonder accu had gekost, op een vast en op een dynamisch contract, naast wat je met de accu betaalde. Op Actueel staat bij **Resultaat vandaag** hetzelfde oordeel voor vandaag tot nu toe.

Dit zijn de eerste echt nieuwe functies sinds de overname van paqpaqpaq. Feedback is welkom: in het Balans Energie-topic op Tweakers, of op GitHub via [Issues](https://github.com/DonDerOp/BEdashboard/issues) of [Discussions](https://github.com/DonDerOp/BEdashboard/discussions) als je een reactie wilt.

- **Bèta.** De vergelijking is nieuw en op één installatie gecontroleerd. De uitkomst hangt af van aannames: het verlies van omvormer en accu en de tarieven van het vaste en het dynamische contract. Zie hem als indicatie en meld wat niet klopt via [Issues](https://github.com/DonDerOp/BEdashboard/issues).
- **Instellen.** Onder **Tarieven en verliezen** in het paneel staan de tarieven, het verliesmodel en de keuze of al je verbruik en panelen via de omvormer lopen. Daar zet je ook de dagstand op Actueel uit.
- **Kwartierdata.** De berekening gebruikt kwartierdata van Balans. De laatste week haalt de plugin zelf op; oudere dagen komen erbij met de knop **Kwartierdata ophalen** onderaan het paneel.
- **Narekenen.** Onder **Per kwartier** staat voor een gekozen dag het verbruik, de opwek en de day-ahead-prijs per kwartier, met de formule eronder. De day-ahead-prijzen van eerdere dagen komen van EnergyZero.

## Wat verandert er van 5 naar 6?

- **Een eigen Financieel-scherm:** maandstaat, stroomresultaten, gemiddelde import- en exporttarieven, voorschotten, vaste kosten, belastingen en saldo bij elkaar. Kies een maand, contractjaar of eigen periode en bekijk de prognose voor de resterende contractperiode. Het oorspronkelijke BE-resultatenscherm blijft beschikbaar.
- **EPEX in de forecast:** kwartierprijzen in de SOC-forecastgrafiek, met een eigen schakelaar in de legenda en prijsinformatie in de gezamenlijke tooltip. Sinds 7.5 bouwt All-in die grafiek zelf op onder "Verbruik en opwek" als Balans hem van de pagina Voorspelling haalt, zoals op 4 december 2026 een paar uur gebeurde.
- **Dagtotalen bij het vermogen:** in Actueel staat bij net, batterij, verbruik en PV-opwek ook het dagtotaal in kWh. `~` betekent dat een deel van de meetgegevens ontbreekt.
- **Day-ahead verwerken:** geplande importkwartieren gebruiken de dynamische prijs van Balans, of de aangeleverde combinatie met aFRR. De lopende telling en voorlopige dagcache bewaren deze marktkeuze ook na herladen. Ontbrekende planning of prijzen blijven ongeprijsd; beschikbare Balans-dagbedragen hebben altijd voorrang in Financieel.
- **Coulombtelling in/uit:** een onafhankelijke blauwe SOC-lijn in Actueel en Forecast, berekend uit het accuvermogen op het BE-dashboard. Met bewaarde historie, handmatig herijken en automatische ijking rond 10% en 95%. De forecast blijft binnen 5–100% en volgt sinds 7.5 de energiebalans uit de voorspelling van Balans (PV − verbruik + import − export). De chemische inhoud en kWh in SOC-tooltips zijn met `~` gemarkeerde schattingen op basis van de spanningscurve; ze blijven afhankelijk van de SOC-telling. De vooruitblik volgt de verwachte SOC-beweging van Balans SOC p50, inclusief geplande im- en export, vanaf de eigen actuele SOC. Dit is een prognose; bij ontbrekende p50-bron blijft de PV-/verbruiksraming beschikbaar.
- **Zelf de accucapaciteit bepalen:** vul kWh in, of gebruik gemiddelde FCC in Ah (maximaal 330 Ah per accu) en het aantal accu’s. De Coulombtelling gebruikt een gemeten spanningsprofiel. De capaciteit uit Account wordt niet automatisch overgenomen.
- **BID-historie bewaren:** waargenomen biedingen blijven lokaal beschikbaar na herladen. Beschikbare gemiste biedingen worden teruggezocht; herkenbare historische prijsgrenzen kunnen ontbrekende lijnen aanvullen als onzekere reconstructie. Die krijgen `~` en uitleg in de tooltip. Rechtstreeks waargenomen BIDs hebben voorrang; niet ieder gemist bod is terug te halen. De aFRR BID-schakelaar verbergt alleen de lijnen, terwijl het verzamelen doorgaat zolang de browser uitvoering toestaat.
- **Verbeterd gebruik op smartphones:** het dashboardmenu blijft bereikbaar vanuit Financieel en grafieken herstellen bij openen, draaien en terugkeren naar de pagina. SOC-lijnen hebben een gezamenlijke tijdsaanduiding bij aanwijzen.

De bestaande functies uit versie 5 blijven beschikbaar, waaronder EPEX, break-even, darkmode, kwartier-CSV, EB/btw-keuze en voorschotwijzigingen per datum. De blauwe SOC-berekening gebruikt BE-data en werkt zonder een extern BMS-portaal.

### Vorige versie

[Versie 5.0 en bijbehorende downloads](https://github.com/paqpaqpaq/BEdashboard/releases/tag/v5.0) blijven beschikbaar als vorige versie. De vaste installatie- en update-URL volgen voortaan versie 6.

Versies tot en met 7.4 staan als losse bestanden in de repository van [paqpaqpaq](https://github.com/paqpaqpaq/BEdashboard). In deze repository zijn ze uit de map gehaald; ze blijven terug te vinden in de git-historie onder de tag `archief-releases-tm-7.5`.

De getoonde resultaten zijn berekeningen, geen officiële afrekening. Ontbrekende brondata worden niet als nul ingevuld. Voorschotten zijn berekend op basis van je instellingen, geen gecontroleerd betalingsoverzicht.

[Changelog](CHANGELOG.md) · [Probleem melden](https://github.com/DonDerOp/BEdashboard/issues)

EPEX-bron: [Nord Pool](https://data.nordpoolgroup.com/auction/day-ahead/prices?deliveryAreas=NL&currency=EUR). Userscript-updates gebruiken de vaste installatie-URL; de uitgepakte Chrome/Edge-extensie werk je handmatig bij.

## Ontwikkelen en testen

Nodig: [Node.js](https://nodejs.org/) en git. Zet `git config core.autocrlf false` vóór het uitchecken; releasebestanden worden byte voor byte vergeleken.

- **Tests:** `node tests/<naam>` per bestand, bijvoorbeeld `node tests/forecast-energy-balance.cjs`. Na een release moet `node tests/stable-release.cjs` slagen.
- **Bron:** `Balansenergie-All-in.user.js` is de bron van waarheid. `extension/chrome/` is de extensie voor Chrome en Edge; `extension/firefox/` is daarvan afgeleid (zelfde bestanden, eigen manifest uit `scripts/firefox-manifest.cjs`) en bewerk je niet met de hand. `content.js` bevat hetzelfde pagina-deel als de userscript. `node scripts/release.mjs sync-extension` zet een userscript-wijziging over, `node scripts/release.mjs check` controleert of alles gelijk loopt.
- **Testbestand:** `node scripts/release.mjs test 7.5` maakt `dist/Balansenergie-All-in-7.5-test.user.js` voor Tampermonkey. De extensie laad je rechtstreeks uit de repo: Chrome/Edge via *Uitgepakte extensie laden* → `extension/chrome/`, Firefox via *Tijdelijke add-on laden* → `extension/firefox/manifest.json`. Na een wijziging in `extension/chrome/` werkt `node scripts/release.mjs firefox` de Firefox-map bij.
- **Release:** `node scripts/release.mjs <oud> <nieuw> "- changelogregel"` werkt versies, README en CHANGELOG bij en zet beide zips in `dist/`. Na de push maak je op GitHub een release met tag `v<nieuw>` en voeg je `dist/BE_dashboard_chrome.zip` en `dist/BE_dashboard_firefox.zip` toe als bijlage; de downloadlinks hierboven wijzen altijd naar de nieuwste release. Releasebestanden komen niet meer in de repository.

Regels en geverifieerde feiten per versie staan in [AGENTS.md](AGENTS.md).
