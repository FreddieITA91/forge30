# Motore di Hack30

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
| `composition` | grasso e massa magra stimati, confronto tra due body check |
| `figure` | contorno del corpo, livelli di misura e differenze tra due controlli |
| `mesh` | modello 3D dalle stesse sezioni |
| `orbit` | circonferenze dallo scan video, confronto col metro |
| `agenda` | calendario, giorni di pesata, scadenza del body check |
| `markers` | freni al recupero, esami di laboratorio |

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

Senza misure il programma di partenza usa peso, statura, età e risposte: il grasso viene da una formula sul BMI, che può sbagliare molto. `calibrate` in `ui/app.mjs` rifà la decisione al primo body check: se non ci sono ancora allenamenti rigenera il programma, altrimenti tiene gli esercizi.

Ogni settimana (`autoCoach` in `ui/app.mjs`) corregge volume, scarico e calorie. Se la costanza scende sotto il 75% riduce i giorni; se è piena per almeno tre settimane, a fine ciclo ne aggiunge uno.
Le soglie sono regole di progetto: nessuno studio prescrive il programma di una singola persona.

## Il pianificatore
Una serie diretta vale 1, una indiretta 0,5. Il guadagno di un muscolo con `v` serie e obiettivo `T` è `T·(1−e^(−2,2·v/T))`: cresce sempre meno. A ogni passo si aggiunge la serie con più guadagno per secondo, entro minuti, attrezzi e 9 serie per muscolo a seduta. Le sedute vengono poi disposte nei giorni scelti in modo che i muscoli in comune siano più distanti possibile. La forma della curva e il tetto sono scelte di progetto.

## Il coach della ripetizione
Riceve un angolo per fotogramma. L'ampiezza si impara dalle ripetizioni della persona: su foto reali gli angoli si scostano anche di 30° da quelli da manuale. Il margine stimato parte da `5 − 10 × rallentamento` e si corregge con i RIR confermati, dopo 3 serie dello stesso esercizio. Sotto i 3 fotogrammi per fase conta la ripetizione ma non stima il margine.

La camera è attiva solo per gli esercizi in cui il riconoscimento, provato su foto reali, separa inizio e fine del movimento.

## L'analisi della foto
La scala viene dalla distanza tra cima della testa e caviglie (94,5% dell'altezza). Fino alla 1.4 si arrivava alla punta dei piedi, che è più vicina alla camera: su corpi 3D di misure note le larghezze uscivano dal 3 al 6% troppo piccole. Le letture precedenti a corpo intero vengono convertite una volta sola (`rescale`, +4%). Fronte e lato danno larghezza e profondità della vita, da cui la circonferenza dell'ellisse. Se nella stessa settimana c'è una misura col metro, il rapporto tra le due corregge le foto successive. Le circonferenze da foto non sono un metodo validato. Con la camera l'app fa tre scatti e tiene la mediana.

Lo scan (`ui/scan.mjs`) mette le pose in fila: spiega, conta, scatta, legge e, se una foto non va, dice perché e riprova fino a tre volte. Con il telefono in mano le pose sono quattro, due di fronte cambiando mano e due di profilo; con il telefono appoggiato, o tenuto da un'altra persona, ne bastano tre.

### Scan video, sperimentale
Chi riprende gira attorno alla persona (`ui/orbit-view.mjs`, `engine/orbit.mjs`). A ogni quota del busto la circonferenza è π × la larghezza media su tutti gli angoli (formula di Cauchy). L'angolo viene dal sensore di rotazione del telefono, un fotogramma ogni 8°; senza sensore lo scan non parte. La scala usa la distanza tra spalle e caviglie, perché le braccia alte coprono a volte la testa. Il giro si scarta se manca un pezzo di oltre 30° o se si leggono meno di 24 fotogrammi; se i due mezzi giri differiscono di oltre il 6% la pagina lo dice (soglie di progetto).

I valori restano nella raccolta `scans` e **non entrano** in grasso stimato, calorie o programma. L'app chiede il metro prima di mostrare il risultato, tara ogni scan solo con i confronti degli altri e, dopo tre confronti, dice quanto sbaglia su quella persona. Nessuna immagine viene salvata.

Prova in simulazione: quattro corpi 3D di misure note (MakeHuman, CC0), sei giri ciascuno, riconoscimento vero dell'app, braccia alte a V, camera tremolante a 2,35-3 metri, sensore con errore casuale di 1,5° più deriva. Errore dopo aver tarato ogni corpo su un altro giro; due e quattro foto sono fotogrammi degli stessi giri:

| Errore tipico (95%), cm | video | due foto | quattro foto |
|---|---|---|---|
| Vita | 0,5 (1,4) | 2,3 (6,6) | 1,5 (4,2) |
| Torace | 1,0 (3,4) | 2,3 (9,0) | 1,2 (4,6) |
| Fianchi | 1,0 (2,5) | 2,9 (9,4) | 1,8 (4,5) |

Prima della taratura il video segna in media 2 cm in più su vita e torace. Le foto del body check sono scattate da fermi e con pose curate, quindi in pratica fanno meglio di così. Le persone vere respirano, oscillano e portano abiti: l'errore reale non è noto, ed è ciò che il confronto col metro serve a misurare.

## La composizione
Il grasso viene dalla RFM (vita e altezza), in media con la formula della Marina se è noto il collo. Il risultato è un intervallo di ±3,5-4 punti, un punto in più se la vita viene solo da foto mai tarate col metro. Il confronto tra due controlli usa la stessa formula e la stessa taratura; sotto 2 cm di vita o 0,5 kg di peso la differenza è "invariata". Cadenza (28 giorni, 42 in massa) e soglie sono regole di progetto.

## La scheda antropometrica
La foto lascia un contorno di soli numeri (`shape`): larghezze e profondità a dieci livelli del busto, larghezze di braccia e gambe, altezza delle articolazioni. `figure.mjs` ne ricava pile di ellissi raccordate tra loro, con gli stessi punti per ogni corpo, e da quelle il contorno di fronte e di profilo. I tratti letti dalle foto sono pieni, gli altri tratteggiati. Le circonferenze col metro valgono per il controllo entro dieci giorni e si confrontano solo con altre prese col metro; le larghezze da foto solo con larghezze da foto.
- Il busto si legge su 19 livelli (`U`). Di profilo il davanti e il dietro sono due linee separate (`pf`, `pb`): petto, pancia e curva della schiena non si ricavano più dal solo spessore. L'inclinazione del corpo si toglie, la curva resta.
- Quattro scatti (`mergeFronts`, `mergeSides`): il braccio piegato che regge il telefono è escluso, e ogni braccio, spalla e fianco viene dallo scatto in cui era libero. La mano che regge il telefono dice anche se destra e sinistra sono scambiate dallo specchio.
- Una foto sola si legge tre volte, ruotata di poco: vale la mediana.
- `tidy` scarta ciò che un corpo non può essere: oltre il 20% tra i due arti, spalle oltre 1,8 volte la vita. Soglie di progetto.
- Raddrizzando, il riquadro si allarga: nessun bordo viene tagliato. Se la testa tocca il bordo, la cima si stima da occhi e orecchie (rapporto 1,62 ± 0,08 su foto di persone in piedi) e la pagina lo dice.
- Dopo la lettura la zona tra bacino e metà coscia si riduce a pochi pixel e si ridisegna sfocata (`veilArea`). Si salva solo questa copia, che non viene più riletta: la copertura sposta i punti delle anche.
- A mezzo busto la scala viene da testa e collo ed è approssimata: si usano le forme, i centimetri li dà il metro.
- La pagina dice quanta parte del contorno è letta e quanta è stimata.
- I livelli coperti da un braccio si interpolano da quelli vicini; testa, mani e piedi sono standard.
- Ogni misura si può correggere (`adapt`): la correzione sposta la sua zona e sfuma in quelle vicine, il dorso e la vita restano fermi. Le circonferenze entrano nel diario come prese col metro; larghezze e profondità restano legate al controllo (`fix`). A corpo intero la vita col metro cambia la scala del resto al massimo del 2%; a mezzo busto dà la scala a tutta la foto, braccia comprese.
- Braccio e avambraccio si completano insieme: se ne è letto uno solo l'altro lo segue in parte, senza gradini al gomito.
- Torace e bacino non sono ellissi: a pari larghezza e profondità il metro segna circa il 5% in più (misurato sugli stessi corpi 3D).
- `mesh.mjs` unisce le stesse sezioni in un modello 3D. Pieno = controllo scelto, guscio chiaro = confronto, in scala vera.
- Grasso e massa magra si mostrano come intervallo.
- La circonferenza della vita disegnata coincide sempre con quella mostrata, già tarata col metro.
- Lo scheletro è la mediana di tutti i controlli: cambia ciò che sta sopra, non le ossa.
- Caldo = cresciuto, verde acqua = ridotto, grigio = dentro l'errore (spalle e torace 1,5 cm, vita e fianchi 2, cosce 0,8, braccia e polpacci 0,6: soglie di progetto).
- Una larghezza che cresce non dice se è muscolo o grasso.

## I parametri e il cortisolo
L'app **non stima il cortisolo**: senza un esame non si può. Segue i fattori collegati e li somma in un punteggio da 0 a 100: sonno e stress fino a 30 punti ciascuno, energia 20, battito 15, velocità del peso 15, proteine e alcol 12, variabilità e volume 10, caffè 6. Nessuna formula validata fa questa somma: i pesi sono nostri.
- Servono 3 check-in in 7 giorni, altrimenti nessun punteggio.
- Battito e variabilità valgono solo rispetto alla mediana personale delle settimane precedenti.
- Da 50 in su: niente serie né sedute aggiunte, e basta un calo di forza in due muscoli per lo scarico.
- Gli esami si confrontano solo con i limiti scritti sul referto, e solo a parità di unità. Non cambiano mai il programma: fuori dai limiti l'app rimanda al medico.

## Non ancora verificato
- Uso reale in palestra: luce, inquadratura, persone sullo sfondo, durata della batteria.
- Rapporto tra rallentamento misurato dalla camera e margine reale.
- Scan guidato, scan video e modello 3D su un telefono reale; precisione dello scan video su persone vere.
- Precisione delle circonferenze da foto rispetto al metro, e del grasso stimato rispetto a una DXA.
- Pesi e soglie del punteggio di freno al recupero.
- Promemoria di pesate e body check su un telefono reale.
- Sincronizzazione con GitHub reale (provata solo contro un archivio simulato).
