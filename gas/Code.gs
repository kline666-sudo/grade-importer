// 成績匯入 GAS Web App
// Script Properties 必設：API_TOKEN；建議：ALLOWED_SPREADSHEET_IDS（逗號分隔）
// geminiApiKey 只在當次請求記憶體使用，嚴禁寫入 log／試算表／錯誤訊息。

function doGet() { return json_({ ok: true, service: 'grade-importer' }); }

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var props = PropertiesService.getScriptProperties();
    if (!props.getProperty('API_TOKEN') || payload.apiToken !== props.getProperty('API_TOKEN')) {
      return json_({ ok: false, error: 'UNAUTHORIZED' });
    }
    if (payload.action === 'ping') return json_({ ok: true, pong: true });
    if (payload.action === 'analyze') return json_(analyze_(payload));
    if (payload.action === 'write') return json_(write_(payload));
    return json_({ ok: false, error: 'UNKNOWN_ACTION' });
  } catch (err) {
    return json_({ ok: false, error: 'SERVER_ERROR' });
  }
}

function analyze_(payload) {
  if (!payload.geminiApiKey) return { ok: false, error: 'MISSING_GEMINI_KEY' };
  var prompt = '你是成績表判讀器。附件是整班一學期成績表（可能橫置，請先轉正理解）。必須擷取每一位學生一列、座號由小到大，不可只回傳校正的那一位；校正值只用來校準尺度。只輸出 JSON 陣列，' +
    (payload.className ? 'className 一律填「' + payload.className + '」。' : '') +
    '每列欄位：className, seat, name（學生姓名，務必從成績表姓名欄逐字擷取，不可省略或留空；看不清填 null 並降低 confidence）， grades（物件：一學期多項成績，鍵名依備註文字命名，如 平時/期中/期末；無備註則用 成績一、成績二…依序），confidence(0-1), basis（給分理由）。無法確定填 null，不要猜。' +
    (payload.calibration ? '\n校正基準（老師提供第一位座號學生正確成績）：' + payload.calibration + '。請以此校準判讀尺度，該生分數須與校正值一致。' : '') +
    (payload.rubric && (payload.rubric.text || payload.rubric.scale) ? '\n老師提供的評分依據：' + (payload.rubric.text || '') + '\n評分標準表：' + (payload.rubric.scale || '') + '\n請依此標準逐項給分，並在 basis 說明扣分或給分依據。附件中若有評分規準檔案，一併依其標準。' : '');
  var parts = [{ text: prompt }];
  (payload.files || []).forEach(function (f) {
    parts.push({ inlineData: { mimeType: f.mimeType, data: f.data } });
  });
  var res = UrlFetchApp.fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-goog-api-key': payload.geminiApiKey },
      payload: JSON.stringify({
        contents: [{ parts: parts }],
        generationConfig: { temperature: 0.1, responseMimeType: 'application/json' }
      })
    });
  if (res.getResponseCode() !== 200) return { ok: false, error: 'GEMINI_FAILED_' + res.getResponseCode() };
  var text = JSON.parse(res.getContentText()).candidates[0].content.parts[0].text;
  return { ok: true, rows: JSON.parse(text) };
}

function write_(payload) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var allowed = (PropertiesService.getScriptProperties().getProperty('ALLOWED_SPREADSHEET_IDS') || '')
    .split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  if (allowed.length && allowed.indexOf(ss.getId()) === -1) return { ok: false, error: 'SPREADSHEET_NOT_ALLOWED' };

  var audit = ss.getSheetByName('audit_log') || ss.insertSheet('audit_log');
  var seen = audit.getDataRange().getValues().some(function (r) { return r[0] === payload.requestId; });
  if (seen) return { ok: true, summary: { duplicate: true, written: 0 } };

  var written = 0;
  (payload.rows || []).forEach(function (row) {
    var className = String(row.className || '未分班').replace(/[\\\/\?\*\[\]:]/g, '').trim() || '未分班';
    var sheet = ss.getSheetByName(className);
    if (!sheet) {
      var tpl = ss.getSheetByName('TEMPLATE');
      sheet = tpl ? tpl.copyTo(ss).setName(className) : ss.insertSheet(className);
      if (!tpl) sheet.appendRow(['座號', '姓名']);
    }
    var header = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 2)).getValues()[0];
    Object.keys(row.grades || {}).forEach(function (k) {
      if (header.indexOf(k) === -1) { header.push(k); sheet.getRange(1, header.length).setValue(k); }
    });
    if (header.indexOf('評分依據') === -1) { header.push('評分依據'); sheet.getRange(1, header.length).setValue('評分依據'); }
    var values = sheet.getDataRange().getValues();
    var found = -1;
    for (var i = 1; i < values.length; i++) {
      if (String(values[i][0]) === String(row.seat)) { found = i + 1; break; }
    }
    var line = found > 0 ? values[found - 1].slice() : [];
    line[0] = row.seat; line[1] = row.name || line[1] || '';
    Object.keys(row.grades || {}).forEach(function (k) { line[header.indexOf(k)] = row.grades[k]; });
    line[header.indexOf('評分依據')] = row.basis || '';
    if (found > 0) sheet.getRange(found, 1, 1, header.length).setValues([line.slice(0, header.length)]);
    else sheet.appendRow(line);
    written++;
  });
  audit.appendRow([payload.requestId, new Date(), written]);
  return { ok: true, summary: { written: written } };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
