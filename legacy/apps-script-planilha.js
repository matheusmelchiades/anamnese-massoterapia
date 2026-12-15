// Fichas de anamnese -> Planilha Google do profissional
// Cole este código em: Planilha > Extensões > Apps Script (apague o que estiver lá).

const ABA = 'Fichas';
// Opcional: e-mail para avisar a cada ficha nova. Deixe '' para não enviar.
const AVISAR_EMAIL = '';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const dados = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const aba = ss.getSheetByName(ABA) || ss.insertSheet(ABA);

    let cab = aba.getLastRow() ? aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0] : [];
    if (!cab.length) {
      cab = ['Recebida em', 'Status', 'Anotações'];
      aba.getRange(1, 1, 1, 3).setValues([cab]);
      aba.setFrozenColumns(1);
      aba.setFrozenRows(1);
      aba.getRange('1:1').setFontWeight('bold').setBackground('#e4ede7');
    }
    Object.keys(dados).forEach(function (k) {
      if (cab.indexOf(k) === -1) {
        cab.push(k);
        aba.getRange(1, cab.length).setValue(k);
      }
    });

    // Evita que um texto digitado vire fórmula na planilha
    const limpa = function (v) {
      v = v == null ? '' : String(v);
      return /^[=+\-@]/.test(v) ? "'" + v : v;
    };
    const linha = cab.map(function (h) {
      if (h === 'Recebida em') return new Date();
      if (h === 'Status') return 'Nova';
      if (h === 'Anotações') return '';
      return limpa(dados[h]);
    });
    aba.appendRow(linha);
    const n = aba.getLastRow();
    aba.getRange(n, 1).setNumberFormat('dd/MM/yyyy HH:mm');
    aba.getRange(n, 2).setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList(['Nova', 'Agendada', 'Atendida', 'Arquivada'], true).build());

    if (AVISAR_EMAIL) {
      MailApp.sendEmail(AVISAR_EMAIL, 'Nova ficha de anamnese: ' + (dados['Nome'] || ''),
        'Uma nova ficha chegou na planilha:\n' + ss.getUrl());
    }
    return ContentService.createTextOutput('ok');
  } finally {
    lock.releaseLock();
  }
}
