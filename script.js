"use strict";

const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const paths = {
  dashboard:"<rect x='3' y='3' width='8' height='8' rx='2'/><rect x='14' y='3' width='7' height='8' rx='2'/><rect x='3' y='14' width='8' height='7' rx='2'/><rect x='14' y='14' width='7' height='7' rx='2'/>",
  habits:"<circle cx='12' cy='12' r='9'/><path d='m8 12 3 3 5-6'/>",
  goals:"<circle cx='12' cy='12' r='9'/><circle cx='12' cy='12' r='5'/><circle cx='12' cy='12' r='1'/>",
  calendar:"<rect x='3' y='5' width='18' height='16' rx='3'/><path d='M7 3v4m10-4v4M3 10h18'/>",
  statistics:"<path d='M4 20h16M7 16v-5m5 5V5m5 11V8'/>",
  achievements:"<path d='M8 3h8v7a4 4 0 0 1-8 0zM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 2v5m-4 2h8'/>",
  settings:"<circle cx='12' cy='12' r='8'/><path d='M12 8v8m-4-4h8'/>",
  flame:"<path d='M12 22c-5 0-8-3-8-7 0-4 3-6 5-9 0 3 2 4 2 4 2-3 3-5 3-8 4 4 6 8 6 13 0 4-3 7-8 7z'/>",
  spark:"<path d='m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z'/>"
};
const icon = key => "<svg viewBox='0 0 24 24' aria-hidden='true'>" + (paths[key] || paths.spark) + "</svg>";
const pages = {
  dashboard:["Обзор","Твой прогресс и планы на сегодня."],
  habits:["Привычки","Создавай полезные ритуалы и отмечай каждый день."],
  goals:["Мои цели","Следи за движением к важным результатам."],
  calendar:["Календарь","История твоей активности по дням."],
  statistics:["Аналитика","Посмотри на свои результаты в цифрах."],
  achievements:["Достижения","Награды за последовательность."],
  settings:["Настройки","Управление темой и данными."]
};
const dateKey = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const offset = (d,n) => new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12);
const today = () => dateKey(new Date());
const parseDay = s => new Date(s + "T12:00:00");
const fmt = (d,opts) => d.toLocaleDateString("ru-RU",opts);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,9);
const profilesKey = "habit-studio-profiles-v1";
let profiles;
try {
  profiles=JSON.parse(localStorage.getItem(profilesKey) || "null");
} catch {}
if(!profiles || !Array.isArray(profiles.items) || !profiles.items.length){
  profiles={active:"default",items:[{id:"default",name:"Мой профиль"}]};
}
if(!profiles.items.some(p=>p.id===profiles.active)) profiles.active=profiles.items[0].id;
const storeKey = profiles.active==="default" ? "habit-studio-v1" : "habit-studio-v1-"+profiles.active;
const currentProfile=()=>profiles.items.find(p=>p.id===profiles.active);
const sample = () => {
  const now = new Date();
  const names = ["Читать 20 минут","Утренняя прогулка","Английский язык","План на день"];
  return {
    version:1, theme:"light", demo:true,
    habits:names.map((name,i)=>({id:uid(),name,description:["Время для новых идей","Свежий воздух","Практика каждый день","Три главные задачи"][i],created:dateKey(offset(now,-13)),
      dates:Array.from({length:14},(_,j)=>dateKey(offset(now,-j))).filter((_,j)=>j===0 ? i<2 : (j+i)%4!==0)})),
    goals:[{id:uid(),name:"Прочитать 5 книг",description:"Книжный список на сезон",progress:60,deadline:""},
      {id:uid(),name:"Пройти курс английского",description:"Завершить все модули",progress:35,deadline:""}]
  };
};
let state;
let storageAvailable = true;
try {
  const saved = localStorage.getItem(storeKey);
  state = saved ? JSON.parse(saved) : sample();
  if (!Array.isArray(state.habits) || !Array.isArray(state.goals)) throw Error("format");
} catch { state = sample(); storageAvailable = false; }
let page = "dashboard", month = new Date(), editing = null, search = "", toastTimer;
function notify(message) {
  $("toast").textContent = message;
  $("toast").classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>$("toast").classList.remove("visible"),2800);
}
function save() {
  try { localStorage.setItem(storeKey,JSON.stringify(state)); storageAvailable = true; }
  catch { storageAvailable = false; notify("Не удалось сохранить данные в браузере"); }
}
function applyTheme() {
  document.body.classList.toggle("dark",state.theme === "dark");
  $("themeButton").textContent = state.theme === "dark" ? "☀" : "◐";
}
function xp() {
  return state.habits.reduce((n,h)=>n+h.dates.length*10,0) + state.goals.filter(g=>g.progress===100).length*25;
}
function completed(date) { return state.habits.filter(h=>h.created<=date && h.dates.includes(date)).length; }
function daysBack(n) { return Array.from({length:n},(_,i)=>dateKey(offset(new Date(),i-n+1))); }
function metrics() {
  const days = daysBack(7);
  const count = days.reduce((n,d)=>n+completed(d),0);
  const possible = days.reduce((n,d)=>n+state.habits.filter(h=>h.created<=d).length,0);
  let streak = 0;
  let d = new Date();
  if (!completed(dateKey(d))) d = offset(d,-1);
  while (completed(dateKey(d)) && streak<36500) { streak++; d=offset(d,-1); }
  return {count,percent:possible?Math.round(count/possible*100):0,streak};
}
function go(next) {
  if (!pages[next]) return;
  page=next; search=""; render(); window.scrollTo({top:0,behavior:"auto"});
}
function nav() {
  $("navigation").innerHTML = Object.entries(pages).filter(([k])=>k!=="settings").map(([k,v])=>
    "<button class='nav-button "+(page===k?"active":"")+"' data-page='"+k+"' "+(page===k?"aria-current='page'":"")+">"+icon(k)+v[0]+"</button>").join("")+
    "<button class='nav-button "+(page==="settings"?"active":"")+"' data-page='settings'>"+icon("settings")+"Настройки</button>";
}
function stat(key,value,label) {
  return "<div class='stat'><div class='mini-icon'>"+icon(key)+"</div><strong>"+esc(value)+"</strong><span>"+esc(label)+"</span></div>";
}
function heading(title,sub,action="") {
  return "<div class='section-head'><div><h2>"+title+"</h2><p>"+sub+"</p></div>"+action+"</div>";
}
const btn = (label,action,id="",kind="secondary") => "<button class='"+kind+"' data-action='"+action+"' data-id='"+esc(id)+"'>"+label+"</button>";
const empty = message => "<div class='empty'>"+message+"</div>";
function habitCard(h,compact=false) {
  const done=h.dates.includes(today());
  return "<article class='item "+(done?"done-item":"")+"'><div class='habit-line'><button class='check "+(done?"done":"")+"' data-action='toggle' data-id='"+esc(h.id)+"' aria-label='"+(done?"Отменить отметку":"Отметить выполнение")+"' aria-pressed='"+done+"'>"+(done?"✓":"")+"</button><div><h3>"+esc(h.name)+"</h3><p>"+(compact?(done?"Выполнено сегодня":"Запланировано на сегодня"):esc(h.description || "Ежедневная привычка"))+"</p></div></div>"+
    (compact?"":"<div class='item-actions'>"+btn("Редактировать","edit-habit",h.id)+btn("Удалить","delete-habit",h.id)+"</div>")+"</article>";
}
function goalCard(g,compact=false) {
  return "<article class='item'><div class='split'><h3>"+esc(g.name)+"</h3><b>"+g.progress+"%</b></div><div class='track'><i style='width:"+g.progress+"%'></i></div>"+
    (compact?"":"<p>"+esc(g.description || "Цель")+(g.deadline?" · до "+esc(g.deadline):"")+"</p><div class='item-actions'>"+btn("Редактировать","edit-goal",g.id)+btn("Удалить","delete-goal",g.id)+"</div>")+"</article>";
}
function chart() {
  const days=daysBack(7), max=Math.max(1,...days.map(completed));
  return "<div class='chart' role='img' aria-label='Выполнения за последние 7 дней'>"+days.map(d=>
    "<div class='bar-col'><small>"+completed(d)+"</small><div class='bar-wrap'><div class='bar' style='height:"+Math.max(2,completed(d)/max*100)+"%'></div></div><small>"+fmt(parseDay(d),{weekday:"short"})+"</small></div>").join("")+"</div>";
}
function dashboard() {
  const m=metrics(), done=completed(today()), total=state.habits.length;
  return "<section class='hero'><div class='hero-copy'><div class='eyebrow'>ТВОЙ ЕЖЕДНЕВНЫЙ РИТМ</div><h2>Маленькие шаги.<br>Большой прогресс.</h2><p>Сегодня выполнено "+done+" из "+total+" привычек. Продолжай в удобном для тебя темпе.</p>"+btn("+ Добавить привычку","new-habit","","primary")+"</div><div class='art' aria-hidden='true'><div class='orbit two'></div><div class='orbit'></div><div class='orb'></div><span class='spark'>✦</span><span class='spark second'>✧</span></div></section>"+
    "<div class='stats'>"+stat("habits",done+"/"+total,"Сегодня")+stat("flame",m.streak+" дн.","Серия активности")+stat("statistics",m.percent+"%","За 7 дней")+"</div>"+
    "<div class='columns'><section class='panel'>"+heading("Привычки на сегодня","Отметь выполненные действия.",btn("Все →","page","habits","text-button"))+
    "<div class='list'>"+(total?state.habits.slice(0,5).map(h=>habitCard(h,true)).join(""):empty("Добавь первую привычку."))+"</div></section>"+
    "<section class='panel'>"+heading("Активность","Выполнения за последние 7 дней.")+chart()+"</section></div>"+
    "<section class='panel focus-panel'>"+heading("Фокус дня","Запиши главное дело и включи таймер.")+
    "<label>Главная задача<input id='focusNote' maxlength='120' placeholder='Что важно сегодня?' value='"+esc(state.focusDate===today()?state.focusNote || "":"")+"'></label>"+
    "<div class='focus-controls'><strong id='focusClock'>"+clockText(focusSeconds())+"</strong>"+btn(focusRunning?"Пауза":"Старт","focus-toggle","","primary")+btn("Сброс","focus-reset")+"</div></section>"+
    "<section class='panel' style='margin-top:18px'>"+heading("Мои цели","Текущие результаты.",btn("Все →","page","goals","text-button"))+
    "<div class='cards'>"+(state.goals.length?state.goals.slice(0,3).map(g=>goalCard(g,true)).join(""):empty("Пока нет целей."))+"</div></section>";
}
function habitList() {
  return heading("Все привычки","Поиск и управление списком.",btn("+ Привычка","new-habit","","primary"))+
    "<div class='toolbar'><input id='search' type='search' placeholder='Найти привычку' aria-label='Найти привычку' value='"+esc(search)+"'></div><div class='cards' id='habitResults'>"+filteredHabits()+"</div>";
}
function filteredHabits() {
  const list=state.habits.filter(h=>h.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  return list.length?list.map(h=>habitCard(h)).join(""):empty("Привычек не найдено.");
}
function calendar() {
  const y=month.getFullYear(), m=month.getMonth(), first=new Date(y,m,1), count=new Date(y,m+1,0).getDate();
  const lead=(first.getDay()+6)%7;
  let cells=["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map(w=>"<div class='weekday'>"+w+"</div>").join("");
  cells+=Array.from({length:lead},()=>"<div class='day blank'></div>").join("");
  for(let i=1;i<=count;i++){
    const d=dateKey(new Date(y,m,i)), n=completed(d);
    cells+="<div class='day "+(d===today()?"today":"")+"'><b>"+i+"</b><small>"+(d>today()?"—":n+" вып.")+"</small></div>";
  }
  return "<section class='panel'>"+heading(fmt(first,{month:"long",year:"numeric"}),"Количество выполнений в каждый день.",
    btn("←","prev-month")+btn("→","next-month"))+"<div class='calendar'>"+cells+"</div></section>";
}
function achievements() {
  const m=metrics(), list=[
    ["Первый шаг","Выполнить привычку",state.habits.some(h=>h.dates.length)],
    ["Три дня подряд","Достичь серии в 3 дня",m.streak>=3],
    ["Сто очков","Набрать 100 XP",xp()>=100],
    ["Цель достигнута","Завершить первую цель",state.goals.some(g=>g.progress===100)]
  ];
  return "<div class='cards'>"+list.map(([name,desc,unlocked])=>"<article class='item'><div class='mini-icon'>"+icon("achievements")+"</div><h3>"+name+"</h3><p>"+desc+"</p><small>"+(unlocked?"Получено":"Пока закрыто")+"</small></article>").join("")+"</div>";
}
function settings() {
  return "<section class='panel'>"+heading("Локальные профили","Профили доступны в этом браузере без входа и синхронизации.",btn("+ Профиль","new-profile","","primary"))+
    "<div class='list'>"+profiles.items.map(p=>"<div class='item split'><b>"+esc(p.name)+"</b>"+(p.id===profiles.active?"<small>Активен</small>":btn("Переключить","switch-profile",p.id))+"</div>").join("")+"</div></section>"+
    "<section class='panel' style='margin-top:18px'>"+heading("Данные приложения","Данные хранятся в этом браузере.")+
    "<p class='muted'>"+(state.demo?"Сейчас включены демонстрационные данные. Их можно удалить и начать с чистого листа.":"Вы используете личные данные.")+"</p><div class='item-actions'>"+
    btn("Экспорт JSON","export")+btn("Импорт JSON","import")+btn("Очистить данные","reset")+btn("Загрузить примеры","demo")+"</div></section>";
}
function render() {
  nav(); applyTheme();
  $("title").textContent=pages[page][0]; $("subtitle").textContent=pages[page][1];
  $("crumb").textContent="РАБОЧЕЕ ПРОСТРАНСТВО / "+pages[page][0].toUpperCase();
  $("todayLabel").textContent=fmt(new Date(),{day:"numeric",month:"long",weekday:"short"});
  const points=xp(), level=Math.floor(points/100)+1;
  $("level").textContent=level; $("levelBar").style.width=points%100+"%";
  document.querySelector(".profile b").textContent=currentProfile().name;
  $("xpLabel").textContent=points+" XP · до уровня "+level*100;
  const m=metrics();
  const views={
    dashboard,habits:habitList,
    goals:()=>heading("Все цели","Обновляй прогресс в редакторе.",btn("+ Цель","new-goal","","primary"))+
      "<div class='cards'>"+(state.goals.length?state.goals.map(g=>goalCard(g)).join(""):empty("Пока нет целей."))+"</div>",
    calendar,statistics:()=>"<div class='stats'>"+stat("habits",m.count,"Выполнено за 7 дней")+stat("statistics",m.percent+"%","Эффективность")+stat("spark",xp(),"Всего XP")+"</div><section class='panel'>"+heading("Активность","Последние 7 дней.")+chart()+"</section>",
    achievements,settings
  };
  $("content").innerHTML=views[page]();
  if(state.demo && page==="dashboard") $("content").insertAdjacentHTML("afterbegin","<div class='demo-note'>Демонстрационные данные · <button class='text-button' data-page='settings'>Настроить</button></div>");
}

function openEditor(type,id="") {
  if(type==="profile"){
    editing={type,id};
    $("editorTitle").textContent="Новый локальный профиль";
    $("fields").innerHTML="<label>Имя профиля<input name='name' required minlength='2' maxlength='40' placeholder='Например, Алекс'></label>";
    $("editor").showModal();$("fields").querySelector("input").focus();return;
  }
  const isHabit=type==="habit";
  const record=(isHabit?state.habits:state.goals).find(x=>x.id===id);
  editing={type,id};
  $("editorTitle").textContent=record?"Редактировать":isHabit?"Новая привычка":"Новая цель";
  $("fields").innerHTML=
    "<label>Название<input name='name' required minlength='2' maxlength='"+(isHabit?80:120)+"' value='"+esc(record?.name || "")+"'></label>"+
    "<label>Описание<textarea name='description' maxlength='500'>"+esc(record?.description || "")+"</textarea></label>"+
    (isHabit?"":"<label>Срок (необязательно)<input type='date' name='deadline' value='"+esc(record?.deadline || "")+"'></label>"+
    "<label>Прогресс, %<input type='number' name='progress' min='0' max='100' required value='"+(record?.progress || 0)+"'></label>");
  $("editor").showModal();
  $("fields").querySelector("input").focus();
}
$("editorForm").addEventListener("submit",event=>{
  event.preventDefault();
  const data=new FormData(event.currentTarget), name=String(data.get("name")).trim();
  if(name.length<2){notify("Введите минимум 2 символа");return;}
  if(editing.type==="profile"){
    const id=uid();
    profiles.items.push({id,name});profiles.active=id;
    try{
      localStorage.setItem("habit-studio-v1-"+id,JSON.stringify({version:1,theme:state.theme,demo:false,habits:[],goals:[]}));
      localStorage.setItem(profilesKey,JSON.stringify(profiles));
      location.reload();
    }catch{notify("Не удалось создать профиль");}
    return;
  }
  const list=editing.type==="habit"?state.habits:state.goals;
  let record=list.find(x=>x.id===editing.id);
  if(!record){
    record=editing.type==="habit"?{id:uid(),created:today(),dates:[]}:{id:uid()};
    list.unshift(record);
  }
  record.name=name; record.description=String(data.get("description") || "").trim();
  if(editing.type==="goal"){
    record.deadline=String(data.get("deadline") || "");
    record.progress=Number(data.get("progress"));
  }
  $("editor").close(); save(); render(); notify("Сохранено");
});
function confirmAction(message,callback) {
  const dialog=$("confirmDialog");
  $("confirmText").textContent=message;
  dialog.returnValue="";
  dialog.addEventListener("close",()=>{if(dialog.returnValue==="yes") callback();},{once:true});
  dialog.showModal();
}
document.addEventListener("click",event=>{
  const pageButton=event.target.closest("[data-page]");
  if(pageButton){go(pageButton.dataset.page);return;}
  const button=event.target.closest("[data-action]");
  if(!button)return;
  const {action,id}=button.dataset;
  if(action==="new-profile"){openEditor("profile");return;}
  if(action==="switch-profile"){
    if(!profiles.items.some(p=>p.id===id))return;
    try{profiles.active=id;localStorage.setItem(profilesKey,JSON.stringify(profiles));location.reload();}
    catch{notify("Не удалось переключить профиль");}
    return;
  }
  if(action==="focus-toggle"){
    if(focusRunning){remaining=focusSeconds();focusRunning=false;}
    else{if(remaining<=0)remaining=1500;focusEnd=Date.now()+remaining*1000;focusRunning=true;}
    render();return;
  }
  if(action==="focus-reset"){focusRunning=false;remaining=1500;render();return;}
  if(action==="close"){$("editor").close();return;}
  if(action==="new-habit" || action==="edit-habit"){openEditor("habit",id);return;}
  if(action==="new-goal" || action==="edit-goal"){openEditor("goal",id);return;}
  if(action==="toggle"){
    const h=state.habits.find(x=>x.id===id);
    if(!h)return;
    const d=today(), index=h.dates.indexOf(d);
    if(index<0)h.dates.push(d); else h.dates.splice(index,1);
    save();render();notify(index<0?"Привычка выполнена +10 XP":"Отметка отменена");return;
  }
  if(action==="delete-habit" || action==="delete-goal"){
    confirmAction("Удалить "+(action==="delete-habit"?"привычку вместе с историей":"цель")+"?",()=>{
      const key=action==="delete-habit"?"habits":"goals";
      state[key]=state[key].filter(x=>x.id!==id);save();render();notify("Удалено");
    });return;
  }
  if(action==="prev-month" || action==="next-month"){
    month=new Date(month.getFullYear(),month.getMonth()+(action==="next-month"?1:-1),1);render();return;
  }
  if(action==="reset" || action==="demo"){
    confirmAction("Текущие данные будут заменены "+(action==="demo"?"примерами":"пустым списком")+". Продолжить?",()=>{
      state=action==="demo"?sample():{version:1,theme:state.theme,demo:false,habits:[],goals:[]};
      save();render();notify("Данные обновлены");
    });return;
  }
  if(action==="export"){
    const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="habit-studio-"+today()+".json";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);return;
  }
  if(action==="import")$("importFile").click();
});
document.addEventListener("input",event=>{
  if(event.target.id==="focusNote"){
    state.focusNote=event.target.value;state.focusDate=today();save();
  }
  if(event.target.id==="search"){
    search=event.target.value;$("habitResults").innerHTML=filteredHabits();
  }
});
let remaining=1500,focusRunning=false,focusEnd=0;
function focusSeconds(){return focusRunning?Math.max(0,Math.ceil((focusEnd-Date.now())/1000)):remaining;}
function clockText(s){return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");}
setInterval(()=>{
  if(!focusRunning)return;
  const seconds=focusSeconds();
  if($("focusClock"))$("focusClock").textContent=clockText(seconds);
  if(seconds===0){focusRunning=false;remaining=1500;notify("Фокус-сессия завершена!");render();}
},500);
$("themeButton").addEventListener("click",()=>{
  state.theme=state.theme==="dark"?"light":"dark";save();applyTheme();
});
function normalize(data) {
  if(!data || !Array.isArray(data.habits) || !Array.isArray(data.goals))throw Error("format");
  const validDate=s=>typeof s==="string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parseDay(s).getTime()) && dateKey(parseDay(s))===s;
  const common=x=>{
    if(!x || typeof x.name!=="string" || x.name.trim().length<2)throw Error("format");
    return {id:uid(),name:x.name.trim().slice(0,120),description:String(x.description || "").slice(0,500)};
  };
  return {version:1,theme:data.theme==="dark"?"dark":"light",demo:false,
    habits:data.habits.map(x=>({...common(x),created:validDate(x.created)?x.created:today(),
      dates:[...new Set((Array.isArray(x.dates)?x.dates:[]).filter(validDate))]})),
    goals:data.goals.map(x=>({...common(x),progress:Math.max(0,Math.min(100,Math.round(Number(x.progress)||0))),deadline:validDate(x.deadline)?x.deadline:""}))};
}
$("importFile").addEventListener("change",async event=>{
  const file=event.target.files[0];event.target.value="";
  if(!file)return;
  try{
    const imported=normalize(JSON.parse(await file.text()));
    confirmAction("Заменить текущие данные содержимым файла?",()=>{state=imported;save();render();notify("Данные импортированы");});
  }catch{notify("Не удалось прочитать файл Habit Studio");}
});
save();
render();
