// 對帳驗證：低信心、缺座號、超分亮燈
(function(g){function validateRow(r){var issues=[];
 if(!r.seat&&r.seat!==0)issues.push('缺座號');
 var scores=r.grades?Object.values(r.grades):[r.score];scores.forEach(function(s){if(s!=null&&(s<0||s>100))issues.push('超分')});
 if(r.confidence!=null&&r.confidence<0.8)issues.push('低信心');
 if(!r.className)issues.push('缺班級');
 return issues;}
 g.GradeValidator={validateRow:validateRow};
 if(typeof module!=='undefined')module.exports={validateRow:validateRow};
})(typeof window!=='undefined'?window:globalThis);
