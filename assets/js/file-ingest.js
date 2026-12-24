// 檔案讀取：圖片/PDF 轉 base64（僅記憶體，不落盤）
window.FileIngest={read:function(file){return new Promise(function(res,rej){
 var r=new FileReader();r.onload=function(){res({name:file.name,mimeType:file.type,data:String(r.result).split(',')[1]})};
 r.onerror=rej;r.readAsDataURL(file);});}};
