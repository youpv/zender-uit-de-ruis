# Metingen

Gemeten op 25 december 2026. De testscripts en opnames staan niet in de repo.

## Achterstand van de streams

Vier zenders zijn vergeleken met openbare FM-ontvangers. Een negatief getal betekent dat de stream eerder binnenkwam dan het geluid van de ontvanger, die zelf ook vertraging heeft.

| Zender | Stream ten opzichte van de FM-ontvanger |
|---|---:|
| NPO Radio 1 | -1,7 tot -1,0 s |
| NPO 3FM | -1,4 tot -1,1 s |
| Sky Radio | 1,5 tot 2,4 s |
| Radio 10 | 2,0 tot 2,1 s |

## Herkenning onder lastige omstandigheden

Echte FM-ontvangst van dezelfde vier zenders, daarna bewerkt. Per rij 76 metingen tegen 11 zenders. "Goed" betekent dat de juiste zender de minste afwijkende bits had.

| Omstandigheid | Goed na 1,2 s | Goed na 2 s | Afwijkende bits (mediaan, 2 s) |
|---|---:|---:|---:|
| Schoon | 100% | 100% | 15% |
| Kleine speaker in een kamer | 100% | 100% | 27% |
| Kamer met veel galm | 99% | 100% | 31% |
| Kamer, iemand praat erdoorheen | 91% | 99% | 33% |
| Kamer, ruis 3 dB zachter dan het programma | 93% | 97% | 33% |
| Kamer, ruis 3 dB harder dan het programma | 89% | 95% | 39% |

## Toevalstreffers

In 2.208 zoekacties waarbij de juiste zender ontbrak, was dit het laagste aandeel afwijkende bits. De drempels in `matcher.mjs` liggen daaronder.

| Venster | Laagste toevalstreffer | Drempel |
|---|---:|---:|
| 1,2 s | 39,0% | 37,2% |
| 2 s | 41,2% | 39,5% |
| 3 s | 43,6% | 41,0% |
| 5 s | 44,9% | 42,0% |

## Live FM

Vier openbare ontvangers gaven tegelijk live geluid door aan de server, 24 seconden lang. De eerste herkenning kwam na 1,7 tot 3,8 seconden, zonder foute antwoorden in 310 vragen. In een eerdere ronde rond het nieuws van 21.00 uur kostte Radio 10 bijna 30 seconden. De oorzaak is niet uitgezocht.

## Sterkste frequentie per plaats

Voor Radio 538 is de berekende frequentie vergeleken met de [lijst van de zender](https://www.538.nl/radio/frequenties). In 19 van de 24 plaatsen kwam er dezelfde uit. In Alphen aan den Rijn, Breda, Den Bosch, Leiden en Lelystad koos de app een andere mast die daar ook te horen zou moeten zijn.

## Telefoon naast een radio

Een Android-telefoon met Chrome naast een radio met draaiknop. Tijdens het draaien herkende de app Radio 10, BNR, Radio Noordzee en NPO Radio 2, met 21 tot 29% afwijkende bits. Dit is één sessie van ongeveer twee minuten. Het aantal gemiste zenders is niet bijgehouden.

## Niet gemeten

- De achterstand van de andere 28 streams.
- Firefox op Android en iPhones.
- De geschatte ontvangst per regio in het echt.
