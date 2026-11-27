# Battesimo di Megan

Invito digitale per il Santo Battesimo di Megan: busta con sigillo da aprire, ghirlanda di roselline e nebbiolina, conto alla rovescia, programma della giornata, "Salva la data" e conferma della presenza su Google Sheet e via WhatsApp.

## Avvio in locale

Serve [Node.js](https://nodejs.org/).

```bash
node serve.js
```

Poi apri http://localhost:3456

## Modificare i dati dell'evento

Data, orari, luoghi e numero WhatsApp per le conferme sono nel blocco `EVENTO` in cima allo script di [BATTESIMO/index.html](BATTESIMO/index.html). La data e l'ora sono sempre in ora italiana.

## Presenze su Google Sheet

Quando un invitato conferma, la risposta viene salvata in un Google Sheet e in più si apre WhatsApp con il messaggio per i genitori, come prima.

Il foglio ha tre schede:

- **Riepilogo**: persone confermate, quanti vengono e quanti no, elenco delle note (allergie, bambini...).
- **Invitati**: una riga per persona. Se qualcuno risponde di nuovo con lo stesso nome, la sua riga viene aggiornata.
- **Risposte**: lo storico di tutte le risposte, comprese le modifiche.

### Configurazione (una volta sola, circa 5 minuti)

1. Su [sheets.new](https://sheets.new) crea un foglio vuoto e dagli un nome, per esempio "Presenze battesimo Megan".
2. Nel foglio apri **Estensioni → Apps Script**.
3. Cancella il codice di esempio, incolla tutto il contenuto di [google-apps-script/presenze.gs](google-apps-script/presenze.gs) e salva.
4. In alto scegli la funzione `setup` e premi **Esegui**. Google chiede le autorizzazioni: accetta con il tuo account (se compare "App non verificata": *Avanzate → Vai al progetto*). Nel foglio compaiono le schede Riepilogo, Invitati e Risposte.
5. Premi **Esegui il deployment → Nuovo deployment**, tipo **App web**:
   - *Esegui come*: **Me**
   - *Chi ha accesso*: **Chiunque**

   Conferma e copia l'**URL dell'app web** (finisce con `/exec`).
6. Incolla l'URL in `urlPresenze` nel blocco `EVENTO` di [BATTESIMO/index.html](BATTESIMO/index.html), poi pubblica il sito.

Per controllare che funzioni, apri l'URL nel browser: deve comparire `{"ok":true,"messaggio":"Presenze attive"}`.

Se in futuro modifichi lo script, usa **Esegui il deployment → Gestisci deployment → Modifica → Nuova versione**: l'URL resta lo stesso.

Il foglio resta privato: per farlo vedere a qualcun altro usa **Condividi** di Google Sheets. L'URL dell'app web permette solo di aggiungere risposte, non di leggerle.
