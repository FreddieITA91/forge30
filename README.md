# Hack30

App Android che costruisce il programma sui parametri di chi si allena, lo segue ripetizione per ripetizione e lo corregge con i risultati. Nasce da [CUT30](https://github.com/FreddieITA91/CUT30), di cui riprende regole e dati.

## Cosa fa
- **Il coach decide**: chiede solo fatti (corpo, storia, giornate, attrezzi, salute) e sceglie obiettivo, giorni, durata, volume e priorità, spiegando perché. Il primo programma è un'ipotesi e lo dichiara: dice che cosa è misurato, dichiarato o stimato, e si ricalibra appena arriva il primo body check. Poi si corregge da solo su risultati e abitudini.
- **Sfida in sicurezza**: record da battere a ogni esercizio e ultima serie al limite tecnico, solo dove è sicuro.
- **Rotazione dinamica**: propone la seduta con i muscoli più pronti; a ogni ciclo cambia i complementari e tiene i principali.
- **Assistenza sulla ripetizione**: la camera conta, controlla ampiezza e discesa, misura il rallentamento e avvisa quando chiudere. In alternativa, ritmo a voce.
- **Correzione dopo ogni serie**: carico, ripetizioni e recupero della successiva.
- **Body check con foto**: ogni 4 settimane (6 in fase di massa) stima grasso e massa magra, li confronta con l'ultima volta e dice "invariato" se la differenza sta nell'errore.
- **Scheda antropometrica** (Progressi → Fisico): il contorno del corpo di fronte, di profilo e il busto ingrandito, con metro da sarta sulle circonferenze e calibro sulle larghezze. Linea piena = letta dalle foto, tratteggio = stimata. Si scorre tra i body check con il precedente sovrapposto, anche su un modello 3D che ruota. Ogni misura si può correggere: contorno, modello e percentuali si adattano.
- **Body check allo specchio** con uno scan guidato: l'app mette in fila le pose, dice come mettersi, conta, scatta e riprova se una foto non si legge. Telefono in mano (due pose di fronte cambiando mano, due di profilo) oppure appoggiato. Ogni posa si può rifare o cancellare da sola. Le foto storte si raddrizzano; il braccio che regge il telefono non si misura.
- **Scan video**, sperimentale: una seconda persona gira attorno con il telefono e l'app ricava torace, vita e fianchi, da confrontare col metro. Non incide sul programma e non salva immagini.
- **Calendario**: allenamenti fatti, previsti e saltati, giorni di pesata, vita e body check, con i promemoria sul telefono.
- **Parametri**: sonno, stress, energia, battito, variabilità cardiaca, velocità del peso, proteine, volume, alcol e caffè. Dicono che cosa frena il recupero e correggono il programma. Gli esami del sangue, cortisolo compreso, si trascrivono dal referto.
- **Basi scientifiche** consultabili nell'app, con il grado di certezza di ogni regola (`engine/science.mjs`).

## Dove stanno i dati
| Cosa | Dove |
|---|---|
| Codice dell'app | questo repository |
| Diario, misure, programmi | un **secondo repository, privato**, un file JSON al mese per raccolta |
| Foto e token | solo sul telefono; le foto si possono cancellare subito dopo la lettura, le misure restano. L'inguine viene sfocato prima di mostrarle e salvarle |

L'app rifiuta di sincronizzare con un repository pubblico. Il riconoscimento del corpo gira sul telefono (MediaPipe, incluso in `vendor/`).

## Collegare l'archivio
1. Crea un repository privato, per esempio `hack30-dati`.
2. GitHub → Settings → Developer settings → Fine-grained tokens: accesso a quel solo repository, permesso **Contents: Read and write**.
3. Nell'app: Profilo → Archivio su GitHub.

Il caricamento parte solo quando premi **Carica adesso**. Chi preferisce può attivare quello automatico.

## App Android
Il pacchetto APK contiene tutto: motore, immagini, riconoscimento del corpo. Non usa il browser e funziona senza rete; internet serve solo per caricare il diario su GitHub.

Dal telefono usa: voce italiana di sistema, vibrazione, schermo sempre acceso in seduta, notifica con conto alla rovescia che suona a schermo spento, promemoria per allenamenti, pesate e body check, camera, tasto indietro, copia di sicurezza nella cartella Download. Il guscio nativo è in `android/`, l'interfaccia e il motore sono gli stessi file di questo repository.

Per costruirla bastano JDK 17+ e l'SDK Android (platform e build-tools 36), senza Gradle:
```
ANDROID_HOME=… VERSION=1.0.0 CODE=1 KEYSTORE=chiave.jks KEYPASS=… android/build.sh hack30.apk
```
`CODE` deve crescere a ogni versione e la chiave deve restare la stessa, altrimenti Android rifiuta l'aggiornamento. La chiave non va mai messa in questo repository, che è pubblico.

L'app si chiamava Forge30. Repository, identificativo Android (`it.forge30.app`) e archivio interno tengono il vecchio nome: cambiarli farebbe perdere i dati a chi aggiorna.

La stessa app gira anche nel browser: Oggi → Scarica per l'uso offline.

## Recuperare CUT30
Serve il foglio Google intero in formato Excel: contiene allenamenti, carichi, pesate, pasti e cardio. Dal telefono: app Fogli Google → Condividi ed esporta → Invia una copia → Excel → Hack30. In alternativa Profilo → Recupera da CUT30 → scegli il file. Valgono anche il CSV di una singola scheda e il backup JSON, che però non contiene i carichi.

Prima di aggiungere, l'app mostra che cosa ha trovato ed elenca le righe che non riesce a leggere. Un esercizio svolto con un altro attrezzo, o fuori catalogo, resta nel diario come voce separata: i chili non si mescolano. Il recupero si può ripetere senza creare doppioni.

## Sviluppo
Nessuna compilazione, nessuna dipendenza da installare.
```
python3 -m http.server 8000      # la camera funziona su localhost o https
node --test 'tests/*.test.mjs'
```
Dettagli del motore in [docs/MOTORE.md](docs/MOTORE.md). La versione della cache offline viene aggiornata da sola a ogni pubblicazione.

Pubblicazione: Settings → Pages → Source: GitHub Actions.

## Licenze di terzi
MediaPipe Tasks Vision (Apache 2.0, `vendor/mediapipe/LICENSE`), Barlow (OFL 1.1), immagini degli esercizi da free-exercise-db (pubblico dominio, ridotte in `img/ex/`), figure anatomiche da react-native-body-highlighter (MIT, `vendor/LICENSE-body-highlighter`).

Hack30 programma l'allenamento. Non sostituisce medico, fisioterapista o dietista.
