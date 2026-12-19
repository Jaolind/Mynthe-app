# Roadmap: Mynthe-appen

Levende dokument. Appen bygges i **Kaptajn Knurhårs univers**, se [`KNURHAAR-KONCEPT.md`](KNURHAAR-KONCEPT.md). Den tekniske plan står i [`BYGGEPLAN.md`](BYGGEPLAN.md), og baggrunden står i [`research-rapport.md`](research-rapport.md).

**Princip:** Hver leverance skal kunne spilles af Mynthe, før vi bygger den næste. Tre gode aktiviteter slår ti halve.

---

## Overblik

| | Leverance | Indhold | Status |
|---|---|---|---|
| ✅ | **v0.1 Fundament** | PWA, lyd, lagring, forældreområde, sengetidslås, adaptiv motor | Færdig, lydtest bestået på iPhone |
| ✅ | v0.1.1 | Ny forældrelås med talord ("tryk på fire, otte, to") | Færdig |
| ✅ | **v0.2 Om bord på Hvorfor** | Dækket som hjemskærm, Knurhår og Pip (fra referencearkene), optager til stemmer og bogstavlyde | Klar med pladsholdere. Mangler billeder og stemmer |
| ✅ | v0.3 Pips skrivetavle (Lyde) | "Hvilket tegn skal Pip ridse?" og "Hvad starter med …?" (forlyd), de første lyde | Klar, skal testes med Mynthe |
| ✅ | v0.4 Skattekisten (Bogen) | Forælderen markerer læste historier. "Ret Pip" (huskesætning) og morgenspørgsmål pr. historie | Klar, skal testes med Mynthe |
| ✅ | v0.5 Pips ostelager (Tal) | "Hvor mange ostebidder?" og "Læg i ostekassen" (10-ramme). | Klar, skal testes med Mynthe |
| ✅ | v0.5.1 Hvor mange mangler? (Tal) | "Ostekassen har ti huller. Hvor mange mangler der?" med 10-ramme og huller, svar 1 til 9 | Klar, skal testes med Mynthe |
| ✅ | v0.3.1 Byg ord på lertavlen (Lyde) | Ordrunder i Pips skrivetavle: træk bogstaverne til pladserne. Hvert bogstav siger sin lyd, når det rører feltet | Klar, skal testes med Mynthe |
| ✅ | v0.6 Spørgekompasset | Kompasset vælger dagens leg, så sessionen bliver én rolig rejse | Klar, skal testes med Mynthe |
| ✅ | v0.7 Forældreoverblik | Mestring pr. bogstav, tal og ord, kolonnen "Brugt i appen", papirtest-log hver 4. uge og seneste sessioner | Klar, skal testes med Mynthe |
| | v1.0 Hele 0. klasse | Hele alfabetet (uden q/w/x/z), tal til 20, alle 12 historier fra bog 1 | |
| | Senere | bog 2 (historie 13-24), vokalvariation, plus/minus | |
| | Måske | PIN-lås, Capacitor/App Store, flere børn | |

---

## Nu: test med Mynthe

**Klar i appen (med pladsholdere):** dækket, optageren, Pips skrivetavle, Pips ostelager, skattekisten og Spørgekompasset.

| # | Hvem | Opgave |
|---|---|---|
| 1 | Janus | Indtal stemmer i forældreområdet → Stemmer. Vigtigst: Knurhårs og Pips replikker (inkl. de to kompas-linjer) og de 10 bogstavlyde. Resten læses af computerstemmen indtil videre |
| 2 | Janus | Markér læste historier i forældreområdet (historie 1 og 2) |
| 3 | Janus | Spil 3 gange med Mynthe. Notér, hvor hun går i stå |
| 4 | Janus | Billeder i ChatGPT, når der er tid (Drive: "05 App-billeder") |
| 5 | Claude | Henter billederne ind og retter ud fra Mynthes test |
| 6 | Claude | Næste: v1.0 Hele 0. klasse |

---

## Beslutninger og åbne spørgsmål

| Emne | Beslutning / spørgsmål |
|---|---|
| Forældrelås | Talord (fra v0.1.1). Skift til en PIN, når Mynthe kan læse talord |
| Instruktionsstemme | **Åbent:** din stemme hele vejen (mere personligt, ingen Azure) eller TTS (hurtigere at udvide)? |
| Billeder | Bogens akvarelstil og referenceark. Emoji kun som pladsholder |
| Univers | Kaptajn Knurhår. Drive-mappen er kilden til sandhed |
| Fjollekameraet | Separat kamera-app. Deler kun universet (Drive-kanon), ikke kode, data eller fremskridt |
| Alder | Mynthe er 5½. Start med forlyd, rim, første lyde og tal til 10 |
| Måling | Papirtest hver 4. uge fra v0.2: sig lyden for 10 bogstaver |
| Dagens leg | Spørgekompasset skifter mellem Lyde og Tal, én leg pr. dag. Bogen er ikke en leg. Er dagens leg klaret, sender kompasset ikke videre den dag |
| Papirtest | Hver 4. uge: 10 bogstavlyde, sagt rigtigt eller forkert. "Brugt i appen" er et øjebliksbillede af progress på testdagen. |

## Bevidst IKKE på roadmappen
Streaks, point, nedtællinger, reklamer, køb, push-beskeder, login, cloud-sync, talegenkendelse.
