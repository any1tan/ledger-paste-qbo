
export const $ = id => document.getElementById(id);
export function notice(text='',error=false) { $('status').className = error ? 'notice error' : 'notice'; $('status').textContent=text; }
export function summary(items,caption) {
  const el=$('summary'); el.className='result'; el.replaceChildren();
  const metrics=document.createElement('div');metrics.className='metric';
  for (const [value,label] of items) { const pair=document.createElement('div'), n=document.createElement('strong'), s=document.createElement('span');n.textContent=value;s.textContent=label;pair.append(n,s);metrics.append(pair); }
  el.append(metrics); if(caption){const p=document.createElement('small');p.textContent=caption;p.className='summary-caption';el.append(p);}
}
export function empty(text) { $('summary').className='empty'; $('summary').textContent=text; $('rows').replaceChildren(); }
export function row(title,text) { const b=document.createElement('b'),s=document.createElement('span'),d=document.createElement('div');b.textContent=title;s.textContent=text;d.className='row';d.append(b,s);$('rows').append(d); }
export function download(name,data,type) { const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000); }
if ($('panel')) {
  const currentWindow=chrome.windows.getCurrent();
  let id;
  currentWindow.then(w=>{id=w.id;$('panel').disabled=false;});
  $('panel').onclick=async()=>{try{ await chrome.sidePanel.open({windowId:id});window.close(); }catch{notice('Open the extension from the browser side panel selector.',true);}};
}
