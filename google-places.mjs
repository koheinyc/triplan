import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
export function googlePlacesKey(){
  for(const name of ['GOOGLE_PLACES_API_KEY','GOOGLE_MAPS_API_KEY']){
    if(process.env[name]?.trim())return process.env[name].trim();
    for(const file of ['.env.local','.env'])try{
      const line=fs.readFileSync(path.join(root,file),'utf8').split(/\r?\n/).find(l=>new RegExp('^\\s*(?:export\\s+)?'+name+'\\s*=').test(l));
      const value=line?.replace(new RegExp('^\\s*(?:export\\s+)?'+name+'\\s*=\\s*'),'').trim().replace(/^(['"])(.*)\1$/,'$2');if(value)return value;
    }catch{}
  }
  return '';
}
const idValid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,256}$/.test(id);
const https=value=>{try{const u=new URL(value);return u.protocol==='https:'?u.href:'';}catch{return '';}};
export function normalizeGooglePlace(p){
  if(!idValid(p?.id)||!p.displayName?.text)return null;
  const point=p.location;
  return {id:p.id,name:String(p.displayName.text).slice(0,160),address:String(p.formattedAddress||'').slice(0,300),
    point:point&&Number.isFinite(point.latitude)&&Number.isFinite(point.longitude)&&Math.abs(point.latitude)<=90&&Math.abs(point.longitude)<=180?{lat:point.latitude,lng:point.longitude}:null,
    mapsUrl:`https://www.google.com/maps/search/?${new URLSearchParams({api:'1',query:String(p.displayName.text),query_place_id:p.id})}`,
    attributions:(Array.isArray(p.attributions)?p.attributions:[]).map(a=>({provider:String(a.provider||'').slice(0,100),url:https(a.providerUri)}))};
}
export async function googlePlacesRequest(input,options={}){
  const key=options.key??googlePlacesKey();
  if(!key)throw Object.assign(Error('Googleの接続設定がありません。Places API（New）のキーを設定してください。'),{status:503});
  const details=input.id!==undefined;
  if(details&&!idValid(input.id)||!details&&(typeof input.query!=='string'||!input.query.trim()||input.query.length>120))throw Object.assign(Error('検索キーワードまたは施設IDを確認してください。'),{status:400});
  const fields=['id','displayName','formattedAddress','location','attributions'];
  const response=await (options.fetch||fetch)(details?`https://places.googleapis.com/v1/places/${encodeURIComponent(input.id)}?languageCode=ja`:'https://places.googleapis.com/v1/places:searchText',{
    method:details?'GET':'POST',signal:options.signal||AbortSignal.timeout(15000),headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':fields.map(f=>details?f:`places.${f}`).join(',')},
    ...(details?{}:{body:JSON.stringify({textQuery:[input.query.trim(),String(input.area||'').trim()].filter(Boolean).join(' '),languageCode:'ja',regionCode:'JP',pageSize:6})})});
  if(!response.ok){const messages={400:'Googleで検索できませんでした。入力内容とAPI設定を確認してください。',401:'GoogleのAPIキーを確認してください。',403:'Places API（New）の有効化・請求設定・キーの制限を確認してください。',404:'Googleの施設情報が見つかりません。もう一度検索してください。',429:'Googleの検索利用枠に達しました。時間をおいて再検索してください。'};throw Object.assign(Error(messages[response.status]||'Googleに接続できませんでした。入力内容は保持しています。'),{status:response.status===429?429:502});}
  const data=await response.json();
  return (details?[data]:(data.places||[])).map(normalizeGooglePlace).filter(Boolean).slice(0,6);
}
export function googlePlacesMiddleware(options={}){
  let busy=false;
  return async(req,res,next)=>{
    const url=req.url?.split('?')[0];if(!url?.startsWith('/api/google-places'))return next();
    res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
    const send=(status,data)=>{res.statusCode=status;res.end(JSON.stringify(data));};
    const host=req.headers.host||'',remote=req.socket.remoteAddress||'';
    if(!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remote)||req.headers.origin&&req.headers.origin!==`http://${host}`)return send(403,{error:'Google検索は開発端末のlocalhostから利用してください。'});
    if(url==='/api/google-places/map-config'&&req.method==='GET'){
      let browserKey=process.env.VITE_GOOGLE_MAPS_API_KEY||'';
      if(!browserKey)try{const line=fs.readFileSync(path.join(root,'.env.local'),'utf8').split(/\r?\n/).find(l=>/^VITE_GOOGLE_MAPS_API_KEY=/.test(l));browserKey=line?.slice(line.indexOf('=')+1).trim().replace(/^(['"])(.*)\1$/,'$2')||'';}catch{}
      return send(200,{browserKey});
    }
    if(url==='/api/google-places/status'&&req.method==='GET')return send(200,{configured:Boolean(options.key??googlePlacesKey())});
    if(!['/api/google-places/search','/api/google-places/details'].includes(url)||req.method!=='POST')return send(404,{error:'見つかりません。'});
    if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON形式で送信してください。'});
    if(busy)return send(429,{error:'Googleで検索中です。完了後に再試行してください。'});
    busy=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    res.on?.('close',()=>{if(!res.writableEnded)controller.abort();});
    try{
      let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>4000)return send(413,{error:'入力が長すぎます。'});}
      const input=JSON.parse(body);if(!input||typeof input!=='object'||Array.isArray(input))return send(400,{error:'入力を確認してください。'});
      if(input.area!==undefined&&(typeof input.area!=='string'||input.area.length>140))return send(400,{error:'地域の入力を確認してください。'});
      const payload=url.endsWith('/details')?{id:input.id}:{query:input.query,area:input.area};
      if(url.endsWith('/details')&&!idValid(input.id))return send(400,{error:'施設IDを確認してください。'});
      const places=await googlePlacesRequest(payload,{...options,signal:controller.signal});send(200,{places});
    }catch(error){send(error.status||502,{error:controller.signal.aborted?'Googleの検索が時間切れになりました。再試行できます。':error instanceof SyntaxError?'検索結果または入力を読み取れませんでした。':error.status?error.message:'Googleに接続できませんでした。入力内容は保持しています。'});}finally{clearTimeout(timer);busy=false;}
  };
}
