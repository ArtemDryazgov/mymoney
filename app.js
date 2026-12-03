'use strict';
const $=id=>document.getElementById(id);
const content=$('content'), dialog=$('dialog'), editor=$('editor'), fields=$('fields');
const KEY='moj-zarabotok-web:data:1:'+location.pathname.replace(/index\.html$/,'').replace(/\/+$/,'');
const clean=()=>({shifts:[],orders:[],templates:[],prices:{...Model.prices}});
const currency=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2});
const money=c=>currency.format(c/100);
const qty=n=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:3});
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtDate=s=>s.split('-').reverse().join('.');
const hours=m=>`${Math.floor(m/60)} ч${m%60?' '+m%60+' мин':''}`;
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const pages={home:'Главная',shifts:'Смены',orders:'Подсветки',settings:'Настройки'};
const materials={foam:'Пенопласт',acrylic:'Оргстекло',osb:'ОСБ'}, powers={wired:'Проводная',wireless:'Беспроводная'};
const categories={'Россия':'Россия','Меркатор':'Меркатор','Кавказский':'Каврайский','Индивидуальный заказ':'Индивидуальный заказ'};
const colors={mono:'Однотонная',RGB:'RGB'}, connectors={factory:'Заводские',assembled:'Сборные'};
const defaults={category:'',size:'',note:'',base:'foam',color:'mono',power:'wired',connector:'factory',length:0,connectors:0,fixed:0,diode:0,cord:0,dimmer:0,battery:0,wirelessBlocks:0};
let page='home', ym=today().slice(0,7), state=clean(), lock=false, mode, editing, focusReturn, timer;
function warning(message){$('storage-warning').textContent=message;$('storage-warning').hidden=!message;}
function read(){
  const raw=localStorage.getItem(KEY); if(raw===null)return clean();
  const data=JSON.parse(raw);
  if(!data || !['shifts','orders','templates'].every(k=>Array.isArray(data[k])) || !data.prices) throw Error('storage');
  return data;
}
try{state=read();}catch{lock=true;warning('Хранилище браузера недоступно или не читается. Записи не будут перезаписаны. Проверь настройки сайта и перезагрузи страницу.');}
function notify(msg){clearTimeout(timer);$('notice').textContent=msg;$('notice').hidden=false;timer=setTimeout(()=>$('notice').hidden=true,4500);}
function persist(change){
  if(lock)throw Error('Хранилище недоступно. Изменения не сохранены.');
  let next;
  try{next=read();}catch{throw Error('Не удалось прочитать данные сайта. Изменения не сохранены.');}
  change(next);
  try{localStorage.setItem(KEY,JSON.stringify(next));}catch{throw Error('Браузер не смог сохранить изменения. Проверь настройки или свободное место.');}
  state=next;
}
window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){try{state=read();lock=false;warning('');render();}catch{lock=true;warning('Не удалось прочитать обновлённые данные браузера.');}}});
const button=(text,act,cls='secondary',id='')=>`<button type="button" class="${cls}" data-action="${act}" data-id="${esc(id)}">${text}</button>`;
const editButtons=(type,id)=>`<div class="actions">${button('Изменить',type+'-edit','secondary compact',id)}${button('Удалить',type+'-remove','danger compact',id)}</div>`;
const empty=text=>`<p class="empty">${text}</p>`;
const description=o=>[categories[o.category]??o.category,o.size?'Размер '+qty(o.size):'',materials[o.base],colors[o.color],powers[o.power],o.category==='Индивидуальный заказ'?o.note:''].filter(Boolean).join(' · ');
const row=(title,sub,right)=>`<div class="row"><div><strong>${esc(title)}</strong><small>${esc(sub)}</small></div>${right}</div>`;
const metric=(icon,label,value,sub)=>`<article class="metric"><span class="badge" aria-hidden="true">${icon}</span><p>${label}</p><strong>${value}</strong><small>${sub}</small></article>`;
function render(){
  $('section-name').textContent=pages[page].toUpperCase();$('title').textContent=pages[page];$('period').hidden=page==='settings';$('month').value=ym;
  $('prev').disabled=ym==='1900-01';$('next').disabled=ym==='9999-12';
  document.querySelectorAll('nav [data-page]').forEach(b=>b.dataset.page===page?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  const m=Model.month(state,ym);
  const monthLabel=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(ym+'-01T00:00:00Z'));
  const shiftList=m.shifts.map(s=>row(fmtDate(s.date),`${s.start}–${s.end} · обычные: ${hours(s.calc.regular)} · переработка: ${hours(s.calc.extra)}`,`<div class="actions"><span class="amount">${money(s.calc.total)}</span>${editButtons('shift',s.id)}</div>`)).join('');
  const orderList=m.orders.map(o=>row(o.name,`${fmtDate(o.date)} · ${description(o)}`,`<div class="actions"><span class="amount">${money(o.bill.total)}</span>${editButtons('order',o.id)}</div>`)).join('');
  if(page==='home'){
    content.innerHTML=`<section class="hero"><div><p class="eyebrow">ЗАРАБОТОК ЗА МЕСЯЦ</p><p class="big">${money(m.total)}</p><p>${esc(monthLabel)}</p></div>${button('↓ Скачать отчёт','export')}</section>
    <section class="cards" aria-label="Разбивка заработка">${metric('◷','Обычные часы',money(m.regularPay),hours(m.regular))}${metric('↑','Переработка',money(m.extraPay),hours(m.extra))}${metric('✦','Подсветки',money(m.ordersPay),'Заказов: '+m.orders.length)}</section>
    <div class="actions quick">${button('+ Добавить смену','shift-new','primary')}${button('+ Добавить заказ','order-new','primary')}</div>`;
  }else if(page==='shifts'){
    content.innerHTML=`<section class="panel"><div class="bar"><h2>Журнал смен</h2>${button('+ Добавить смену','shift-new','primary')}</div>${shiftList||empty('За этот месяц нет смен.')}</section>`;
  }else if(page==='orders'){
    content.innerHTML=`<section class="panel"><div class="bar"><h2>Журнал заказов</h2>${button('+ Добавить заказ','order-new','primary')}</div>${orderList||empty('За этот месяц нет заказов.')}</section>`;
  }else{
    content.innerHTML=`<section class="panel"><h2>Хранение данных</h2><p class="muted section-note">Копия JSON содержит все записи и прайс за всё время. Excel — только месячный отчёт. Копия не отправляется на GitHub.</p><div class="actions backup-actions">${button('Скачать резервную копию','backup-download')}${button('Восстановить из копии','backup-open')}</div></section>${renderSettingsLists()}`;
  }
}
const settingsOpen={prices:false,templates:false};
const TEMPLATE_PAGE_SIZE=10;
let templatePage=0;
function templatePageCount(){return Math.max(1,Math.ceil(state.templates.length/TEMPLATE_PAGE_SIZE));}
function renderTemplateRows(){
  const start=templatePage*TEMPLATE_PAGE_SIZE;
  return state.templates.slice(start,start+TEMPLATE_PAGE_SIZE).map(o=>row(o.name,description(o),`<div class="actions">${button('Создать заказ','from-template','secondary compact',o.id)}${editButtons('template',o.id)}</div>`)).join('')||empty('Шаблонов пока нет. Создай шаблон для повторяющегося заказа.');
}
function refreshTemplatePage(){
  templatePage=Math.max(0,Math.min(templatePage,templatePageCount()-1));
  $('template-rows').innerHTML=renderTemplateRows();
  $('template-page-number').textContent=`Страница ${templatePage+1} из ${templatePageCount()}`;
  $('template-page-prev').disabled=templatePage===0;
  $('template-page-next').disabled=templatePage+1===templatePageCount();
}
function settingsPanel(key,title,action,body){
  return `<section class="panel settings-panel"><div class="bar"><h2><button type="button" class="settings-toggle" data-action="settings-toggle" data-id="${key}" id="toggle-${key}" aria-expanded="${settingsOpen[key]}" aria-controls="settings-${key}"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m5 7.5 5 5 5-5"/></svg>${title}</button></h2>${action}</div><div class="settings-body" id="settings-${key}" ${settingsOpen[key]?'':'hidden'}>${body}</div></section>`;
}
function renderSettingsLists(){
  const total=state.templates.length,pages=templatePageCount();
  templatePage=Math.min(templatePage,pages-1);
  return settingsPanel('prices','Прайс подсветок',button('Изменить прайс','price-edit','primary'),
    `<p class="muted section-note">Новые расценки применяются к новым заказам. Уже сохранённые суммы не меняются автоматически.</p>${Model.priceRows.map(([k,label])=>row(label,'',`<span class="amount">${money(state.prices[k]*100)}</span>`)).join('')}`)
    +settingsPanel('templates',`Шаблоны <span class="settings-count">${total}</span>`,button('+ Новый шаблон','template-new','primary'),
    `<div class="template-pager" role="group" aria-label="Страницы шаблонов" ${pages<=1?'hidden':''}>
      <button type="button" class="secondary compact" id="template-page-prev" data-action="template-prev" ${templatePage===0?'disabled':''}>Назад</button>
      <span class="muted" role="status" id="template-page-number">Страница ${templatePage+1} из ${pages}</span>
      <button type="button" class="secondary compact" id="template-page-next" data-action="template-next" ${templatePage+1===pages?'disabled':''}>Далее</button>
    </div><div id="template-rows">${renderTemplateRows()}</div>`);
}
function go(p){page=p;render();window.scrollTo(0,0);$('main').focus({preventScroll:true});}
document.querySelector('nav').addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(b)go(b.dataset.page);});
function step(n){let [y,m]=ym.split('-').map(Number);m+=n;if(m<1){m=12;y--;}else if(m>12){m=1;y++;}if(y>=1900&&y<=9999){ym=`${y}-${String(m).padStart(2,'0')}`;render();}}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('month').onchange=e=>{
  const input=e.target;
  if(/^(?:19[0-9]{2}|[2-9][0-9]{3})-(?:0[1-9]|1[0-2])$/.test(input.value)&&input.validity.valid){ym=input.value;render();}
  else{input.value=ym;notify('Укажи месяц в формате ГГГГ-ММ.');}
};
function entry(name,label,value='',opts='',cls=''){return `<label class="field ${cls}">${label}<input name="${name}" value="${esc(value)}" ${opts}></label>`;}
function select(name,label,list,value,placeholder=''){return `<label class="field">${label}<select name="${name}" required>${placeholder?`<option value="" disabled ${value?'':'selected'}>${placeholder}</option>`:''}${Object.entries(list).map(([key,title])=>`<option value="${esc(key)}" ${key===value?'selected':''}>${esc(title)}</option>`).join('')}</select></label>`;}
const whole='type="number" min="0" max="1000000" step="1" inputmode="numeric"';
const decimal='type="text" inputmode="decimal" maxlength="12" placeholder="0"';
const dateAttr='type="date" required min="1900-01-01" max="9999-12-31"';
const blankDate=()=>ym===today().slice(0,7)?today():ym+'-01';
function open(type, item, template){
  focusReturn=document.activeElement;mode=type;editing=item;showError('');
  $('template-toggle').textContent='Сохранить как шаблон'; $('template-toggle').hidden=type!=='order'; $('template-toggle').setAttribute('aria-expanded','false');
  $('template-box').hidden=true; $('template-name').value='';
  $('dialog-title').textContent=type==='price'?'Изменить прайс':({shift:item?'Изменить смену':'Новая смена',order:item?'Изменить заказ':'Новый заказ',template:item?'Изменить шаблон':'Новый шаблон'}[type]);
  if(type==='shift'){
    const s=item||{date:blankDate(),start:'08:00',end:'16:30',lunch:true};
    fields.innerHTML=`<div class="grid shift-grid">${entry('date','Дата',s.date,dateAttr,'wide')}${entry('start','Начало',s.start,'type="time" required')}${entry('end','Конец',s.end,'type="time" required')}<label class="check wide"><input name="lunch" type="checkbox" ${s.lunch?'checked':''}>Неоплачиваемый обед · 30 мин</label></div><div id="estimate" class="estimate"></div>`;
  }else if(type==='price'){
    fields.innerHTML=`<p class="muted section-note">Укажи суммы в рублях. Сохранённые заказы останутся по прежним расценкам.</p><div class="grid">${Model.priceRows.map(([k,label])=>entry(k,label,state.prices[k],'type="number" step="0.01" min="0" max="100000" required')).join('')}</div>`;
  }else{
    const o={...defaults,...(item||template||{})};
    const selectors=type==='order'&&!item&&state.templates.length?`<label class="field wide">Заполнить из шаблона<select id="template-picker"><option value="">Без шаблона</option>${state.templates.map(t=>`<option value="${esc(t.id)}" ${template?.id===t.id?'selected':''}>${esc(t.name)}</option>`).join('')}</select></label>`:'';
    fields.innerHTML=`<div class="grid">${selectors}${entry('name',type==='order'?'Номер / название заказа':'Название шаблона',item?.name||'','required maxlength="120"','wide')}${type==='order'?entry('date','Дата',item?.date||blankDate(),dateAttr,'wide'):''}
    ${select('category','Тип изделия',categories,o.category,'Выбери тип')}${entry('size','Размер изделия',o.size||'',decimal+' required')}${entry('note','Уточнение к индивидуальному заказу',o.note,'maxlength="180"','wide individual')}
    ${select('base','Материал основания',materials,o.base)}${select('color','Подсветка',colors,o.color)}${select('power','Питание',powers,o.power)}${select('connector','Тип коннекторов',connectors,o.connector)}
    <h3>Количество</h3>${entry('length','Лента, м',o.length||'',decimal)}${entry('connectors','Коннекторы, шт.',o.connectors||'',whole)}${entry('fixed','Неразъёмные соединения, шт.',o.fixed||'',whole)}${entry('diode','Диоды, шт.',o.diode||'',whole)}${entry('cord','Провода с вилкой, шт.',o.cord||'',whole,'wired')}${entry('dimmer','Блоки с диммером, шт.',o.dimmer||'',whole,'wired')}${entry('battery','Батарейки, шт.',o.battery||'',whole,'wireless')}${entry('wirelessBlocks','Беспроводные блоки, шт. (учёт)',o.wirelessBlocks||'',whole,'wireless')}</div>
    ${item?.bill?`<p class="muted section-note">Сохранённая сумма: ${money(item.bill.total)}. При изменении параметров расчёта заказ будет пересчитан по текущему прайсу.</p>`:''}<div class="estimate"><strong id="estimate"></strong><div id="bill-rows"></div></div>`;
  }
  preview();dialog.showModal();fields.scrollTop=0;
}
function showError(s){$('error').textContent=s;$('error').hidden=!s;}
const data=()=>Object.fromEntries(new FormData(editor));
function dec(str,required=false){
  str=String(str??'').trim();if(!str&&!required)return 0;
  if(!/^\d+(?:[.,]\d{1,3})?$/.test(str)||Number(str.replace(',','.'))>100000||required&&Number(str.replace(',','.'))<=0) throw Error('Введи корректный размер или длину (до 100 000, не более трёх знаков после запятой).');
  return Number(str.replace(',','.'));
}
function orderDraft(d,strict){
  const o={...defaults};for(const k of ['category','base','color','power','connector'])o[k]=d[k]??o[k];
  o.note=o.category==='Индивидуальный заказ'?d.note?.trim()||'':'';
  const parse=(s,r)=>{try{return dec(s,r);}catch(e){if(strict)throw e;return 0;}};
  o.size=parse(d.size,strict);o.length=parse(d.length,false);
  const part=(k)=>{const n=Number(d[k]||0);if(Number.isInteger(n)&&n>=0&&n<=1e6)return n;if(strict)throw Error('Количество должно быть целым числом от 0 до 1 000 000.');return 0;};
  for(const k of ['connectors','fixed','diode',...(o.power==='wired'?['cord','dimmer']:['battery','wirelessBlocks'])])o[k]=part(k);
  return o;
}
const costKeys=['base','color','power','connector','length','connectors','fixed','diode','cord','dimmer','battery'];
function billFor(o){return editing?.bill&&costKeys.every(k=>editing[k]===o[k])?editing.bill:Model.order(o,state.prices);}
function preview(){
  if(mode==='price')return;
  const d=data();
  if(mode==='shift'){
    try{const s=Model.shift({...d,lunch:!!d.lunch});$('estimate').textContent=`Обычные: ${hours(s.regular)} · Переработка: ${hours(s.extra)} · ${money(s.total)}`;}catch(e){$('estimate').textContent=e.message;}return;
  }
  for(const [cls,show] of [['individual',d.category==='Индивидуальный заказ'],['wired',d.power==='wired'],['wireless',d.power==='wireless']]) fields.querySelectorAll('.'+cls).forEach(el=>{el.hidden=!show;el.querySelector('input').disabled=!show;});
  const b=billFor(orderDraft(data(),false));
  $('estimate').textContent='Итого: '+money(b.total);
  $('bill-rows').innerHTML=b.rows.map(r=>`<div class="line"><span>${esc(r.label)} · ${qty(r.n)} ${r.unit} × ${money(r.rate*100)}</span><strong>${money(r.sum)}</strong></div>`).join('');
}
editor.addEventListener('input',e=>{if(e.target.id!=='template-picker'){showError('');preview();}});
editor.addEventListener('change',e=>{
  if(e.target.id!=='template-picker')return;
  const t=state.templates.find(x=>x.id===e.target.value)||defaults;
  for(const k of Object.keys(defaults)){const el=editor.elements.namedItem(k);if(el)el.value=t[k]??defaults[k];}
  showError('');preview();
});
function closeEditor(){
  if(dialog.contains(document.activeElement)) document.activeElement.blur();
  dialog.close();
}
$('close').onclick=$('cancel').onclick=closeEditor;
dialog.addEventListener('cancel',e=>{e.preventDefault();closeEditor();});
$('template-toggle').onclick=()=>{
  const box=$('template-box');box.hidden=!box.hidden;
  $('template-toggle').setAttribute('aria-expanded',String(!box.hidden));
  if(!box.hidden) $('template-name').focus();
};
$('template-cancel').onclick=()=>{
  $('template-box').hidden=true;$('template-toggle').setAttribute('aria-expanded','false');$('template-toggle').focus();showError('');
};
function saveDraftTemplate(){
  try{
    const name=$('template-name').value.trim(),d=data();
    if(!name)throw Error('Введи название шаблона.');
    if(!Object.hasOwn(categories,d.category||''))throw Error('Сначала выбери тип изделия.');
    const draft=orderDraft(d,true), template={...draft,name,id:crypto.randomUUID()};
    persist(s=>s.templates.push(template));
    const picker=$('template-picker'); if(picker)picker.add(new Option(template.name,template.id));
    $('template-name').value='';$('template-cancel').click();
    $('template-toggle').textContent='Шаблон сохранён · сохранить ещё';
  }catch(err){showError(err.message);}
}
$('template-save').onclick=saveDraftTemplate;
$('template-name').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveDraftTemplate();}});
dialog.addEventListener('close',()=>{if(!dialog.open&&focusReturn?.isConnected)focusReturn.focus();});
editor.addEventListener('submit',e=>{
  e.preventDefault();const d=data(),id=editing?.id||crypto.randomUUID();
  try{
    let record;
    if(mode==='price'){
      persist(s=>{s.prices=Object.fromEntries(Model.priceRows.map(([k])=>[k,Number(d[k])]));});
    }else{
      const group=mode==='shift'?'shifts':mode==='order'?'orders':'templates';
      if(mode==='shift'){record={id,date:d.date,start:d.start,end:d.end,lunch:!!d.lunch};Model.shift(record);}
      else{
        const o=orderDraft(d,true),name=d.name.trim();if(!name)throw Error('Укажи название или номер.');
        record={id,...o,name};
        if(mode==='order'){record.date=d.date;record.bill=billFor(o);}
      }
      persist(s=>{
        if(mode==='shift'&&s.shifts.some(x=>x.id!==id&&x.date===record.date))throw Error('Смена за этот день уже записана. Открой её, чтобы изменить.');
        if(mode==='order'&&s.orders.some(x=>x.id!==id&&x.name.toLowerCase()===record.name.toLowerCase()))throw Error('Заказ с таким номером или названием уже существует.');
        if(editing&&!s[group].some(x=>x.id===id))throw Error('Запись уже удалена в другой вкладке.');
        s[group]=[...s[group].filter(x=>x.id!==id),record];
      });
      if(record.date)ym=record.date.slice(0,7);
    }
    closeEditor();if(mode==='order')go('orders');else if(mode==='shift')go('shifts');else go('settings');notify('Сохранено');
  }catch(err){showError(err.message);}
});
function report(){
  if(!window.XLSX)throw Error('Не удалось загрузить модуль отчёта. Обнови страницу.');
  const m=Model.month(state,ym), book=XLSX.utils.book_new();
  const sheet=(name,rows,widths)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=widths.map(wch=>({wch}));XLSX.utils.book_append_sheet(book,ws,name);};
  sheet('Итоги',[
    ['Период',ym],[],['Категория','Часы','Сумма, ₽'],['Обычные часы',m.regular/60,m.regularPay/100],['Переработка',m.extra/60,m.extraPay/100],['Подсветки',null,m.ordersPay/100],['Итого',(m.regular+m.extra)/60,m.total/100],['Смен',m.shifts.length],['Заказов',m.orders.length]
  ],[25,17,21]);
  sheet('Смены',[
    ['Дата','Начало','Конец','Обед, мин','Обычные, ч','Переработка, ч','Обычные, ₽','Переработка, ₽','Всего, ₽'],
    ...m.shifts.map(s=>[fmtDate(s.date),s.start,s.end,s.calc.lunch,s.calc.regular/60,s.calc.extra/60,s.calc.regularPay/100,s.calc.extraPay/100,s.calc.total/100])
  ],[14,12,12,14,16,19,17,20,16]);
  sheet('Подсветки',[
    ['Дата','Номер / название','Описание','Сумма, ₽'],
    ...m.orders.map(o=>[fmtDate(o.date),o.name,description(o),o.bill.total/100])
  ],[14,30,62,16]);
  XLSX.writeFile(book,`Мой заработок — ${ym}.xlsx`,{compression:true});notify('Отчёт сформирован');
}
content.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  const act=b.dataset.action,id=b.dataset.id;
  if(act==='settings-toggle'){
    settingsOpen[id]=!settingsOpen[id];
    b.setAttribute('aria-expanded',String(settingsOpen[id]));
    $('settings-'+id).hidden=!settingsOpen[id];
    return;
  }
  if(act==='template-prev'||act==='template-next'){
    templatePage+=act==='template-prev'?-1:1;refreshTemplatePage();
    if(b.disabled)$(act==='template-prev'?'template-page-next':'template-page-prev').focus();
    return;
  }
  if(act==='backup-download'){try{downloadBackup();}catch(err){notify(err.message);}return;}
  if(act==='backup-open'){if(lock){notify('Хранилище браузера недоступно.');return;} $('backup-file').click();return;}
  if(act==='export'){try{report();}catch(err){notify(err.message);}return;}
  if(lock){notify('Хранилище браузера недоступно. Изменения отключены.');return;}
  if(act==='from-template'){const t=state.templates.find(x=>x.id===id);if(t)open('order',null,t);return;}
  const [type,op]=act.split('-');
  if(type==='price'){open('price');return;}
  const group=({shift:'shifts',order:'orders',template:'templates'})[type];
  if(op==='new'){open(type);return;}
  const item=state[group].find(x=>x.id===id);if(!item)return;
  if(op==='edit'){open(type,item);return;}
  if(op==='remove'&&confirm(`Удалить запись «${item.name||fmtDate(item.date)}»?`)){
    try{persist(s=>{s[group]=s[group].filter(x=>x.id!==id);});render();$('main').focus({preventScroll:true});notify('Запись удалена');}catch(err){notify(err.message);}
  }
});
render();

function downloadBackup(){
  if(lock)throw Error('Хранилище недоступно: копия не создана.');
  let source;
  try{source=read();}catch{throw Error('Не удалось прочитать данные: копия не создана.');}
  const blob=new Blob([Backup.wrap(source)],{type:'application/json'});
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download=`Мой заработок — резервная копия ${today()}.json`;
  document.body.append(a); a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
const restoreDialog=$('restore-dialog');
let pendingBackup=null;
const showRestoreError=msg=>{$('restore-error').textContent=msg;$('restore-error').hidden=!msg;};
$('backup-file').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
    if(file.size>16*1024*1024)throw Error('Файл слишком большой (больше 16 МБ). Данные не изменены.');
    const copy=Backup.parse(await file.text(),Model,{category:categories,base:materials,power:powers,color:colors,connector:connectors});
    pendingBackup=copy;
    $('restore-count').textContent=`В копии: смен — ${copy.shifts.length}, заказов — ${copy.orders.length}, шаблонов — ${copy.templates.length}.`;
    showRestoreError('');restoreDialog.showModal();
  }catch(err){pendingBackup=null;notify(err.message||'Не удалось прочитать файл. Данные не изменены.');}
});
restoreDialog.addEventListener('close',()=>{if(!restoreDialog.open)pendingBackup=null;});
$('restore-cancel').onclick=()=>restoreDialog.close();
$('before-restore').onclick=()=>{try{downloadBackup();showRestoreError('');}catch(err){showRestoreError(err.message);}};
$('restore-confirm').onclick=()=>{
  if(!pendingBackup)return;
  try{
    const copy=pendingBackup;
    persist(s=>Object.assign(s,copy));
    restoreDialog.close();render();notify('Данные восстановлены из резервной копии');
  }catch(err){showRestoreError(err.message);}
};
