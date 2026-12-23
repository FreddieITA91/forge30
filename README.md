# Forge30

App per telefono (PWA) che costruisce il programma sui parametri di chi si allena, lo segue ripetizione per ripetizione e lo corregge con i risultati. Nasce da [CUT30](https://github.com/FreddieITA91/CUT30), di cui riprende regole e dati.

## Cosa fa
- **Il coach decide**: chiede solo fatti (corpo, storia, giornate, attrezzi, salute) e sceglie obiettivo, giorni, durata, volume e priorità, spiegando perché. Poi si corregge da solo su risultati e abitudini.
- **Sfida in sicurezza**: record da battere a ogni esercizio e ultima serie al limite tecnico, solo dove è sicuro.
- **Rotazione dinamica**: propone la seduta con i muscoli più pronti; a ogni ciclo cambia i complementari e tiene i principali.
- **Assistenza sulla ripetizione**: la camera conta, controlla ampiezza e discesa, misura il rallentamento e avvisa quando chiudere. In alternativa, ritmo a voce.
- **Correzione dopo ogni serie**: carico, ripetizioni e recupero della successiva.
- **Corpo**: foto allo specchio, peso, vita e forza letti insieme per distinguere grasso perso da muscolo perso.
- **Basi scientifiche** consultabili nell'app, con il grado di certezza di ogni regola (`engine/science.mjs`).

## Dove stanno i dati
| Cosa | Dove |
|---|---|
| Codice dell'app | questo repository |
| Diario, misure, programmi | un **secondo repository, privato**, un file JSON al mese per raccolta |
| Foto e token | solo sul telefono |

L'app rifiuta di sincronizzare con un repository pubblico. Il riconoscimento del corpo gira sul telefono (MediaPipe, incluso in `vendor/`).

## Collegare l'archivio
1. Crea un repository privato, per esempio `forge30-dati`.
2. GitHub → Settings → Developer settings → Fine-grained tokens: accesso a quel solo repository, permesso **Contents: Read and write**.
3. Nell'app: Profilo → Archivio su GitHub.

Il caricamento parte solo quando premi **Carica adesso**. Chi preferisce può attivare quello automatico.

## Installarla e usarla senza rete
Apri l'app in Chrome sul telefono e premi **Installa l'app**. Programma, diario e motore funzionano subito offline. **Scarica per l'uso offline** aggiunge riconoscimento del corpo e immagini degli esercizi (circa 30 MB).

## Recuperare CUT30
Profilo → Recupera da CUT30. Servono il backup JSON (misure, alimentazione, cardio) e il CSV della scheda `Carichi` del foglio Google, perché i carichi non sono nel backup.

## Sviluppo
Nessuna compilazione, nessuna dipendenza da installare.
```
python3 -m http.server 8000      # la camera funziona su localhost o https
node --test 'tests/*.test.mjs'
```
Dettagli del motore in [docs/MOTORE.md](docs/MOTORE.md). La versione della cache offline viene aggiornata da sola a ogni pubblicazione.

Pubblicazione: Settings → Pages → Source: GitHub Actions.

## Licenze di terzi
MediaPipe Tasks Vision (Apache 2.0, `vendor/mediapipe/LICENSE`), Barlow (OFL 1.1), immagini degli esercizi da free-exercise-db (pubblico dominio).

Forge30 programma l'allenamento. Non sostituisce medico, fisioterapista o dietista.
