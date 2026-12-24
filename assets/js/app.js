(function(){
 var rows=[],files=[],requestId=null;
 var $=function(id){return document.getElementById(id)};
 var keyEl=$('geminiKey');
 try{var saved=JSON.parse(localStorage.getItem('gradeImporterSettings')||'{}');
   if(saved.gasUrl)$('gasUrl').value=saved.gasUrl;
   if(saved.geminiApiKey)keyEl.value=saved.geminiApiKey;}catch(e){}
  if(!keyEl.value)keyEl.value=sessionStorage.getItem('geminiApiKey')||'';
 keyEl.addEventListener('change',function(){sessionStorage.setItem('geminiApiKey',keyEl.value.trim())});
 $('toggleKey').onclick=function(){keyEl.type=keyEl.type==='password'?'text':'password'};
 $('clearKey').onclick=function(){keyEl.value='';sessionStorage.removeItem('geminiApiKey');$('status').textContent='Key 已清除'};
 $('saveSettings').onclick=function(){
   localStorage.setItem('gradeImporterSettings',JSON.stringify({gasUrl:$('gasUrl').value.trim(),geminiApiKey:keyEl.value.trim()}));
   $('status').textContent='設定已儲存，下次開啟自動帶入。';};
  $('clearSettings').onclick=function(){
   localStorage.removeItem('gradeImporterSettings');sessionStorage.removeItem('geminiApiKey');
   $('gasUrl').value='';keyEl.value='';$('apiToken').value='';
   $('status').textContent='全部設定已清除。';};
  $('fileInput').addEventListener('change',function(e){files=[].slice.call(e.target.files);
   $('fileList').textContent=files.map(function(f){return f.name}).join('、')});
 function gradeKeys(){var keys=[];rows.forEach(function(r){Object.keys(r.grades||{}).forEach(function(k){if(keys.indexOf(k)===-1)keys.push(k)})});return keys;}
  function calibrationCheck(){var v=$('calibration').value.trim();if(!v||!rows.length)return '';
   var m=v.match(/(\d+)\s*[：:]?\s*([\d.,\s]+)/);if(!m)return '校正格式無法解析';
   var seat=m[1],vals=m[2].split(/[,,\s]+/).filter(Boolean).map(Number);
   var first=rows.filter(function(r){return String(r.seat)===seat})[0];
   if(!first)return '校正座號 '+seat+' 不在判讀結果中';
   var got=gradeKeys().map(function(k){return first.grades[k]});
   var ok=vals.length===got.length&&vals.every(function(x,i){return Number(got[i])===x});
   return ok?'校正通過：座號'+seat+' 與老師提供分數一致':'校正不一致：座號'+seat+' 老師提供 '+vals.join(',')+'，判讀 '+got.join(',')+'，請檢查整批';}
  function render(){var keys=gradeKeys();
   document.getElementById('reviewHead').innerHTML='<tr><th>班級</th><th>座號</th><th>姓名</th>'+keys.map(function(k){return '<th>'+k+'</th>'}).join('')+'<th>信心</th><th>評分依據</th><th>狀態</th></tr>';
   var tb=document.querySelector('#reviewTable tbody');
   tb.innerHTML=rows.map(function(r){var iss=GradeValidator.validateRow(r);
    var cls=iss.some(function(i){return i==='超分'||i==='缺座號'})?'bad':(iss.length?'warn':'');
    return '<tr class="'+cls+'"><td>'+(r.className||'')+'</td><td>'+(r.seat==null?'':r.seat)+'</td><td>'+(r.name||'')+'</td>'+
    keys.map(function(k){return '<td>'+(r.grades&&r.grades[k]!=null?r.grades[k]:'')+'</td>'}).join('')+
    '<td>'+(r.confidence==null?'':r.confidence)+'</td><td>'+(r.basis||'')+'</td><td>'+(iss.join('、')||'OK')+'</td></tr>'}).join('');
   var cc=calibrationCheck();if(cc)$('status').textContent=cc;}
  $('pingBtn').onclick=function(){
   SheetsClient.post($('gasUrl').value.trim(),{action:'ping',apiToken:$('apiToken').value.trim()})
   .then(function(r){$('status').textContent='連線測試：'+JSON.stringify(r)})
   .catch(function(e){$('status').textContent='連線測試失敗：'+e.message});};
  $('analyzeBtn').onclick=function(){
  if(!keyEl.value.trim()){$('status').textContent='請先填寫個人 Gemini API Key，已阻擋 AI 判讀。';return}
  if(!$('gasUrl').value.trim()){$('status').textContent='請先填個人 GAS Web App URL。';return}
  if(!files.length){$('status').textContent='請先選擇成績檔。';return}
  $('status').textContent='判讀中…';
  var rubricFiles=[].slice.call($('rubricFiles').files);
  Promise.all(files.concat(rubricFiles).map(FileIngest.read)).then(function(fs){
   return SheetsClient.post($('gasUrl').value.trim(),{action:'analyze',apiToken:$('apiToken').value,
    geminiApiKey:keyEl.value.trim(),files:fs,rubric:{text:$('rubricText').value,scale:$('rubricScale').value},calibration:$('calibration').value,className:$('className').value.trim()});
  }).then(function(d){if(!d.ok)throw new Error(d.error||'判讀失敗');
   rows=d.rows||[];requestId=SheetsClient.newRequestId();render();
   $('status').textContent='判讀完成 '+rows.length+' 列，請對帳後送出。';
  }).catch(function(e){$('status').textContent='失敗：'+e.message+'（請確認 GAS URL 正確、部署存取權為「所有人」，圖片已自動壓縮）'});};
 $('submitBtn').onclick=function(){
  if(!rows.length){$('result').textContent='沒有可送出的資料。';return}
  var bad=rows.filter(function(r){return GradeValidator.validateRow(r).length});
  if(bad.length&&!confirm('有 '+bad.length+' 列亮燈，仍要送出？'))return;
  SheetsClient.post($('gasUrl').value.trim(),{action:'write',apiToken:$('apiToken').value,
   requestId:requestId||SheetsClient.newRequestId(),rows:rows})
  .then(function(d){$('result').textContent=d.ok?('寫入完成：'+JSON.stringify(d.summary)):'失敗：'+(d.error||'未知')})
  .catch(function(e){$('result').textContent='失敗：'+e.message});};
})();
