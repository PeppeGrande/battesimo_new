/**
 * Presenze del battesimo: riceve le conferme dall'invito e le scrive nel Google Sheet.
 *
 * Fogli gestiti:
 *  - "Invitati":  una riga per persona; se qualcuno risponde di nuovo, la sua riga viene aggiornata.
 *  - "Risposte":  lo storico di tutte le risposte ricevute, nell'ordine in cui sono arrivate.
 *  - "Riepilogo": i totali, calcolati da "Invitati".
 *
 * Installazione: vedi il README del progetto, sezione "Presenze su Google Sheet".
 */

const FOGLIO_INVITATI = 'Invitati';
const FOGLIO_RISPOSTE = 'Risposte';
const FOGLIO_RIEPILOGO = 'Riepilogo';
const INTESTAZIONE = ['Ultimo aggiornamento', 'Nome', 'Presenza', 'Persone', 'Note'];
const COLONNA_CHIAVE = 6; // colonna nascosta con il nome normalizzato, usata per riconoscere chi risponde di nuovo

/** Da eseguire una volta sola dall'editor: prepara i tre fogli. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone('Europe/Rome');

  const invitati = preparaFoglio_(ss, FOGLIO_INVITATI, INTESTAZIONE.concat(['Chiave']));
  invitati.hideColumns(COLONNA_CHIAVE);

  preparaFoglio_(ss, FOGLIO_RISPOSTE, ['Ricevuta il', 'Nome', 'Presenza', 'Persone', 'Note']);

  const riepilogo = ss.getSheetByName(FOGLIO_RIEPILOGO) || ss.insertSheet(FOGLIO_RIEPILOGO);
  riepilogo.clear();
  const I = "'" + FOGLIO_INVITATI + "'!";
  const R = "'" + FOGLIO_RISPOSTE + "'!";
  riepilogo.getRange('A1').setValue('Riepilogo presenze').setFontWeight('bold').setFontSize(14);
  const righe = [
    ['Persone confermate', '=SUMIF(' + I + 'C2:C,"Sì",' + I + 'D2:D)'],
    ['Inviti con risposta "Sì"', '=COUNTIF(' + I + 'C2:C,"Sì")'],
    ['Inviti con risposta "No"', '=COUNTIF(' + I + 'C2:C,"No")'],
    ['Risposte ricevute in tutto (comprese le modifiche)', '=COUNTA(' + R + 'B2:B)']
  ];
  riepilogo.getRange(3, 1, righe.length, 1).setValues(righe.map(function (r) { return [r[0]]; }));
  righe.forEach(function (r, i) { impostaFormula_(riepilogo.getRange(3 + i, 2), r[1]); });
  riepilogo.getRange(3, 2, righe.length, 1).setFontWeight('bold');
  riepilogo.getRange('A8').setValue('Note degli invitati').setFontWeight('bold');
  impostaFormula_(riepilogo.getRange('A9'),
    '=IFERROR(FILTER(' + I + 'B2:B&": "&' + I + 'E2:E,' + I + 'E2:E<>""),"Nessuna nota")'
  );
  riepilogo.setColumnWidth(1, 360);
  riepilogo.setColumnWidth(2, 90);

  // Riepilogo come primo foglio, è quello che si apre per primo
  ss.setActiveSheet(riepilogo);
  ss.moveActiveSheet(1);
}

/** Riceve una risposta dall'invito. */
function doPost(e) {
  try {
    const dati = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Campo trappola: le persone non lo vedono, i programmi di spam sì e lo riempiono
    if (dati.sito) return rispondi_({ ok: true });

    const nome = pulisci_(dati.nome, 100).replace(/\s+/g, ' ');
    if (!nome) return rispondi_({ ok: false, errore: 'nome mancante' });

    const presente = dati.presenza === 'si';
    const persone = presente ? Math.max(1, Math.min(15, parseInt(dati.persone, 10) || 1)) : 0;
    const note = pulisci_(dati.note, 500);
    const quando = new Date();
    const riga = [quando, testoSicuro_(nome), presente ? 'Sì' : 'No', persone, testoSicuro_(note)];
    const chiave = nome.toLowerCase();

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      ss.getSheetByName(FOGLIO_RISPOSTE).appendRow(riga);

      const invitati = ss.getSheetByName(FOGLIO_INVITATI);
      const ultima = invitati.getLastRow();
      let trovata = 0;
      if (ultima >= 2) {
        const chiavi = invitati.getRange(2, COLONNA_CHIAVE, ultima - 1, 1).getValues();
        for (let i = 0; i < chiavi.length; i++) {
          if (chiavi[i][0] === chiave) { trovata = i + 2; break; }
        }
      }
      if (trovata) {
        invitati.getRange(trovata, 1, 1, riga.length + 1).setValues([riga.concat([chiave])]);
      } else {
        invitati.appendRow(riga.concat([chiave]));
      }
    } finally {
      lock.releaseLock();
    }
    return rispondi_({ ok: true });
  } catch (err) {
    return rispondi_({ ok: false, errore: String(err) });
  }
}

/** Aprendo l'indirizzo dell'app web nel browser si vede questo: serve solo a controllare che sia attiva. */
function doGet() {
  return rispondi_({ ok: true, messaggio: 'Presenze attive' });
}

function preparaFoglio_(ss, nome, intestazione) {
  const foglio = ss.getSheetByName(nome) || ss.insertSheet(nome);
  foglio.getRange(1, 1, 1, intestazione.length).setValues([intestazione]).setFontWeight('bold');
  foglio.setFrozenRows(1);
  foglio.getRange('A2:A').setNumberFormat('dd/mm/yyyy hh:mm');
  foglio.setColumnWidth(2, 200);
  foglio.setColumnWidth(5, 320);
  return foglio;
}

/**
 * Scrive una formula scegliendo il separatore giusto: i fogli in italiano (e in altre lingue
 * che usano la virgola per i decimali) vogliono ";" tra gli argomenti, quelli in inglese ",".
 * Prova con "," e, se il foglio la rifiuta (#ERROR!), riscrive con ";".
 */
function impostaFormula_(cella, formula) {
  cella.setFormula(formula);
  SpreadsheetApp.flush();
  if (String(cella.getDisplayValue()).indexOf('#ERROR') === 0) {
    // sostituisce le virgole solo fuori dai testi tra virgolette
    const conPuntoEVirgola = formula.split('"').map(function (pezzo, i) {
      return i % 2 === 0 ? pezzo.replace(/,/g, ';') : pezzo;
    }).join('"');
    cella.setFormula(conPuntoEVirgola);
  }
}

function pulisci_(valore, max) {
  return String(valore == null ? '' : valore).trim().slice(0, max);
}

/** Evita che un testo che inizia con = + - @ venga interpretato come formula. */
function testoSicuro_(testo) {
  return /^[=+\-@]/.test(testo) ? "'" + testo : testo;
}

function rispondi_(oggetto) {
  return ContentService.createTextOutput(JSON.stringify(oggetto)).setMimeType(ContentService.MimeType.JSON);
}
