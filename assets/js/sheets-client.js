// GAS 通訊：text/plain JSON、requestId 冪等；Key 只隨 payload 傳輸、不記錄
window.SheetsClient={post:function(url,payload){
 return fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload)})
 .then(function(r){return r.json()});},
 newRequestId:function(){return 'req-'+Date.now()+'-'+Math.random().toString(36).slice(2,10)}};
