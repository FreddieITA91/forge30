# Motore di Forge30

Funzioni pure in `engine/`, senza rete e senza AI: stessi dati, stessa decisione. Le fonti sono in `engine/science.mjs`.

| Modulo | Decide |
|---|---|
| `coach` | obiettivo, livello, giorni, durata, volume di partenza, priorità, serie al limite |
| `profile` | blocchi di sicurezza, calorie, proteine |
| `planner` | serie per muscolo, esercizi, giorni, cardio, cicli |
| `recovery` | prontezza dei muscoli, seduta del giorno, effetto del check-in |
| `progression` | carico e ripetizioni di ogni serie, correzione dopo la serie |
| `rep-coach` | conteggio, ampiezza, velocità, segnali vocali |
| `review` | revisione settimanale del volume, scarico |
| `body` | peso, vita e forza insieme, calorie, dispendio reale |
| `photo` | dalla sagoma alle misure |

## Regole che non si toccano senza una ragione
- Deficit massimo 500 kcal, mai sotto il metabolismo basale. Nessun deficit sotto i 18 anni, con BMI sotto 20, in gravidanza o con un disturbo alimentare.
- Cuore, dolore al petto, gravidanza, farmaci rilevanti: niente programma senza via libera medico confermato.
- Chi si allena fornisce **fatti**, non scelte. Il coach decide, applica e spiega ogni modifica. Dopo un cambio di calorie passano 14 giorni.
- Al limite tecnico va solo l'ultima serie di isolamento e macchine: mai squat, stacchi, panca libera, principianti, sotto i 18 o sopra i 65 anni, con condizioni di salute segnalate o dopo un check-in negativo.
- Nessun aumento di volume se la settimana non è stata completata almeno all'80%.
- I kg di una macchina non si confrontano tra palestre diverse.
- Una differenza sotto l'errore di misura è "invariata".

## Il coach
Chiede corpo, storia, vita quotidiana, giorni impossibili, attrezzi e salute. Da lì:
- **Obiettivo** dal grasso stimato e dai blocchi di sicurezza.
- **Giorni** da esperienza e frequenza recente, uno in meno con poco sonno, lavoro fisico o oltre i 60 anni. Quali giorni: minima sovrapposizione tra muscoli, corretta dalle abitudini.
- **Durata**: la più breve che copre quasi tutto il volume utile.
- **Volume**: serie reali del diario più il 20% se c'è uno storico, altrimenti esperienza e ritmo recente.
- **Priorità**: rapporto spalle/vita da foto e squilibri tra i carichi dichiarati.

Ogni settimana (`autoCoach` in `ui/app.mjs`) corregge volume, scarico e calorie. Se la costanza scende sotto il 75% riduce i giorni; se è piena per almeno tre settimane, a fine ciclo ne aggiunge uno.
Le soglie sono regole di progetto: nessuno studio prescrive il programma di una singola persona.

## Il pianificatore
Una serie diretta vale 1, una indiretta 0,5. Il guadagno di un muscolo con `v` serie e obiettivo `T` è `T·(1−e^(−2,2·v/T))`: cresce sempre meno. A ogni passo si aggiunge la serie con più guadagno per secondo, entro minuti, attrezzi e 9 serie per muscolo a seduta. Le sedute vengono poi disposte nei giorni scelti in modo che i muscoli in comune siano più distanti possibile. La forma della curva e il tetto sono scelte di progetto.

## Il coach della ripetizione
Riceve un angolo per fotogramma. L'ampiezza si impara dalle ripetizioni della persona: su foto reali gli angoli si scostano anche di 30° da quelli da manuale. Il margine stimato parte da `5 − 10 × rallentamento` e si corregge con i RIR confermati, dopo 3 serie dello stesso esercizio. Sotto i 3 fotogrammi per fase conta la ripetizione ma non stima il margine.

La camera è attiva solo per gli esercizi in cui il riconoscimento, provato su foto reali, separa inizio e fine del movimento.

## L'analisi della foto
Altezza in pixel della sagoma ÷ altezza reale = scala. Fronte e lato danno larghezza e profondità della vita, da cui la circonferenza dell'ellisse. Se nella stessa settimana c'è una misura col metro, il rapporto tra le due corregge le foto successive. Non è un metodo validato e non è una misura del grasso.

## Non ancora verificato
- Uso reale in palestra: luce, inquadratura, persone sullo sfondo, durata della batteria.
- Rapporto tra rallentamento misurato dalla camera e margine reale.
- Precisione delle circonferenze da foto rispetto al metro.
- Sincronizzazione con GitHub reale (provata solo contro un archivio simulato).
