import {reconcile,sample,decimal,csv,qbo,iif} from './core.mjs';
import {$,empty,summary,row,notice,download} from './ui.mjs';
let current, loadedDemo=false;
const types=['csv','qbo','iif'];
const settings=['org','fid','bid','routing','account','bank','offset'];
function buttons(){
  for(const type of types) $(type).disabled=!current || current.gaps.length>0 || (current.duplicates.length>0 && !$('ack').checked);
}
function refresh(){
  current=null;notice();$('ack').checked=false;$('dupAck').hidden=true;
  empty('Paste transactions to check their running balances.');buttons();
  if(!$('statement').value.trim())return;
  try{
    current=reconcile($('statement').value,$('order').value,$('opening').value);
    const {rows,closing,gaps,duplicates,checked}=current;
    summary([[String(rows.length),'transactions'],[closing===null?'—':'$'+decimal(closing),'closing balance']],
      gaps.length ? gaps.length+' balance discrepancies' : checked+' balance comparisons matched');
    for(const gap of gaps.slice(0,15))row('Balance gap · row '+gap.line,'Expected '+decimal(gap.expected)+' · Found '+decimal(gap.actual));
    for(const d of duplicates.slice(0,15))row('Possible duplicate · row '+d.line,'Matches date, amount and description on row '+d.first+'.');
    if(!gaps.length&&!duplicates.length)row('Review',checked ? 'No balance gaps or duplicate candidates.' : 'No balance comparisons available. Include running balances or an opening balance.');
    for(const r of rows.slice(0,12))row(r.memo,r.date+'   ·   '+(r.amount>0?'+':'')+decimal(r.amount)+' USD');
    if(rows.length>12)row('Preview','Showing 12 of '+rows.length+' transactions. Exports include every row.');
    $('dupAck').hidden=!duplicates.length;
  }catch(error){notice(error.message,true);}
  buttons();
}
$('sample').onclick=()=>{
  $('statement').value=sample;$('order').value='auto';$('opening').value='0.00';
  loadedDemo=true;
  const values=['Demo Bank','99999','99999','000000000','SAMPLE-104','Sample Checking','Sample Clearing'];
  settings.forEach((id,i)=>$(id).value=values[i]);
  refresh();notice('Sample bank settings are fictional. Replace them before importing a real statement.');
};
function changeStatement(){
  // Keep synthetic account identifiers out of a real statement export.
  if(loadedDemo){
    loadedDemo=false;
    for(const id of settings)$(id).value='';
    $('opening').value='';
  }
  refresh();
}
$('statement').oninput=changeStatement;$('opening').oninput=refresh;$('order').onchange=refresh;$('ack').onchange=buttons;
for(const type of types)$(type).onclick=async()=>{
  const result=current;
  if(!result||$(type).disabled)return;
  try{
    const cfg=Object.fromEntries(settings.map(id=>[id,$(id).value.trim()]));
    const data=type==='csv'?csv(result):type==='qbo'?await qbo(result,cfg):iif(result,cfg.bank,cfg.offset);
    if(result!==current)return;
    download('statement-'+result.rows.at(-1).date+'.'+type,data,type==='csv'?'text/csv;charset=utf-8':'application/octet-stream');
    notice(type.toUpperCase()+' export prepared · '+result.rows.length+' transactions.');
  }catch(error){$('accountOptions').open=true;notice(error.message,true);}
};
refresh();
