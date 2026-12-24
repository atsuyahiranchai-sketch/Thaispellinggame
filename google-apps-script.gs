const SHEET_NAME = 'Game Records';

const HEADERS = [
  'รหัสรอบการเล่น',
  'ชื่อนักสำรวจ',
  'ระดับชั้น',
  'สถานะ',
  'คะแนนเกม',
  'ตอบถูกระหว่างเกม (/30)',
  'Pre-test',
  'Post-test',
  'รอดพายุ',
  'จำนวนรอบเกม',
  'เวลาที่เหลือ',
  'เวลาเริ่มเล่น',
  'กิจกรรมล่าสุด',
  'เวลาเล่นจบ',
  'ข้อมูลการเล่นทั้งหมด'
];

function doGet() {
  const sheet = getSheet(false);
  return jsonResponse({
    ok: true,
    spreadsheet: SpreadsheetApp.getActiveSpreadsheet().getName(),
    sheet: sheet.getName(),
    headers: HEADERS
  });
}

function doPost(request) {
  try {
    const raw = (request.parameter && request.parameter.payload) ||
      (request.postData && request.postData.contents) || '';
    if (!raw) throw new Error('ไม่มีข้อมูล payload');

    const payload = JSON.parse(raw);
    if (payload.action !== 'save' || !payload.record) {
      throw new Error('รูปแบบข้อมูลไม่ถูกต้อง');
    }

    saveRecord(payload.record);
    return jsonResponse({ ok: true });
  } catch (error) {
    return jsonResponse({ ok: false, error: String(error) });
  }
}

function saveRecord(record) {
  const recordId = String(record.id || '').trim();
  if (!recordId) throw new Error('ไม่มีรหัสรอบการเล่น');

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = getSheet(false);
    const row = [
      recordId,
      String(record.player || '').trim(),
      record.grade || '',
      record.status || '',
      numberValue(record.score),
      numberValue(record.correct),
      numberValue(record.preTest),
      numberValue(record.postTest),
      record.survived === true,
      numberValue(record.attempts),
      numberValue(record.timeLeft),
      record.startedAt || '',
      record.lastActivityAt || record.playedAt || '',
      record.completedAt || '',
      JSON.stringify(record)
    ];

    const lastRow = sheet.getLastRow();
    let targetRow = 0;
    if (lastRow >= 2) {
      const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (let index = 0; index < ids.length; index += 1) {
        if (String(ids[index][0]) === recordId) {
          targetRow = index + 2;
          break;
        }
      }
    }

    if (targetRow > 0) {
      sheet.getRange(targetRow, 1, 1, HEADERS.length).setValues([row]);
    } else {
      sheet.appendRow(row);
    }
  } finally {
    lock.releaseLock();
  }
}

function numberValue(value) {
  return value === null || value === undefined || value === '' ? 0 : Number(value) || 0;
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSheet(resetExisting) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(SHEET_NAME);

  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  if (sheet.getMaxColumns() > HEADERS.length) {
    sheet.deleteColumns(HEADERS.length + 1, sheet.getMaxColumns() - HEADERS.length);
  }

  if (resetExisting && sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.length).clearContent();
  }
  return sheet;
}

function resetGameRecords() {
  const sheet = getSheet(true);
  SpreadsheetApp.flush();
  return sheet.getName();
}

function testGameRecord() {
  saveRecord({
    id: 'ทดสอบ-1',
    player: 'ทดสอบ',
    grade: 'ป.4',
    status: 'completed',
    score: 300,
    correct: 30,
    preTest: 20,
    postTest: 20,
    survived: true,
    attempts: 1,
    timeLeft: 30
  });
}
