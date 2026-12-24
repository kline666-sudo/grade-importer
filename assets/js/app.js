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
 function render(){var tb=document.querySelector('#reviewTable tbody');
  tb.innerHTML=rows.map(function(r){var iss=GradeValidator.validateRow(r);
   var cls=iss.some(function(i){return i==='超分'||i==='缺座號'})?'bad':(iss.length?'warn':'');
   return '<tr class="'+cls+'"><td>'+(r.className||'')+'</td><td>'+(r.seat==null?'':r.seat)+'</td><td>'+(r.name||'')+'</td><td>'+(r.subject||'')+'</td><td>'+(r.score==null?'':r.score)+'</td><td>'+(r.confidence==null?'':r.confidence)+'</td><td>'+(r.basis||'')+'</td><td>'+(iss.join('、')||'OK')+'</td></tr>'}).join('');}
 $('analyzeBtn').onclick=function(){
  if(!keyEl.value.trim()){$('status').textContent='請先填寫個人 Gemini API Key，已阻擋 AI 判讀。';return}
  if(!$('gasUrl').value.trim()){$('status').textContent='請先填個人 GAS Web App URL。';return}
  if(!files.length){$('status').textContent='請先選擇成績檔。';return}
  $('status').textContent='判讀中…';
  var rubricFiles=[].slice.call($('rubricFiles').files);
  Promise.all(files.concat(rubricFiles).map(FileIngest.read)).then(function(fs){
   return SheetsClient.post($('gasUrl').value.trim(),{action:'analyze',apiToken:$('apiToken').value,
    geminiApiKey:keyEl.value.trim(),files:fs,rubric:{text:$('rubricText').value,scale:$('rubricScale').value}});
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
