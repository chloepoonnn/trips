// 東京行程「想買」清單同步：貼入 Google Sheet 嘅 Apps Script，部署做 Web app（存取權：任何人）
// 每件一行；page 逐件 put / del，用 LockService 防兩部機同時寫撞
const SHEET = '想買';
const COLS = ['id', 'name', 'who', 'shop', 'day', 'budget', 'price', 'link', 'note', 'done', 'ts', 'img'];
// Web app 入面 getActive() 可能係 null（script 冇綁定 Sheet），要填 Sheet ID（網址 /d/ 後面嗰段）
const SHEET_ID = '';

// 攞（冇就開）工作表；全表設純文字，防 Sheets 將日期 / 數字自動轉格式
function sheet_() {
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SHEET_ID);
  let s = ss.getSheetByName(SHEET);
  if (!s) {
    s = ss.insertSheet(SHEET);
    s.getRange('A:K').setNumberFormat('@');
    s.appendRow(COLS);
  }
  return s;
}

// 讀晒所有行做 object array
function rows_(s) {
  const v = s.getDataRange().getValues();
  v.shift();
  return v.filter(r => r[0] !== '').map(r => Object.fromEntries(COLS.map((c, i) => [c, String(r[i])])));
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// GET：成張清單
function doGet() {
  return out_({ items: rows_(sheet_()) });
}

// POST {op:'put', item} 或 {op:'del', id}
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const b = JSON.parse(e.postData.contents);
    const s = sheet_();
    const id = String(b.op === 'del' ? b.id : b.item.id);
    const ids = s.getRange(1, 1, s.getLastRow(), 1).getValues().map(r => String(r[0]));
    const i = ids.indexOf(id);
    if (b.op === 'del') {
      if (i > 0) s.deleteRow(i + 1);
    } else if (b.op === 'put') {
      const it = b.item;
      it.ts = new Date().toISOString();
      // img 係縮細咗嘅 JPEG dataURL，Sheet 一格上限 50,000 字元
      const row = COLS.map(c => String(it[c] == null ? '' : it[c]).slice(0, c === 'img' ? 49000 : 500));
      // 寫入前逐行設純文字：appendRow 會無視欄格式，將 2027-01-03 轉做日期
      if (i > 0) s.getRange(i + 1, 1, 1, COLS.length).setNumberFormat('@').setValues([row]);
      else s.getRange(s.getLastRow() + 1, 1, 1, COLS.length).setNumberFormat('@').setValues([row]);
    }
    return out_({ ok: 1 }); // 唔回傳成張清單（有相好大），page 送完 queue 再 GET 一次
  } finally {
    lock.releaseLock();
  }
}
