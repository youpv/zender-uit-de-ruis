<div align="center">

# Zender uit de ruis

Een afstemhulp voor FM-radio's zonder frequentieschaal.

[**Aan de slag**](#aan-de-slag) · [**Hoe het werkt**](#hoe-het-werkt) · [**Metingen**](docs/metingen.md)

</div>

Leg je telefoon naast de radio en kies de zender die je wilt horen. De app luistert mee, herkent waar je bent en wijst welke kant je op moet draaien. Hoe dichterbij je komt, hoe duidelijker de naam uit de ruis tevoorschijn komt.

![Drie schermen: de pijl wijst naar rechts, het vlak wordt donker omdat je terug moet, en het hele scherm kleurt oranje bij 3FM](docs/media/schermen.png)

## Wat je ermee kunt

- **Afstemmen op 32 zenders**: de landelijke zenders en de regionale omroepen.
- **Je regio kiezen** of je locatie gebruiken. De app weet dan welke zenders je hoort en in welke volgorde ze op de schaal zitten.
- **Elke draaiknop gebruiken.** Het aantal slagen maakt niet uit. Werkt je knop andersom, dan merkt de app dat bij de tweede zender.
- **Zelf zeggen wat je hoort** met "Ik hoor nu…", bijvoorbeeld als de app een zender niet herkent.

## Aan de slag

Je hebt [Node](https://nodejs.org) 22 of nieuwer en [ffmpeg](https://ffmpeg.org) nodig. De server heeft geen andere pakketten nodig.

```sh
node server.mjs
```

Op deze computer open je http://localhost:4480. Een telefoon geeft de microfoon alleen vrij op een https-adres. Met [Tailscale](https://tailscale.com) regel je dat zo:

```sh
tailscale serve --bg --https=8443 http://127.0.0.1:4480
```

De app staat dan op poort 8443 van het ts.net-adres van je computer, alleen voor apparaten in je eigen tailnet. Uitzetten gaat met `tailscale serve --https=8443 off`.

> [!TIP]
> Gebruik op Android Chrome. Hoort de app niets? Kijk dan of een andere app of browser de microfoon nog vasthoudt.

## Hoe het werkt

De server volgt de internetstreams van de zenders in jouw regio. Je telefoon maakt van het geluid een vingerafdruk en de server zoekt bij welke stream die past. De streams die ik heb gemeten, liepen hooguit 2,4 seconden achter op FM, dus dat kan live.

```mermaid
flowchart LR
    radio([Radio]) --> oor[Telefoon:<br>vingerafdruk]
    streams([Internetstreams]) --> server[Server:<br>vergelijken]
    oor --> server
    server --> kant[Welke zender,<br>welke kant op]
    kant --> jij([Jij draait])
```

| Bestand | Wat het doet |
|---|---|
| `public/fp.js` | Maakt de vingerafdruk: elke 16 ms 32 bits. Telefoon en server gebruiken dezelfde code. |
| `public/ear.js` | Leest de microfoon en hoort het verschil tussen ruis en een zender. |
| `public/app.js` | Bepaalt de richting en tekent het scherm. |
| `public/region.js` | Rekent uit welke zenders je op een plek hoort en op welke frequentie. |
| `public/masts.json` | De zendmasten per zender: MHz, breedtegraad, lengtegraad en kW, stand december 2026. |
| `matcher.mjs` | Zoekt de vingerafdruk in de laatste seconden van elke stream. |
| `server.mjs` | Haalt de streams op en beantwoordt de telefoons. |
| `stations.mjs` | De adressen van de streams. |

In [`docs/prototype.html`](docs/prototype.html) staat het eerste prototype, met een gesimuleerde radio.

<details>
<summary><b>Wat verstuurt mijn telefoon?</b></summary>

<br>

De vingerafdruk van het geluid, het geluidsniveau en de zenders van je regio. Een opname verlaat je telefoon niet. Je locatie ook niet: de telefoon rekent zelf uit welke zenders erbij horen. Bij een storing meldt de app aan je eigen server wat er misging, met de naam van je browser. De pagina laadt haar lettertype bij Google Fonts.

</details>

<details>
<summary><b>Hoeveel data gebruikt de server?</b></summary>

<br>

Voor één regio ongeveer 3 Mbit/s. De server haalt alleen zenders op zolang er iemand luistert en stopt twee minuten later.

</details>

<details>
<summary><b>Wat gaat er nog weleens mis?</b></summary>

<br>

- Zenden meerdere zenders hetzelfde nieuws uit, dan wacht de app tot er verschil is.
- Zenders buiten de lijst herkent hij niet. Na 10 seconden zegt hij dat.
- De ontvangst per regio is een schatting op basis van afstand en vermogen.
- Firefox op Android gebruikt een omweg die nog niet op een telefoon is getest.

</details>

## Meebouwen

Met `DEBUG=1 node server.mjs` zie je elke drie seconden wat een telefoon hoort en welke zenders er het meest op lijken. De server haalt dan alle 32 zenders op.

Met `REPLAY=<map>` speelt de server opnames af in plaats van de live streams: `<zender>.raw`, 8 kHz, 16-bits mono.

> [!IMPORTANT]
> Zet geen opnamen van uitzendingen in de repo.

## Licentie en dank

De code valt onder de [MIT-licentie](LICENSE).

De plekken, frequenties en vermogens van de zendmasten komen uit het [Antenneregister](https://antenneregister.nl) van de Rijksinspectie Digitale Infrastructuur. Dat register noemt geen zendernamen. Die zijn gecontroleerd met Wikipedia, [Radiopedia](https://www.radiopedia.nl) en [Radiofreak](https://www.radiofreak.nl/frequenties/). De herkenning volgt het idee van Haitsma en Kalker, *A Highly Robust Audio Fingerprinting System* (2002).

Zender uit de ruis hoort niet bij een van de zenders. Hun namen staan hier om aan te geven waar je naar luistert, en de kleuren in de app zijn niet hun huisstijl.
