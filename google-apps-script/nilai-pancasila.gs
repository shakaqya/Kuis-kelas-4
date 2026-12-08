const SPREADSHEET_ID = '1x265eoR91QVNkUnUIdkwPusTw9LEg2iAxZIWh7VpkSE';
const SHEET_NAME = 'Riwayat Kuis'; // Tab khusus untuk semua kuis, data lama tetap aman.

const HEADERS = ['Waktu','Nama','No Absen','Kelas','Mapel','Bab/Kuis','Jumlah Soal','Benar','Salah','Kosong','Nilai'];

function getSheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = SHEET_NAME ? ss.getSheetByName(SHEET_NAME) : ss.getSheets()[0];
  if (!sheet && SHEET_NAME) sheet = ss.insertSheet(SHEET_NAME);
  if (!sheet) throw new Error('Sheet tujuan tidak ditemukan.');
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  else {
    const first = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), HEADERS.length)).getValues()[0];
    if (String(first[0]).toLowerCase() !== 'waktu') {
      sheet.insertRowBefore(1);
      sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    }
  }
  return sheet;
}

function output_(data, callback) {
  const json = JSON.stringify(data);
  if (callback && /^[A-Za-z_$][0-9A-Za-z_$\.]*$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const p = e && e.parameter ? e.parameter : {};
    if (p.action === 'read') {
      const sheet = getSheet_();
      const values = sheet.getDataRange().getValues();
      const headers = values.shift() || HEADERS;
      const rows = values.filter(row => row.some(cell => cell !== '')).map(row => {
        const item = {};
        headers.forEach((h, i) => item[String(h)] = row[i] instanceof Date ? row[i].toISOString() : row[i]);
        return item;
      }).reverse();
      return output_({ok:true, rows:rows}, p.callback);
    }
    return output_({ok:true, service:'quiz-score-sync', message:'Google Sheets connection is ready.'}, p.callback);
  } catch (err) {
    return output_({ok:false, error:String(err)}, e && e.parameter ? e.parameter.callback : '');
  }
}

function doPost(e) {
  try {
    const body = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const data = JSON.parse(body);
    const sheet = getSheet_();
    const total = Number(data.total || data.totalQuestions || 50);
    const benar = Number(data.correct ?? data.benar ?? data.jumlahBenar ?? 0);
    const kosong = Number(data.unanswered ?? data.kosong ?? 0);
    const nilai = Number(data.nilai ?? Math.round(benar / Math.max(total, 1) * 100));
    const salah = Math.max(0, total - benar - kosong);
    sheet.appendRow([
      data.time || data.waktu || new Date(),
      String(data.name || data.nama || '').slice(0,100),
      String(data.absen || data.noAbsen || '').slice(0,30),
      String(data.className || data.kelas || '').slice(0,50),
      String(data.mapel || data.mataPelajaran || 'Kuis').slice(0,80),
      String(data.kuis || data.bab || data.namaKuis || 'Latihan').slice(0,180),
      total, benar, salah, kosong, nilai
    ]);
    return output_({ok:true, score:nilai});
  } catch (err) {
    return output_({ok:false, error:String(err)});
  }
}