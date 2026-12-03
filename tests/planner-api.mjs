import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { suggestOrder, plannerMiddleware } from '../planner-api.mjs';
const payload={dates:['2027-01-04'],preferences:{pace:'standard'},places:[{id:'x',name:'Test',privateField:'do-not-send'}],stays:[],fixed:[],secret:'do-not-send'};
const success=order=>({ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({order})}]}]})});
test('Responses uses structured output, server auth, no unrelated fields or storage',async()=>{
 let body;const order=await suggestOrder(payload,{key:'test-only',fetch:async(url,options)=>{assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(options.headers.Authorization,'Bearer test-only');body=JSON.parse(options.body);return success([{id:'x',day:0}]);}});
 assert.equal(body.store,false);assert.equal(body.text.format.strict,true);assert.equal(body.text.format.type,'json_schema');assert.ok(!body.input.includes('do-not-send'));assert.deepEqual(order,[{id:'x',day:0}]);
});
test('quota, refusal, incomplete and invalid model output are errors',async()=>{
 await assert.rejects(suggestOrder(payload,{key:'test',fetch:async()=>({ok:false,status:429,json:async()=>({error:{type:'insufficient_quota'}})})}),/残高/);
 await assert.rejects(suggestOrder(payload,{key:'test',fetch:async()=>({ok:true,json:async()=>({status:'incomplete'})})}),/完了/);
 await assert.rejects(suggestOrder(payload,{key:'test',fetch:async()=>success([{id:'invented',day:0}])}),/無効/);
 await assert.rejects(suggestOrder(payload,{key:'test',fetch:async()=>success([{id:'x',day:9}])}),/無効/);
 await assert.rejects(suggestOrder(payload,{key:'test',fetch:async()=>success([{id:'x',day:0},{id:'x',day:0}])}),/無効/);
});
async function request(overrides={}){
 const req=Readable.from(['{}']);Object.assign(req,{url:'/api/planner',method:'POST',headers:{host:'localhost:4173',origin:'http://localhost:4173','content-type':'application/json'},socket:{remoteAddress:'127.0.0.1'}},overrides);
 let result;const res={setHeader(){},end(value){result={status:this.statusCode,data:JSON.parse(value)};}};
 await plannerMiddleware()(req,res,()=>{});return result;
}
test('local middleware rejects cross-origin, remote callers and invalid bodies',async()=>{
 assert.equal((await request({headers:{host:'localhost:4173',origin:'https://evil.example'}})).status,403);
 assert.equal((await request({socket:{remoteAddress:'192.168.1.2'}})).status,403);
 assert.equal((await request()).status,400);
 assert.equal((await request({method:'DELETE'})).status,404);
});
