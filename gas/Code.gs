// 成績匯入 GAS Web App
// Script Properties 必設：API_TOKEN；建議：ALLOWED_SPREADSHEET_IDS（逗號分隔）
// geminiApiKey 只在當次請求記憶體使用，嚴禁寫入 log／試算表／錯誤訊息。

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var props = PropertiesService.getScriptProperties();
    if (!props.getProperty('API_TOKEN') || payload.apiToken !== props.getProperty('API_TOKEN')) {
      return json_({ ok: false, error: 'UNAUTHORIZED' });
    }
    if (payload.action === 'analyze') return json_(analyze_(payload));
    if (payload.action === 'write') return json_(write_(payload));
    return json_({ ok: false, error: 'UNKNOWN_ACTION' });
  } catch (err) {
    return json_({ ok: false, error: 'SERVER_ERROR' });
  }
}

function analyze_(payload) {
  if (!payload.geminiApiKey) return { ok: false, error: 'MISSING_GEMINI_KEY' };
  var prompt = '你是成績表判讀器。從附件擷取每一列成績，只輸出 JSON 陣列，' +
    '每列欄位：className, seat, name, subject, score, confidence(0-1), basis（依評分依據的給分理由）。無法確定填 null，不要猜。' +
    (payload.rubric && (payload.rubric.text || payload.rubric.scale) ? '\n老師提供的評分依據：' + (payload.rubric.text || '') + '\n評分標準表：' + (payload.rubric.scale || '') + '\n請依此標準逐項給分，並在 basis 說明扣分或給分依據。附件中若有評分規準檔案，一併依其標準。' : '');
  var parts = [{ text: prompt }];
  (payload.files || []).forEach(function (f) {
    parts.push({ inlineData: { mimeType: f.mimeType, data: f.data } });
  });
  var res = UrlFetchApp.fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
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
      if (!tpl) sheet.appendRow(['座號', '姓名', '科目', '分數', '備註']);
    }
    var values = sheet.getDataRange().getValues();
    var found = -1;
    for (var i = 1; i < values.length; i++) {
      if (String(values[i][0]) === String(row.seat) && String(values[i][2]) === String(row.subject || '')) { found = i + 1; break; }
    }
    if (found > 0) {
      sheet.getRange(found, 2).setValue(row.name || values[found - 1][1]);
      sheet.getRange(found, 4).setValue(row.score);
    } else {
      sheet.appendRow([row.seat, row.name || '', row.subject || '', row.score, row.basis || '']);
    }
    written++;
  });
  audit.appendRow([payload.requestId, new Date(), written]);
  return { ok: true, summary: { written: written } };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
