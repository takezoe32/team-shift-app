import { useEffect,useRef,useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import DateInput from './DateInput';
import { useEditGuard,confirmEditDiscard } from '../editGuard';
import { japanToday } from '../japanTime.mjs';
import { memberFetch } from '../memberFetch';
import { METER_FIELDS,canAccessMeters,meterChanges,meterDifference } from '../meterReadings.mjs';
import { meterFrameBox } from '../meterFrame.mjs';
import { meterUsageLimits,meterAlertStreaks } from '../meterUsageLimits.mjs';
import { meterDraftKey,storeMeterDraft,restoreMeterDraft,clearMeterDraft,pruneMeterDrafts,browserStorage } from '../meterDraft.mjs';
import { MONTHLY_INPUT_FIELDS,monthlyChanges,monthlyTransfers,monthlySourceText,previousMonth } from '../meterMonthly.mjs';
import { COMBINED_FIELDS,combinedMapFields,combinedPoints,combinedBook,splitValues,previewMonthly,saveBoth } from '../meterCombined.mjs';
const control='min-h-11 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-800 disabled:opacity-50';
const primary=control+' bg-blue-600! text-white! border-blue-600!';
// 「11月度」 for this year's months, 「2026年12月度」 for another year's.
const monthName=month=>(month.slice(0,4)===japanToday().slice(0,4)?'':Number(month.slice(0,4))+'年')+Number(month.slice(5,7))+'月度';
// The monthly items on the map: only the meters that the daily book does not have (the rest is transferred on save).
const MONTHLY_MAP_FIELDS=MONTHLY_INPUT_FIELDS.map(f=>({id:f.id,group:f.group,label:f.label,unit:f.unit}));
const USAGE_LIMITS=meterUsageLimits();
const readBook=(appUid,params,signal)=>memberFetch('/api/meter-readings?'+new URLSearchParams({...params,appUid}),{signal}).then(async r=>{const data=await r.json();if(!r.ok)throw Object.assign(new Error(data.error),{status:r.status});return data;});
const showNumber=(value,unit='')=>value===null||value===undefined?'未記録':Number(value).toLocaleString('ja-JP',{maximumFractionDigits:8})+(unit?' '+unit:'');
// 検針: one screen for the 毎朝検針 (daily book) of the chosen day; the 「毎月検針」 checkbox adds that month's 毎月検針
// (monthly book) to the same map.
export default function MeterReadings({currentUser}){
 return canAccessMeters(currentUser)?<MeterReadingsForm currentUser={currentUser}/>:<p role="alert" className="p-6 text-sm text-gray-600">検針はplandosee.co.jpのアカウントのみ利用できます。</p>;
}
function MeterReadingsForm({currentUser}){
 const [day,setDay]=useState(japanToday),[snapshot,setSnapshot]=useState(null),[values,setValues]=useState({}),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[verify,setVerify]=useState(false),[refresh,setRefresh]=useState(0),[review,setReview]=useState(false),[prompted,setPrompted]=useState(false),[both,setBoth]=useState(false),[layout,setLayout]=useState(false),[dailySnap,setDailySnap]=useState(null);
 // day: the chosen day. both (the 「毎月検針」 checkbox): the month of that day is loaded too and its points join the map, so
 // one round fills both books (meterCombined.mjs). layout: only the monthly book and its map, to edit where its points are
 // (the points cannot be edited while both maps are shown).
 // monthly: the screen's main book (snapshot, kind, date) is the monthly one; the daily book is then dailySnap.
 // book: what the screen compares the typed values with (both books' values when both are shown).
 const monthly=both,kind=monthly?'monthly':'daily',date=monthly?day.slice(0,7):day,combined=monthly&&!layout,fields=combined?COMBINED_FIELDS:monthly?MONTHLY_INPUT_FIELDS:METER_FIELDS;
 const ready=!!snapshot&&(!combined||!!dailySnap),book=combined&&ready?combinedBook(dailySnap,snapshot):snapshot;
 const mapFrame=useRef(null),workspace=useRef(null);
 const [frameBox,setFrameBox]=useState({top:64,height:'calc(100dvh - 140px)'});
 useEffect(()=>{
  const root=workspace.current,header=root?.previousElementSibling,nav=document.querySelector('nav[aria-label="メインメニュー"]');
  window.scrollTo(0,0);
  // While the keyboard is open the workspace fits above it; the map page keeps its own size and scrolls inside itself.
  let sizing={};
  const fit=()=>{const vv=window.visualViewport,navRect=nav?.getBoundingClientRect();sizing=meterFrameBox(sizing,{width:vv?.width||window.innerWidth,height:vv?.height||window.innerHeight,offsetTop:vv?.offsetTop||0,headerBottom:header?.getBoundingClientRect().bottom||0,navHeight:navRect?.height||0,navTop:navRect?navRect.top:Infinity});const {top,height,contentHeight}=sizing.box;setFrameBox(v=>v.top===top&&v.height===height&&v.contentHeight===contentHeight?v:{top,height,contentHeight});};
  const observer=new ResizeObserver(fit);if(header)observer.observe(header);if(nav)observer.observe(nav);window.addEventListener('resize',fit);window.visualViewport?.addEventListener('resize',fit);window.visualViewport?.addEventListener('scroll',fit);fit();
  return()=>{observer.disconnect();window.removeEventListener('resize',fit);window.visualViewport?.removeEventListener('resize',fit);window.visualViewport?.removeEventListener('scroll',fit);};
 },[]);
 const dialog=useRef(null),lock=useRef(false),latest=useRef(0);
 // Unsaved values are also kept on this device for the loaded day/month, so closing the screen does not lose them.
 // [key, items] of each loaded book: the screen's own book, then the daily book when both are shown.
 const draftKeys=useRef([]);
 const dirty=fields.some(f=>Object.hasOwn(values,f.id)&&String(values[f.id])!==String(book?.current[f.id]??''));
 useEditGuard(dirty||review,saving);
 useEffect(()=>{
  const controller=new AbortController(),request=++latest.current,dailyDate=day;
  Promise.all([readBook(currentUser.id,monthly?{kind,month:date}:{date},controller.signal),combined?readBook(currentUser.id,{date:dailyDate},controller.signal):null]).then(([data,daily])=>{if(controller.signal.aborted||request!==latest.current)return;const storage=browserStorage();pruneMeterDrafts(storage);
   const books=[[data,monthly?MONTHLY_INPUT_FIELDS:METER_FIELDS,meterDraftKey(currentUser.id,kind,date)],...(daily?[[daily,METER_FIELDS,meterDraftKey(currentUser.id,'daily',dailyDate)]]:[])];
   const restored=Object.assign({},...books.map(([snap,list,key])=>restoreMeterDraft(storage,key,snap,list))),count=Object.keys(restored).length;
   draftKeys.current=books.map(([,list,key])=>[key,list]);setSnapshot(data);setDailySnap(daily);setValues({...Object.fromEntries(books.flatMap(([snap,list])=>list.map(f=>[f.id,String(snap.current[f.id]??'')]))),...restored});if(count)setMessage('保存していない入力（'+count+'項目）をこの端末から戻しました。確認して原本に保存してください。');}).catch(e=>{if(controller.signal.aborted)return;setError(e.message||'原本を読み込めませんでした。');setVerify(e.status===401);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return()=>controller.abort();
 },[day,date,currentUser.id,refresh,kind,monthly,combined]);
 useEffect(()=>{if(review&&!dialog.current?.open)dialog.current?.showModal();},[review]);
 // 「保存が完了しました」: shown after every successful save (途中保存 too) until 「OK」.
 const [done,setDone]=useState(null),doneDialog=useRef(null);
 useEffect(()=>{if(done&&!doneDialog.current?.open)doneDialog.current?.showModal();},[done]);
 useEffect(()=>{const storage=browserStorage(),snaps=[snapshot,dailySnap];draftKeys.current.forEach(([key,list],i)=>{if(snaps[i])storeMeterDraft(storage,key,values,snaps[i],list);});},[values,snapshot,dailySnap]);
 // Only an explicit 「破棄」 (date switch / reload confirmed) drops the device draft; closing or reloading the page keeps it.
 const discardDraft=()=>{if(dirty)draftKeys.current.forEach(([key])=>clearMeterDraft(browserStorage(),key));draftKeys.current=[];};
 const login=async response=>{
  if(lock.current)return;lock.current=true;setLoading(true);setError('');
  try{const r=await fetch('/api/line-login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'session',appUid:currentUser.id,credential:response.credential})});const data=await r.json();if(!r.ok)throw new Error(data.error||'本人確認に失敗しました。');setSnapshot(null);setDailySnap(null);setVerify(false);setMessage('');setRefresh(v=>v+1);}
  catch(e){setError(e.message);setLoading(false);}finally{lock.current=false;}
 };
 // reviewing: set at once when the confirmation is asked for, so a 途中保存 tapped in the same moment (the last value typed,
 // then the button) does not save over it; the confirmation then saves everything.
 const reviewing=useRef(false);
 const close=()=>{dialog.current?.close();setReview(false);setPrompted(false);reviewing.current=false;};
 // partial (途中保存): only what is typed so far, straight from the input pane without the confirmation screen.
 const post=async payload=>{
  // keepalive: a save already sent still reaches the server when the screen is switched or the phone goes to another app
  // (browsers only allow it for small requests, so a larger one is sent normally).
  const body=JSON.stringify({action:'save',appUid:currentUser.id,...payload});
  let r,data;try{r=await memberFetch('/api/meter-readings',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:body.length<60000});data=await r.json();}catch{throw new Error('通信が途切れたため、保存できたか確認できませんでした（保存中に別のアプリや画面に切り替えた場合など）。入力はこの端末に残っています。もう一度「保存」を押してください。「原本が他の人によって変更されました」と出た場合は、すでに保存できている可能性があります。「原本を再読込」で値を確かめてください。');}
  if(!r.ok)throw new Error(data.error||'保存できませんでした。');
  return data;
 };
 // The day's readings were saved, but the copy to the previous month's 「翌月 1日」 row was not (api/_lib/meter-sheets.js).
 const carryNote=saved=>saved?.carryFailed?' ※前の月のシートの「翌月 1日」の行には書き込めませんでした。その行は原本（Excel）に手で入力してください。':'';
 const bookValues=(snap,list)=>Object.fromEntries(list.map(f=>[f.id,String(snap.current[f.id]??'')]));
 const save=async(next=values,partial=false)=>{
  if(lock.current)return;lock.current=true;setSaving(true);setError('');
  try{
   let text;
   if(combined){
    // The daily book first: on the 1st the monthly book copies what was just saved there.
    let result;
    try{result=await saveBoth({values:next,daily:dailySnap,monthly:snapshot,dailyDate:dailySnap.date,partial,post,readMonthly:()=>readBook(currentUser.id,{kind,month:date})});}
    catch(e){if(e.saved?.daily){e.message+=carryNote(e.saved.daily);setDailySnap(e.saved.daily);setValues({...next,...bookValues(e.saved.daily,METER_FIELDS)});}if(e.saved?.fresh)setSnapshot(e.saved.fresh);throw e;}
    const daily=result.daily||dailySnap,main=result.monthly||result.fresh||snapshot;
    setDailySnap(daily);setSnapshot(main);setValues({...bookValues(daily,METER_FIELDS),...bookValues(main,MONTHLY_INPUT_FIELDS)});
    const where=[result.daily&&'毎朝検針（'+daily.date.replaceAll('-','/')+'）',result.monthly&&'毎月検針（'+monthName(date)+'）'].filter(Boolean).join('と');
    text=where+(partial?'の原本に、入力済みの検針値を途中保存しました。残りを入力したら「保存」で保存してください。':'の原本に検針値を保存しました。')+carryNote(result.daily);
   }else{
    const data=await post({...(monthly?{kind,month:date}:{date}),values:next,final:!partial,revision:snapshot.revision});
    setSnapshot(data);setValues(bookValues(data,fields));
    text=partial?(monthly?monthName(date):date.replaceAll('-','/')+' ')+'の入力済みの検針値を'+(monthly?'毎月検針の':'')+'原本に途中保存しました。残りを入力したら「保存」で保存してください。':monthly?monthName(date)+'の検針値を毎月検針の原本に保存しました。':date.replaceAll('-','/')+' の検針値を原本に保存しました。';
    text+=carryNote(data);
   }
   setMessage(text);close();setDone({title:partial?'途中保存が完了しました':'保存が完了しました',text});
  }catch(e){close();setError(e.message);}finally{lock.current=false;setSaving(false);}
 };
 const switchDate=next=>{if(next&&next!==day&&confirmEditDiscard(dirty,saving)){discardDraft();setValues({});setSnapshot(null);setDailySnap(null);setLoading(true);setError('');setMessage('');setVerify(false);setDay(next);}};
 const reload=()=>{if(confirmEditDiscard(dirty,saving)){discardDraft();setValues({});setSnapshot(null);setDailySnap(null);setLoading(true);setError('');setMessage('');setVerify(false);setRefresh(v=>v+1);}};
 // Showing or hiding the monthly points reloads the books; what is typed stays on this device and comes back.
 const reloadAs=change=>{if(loading||saving)return;draftKeys.current=[];setValues({});setSnapshot(null);setDailySnap(null);setLoading(true);setError('');setMessage('');setVerify(false);change();};
 const toggleBoth=()=>reloadAs(()=>{setLayout(false);setBoth(v=>!v);}),toggleLayout=()=>reloadAs(()=>setLayout(v=>!v));
 // The map page keys values by a date: the monthly screen uses the 1st of the month and of the previous month.
 // Both shown: the daily book's day and wording, every item of both books, both maps' points (the layout is not edited here).
 const sendMapSnapshot=()=>mapFrame.current?.contentWindow?.postMessage({type:'meter-map-snapshot',...(combined&&ready?{date:dailySnap.date,previousDate:dailySnap.previousDate,fields:combinedMapFields(monthName(previousMonth(date))),usageLimits:USAGE_LIMITS,alertStreaks:meterAlertStreaks(dailySnap,USAGE_LIMITS),earlier:dailySnap.earlier||{},meterMap:{version:0,points:combinedPoints(dailySnap.meterMap?.points,snapshot.meterMap?.points)},canManageMap:false,layoutSwitch:snapshot.canManageMap===true}:{...(monthly?{date:date+'-01',previousDate:previousMonth(date)+'-01',previousLabel:'前月',previousText:monthName(previousMonth(date)),fields:MONTHLY_MAP_FIELDS}:{date,previousDate:snapshot?.previousDate,usageLimits:USAGE_LIMITS,alertStreaks:snapshot?meterAlertStreaks(snapshot,USAGE_LIMITS):{},earlier:snapshot?.earlier||{}}),meterMap:snapshot?.meterMap,canManageMap:snapshot?.canManageMap}),previous:book?.previous,current:book?.current,values,formulas:book?.formulas,saving},window.location.origin);
 useEffect(()=>{
  const listener=e=>{if(e.origin!==window.location.origin||e.source!==mapFrame.current?.contentWindow||!ready)return;
   if(e.data?.type==='meter-map-ready'){sendMapSnapshot();return;}
   // 「毎月の配置」 on the map (managers, both maps shown): the monthly map alone, where its points can be edited.
   if(e.data?.type==='meter-map-layout-mode'){if(combined&&snapshot.canManageMap)toggleLayout();return;}
   if(e.data?.type==='meter-map-save-layout'){
    if(combined||!snapshot.canManageMap)return;
    memberFetch('/api/meter-readings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save-map',appUid:currentUser.id,...(monthly?{kind}:{}),version:e.data.version,points:e.data.points})}).then(async r=>{const data=await r.json();if(!r.ok)throw new Error(data.error||'配置を保存できませんでした。');setSnapshot(s=>({...s,...data}));mapFrame.current?.contentWindow?.postMessage({type:'meter-map-layout-result',...data},window.location.origin);}).catch(err=>{mapFrame.current?.contentWindow?.postMessage({type:'meter-map-layout-result',error:err.message},window.location.origin);});return;
   }
   if(e.data?.type==='meter-map-draft'&&!saving&&e.data.edits&&typeof e.data.edits==='object'){
    const edits=Object.fromEntries(Object.entries(e.data.edits).filter(([id,value])=>fields.some(f=>f.id===id)&&!book.formulas[id]&&typeof value==='string'));
    if(Object.keys(edits).length){setValues(v=>({...v,...edits}));setMessage('');}return;
   }
   if(!['meter-map-review','meter-map-save-partial'].includes(e.data?.type)||saving||review||reviewing.current||!e.data.edits||typeof e.data.edits!=='object')return;
   const partial=e.data.type==='meter-map-save-partial',prompt=!partial&&e.data.prompt===true;
   try{const next={...values};for(const [id,value] of Object.entries(e.data.edits)){if(!fields.some(f=>f.id===id)||book.formulas[id]||typeof value!=='string')throw new Error('検針項目を確認してください。');next[id]=value;}const split=combined?splitValues(next):null,changes=combined?{...meterChanges(split.daily,dailySnap.current),...monthlyChanges(split.monthly,previewMonthly(snapshot,next,dailySnap.date))}:monthly?monthlyChanges(next,snapshot):meterChanges(next,snapshot.current);
    // The automatic prompt stays quiet when nothing differs from the book (e.g. 12.0 typed for 12).
    if(!Object.keys(changes).length){if(prompt)return;throw new Error(partial?'原本と同じ値のため、途中保存する変更はありません。':'変更した検針値がありません。');}
    setValues(next);setError('');if(partial){setMessage('');save(next,true);return;}reviewing.current=true;setPrompted(prompt);setReview(true);}catch(err){setError(err.message);}
  };window.addEventListener('message',listener);sendMapSnapshot();return()=>window.removeEventListener('message',listener);
 });
 const changed=fields.filter(f=>Object.hasOwn(values,f.id)&&String(values[f.id])!==String(book?.current[f.id]??''));
 const keyboard=frameBox.contentHeight>frameBox.height;
 // Tell the map page how tall it was before the keyboard opened (0 = keyboard closed) so it keeps that size and scrolls.
 const lockedFrameHeight=useRef(0);
 const sendKeyboard=()=>{const frame=mapFrame.current;if(!frame)return;if(keyboard&&!lockedFrameHeight.current)lockedFrameHeight.current=frame.offsetHeight+frameBox.contentHeight-frameBox.height;if(!keyboard)lockedFrameHeight.current=0;frame.contentWindow?.postMessage({type:'meter-map-keyboard',height:lockedFrameHeight.current},window.location.origin);};
 useEffect(sendKeyboard);
 return <div ref={workspace} style={{position:'fixed',top:frameBox.top,height:frameBox.height,left:0,right:0,zIndex:10}} className="mx-auto flex w-full max-w-[1800px] min-h-0 flex-col overflow-hidden bg-white px-2 pb-1">
  <section className="flex shrink-0 flex-wrap items-center gap-2 border-b border-gray-100 py-1"><h1 className="mr-auto text-sm font-black text-gray-800">{layout?'毎月検針の番号の配置':'検針'}</h1>{layout?<><span className="text-sm font-bold text-gray-700">{monthName(date)}</span><button type="button" className="h-10 rounded-lg border border-blue-200 px-3 text-sm font-bold text-blue-800 disabled:opacity-50" disabled={loading||saving} onClick={toggleLayout}>検針に戻る</button></>:<><label htmlFor="meter-date" className="sr-only">検針日</label><DateInput id="meter-date" aria-label="検針日" required min="2026-01-01" max={japanToday().slice(0,4)+'-12-31'} value={day} disabled={loading||saving} onChange={e=>switchDate(e.target.value)} className="h-10 w-36 rounded-lg border border-gray-300 px-2"/><button type="button" className="h-10 rounded-lg border border-blue-200 px-3 text-sm font-bold text-blue-800 disabled:opacity-50" disabled={loading||saving} onClick={()=>switchDate(japanToday())}>今日</button><label className="flex h-10 items-center gap-1 rounded-lg border border-blue-200 px-2 text-xs font-bold text-blue-800"><input type="checkbox" checked={both} disabled={loading||saving} onChange={toggleBoth}/>毎月検針</label></>}</section>
  {loading&&<p role="status" className="shrink-0 p-2 text-sm text-blue-800">検針値を読み込んでいます…</p>}
  {error&&<div className="max-h-24 shrink-0 overflow-auto rounded-lg bg-red-50 p-2 text-xs text-red-800"><p role="alert">{error}</p><button type="button" className="mt-1 underline" disabled={loading||saving} onClick={reload}>再試行</button></div>}
  {saving&&<p role="status" className="shrink-0 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">原本に保存しています…完了の表示が出るまで、画面を切り替えずにお待ちください。</p>}
  {message&&<p role="status" className="shrink-0 px-2 py-1 text-xs font-bold text-green-800">{message}</p>}
  {verify&&<section className="shrink-0 space-y-2 rounded-xl bg-blue-50 p-3"><p className="text-sm">{currentUser.name}さんのGoogleアカウントで本人確認してください。</p><GoogleLogin onSuccess={login} onError={()=>setError('Googleの本人確認をやり直してください。')}/></section>}
  {ready&&<iframe ref={mapFrame} title={combined?'ホテル1階 毎月・毎朝検針マップ':monthly?'ホテル1階 毎月検針マップ':'ホテル1階 検針マップ'} src="/meter-map.html" onLoad={()=>{sendMapSnapshot();sendKeyboard();}} className="block min-h-0 w-full flex-1 border-0"/>}
  {review&&<dialog ref={dialog} aria-labelledby="meter-review-heading" onCancel={e=>{e.preventDefault();if(!saving)close();}} onClose={()=>{setReview(false);reviewing.current=false;}} className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-xl overflow-auto rounded-2xl border border-gray-200 bg-white p-5 shadow-xl backdrop:bg-black/40">{prompted&&<p role="status" className="mb-3 rounded-lg bg-green-50 p-2 text-sm font-bold text-green-800">すべての検針項目が入力されました。内容を確認して、原本に保存してください。</p>}{combined?<><h2 id="meter-review-heading" className="text-lg font-bold">毎朝検針・毎月検針の保存確認</h2><p className="mt-2 text-sm">毎朝検針の原本に保存してから、毎月検針の原本に保存します。</p><h3 className="mt-3 text-sm font-bold">毎朝検針（{dailySnap.date.replaceAll('-','/')}）：{changed.some(f=>f.section)?'変更した'+changed.filter(f=>f.section).length+'項目':'変更なし（保存済み）'}</h3><DailyChanges date={dailySnap.date} snapshot={dailySnap} changed={changed.filter(f=>f.section)} values={values}/><MonthlyReview sub month={date} snapshot={previewMonthly(snapshot,values,dailySnap.date)} changed={changed.filter(f=>!f.section)} values={values}/></>:monthly?<MonthlyReview month={date} snapshot={snapshot} changed={changed} values={values}/>:<><h2 id="meter-review-heading" className="text-lg font-bold">検針値の保存確認</h2><p className="mt-2 text-sm">{date.replaceAll('-','/')}：変更した{changed.length}項目を原本に保存します。</p><DailyChanges date={date} snapshot={snapshot} changed={changed} values={values}/></>}<div className="flex justify-end gap-2"><button type="button" className={control} disabled={saving} onClick={close}>入力に戻る</button><button type="button" className={primary} disabled={saving} onClick={()=>save()}>{saving?'保存中…':'原本に保存する'}</button></div></dialog>}
  {done&&<dialog ref={doneDialog} aria-labelledby="meter-done-heading" onClose={()=>setDone(null)} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border-2 border-green-600 bg-white p-5 text-center shadow-xl backdrop:bg-black/40"><h2 id="meter-done-heading" className="text-lg font-bold text-green-800">✓ {done.title}</h2><p className="mt-2 text-sm">{done.text}</p><button type="button" autoFocus className={primary+' mt-4 w-full'} onClick={()=>doneDialog.current?.close()}>OK</button></dialog>}
 </div>;
}
// The changed items of the daily book, each with the previous day's value.
function DailyChanges({date,snapshot,changed,values}){
 return <div className="my-4 divide-y divide-gray-200">{changed.map(f=>{const diff=meterDifference(values[f.id],snapshot.previous[f.id],f.unit);return <div key={f.id} className="py-3 text-sm"><p className="font-bold">{f.section==='main'?'':'H-'}{Number(date.slice(5,7))}・{f.group}／{f.label}</p><p className="mt-1">当日：{showNumber(snapshot.current[f.id],f.unit)} → <strong>{values[f.id]} {f.unit}</strong></p><p className="mt-1 text-xs text-gray-500">前日：{showNumber(snapshot.previous[f.id],f.unit)} ／ 前日比 {diff?.text||'未計算'}</p></div>;})}</div>;
}
// Confirmation for the monthly book: the meters entered in the app, then the values transferred from the daily book.
// sub: shown under the daily book's changes when both books are saved together.
function MonthlyReview({month,snapshot,changed,values,sub=false}){
 const transfers=monthlyTransfers(snapshot),writes=transfers.filter(t=>t.state==='write');
 return <>{sub?<h3 className="mt-3 text-sm font-bold">毎月検針（{monthName(month)}）</h3>:<h2 id="meter-review-heading" className="text-lg font-bold">毎月検針の保存確認</h2>}<p className="mt-2 text-sm">{monthName(month)}：入力した{changed.length}項目と、毎朝検針から転記する{writes.length}項目を毎月検針の原本に保存します。</p>
  <div className="my-4 divide-y divide-gray-200">{changed.map(f=>{const diff=meterDifference(values[f.id],snapshot.previous[f.id],f.unit);return <div key={f.id} className="py-3 text-sm"><p className="font-bold">{f.group}／{f.label}</p><p className="mt-1">当月：{showNumber(snapshot.current[f.id],f.unit)} → <strong>{values[f.id]} {f.unit}</strong></p><p className="mt-1 text-xs text-gray-500">前月：{showNumber(snapshot.previous[f.id],f.unit)} ／ 前月比 {diff?.text||'未計算'}</p></div>;})}</div>
  <h3 className="text-sm font-bold">毎朝検針から転記</h3><div className="mb-4 divide-y divide-gray-200">{transfers.map(t=><div key={t.id} className="py-2 text-sm"><p className="font-bold">{t.field.group}／{t.field.label}<span className="ml-2 text-xs font-normal text-gray-500">{monthlySourceText(t.field,month)}</span></p><p className={'mt-1 '+(t.state==='write'?'':'text-xs text-gray-500')}>{t.state==='write'?<>原本：{showNumber(t.current)} → <strong>{showNumber(t.value)}</strong></>:t.state==='same'?'転記済み（'+showNumber(t.value)+'）':t.state==='missing'?'毎朝検針に値がないため転記しません':'数式のセルのため転記しません'}</p>{t.decreased&&<p className="mt-1 text-xs font-bold text-amber-800">前月（{showNumber(t.previous)}）より小さい値です。メーターが一周していないか確認してください。</p>}</div>)}</div>
  {transfers.some(t=>t.state==='missing')&&<p className="mb-4 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">毎朝検針に値が入ったあとで、もう一度保存すると転記されます。</p>}</>;
}
