// 檔案讀取：圖片先壓縮（最長邊1600、JPEG 0.82）避免超過 GAS 請求上限；PDF 原樣
window.FileIngest={read:function(file){return new Promise(function(res,rej){
 if(file.type.indexOf('image/')===0){
  var img=new Image();var url=URL.createObjectURL(file);
  img.onload=function(){var scale=Math.min(1,1600/Math.max(img.width,img.height));
   var c=document.createElement('canvas');c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
   res({name:file.name,mimeType:'image/jpeg',data:c.toDataURL('image/jpeg',0.82).split(',')[1]});};
  img.onerror=rej;img.src=url;return;}
 var r=new FileReader();r.onload=function(){res({name:file.name,mimeType:file.type,data:String(r.result).split(',')[1]})};
 r.onerror=rej;r.readAsDataURL(file);});}};
