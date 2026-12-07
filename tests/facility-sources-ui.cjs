const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('app.js','utf8'),code=source.slice(source.indexOf('function renderFacilitySources('),source.indexOf('async function chooseFacility('));
test('sources are grouped and deduplicated per place, with individual clickable evidence and safe labels',()=>{
 const ctx=vm.createContext({Map,Set,URL,JSON,Number,String,Object,escapeHTML:v=>String(v).replace(/[<>&"]/g,''),target:{innerHTML:''}});vm.runInContext(code,ctx);
 ctx.places=[{id:'a',name:'公園A',address:'千葉',feeJPY:800,informationSources:{address:{url:'https://example.org/a',checkedAt:'2026-12-06',value:'千葉'},feeJPY:{url:'https://example.org/a',checkedAt:'2026-12-06',value:800}}},{id:'b',name:'公園B',address:'東京',informationSources:{address:{url:'javascript:alert(1)',value:'東京'}}}];
 vm.runInContext('renderFacilitySources([...places,places[0]],target)',ctx);const html=ctx.target.innerHTML;assert.equal((html.match(/<details/g)||[]).length,1);assert.equal((html.match(/<dt>/g)||[]).length,2);assert.match(html,/取得情報 2項目/);assert.match(html,/¥800/);assert.equal((html.match(/公園A/g)||[]).length,1);assert.ok(!html.includes('javascript:'));assert.ok(!html.includes(' open'));
});
