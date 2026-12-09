const STORAGE_KEY = 'medflow-prototype-v1';
const AUTH_STORAGE_KEY = 'medflow-supabase-session-v1';
const SYNC_META_KEY = 'medflow-sync-meta-v1';
const SYNC_STATE_KEY = 'medflow-sync-state-v2';
const TEAM_STORAGE_KEY = 'medflow-team-session-v1';
const UI_STORAGE_KEY = 'medflow-ui-v1';
const RETRY_DELAYS = [5000, 15000, 30000];
const TEAM_POLL_INTERVAL = 3000;
const TEAM_LIVE_RECONNECT = 4000;
const NOTIFICATION_LEAD_OPTIONS = [30, 20, 10, 5, 0];
const NOTIFICATION_LOG_KEY = 'medflow-notification-log-v1';
const NOTICE_LEVELS=['all','important','urgent','operation','timed','off'];
function acceptsNotice(level,patient,step=currentStep(patient)){
  const urgent=patient.priority==='urgent'||Boolean(step?.urgent);
  const operation=(patient.steps||[]).some(s=>isOperationStep(s)&&!isTerminalStep(s));
  const timed=Boolean(step?.time);
  return level==='all'||(level==='urgent'&&urgent)||(level==='operation'&&operation)||(level==='timed'&&timed)||(level==='important'&&(urgent||operation||timed));
}
const SUPABASE_URL = 'https://lzntgijkwzrptvkgetyx.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_VwHAjChFPXOxMVpomhYwCw_JjfL7ryV';
const AUTH_REDIRECT_ORIGINS = new Set(['https://russolnik.github.io','https://medflow-shift.onrender.com']);
const AUTH_REDIRECT_FALLBACK = 'https://russolnik.github.io/medflow-shift/';

function authRedirectUrl() {
  if(typeof location==='undefined'||!AUTH_REDIRECT_ORIGINS.has(location.origin))return AUTH_REDIRECT_FALLBACK;
  const basePath=location.pathname.replace(/index\.html$/,'');
  return `${location.origin}${basePath.endsWith('/')?basePath:`${basePath}/`}`;
}

const DEFAULT_DIRECTIONS = [
  { id: 'operation', label: 'Операция', locked: true },
  { id: 'xray', label: 'Рентген' },
  { id: 'ecg', label: 'ЭКГ' },
  { id: 'ultrasound', label: 'УЗИ' },
  { id: 'ct', label: 'КТ' },
  { id: 'mri', label: 'МРТ' },
  { id: 'echo', label: 'Эхо' },
  { id: 'baro', label: 'Барокамера' },
  { id: 'fgs', label: 'ФГС' }
];

const SYSTEM_STEPS = [
  { id: 'icu', label: 'Реанимация' },
  { id: 'ward', label: 'Палата' },
  { id: 'other', label: 'Другое' }
];

const DEFAULT_DEPARTMENTS = [
  { id: 'department-own', label: 'Наше отделение' }
];

const CONTACT_ROLES = [
  { id: 'doctor', label: 'Врач' },
  { id: 'nurse', label: 'Медсестра' },
  { id: 'orderly', label: 'Санитар / санитарка' },
  { id: 'other', label: 'Другое' }
];

const SORT_MODES = ['priority', 'destination', 'block', 'department', 'room', 'time-asc', 'time-desc'];
const roomOrder = new Intl.Collator('ru', { numeric:true, sensitivity:'base' });
const ADD_BUTTON_POSITIONS = ['floating', 'inline'];
const APP_VIEWS = ['today', 'inbox', 'directions', 'contacts', 'history', 'settings'];
const DOCUMENT_STATUSES = ['taken', 'not_required'];
const DEFAULT_WAIT_THRESHOLDS = { warningMinutes:60, criticalMinutes:120 };
const UNDO_TIMEOUT = 5000;
const CARE_FLAGS = [
  {id:'patient_attention',icon:'⚠',label:'Внимание к пациенту',hint:'Нужна повышенная внимательность или помощь второго сотрудника'},
  {id:'extra_protection',icon:'☣',label:'Доп. меры защиты',hint:'Только по указанию медработника, без записи диагноза'}
];

function uid() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `mf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function clone(value) {
  if (typeof globalThis.structuredClone === 'function') return globalThis.structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

const seed = {
  schemaVersion: 11,
  shiftStartedAt: Date.now(),
  incoming: [],
  patients: [
    {
      id: uid(), surname: 'Иванов', room: '6', departmentId: 'department-own', block: 'op', transport: 'Кресло', priority: 'operation', pinned: false,
      steps: [
        { id: uid(), type: 'ecg', title: 'ЭКГ', state: 'done' },
        { id: uid(), type: 'xray', title: 'Рентген', state: 'active' },
        { id: uid(), type: 'operation', title: 'Операция', state: 'waiting' }
      ], note: 'Рентген по пути к оперблоку', events: []
    },
    {
      id: uid(), surname: 'Петрова', room: '12', departmentId: 'department-own', block: 'angio', transport: 'Каталка', priority: 'operation', pinned: false,
      steps: [
        { id: uid(), type: 'operation', title: 'Операция', state: 'in_or', startedAt: Date.now() - 76 * 60000 }
      ], note: '', events: []
    },
    {
      id: uid(), surname: 'Смирнов', room: '3', departmentId: 'department-own', block: '', transport: 'Пешком', priority: 'urgent', pinned: false,
      steps: [{ id: uid(), type: 'ct', title: 'Срочное КТ', state: 'active', urgent: true }],
      note: 'Уточнить сопровождение на посту', events: []
    }
  ],
  archive: [],
  directions: clone(DEFAULT_DIRECTIONS),
  departments: clone(DEFAULT_DEPARTMENTS),
  contacts: [],
  settings: { sortMode: 'priority', addButtonPosition: 'floating', ownDepartmentId: 'department-own', workMode:'solo', travelMode:false, waitThresholds:clone(DEFAULT_WAIT_THRESHOLDS) }
};

let state = load();
let uiState = loadUiState();
let view = APP_VIEWS.includes(uiState.view) ? uiState.view : 'today';
if(['today','directions'].includes(window.medflowBootTab))view=window.medflowBootTab;
let direction = 'all';
let departmentFilter = 'all';
let blockFilter = 'all';
let contactDepartmentFilter = 'all';
let contactRoleFilter = 'all';
let patientSearch = '';
let contactSearch = '';
let searchOpen = false;
let modal = window.medflowBootTab==='more'?{type:'more-menu'}:null;
let renderedModalKey = '';
let showCompleted = false;
let undoEntry = null;
let undoTimer = null;
let localUpdatedAt = Number(localStorage.getItem(SYNC_META_KEY)) || 0;
let syncTimer = null;
let retryTimer = null;
let retryAttempt = 0;
let syncMeta = loadSyncMeta();
let cloud = {
  session: loadCloudSession(),
  status: navigator.onLine ? 'local' : 'offline',
  message: '',
  syncing: false,
  lastSyncedAt: syncMeta.lastSyncAt || 0
};
let team = loadTeamSession();
let teamLiveSocket = null;
const onlineMembers=new Map();
let syncChecks=0, syncFailures=0;
function memberConnection(member) {
  const self=member.user_id===cloud.session?.user?.id;
  const live=self?navigator.onLine:onlineMembers.has(member.user_id)&&team.liveStatus==='live';
  const last=self?team.lastSyncedAt:onlineMembers.get(member.user_id)?.syncedAt;
  const seen=last||Date.parse(member.last_seen_at);
  return (live?'На связи':'Связь не подтверждена')+(seen?' · '+(last?'синхр. ':'активность ')+new Date(seen).toLocaleString('ru-RU'):'');
}
let teamLiveHeartbeat = null;
let teamLiveReconnect = null;
let teamNotice = null;
let teamNoticeTimer = null;
let teamNoticeImportant = false;
let teamNoticeTarget = '';
let teamIgnoreRealtimeUntil = 0;
let teamPendingRemote = false;
let teamHydrating = false;
let teamRemoteSyncTimer = null;
let pendingBackgroundRender = false;
let lastTeamNoticeKey = '';
let lastTeamNoticeAt = 0;
let authBusy = false;
let sessionRefresh=null;
let appHydrating = Boolean(activeTeamShift() && !team.remoteVersion && navigator.onLine);
let notificationCheckBusy = false;
let notificationLog = loadNotificationLog();
if (view === 'inbox' && !activeTeamShift()) view = 'today';
if (appHydrating) cloud.status = 'syncing';

function loadUiState() {
  try {
    const value=JSON.parse(localStorage.getItem(UI_STORAGE_KEY))||{};
    const notificationConfigVersion=Number(value.notificationConfigVersion)||0;
    const leadTimes=Array.isArray(value.notificationLeadTimes)?value.notificationLeadTimes.map(Number).filter(item=>NOTIFICATION_LEAD_OPTIONS.includes(item)):NOTIFICATION_LEAD_OPTIONS;
    return {
      fabCollapsed:Boolean(value.fabCollapsed),
      continuedShift:String(value.continuedShift||''),
      notificationLevel:notificationConfigVersion>=1&&NOTICE_LEVELS.includes(value.notificationLevel)?value.notificationLevel:'all',
      notificationLeadTimes:[...new Set(leadTimes)].sort((a,b)=>b-a),
      notificationConfigVersion:1,
      view:APP_VIEWS.includes(value.view)?value.view:'today'
    };
  } catch { return {fabCollapsed:false,notificationLevel:'all',notificationLeadTimes:[...NOTIFICATION_LEAD_OPTIONS],notificationConfigVersion:1,view:'today'}; }
}
function storeUiState(next={}) {
  uiState={...uiState,...next};
  localStorage.setItem(UI_STORAGE_KEY,JSON.stringify(uiState));
}

function loadTeamSession() {
  try {
    const value=JSON.parse(localStorage.getItem(TEAM_STORAGE_KEY))||{};
    const accountId=String(value.accountId||'');
    // v56 could save a discovered membership as the active group without an
    // explicit user choice. Legacy sessions have no accountId, so migrate them
    // to personal mode once instead of restoring an unwanted shared shift.
    return {shiftId:state.settings.workMode==='team'&&accountId?String(value.shiftId||''):'',accountId,title:String(value.title||''),role:String(value.role||''),displayName:String(value.displayName||''),remoteVersion:String(value.remoteVersion||''),lastLocalAt:Number(value.lastLocalAt)||0,lastSyncedAt:Number(value.lastSyncedAt)||0,members:Array.isArray(value.members)?value.members:[],pendingReleases:Array.isArray(value.pendingReleases)?value.pendingReleases:[],invite:null,loading:false,error:'',liveStatus:'connecting'};
  } catch { return {shiftId:'',accountId:'',title:'',role:'',displayName:'',remoteVersion:'',lastLocalAt:0,lastSyncedAt:0,members:[],pendingReleases:[],invite:null,loading:false,error:'',liveStatus:'off'}; }
}
function storeTeamSession(next={}) {
  if(next.shiftId!==undefined && next.shiftId!==team.shiftId)forgetTeamPush();
  team={...team,...next};
  const persisted={shiftId:team.shiftId,accountId:team.accountId,title:team.title,role:team.role,displayName:team.displayName,remoteVersion:team.remoteVersion,lastLocalAt:team.lastLocalAt,lastSyncedAt:team.lastSyncedAt,members:team.members,pendingReleases:team.pendingReleases};
  if(team.shiftId) localStorage.setItem(TEAM_STORAGE_KEY,JSON.stringify(persisted)); else localStorage.removeItem(TEAM_STORAGE_KEY);
}
function activeTeamShift() {
  const accountId=cloud.session?.user?.id;
  return Boolean(team.shiftId&&accountId&&team.accountId===accountId);
}
function sameTeamSelection(shiftId,accountId) {
  return activeTeamShift()&&team.shiftId===shiftId&&cloud.session?.user?.id===accountId;
}
function teamRole() { return activeTeamShift()?team.role:''; }
function canManageTeam() { return teamRole()==='owner'; }
function teamOwnerId() { return team.members.find(member=>member.role==='owner')?.user_id || ''; }
function canOperateTeam() { return !activeTeamShift()||['owner','orderly'].includes(teamRole()); }
function canEditTeam() { return !activeTeamShift()||['owner','orderly','nurse'].includes(teamRole()); }
function currentActor() {
  const userId=cloud.session?.user?.id||'';
  const member=team.members.find(item=>item.user_id===userId);
  const metadata=cloud.session?.user?.user_metadata||{};
  return {id:userId,name:safeDisplayName(member?.display_name||team.displayName||metadata.display_name||metadata.full_name||metadata.name)||'Сотрудник',role:member?.role||team.role||''};
}
function memberById(id) { return team.members.find(item=>item.user_id===id)||null; }
function safeDisplayName(value='') { const name=String(value||'').trim(); return name&&!name.includes('@')?name:''; }
function actorName(id,fallback='') { return safeDisplayName(memberById(id)?.display_name)||safeDisplayName(fallback)||''; }
function roleLabel(role) { return ({owner:'Владелец смены',orderly:'Санитар',nurse:'Медсестра',viewer:'Только просмотр'})[role]||'Участник'; }
function queueTeamRelease(patientId) {
  if(!activeTeamShift()||!patientId)return;
  storeTeamSession({pendingReleases:[...new Set([...(team.pendingReleases||[]),patientId])]});
}
async function flushTeamReleases() {
  if(!activeTeamShift()||!navigator.onLine||!team.pendingReleases?.length)return;
  const shiftId=team.shiftId, accountId=cloud.session.user.id;
  const remaining=[];
  for(const patientId of team.pendingReleases) {
    if(!sameTeamSelection(shiftId,accountId))return;
    try { await teamRpc('medflow_release_patient',{target_shift:shiftId,target_patient:patientId}); }
    catch { remaining.push(patientId); }
  }
  if(sameTeamSelection(shiftId,accountId))storeTeamSession({pendingReleases:remaining});
}

function notificationOptions(message, tag='team-update') {
  return {
    body:message,
    tag:`medflow-${team.shiftId||'shift'}-${tag}`,
    renotify:true,
    silent:false,
    icon:'./icon.svg',
    data:{url:location.href}
  };
}
async function showSystemNotification(message, tag='team-update') {
  if(notificationPermission()!=='granted')return false;
  try {
    if(navigator.serviceWorker?.ready) {
      const registration=await navigator.serviceWorker.ready;
      await registration.showNotification('MedFlow',notificationOptions(message,tag));
      return true;
    }
    new Notification('MedFlow',notificationOptions(message,tag));
    return true;
  } catch { return false; }
}
function loadNotificationLog() {
  try {
    const value=JSON.parse(localStorage.getItem(NOTIFICATION_LOG_KEY))||{};
    const cutoff=Date.now()-36*60*60*1000;
    return Object.fromEntries(Object.entries(value).filter(([,at])=>Number(at)>=cutoff));
  } catch { return {}; }
}
function storeNotificationLog() {
  const cutoff=Date.now()-36*60*60*1000;
  notificationLog=Object.fromEntries(Object.entries(notificationLog).filter(([,at])=>Number(at)>=cutoff));
  localStorage.setItem(NOTIFICATION_LOG_KEY,JSON.stringify(notificationLog));
}
function notificationDayKey(now=Date.now()) {
  const date=new Date(now);
  return `${date.getFullYear()}-${date.getMonth()+1}-${date.getDate()}`;
}
function reminderKey(patient,step,lead,now=Date.now()) {
  return `${team.shiftId||'solo'}:${notificationDayKey(now)}:${patient.id}:${step.id}:${step.time}:${lead}`;
}
function timedNotificationCandidates(source=state,now=Date.now(),includeIncoming=activeTeamShift()) {
  const selected=uiState.notificationLeadTimes||[];
  if(!selected.length)return [];
  const patients=[...(source.patients||[]),...(includeIncoming?(source.incoming||[]).filter(item=>item.inboxStatus==='pending'):[])];
  const candidates=[];
  for(const patient of patients) for(const step of patient.steps||[]) {
    if(isTerminalStep(step)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(step.time||'')))continue;
    const [hours,minutes]=step.time.split(':').map(Number);
    const target=new Date(now);target.setHours(hours,minutes,0,0);
    const remainingMs=target.getTime()-now;
    if(remainingMs < -60000)continue;
    const remaining=Math.max(0,Math.ceil(remainingMs/60000));
    const eligible=selected.filter(lead=>remaining<=lead&&!notificationLog[reminderKey(patient,step,lead,now)]);
    if(!eligible.length)continue;
    const lead=Math.min(...eligible);
    candidates.push({patient,step,lead,remaining,at:target.getTime()});
  }
  return candidates.sort((a,b)=>a.at-b.at);
}
function markReminderThresholds(candidate,now=Date.now()) {
  for(const lead of uiState.notificationLeadTimes||[]) {
    if(lead>=candidate.lead)notificationLog[reminderKey(candidate.patient,candidate.step,lead,now)]=now;
  }
  storeNotificationLog();
}
function timedReminderMessage(candidate) {
  const title=String(candidate.step.title||typeLabel(candidate.step.type)||'Поручение');
  return candidate.remaining<=0?`Сейчас: ${title}`:`Через ${candidate.remaining} мин: ${title}`;
}
function markAddedTimedReminders(localState,remoteState,now=Date.now()) {
  const localIds=new Set((localState?.incoming||[]).filter(item=>item.inboxStatus==='pending').map(item=>item.id));
  const added=(remoteState?.incoming||[]).filter(item=>item.inboxStatus==='pending'&&!localIds.has(item.id));
  for(const patient of added) {
    const step=currentStep(patient);
    if(!step||!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(step.time||'')))continue;
    const [hours,minutes]=step.time.split(':').map(Number);
    const target=new Date(now);target.setHours(hours,minutes,0,0);
    const remaining=Math.max(0,Math.ceil((target.getTime()-now)/60000));
    const eligible=(uiState.notificationLeadTimes||[]).filter(lead=>remaining<=lead);
    if(eligible.length)markReminderThresholds({patient,step,lead:Math.min(...eligible)},now);
  }
}
async function checkTimedReminders(now=Date.now()) {
  if(notificationCheckBusy||uiState.notificationLevel==='off'||notificationPermission()!=='granted')return [];
  notificationCheckBusy=true;
  const sent=[];
  try {
    for(const candidate of timedNotificationCandidates(state,now)) {
      if(!acceptsNotice(uiState.notificationLevel,candidate.patient,candidate.step))continue;
      const message=timedReminderMessage(candidate);
      markReminderThresholds(candidate,now);
      showTeamNotice(message,true,'today',false);
      await showSystemNotification(message,`time-${candidate.step.id}-${candidate.lead}`);
      sent.push(message);
    }
  } finally { notificationCheckBusy=false; }
  return sent;
}
function teamChangeSummary(localState,remoteState) {
  const localIncoming=new Set((localState?.incoming||[]).filter(item=>item.inboxStatus==='pending').map(item=>item.id));
  const added=(remoteState?.incoming||[]).filter(item=>item.inboxStatus==='pending'&&!localIncoming.has(item.id));
  if(added.some(item=>item.priority==='urgent'||currentStep(item)?.urgent)) return {message:'Срочное поручение — открой «Новое»',important:true,target:'inbox'};
  const timed=added.filter(item=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(currentStep(item)?.time||'')));
  if(timed.length) return {message:timed.length===1?`Поручение ко времени ${currentStep(timed[0]).time} — проверь «Новое»`:`Поручений ко времени: ${timed.length} — проверь «Новое»`,important:true,target:'inbox'};
  if(added.length) return {message:added.length===1?'Новое поручение в разделе «Новое»':`Новых поручений: ${added.length}`,important:false,target:'inbox'};
  const ownId=cloud.session?.user?.id||'';
  const localPatients=new Map((localState?.patients||[]).map(item=>[item.id,item]));
  const assigned=(remoteState?.patients||[]).filter(item=>item.assignedTo===ownId&&localPatients.get(item.id)?.assignedTo!==ownId);
  if(assigned.length) return {message:'Вам передан пациент',important:true,target:'today'};
  return null;
}
function announceIncoming(previous, remote) {
  const known=new Set((previous.incoming||[]).filter(p=>p.inboxStatus==='pending').map(p=>p.id));
  for(const item of remote.incoming||[]) {
    if(item.inboxStatus!=='pending'||known.has(item.id)||item.createdBy===cloud.session?.user?.id)continue;
    const key=JSON.stringify([team.shiftId,cloud.session?.user?.id,item.id,item.inboxRestoredAt||item.inboxCreatedAt||0]);
    if(notificationLog[key])continue;
    notificationLog[key]=Date.now();
    storeNotificationLog();
    const notice=teamChangeSummary({incoming:[]},{incoming:[item]});
    if(!acceptsNotice(uiState.notificationLevel,item))continue;
    const operation=acceptsNotice('operation',item);
    showTeamNotice(operation?'Операция · '+notice.message:notice.message,notice.important||operation,'inbox',true,key);
  }
}
function showTeamNotice(message='Общая смена обновлена', important=false, target='', allowSystem=true, eventKey='') {
  const noticeKey=eventKey||`${message}|${important?'1':'0'}|${target}`;
  if(noticeKey===lastTeamNoticeKey&&Date.now()-lastTeamNoticeAt<15000)return;
  lastTeamNoticeKey=noticeKey;
  lastTeamNoticeAt=Date.now();
  teamNotice=message;
  teamNoticeImportant=important;
  teamNoticeTarget=target;
  if(teamNoticeTimer) clearTimeout(teamNoticeTimer);
  teamNoticeTimer=setTimeout(()=>{
    teamNotice=null;teamNoticeImportant=false;teamNoticeTarget='';teamNoticeTimer=null;
    const status=document.getElementById('live-incoming');
    if(status)status.hidden=true;
    requestBackgroundRender(true);
  },5000);
  const level=uiState.notificationLevel;
  if(allowSystem&&document.hidden&&level!=='off'&&!(target==='inbox'&&pushConfigured())&&(level==='all'||important)) showSystemNotification(message,eventKey||'team-update');
}
function activeEditor() {
  const element=document.activeElement;
  return Boolean(element&&typeof element.matches==='function'&&element.matches('input, textarea, select, [contenteditable="true"]'));
}
function requestBackgroundRender(preservePosition=true) {
  if(modal||activeEditor()) { pendingBackgroundRender=true; return false; }
  pendingBackgroundRender=false;
  render(preservePosition);
  return true;
}
function queueSharedShiftPull(delay=120) {
  teamPendingRemote=true;
  if(teamRemoteSyncTimer)clearTimeout(teamRemoteSyncTimer);
  teamRemoteSyncTimer=setTimeout(async()=>{
    teamRemoteSyncTimer=null;
    if(!activeTeamShift()||!navigator.onLine)return;
    if(cloud.syncing||teamHydrating||hasOpenWorkForm()||activeEditor()) { queueSharedShiftPull(600); return; }
    await syncSharedShift();
  },delay);
}
function notificationPermission() {
  return 'Notification' in globalThis ? Notification.permission : 'unsupported';
}
function disconnectTeamRealtime() {
  onlineMembers.clear();
  if(teamLiveHeartbeat) clearInterval(teamLiveHeartbeat);
  if(teamLiveReconnect) clearTimeout(teamLiveReconnect);
  teamLiveHeartbeat=null;teamLiveReconnect=null;
  if(teamLiveSocket) { try { teamLiveSocket.onclose=null;teamLiveSocket.close(); } catch {} }
  teamLiveSocket=null;
  team.liveStatus='off';
}
function stripTeamOnlyState(target) {
  if(!target||typeof target!=='object')return target;
  target.incoming=[];
  for(const patient of target.patients||[]) {
    patient.assignedTo='';
    patient.assignedToName='';
  }
  target.settings ||= {};
  target.settings.workMode='solo';
  return target;
}
function clearTeamRuntimeState() {
  stripTeamOnlyState(state);
  if(view==='inbox')view='today';
  if(teamNoticeTimer)clearTimeout(teamNoticeTimer);
  if(teamRemoteSyncTimer)clearTimeout(teamRemoteSyncTimer);
  teamNoticeTimer=null;teamRemoteSyncTimer=null;
  teamNotice=null;teamNoticeImportant=false;teamNoticeTarget='';
  teamPendingRemote=false;teamIgnoreRealtimeUntil=0;
  lastTeamNoticeKey='';lastTeamNoticeAt=0;
  return state;
}
function exitTeamModeLocal() {
  storeTeamSession({shiftId:'',accountId:'',title:'',role:'',displayName:'',remoteVersion:'',lastLocalAt:0,lastSyncedAt:0,members:[],pendingReleases:[],invite:null});
  disconnectTeamRealtime();
  return clearTeamRuntimeState();
}
function connectTeamRealtime() {
  if(!('WebSocket' in globalThis)||!activeTeamShift()||!navigator.onLine||teamLiveSocket?.readyState===WebSocket.OPEN||teamLiveSocket?.readyState===WebSocket.CONNECTING)return;
  disconnectTeamRealtime();
  const topic=`realtime:public:medflow_shifts:id=eq.${team.shiftId}`;
  const socket=new WebSocket(`${SUPABASE_URL.replace('https://','wss://')}/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE_PUBLISHABLE_KEY)}&vsn=1.0.0`);
  teamLiveSocket=socket;
  let ref=1;
  let joined=false;
  const track=()=>send('presence',{type:'presence',event:'track',payload:{syncedAt:team.lastSyncedAt||0}});
  const send=(event,payload={},sendTopic=topic)=>{if(socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify({topic:sendTopic,event,payload,ref:String(ref++)}));};
  socket.onopen=()=>{
    team.liveStatus='connecting';
    send('phx_join',{config:{broadcast:{self:false},presence:{enabled:true,key:cloud.session?.user?.id||''},postgres_changes:[{event:'UPDATE',schema:'public',table:'medflow_shifts',filter:`id=eq.${team.shiftId}`}]},access_token:cloud.session?.access_token||''});
    teamLiveHeartbeat=setInterval(()=>{send('heartbeat',{},'phoenix');if(joined)track();},25000);
    if(view==='settings')requestBackgroundRender(true);
  };
  socket.onmessage=async event=>{
    if(socket!==teamLiveSocket||!activeTeamShift())return;
    let message;try{message=JSON.parse(event.data);}catch{return;}
    if(['presence_state','presence_diff'].includes(message.event)){
      const full=message.event==='presence_state';
      if(full)onlineMembers.clear();
      const payload=message.payload||{};
      for(const key of Object.keys(payload.leaves||{}))onlineMembers.delete(key);
      for(const [key,value] of Object.entries(full?payload:payload.joins||{})){
        const latest=Math.max(0,...(value.metas||[]).map(meta=>Number(meta.syncedAt)||0));
        onlineMembers.set(key,{syncedAt:latest});
      }
      return;
    }
    if(message?.event==='phx_reply'&&message?.payload?.status==='ok') {
      if(!joined && String(message.ref)==='1'){joined=true;track();}
      team.liveStatus='live';
      if(view==='settings')requestBackgroundRender(true);
      return;
    }
    if(message?.event==='phx_reply'&&message?.payload?.status==='error') {
      team.liveStatus='reconnecting';
      cloud.message='Realtime недоступен — используем безопасное фоновое обновление';
      try{socket.close();}catch{}
      return;
    }
    if(message?.event==='system'&&message?.payload?.status==='error') {
      team.liveStatus='reconnecting';
      cloud.message='Realtime не подключён — обновляем смену каждые 3 секунды';
      return;
    }
    if(!['postgres_changes','UPDATE'].includes(message?.event))return;
    const record=message?.payload?.data?.record||message?.payload?.record;
    if(record?.id&&record.id!==team.shiftId)return;
    if(socket===teamLiveSocket&&activeTeamShift()&&record?.id===team.shiftId&&team.remoteVersion&&Array.isArray(record.payload?.incoming)&&(modal||activeEditor())) {
      announceIncoming(state,record.payload);
      const count=record.payload.incoming.filter(item=>item.inboxStatus==='pending').length;
      const tab=document.querySelector('.nav-btn[data-view="inbox"]');
      if(tab) {
        let badge=tab.querySelector('.nav-count');
        if(count&&!badge){badge=document.createElement('i');badge.className='nav-count';tab.append(badge);}
        if(badge){if(count)badge.textContent=String(count);else badge.remove();}
      }
      if(teamNoticeTarget==='inbox') {
        const status=document.getElementById('live-incoming');
        if(status){status.textContent=teamNotice;status.hidden=false;}
      }
    }
    if(Date.now()<teamIgnoreRealtimeUntil)return;
    queueSharedShiftPull();
  };
  socket.onclose=()=>{
    if(teamLiveHeartbeat)clearInterval(teamLiveHeartbeat);teamLiveHeartbeat=null;teamLiveSocket=null;
    team.liveStatus=navigator.onLine?'reconnecting':'off';
    if(view==='settings')requestBackgroundRender(true);
    if(activeTeamShift()&&navigator.onLine)teamLiveReconnect=setTimeout(connectTeamRealtime,TEAM_LIVE_RECONNECT);
  };
  socket.onerror=()=>{try{socket.close();}catch{}};
}

function load() {
  try { return normalizeState(JSON.parse(localStorage.getItem(STORAGE_KEY)) || clone(seed)); }
  catch { return normalizeState(clone(seed)); }
}
function save() {
  if(!activeTeamShift())stripTeamOnlyState(state);
  state.settings.workMode=activeTeamShift()?'team':'solo';
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  localUpdatedAt = Date.now();
  localStorage.setItem(SYNC_META_KEY, String(localUpdatedAt));
  scheduleCloudSync();
}
function loadSyncMeta() {
  try {
    const value=JSON.parse(localStorage.getItem(SYNC_STATE_KEY))||{};
    return { lastRemoteVersion:Number(value.lastRemoteVersion)||0, lastLocalAt:Number(value.lastLocalAt)||0, lastSyncAt:Number(value.lastSyncAt)||0 };
  } catch { return {lastRemoteVersion:0,lastLocalAt:0,lastSyncAt:0}; }
}
function storeSyncMeta(next={}) {
  syncMeta={...syncMeta,...next};
  localStorage.setItem(SYNC_STATE_KEY,JSON.stringify(syncMeta));
  cloud.lastSyncedAt=syncMeta.lastSyncAt||0;
}
function clearCloudRetry() {
  if(retryTimer) clearTimeout(retryTimer);
  retryTimer=null; retryAttempt=0;
}
function scheduleCloudRetry() {
  if(retryTimer || !cloud.session?.user?.id || !navigator.onLine) return;
  const delay=RETRY_DELAYS[Math.min(retryAttempt,RETRY_DELAYS.length-1)];
  retryAttempt+=1;
  cloud.message=`Повторная попытка через ${Math.round(delay/1000)} сек.`;
  retryTimer=setTimeout(()=>{ retryTimer=null; syncCloudState(); },delay);
}
function loadCloudSession() {
  try { return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY)) || null; }
  catch { return null; }
}
function storeCloudSession(session) {
  if(cloud.session?.user?.id!==session?.user?.id)forgetTeamPush();
  cloud.session = session || null;
  if (session) localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  else localStorage.removeItem(AUTH_STORAGE_KEY);
}
function pushConfigured(){return activeTeamShift()&&localStorage.getItem('medflow-push-scope')===JSON.stringify([team.accountId,team.shiftId]);}
function forgetTeamPush(){
  if(!localStorage.getItem('medflow-push-scope'))return;
  localStorage.removeItem('medflow-push-scope');
  navigator.serviceWorker?.getRegistration()?.then(r=>r?.pushManager?.getSubscription()).then(sub=>sub?.unsubscribe()).catch(()=>{});
}
async function registerTeamPush(){
  if(!activeTeamShift()||!(await ensureCloudSession()))throw Error('Нужен вход в общую смену');
  if(!navigator.serviceWorker||!('PushManager' in globalThis)||notificationPermission()!=='granted')throw Error('Разреши уведомления в поддерживаемом браузере');
  const {shiftId,accountId}=team;
  const call=body=>cloudRequest('/functions/v1/medflow-push',{method:'POST',body:JSON.stringify(body)});
  const reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  if(!sub){
    const {key}=await call({action:'key'});
    const bytes=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
    sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
  }
  if(!sameTeamSelection(shiftId,accountId))throw Error('Смена изменилась');
  await call({shift:shiftId,level:uiState.notificationLevel,subscription:sub.toJSON()});
  if(sameTeamSelection(shiftId,accountId))localStorage.setItem('medflow-push-scope',JSON.stringify([accountId,shiftId]));
}
function sessionEmail() { return cloud.session?.user?.email || ''; }
function cloudHeaders(auth=true) {
  const headers = { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' };
  if (auth && cloud.session?.access_token) headers.Authorization = `Bearer ${cloud.session.access_token}`;
  return headers;
}
async function cloudRequest(path, options={}, auth=true) {
  const response = await fetch(`${SUPABASE_URL}${path}`, { signal:globalThis.AbortSignal?.timeout?.(15000), ...options, headers: { ...cloudHeaders(auth), ...(options.headers || {}) } });
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!response.ok) throw Object.assign(new Error(body?.msg || body?.message || body?.error_description || body?.error || `Ошибка ${response.status}`), {status:response.status,code:body?.error_code||body?.code});
  return body;
}
async function refreshCloudSession() {
  const token = cloud.session?.refresh_token;
  if (!token || !navigator.onLine) return false;
  try {
    const session = await cloudRequest('/auth/v1/token?grant_type=refresh_token', { method:'POST', body:JSON.stringify({refresh_token:token}) }, false);
    if(cloud.session?.refresh_token!==token)return false;
    storeCloudSession(session);
    return true;
  } catch(error) {
    if(cloud.session?.refresh_token!==token)return false;
    if(!['refresh_token_not_found','refresh_token_already_used','session_not_found'].includes(error.code)){
      cloud.status=navigator.onLine?'pending':'offline';
      cloud.message='Не удалось обновить вход. Повторим при восстановлении связи';
      scheduleCloudRetry();
      return false;
    }
    storeCloudSession(null);
    cloud.status = 'local';
    cloud.message = 'Нужно войти снова';
    return false;
  }
}
async function ensureCloudSession() {
  if (!cloud.session?.access_token) return false;
  const expiresAt = Number(cloud.session.expires_at || 0) * 1000;
  if (expiresAt && expiresAt < Date.now() + 60000) {
    if(!sessionRefresh)sessionRefresh=refreshCloudSession().finally(()=>{sessionRefresh=null;});
    return sessionRefresh;
  }
  return true;
}
async function teamRpc(name,args={}) {
  return cloudRequest(`/rest/v1/rpc/${name}`,{method:'POST',body:JSON.stringify(args)});
}
async function fetchTeamMembers() {
  if(!activeTeamShift()) return [];
  const shiftId=team.shiftId, accountId=cloud.session.user.id;
  const rows=await cloudRequest(`/rest/v1/medflow_shift_members?select=user_id,display_name,role,joined_at,last_seen_at&shift_id=eq.${encodeURIComponent(shiftId)}&order=joined_at.asc`);
  if(!sameTeamSelection(shiftId,accountId))return [];
  const own=rows?.find(item=>item.user_id===accountId);
  if(!own) throw new Error('Участие в общей смене не найдено');
  storeTeamSession({accountId,members:rows,role:own.role,displayName:own.display_name||team.displayName});
  connectTeamRealtime();
  return rows;
}
async function restoreSelectedTeamShift() {
  // A server-side membership is not permission to change the local work mode.
  // Never look for another shift when the user is working personally.
  if(!activeTeamShift()) return false;
  await fetchTeamMembers();
  return activeTeamShift();
}
async function createTeamShift(title,displayName) {
  const shiftId=await teamRpc('medflow_create_shift',{shift_title:title,member_name:displayName,initial_payload:state});
  if(syncTimer)clearTimeout(syncTimer);syncTimer=null;
  teamHydrating=true;
  storeTeamSession({shiftId:String(shiftId||'').replaceAll('"',''),accountId:cloud.session.user.id,title:title||'Рабочая смена',role:'owner',displayName,remoteVersion:'',lastLocalAt:localUpdatedAt,members:[],pendingReleases:[],invite:null});
  state.settings.workMode='team'; localStorage.setItem(STORAGE_KEY,JSON.stringify(state));
  try { await fetchTeamMembers(); await syncSharedShift({preferRemote:true,initial:true}); }
  finally { teamHydrating=false; }
}
async function joinTeamShift(code,displayName) {
  const shiftId=await teamRpc('medflow_join_shift',{invite_code:code,member_name:displayName});
  if(syncTimer)clearTimeout(syncTimer);syncTimer=null;
  teamHydrating=true;
  storeTeamSession({shiftId:String(shiftId||'').replaceAll('"',''),accountId:cloud.session.user.id,title:'',role:'',displayName,remoteVersion:'',lastLocalAt:0,members:[],pendingReleases:[],invite:null});
  state.settings.workMode='team'; localStorage.setItem(STORAGE_KEY,JSON.stringify(state));
  try { await fetchTeamMembers(); await syncSharedShift({preferRemote:true,initial:true}); }
  finally { teamHydrating=false; }
}
async function createTeamInvite(role) {
  const code=await teamRpc('medflow_create_shift_invite',{target_shift:team.shiftId,member_role:role});
  team.invite={code:String(code||'').replaceAll('"',''),role};
  return team.invite;
}
async function leaveTeamShift() {
  if(!activeTeamShift()) return;
  if(teamRole()==='owner') await cloudRequest(`/rest/v1/medflow_shifts?id=eq.${encodeURIComponent(team.shiftId)}`,{method:'DELETE'});
  else await cloudRequest(`/rest/v1/medflow_shift_members?shift_id=eq.${encodeURIComponent(team.shiftId)}&user_id=eq.${encodeURIComponent(cloud.session.user.id)}`,{method:'DELETE'});
  exitTeamModeLocal();
  save();
}
async function pushSharedShift(expectedVersion=team.remoteVersion) {
  if(!activeTeamShift()||!navigator.onLine||!canEditTeam()||teamHydrating||!team.remoteVersion) return false;
  const shiftId=team.shiftId, accountId=cloud.session.user.id;
  teamIgnoreRealtimeUntil=Date.now()+1800;
  const result=await teamRpc('medflow_update_shift',{target_shift:shiftId,expected_updated_at:expectedVersion||null,next_payload:state});
  if(!sameTeamSelection(shiftId,accountId))return false;
  if(!result?.ok) return result||{ok:false};
  const syncedAt=Date.now();
  storeTeamSession({remoteVersion:result.updated_at||expectedVersion,lastLocalAt:localUpdatedAt,lastSyncedAt:syncedAt,title:result.title||team.title});
  cloud.lastSyncedAt=syncedAt; cloud.status='synced'; cloud.message='Общая смена сохранена'; clearCloudRetry();
  return result;
}
async function syncSharedShift({preferRemote=false,initial=false}={}) {
  if((cloud.syncing&&!initial)||!activeTeamShift()||(teamHydrating&&!initial)) return false;
  if(!navigator.onLine){cloud.status='offline';cloud.message='Общая смена сохранена на устройстве';return;}
  if(deferSyncForOpenForm()) return;
  const shiftId=team.shiftId, accountId=cloud.session.user.id;
  cloud.syncing=true; cloud.status='syncing';
  syncChecks++;
  try {
    const ready=await ensureCloudSession(); if(!ready||!sameTeamSelection(shiftId,accountId))return;
    await flushTeamReleases();
    if(!sameTeamSelection(shiftId,accountId))return;
    const rows=await cloudRequest(`/rest/v1/medflow_shifts?select=id,title,payload,updated_at,closed_at&id=eq.${encodeURIComponent(shiftId)}&limit=1`);
    if(!sameTeamSelection(shiftId,accountId))return;
    const remote=rows?.[0];
    if(!remote||remote.closed_at) {
      exitTeamModeLocal();
      save();
      cloud.status='synced';cloud.message='Общая смена закрыта. Продолжаем в личной смене';
      return false;
    }
    const remoteChanged=Boolean(team.remoteVersion&&remote.updated_at!==team.remoteVersion);
    const localBeforeSync=state;
    const changeSummary=remoteChanged?teamChangeSummary(localBeforeSync,remote.payload):null;
    const localDirty=localUpdatedAt>(team.lastLocalAt||0);
    if(preferRemote||!team.remoteVersion||(!localDirty&&remoteChanged)) {
      state=normalizeState(clone(remote.payload)); state.settings.workMode='team';
      localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); localUpdatedAt=Date.now(); localStorage.setItem(SYNC_META_KEY,String(localUpdatedAt));
      const syncedAt=Date.now();
      storeTeamSession({remoteVersion:remote.updated_at,lastLocalAt:localUpdatedAt,lastSyncedAt:syncedAt,title:remote.title||team.title});
      cloud.lastSyncedAt=syncedAt; cloud.status='synced'; cloud.message='Общая смена обновлена';
    } else if(localDirty) {
      let expected=remote.updated_at;
      if(remoteChanged||!team.remoteVersion) {
        const concurrent=concurrentPatientChanges(state,remote.payload,team.lastLocalAt||0);
        state=mergeStates(state,remote.payload,{ownerId:teamOwnerId()});
        if(concurrent.length) showTeamNotice(`Одновременные изменения объединены: ${concurrent.length} карточк${concurrent.length===1?'а':'и'}. Проверь детали`);
      }
      for(let attempt=0;attempt<3;attempt+=1) {
        const result=await pushSharedShift(expected);
        if(!sameTeamSelection(shiftId,accountId))return;
        if(result?.ok) break;
        if(!result?.payload) throw new Error('Не удалось объединить общую смену');
        state=mergeStates(state,result.payload,{ownerId:teamOwnerId()}); expected=result.updated_at;
        localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); localUpdatedAt=Date.now(); localStorage.setItem(SYNC_META_KEY,String(localUpdatedAt));
        if(attempt===2) throw new Error('Смена быстро меняется на другом устройстве. Повторим автоматически');
      }
    } else {
      const syncedAt=Date.now();
      storeTeamSession({remoteVersion:remote.updated_at,lastLocalAt:localUpdatedAt,lastSyncedAt:syncedAt,title:remote.title||team.title});
      cloud.lastSyncedAt=syncedAt;cloud.status='synced';cloud.message='';
    }
    if(changeSummary) {
      markAddedTimedReminders(localBeforeSync,remote.payload);
      if(changeSummary.target==='inbox')announceIncoming(localBeforeSync,remote.payload);
      else if(['all','important'].includes(uiState.notificationLevel))showTeamNotice(changeSummary.message,changeSummary.important,changeSummary.target);
    }
    teamPendingRemote=false;
    await fetchTeamMembers(); clearCloudRetry();
    return true;
  } catch(error) { syncFailures++;cloud.status='error';cloud.message=error.message||'Не удалось синхронизировать общую смену';scheduleCloudRetry(); }
  finally {if(initial)teamHydrating=false;appHydrating=false;cloud.syncing=false;requestBackgroundRender(true);}
  return false;
}
async function pushCloudState() {
  if(activeTeamShift()) return pushSharedShift();
  if (!cloud.session?.user?.id || !navigator.onLine) return false;
  const ready = await ensureCloudSession();
  if (!ready) return false;
  const at = localUpdatedAt || Date.now();
  const payload=stripTeamOnlyState(normalizeState(clone(state)));
  const rows=await cloudRequest('/rest/v1/medflow_states?on_conflict=user_id&select=client_updated_at,updated_at', {
    method:'POST',
    headers:{ Prefer:'resolution=merge-duplicates,return=representation' },
    body:JSON.stringify({ user_id:cloud.session.user.id, payload, client_updated_at:new Date(at).toISOString() })
  });
  const row=Array.isArray(rows)?rows[0]:rows;
  const remoteVersion=row?.updated_at?new Date(row.updated_at).getTime():Date.now();
  const syncedAt=Date.now();
  storeSyncMeta({lastRemoteVersion:remoteVersion,lastLocalAt:at,lastSyncAt:syncedAt});
  clearCloudRetry();
  cloud.status = 'synced';
  cloud.message = '';
  return true;
}
function applyRemoteState(remote, message='Данные загружены из облака') {
  state=stripTeamOnlyState(normalizeState(clone(remote.payload)));
  localStorage.setItem(STORAGE_KEY,JSON.stringify(state));
  localUpdatedAt=new Date(remote.client_updated_at||remote.updated_at).getTime()||Date.now();
  localStorage.setItem(SYNC_META_KEY,String(localUpdatedAt));
  const now=Date.now();
  storeSyncMeta({lastRemoteVersion:new Date(remote.updated_at).getTime()||now,lastLocalAt:localUpdatedAt,lastSyncAt:now});
  clearCloudRetry();
  cloud.status='synced'; cloud.message=message;
}
function hasOpenWorkForm() {
  return Boolean(modal && !['sync-conflict','password-update','import-backup-confirm','confirm-delete','confirm-new-shift','confirm-reset','confirm-transition','confirm-incoming'].includes(modal.type));
}
function deferSyncForOpenForm() {
  if (!hasOpenWorkForm()) return false;
  cloud.status='pending';
  cloud.message='Синхронизация продолжится после закрытия формы';
  return true;
}
async function syncCloudState({preferRemote=false}={}) {
  if(activeTeamShift()) return syncSharedShift({preferRemote});
  if (cloud.syncing || !cloud.session?.user?.id) return;
  if (!navigator.onLine) { cloud.status='offline'; cloud.message='Изменения сохранены на устройстве'; return; }
  if (deferSyncForOpenForm()) return;
  cloud.syncing = true;
  cloud.status = 'syncing';
  const syncAccountId=cloud.session.user.id;
  const personalContextValid=()=>cloud.session?.user?.id===syncAccountId&&!activeTeamShift();
  if (view === 'settings' || view === 'today') requestBackgroundRender(true);
  try {
    const ready = await ensureCloudSession();
    if (!ready||!personalContextValid()) return;
    if (deferSyncForOpenForm()) return;
    const rows = await cloudRequest(`/rest/v1/medflow_states?select=payload,client_updated_at,updated_at&user_id=eq.${encodeURIComponent(cloud.session.user.id)}&limit=1`);
    if(!personalContextValid())return;
    if (deferSyncForOpenForm()) return;
    const remote = rows?.[0];
    const remoteAt = remote ? new Date(remote.client_updated_at || remote.updated_at).getTime() : 0;
    const remoteVersion=remote?new Date(remote.updated_at).getTime():0;
    const localDirty=localUpdatedAt>(syncMeta.lastLocalAt||0);
    const hasBaseline=Boolean(syncMeta.lastRemoteVersion);
    const remoteChanged=Boolean(remote && hasBaseline && remoteVersion!==syncMeta.lastRemoteVersion);
    if(remote && localDirty && (remoteChanged || !hasBaseline) && !preferRemote) {
      cloud.status='conflict'; cloud.message='Есть изменения на другом устройстве';
      modal={type:'sync-conflict',localState:clone(state),remoteState:normalizeState(clone(remote.payload)),remoteVersion,remoteAt};
      render(true); return;
    }
    if(remote && (preferRemote || (!localDirty && remoteChanged) || (!hasBaseline && remoteAt>localUpdatedAt))) {
      applyRemoteState(remote); render(true);
    } else if(remote && !localDirty && !remoteChanged) {
      const now=Date.now(); storeSyncMeta({lastRemoteVersion:remoteVersion,lastLocalAt:localUpdatedAt,lastSyncAt:now}); clearCloudRetry(); cloud.status='synced'; cloud.message='';
    } else await pushCloudState();
  } catch (error) {
    cloud.status = 'error';
    cloud.message = error.message || 'Не удалось синхронизировать';
    scheduleCloudRetry();
  } finally {
    cloud.syncing = false;
    if (view === 'settings' || view === 'today') requestBackgroundRender(true);
  }
}
function scheduleCloudSync() {
  if (!cloud.session?.user?.id) return;
  clearTimeout(syncTimer);
  cloud.status = navigator.onLine ? 'pending' : 'offline';
  syncTimer = setTimeout(()=>syncCloudState(), 900);
}
async function signInCloud(email,password) {
  const session = await cloudRequest('/auth/v1/token?grant_type=password', { method:'POST', body:JSON.stringify({email,password}) }, false);
  storeCloudSession(session);
  cloud.message = 'Вход выполнен';
  await restoreSelectedTeamShift();
  await syncCloudState();
}
async function signUpCloud(email,password) {
  const result = await cloudRequest(`/auth/v1/signup?redirect_to=${encodeURIComponent(authRedirectUrl())}`, { method:'POST', body:JSON.stringify({email,password}) }, false);
  if (result?.access_token) {
    storeCloudSession(result);
    cloud.message = 'Аккаунт создан';
    await restoreSelectedTeamShift();
    await syncCloudState();
    return {confirmed:true,email};
  } else {
    cloud.message = 'Проверь почту и подтверди регистрацию, затем войди';
    return {confirmed:false,email};
  }
}
async function signOutCloud() {
  try {
    if (cloud.session?.access_token && navigator.onLine) await cloudRequest('/auth/v1/logout', {method:'POST'});
  } catch {}
  clearCloudRetry();
  disconnectTeamRealtime();
  storeCloudSession(null);
  cloud.status = navigator.onLine ? 'local' : 'offline';
  cloud.message = 'Облачная сессия завершена. Локальные данные сохранены';
}
function authErrorMessage(error) {
  const message=String(error?.message||'').toLowerCase();
  if(message.includes('invalid login credentials')) return 'Неверный email или пароль';
  if(message.includes('email not confirmed')) return 'Сначала подтверди email по ссылке из письма';
  if(message.includes('user already registered')) return 'Аккаунт с таким email уже существует — попробуй войти';
  if(message.includes('password should be')) return 'Пароль должен содержать минимум 8 символов';
  if(message.includes('rate limit')) return 'Слишком много попыток. Подожди немного и повтори';
  return error?.message||'Не удалось выполнить вход';
}
function stepTouchedAt(step={}) {
  return Math.max(0,...['startedAt','arrivedAt','readyAt','pickedUpAt','finishedAt'].map(key=>Number(step[key])||0));
}
function stepStateRank(value) {
  return ({waiting:0,active:1,in_progress:2,in_or:3,pickup:4,postponed:5,cancelled:5,done:6})[value] ?? 0;
}
function mergeStep(localStep,remoteStep) {
  if(!localStep) return clone(remoteStep);
  if(!remoteStep) return clone(localStep);
  const localTime=stepTouchedAt(localStep), remoteTime=stepTouchedAt(remoteStep);
  const preferred=remoteTime>localTime || (remoteTime===localTime && stepStateRank(remoteStep.state)>stepStateRank(localStep.state)) ? remoteStep : localStep;
  return {...clone(localStep),...clone(remoteStep),...clone(preferred),documents:{...(localStep.documents||{}),...(remoteStep.documents||{}),...(preferred.documents||{})}};
}
function mergePatient(localPatient,remotePatient,{ownerId=''}={}) {
  if(!localPatient) return clone(remotePatient);
  if(!remotePatient) return clone(localPatient);
  const localSteps=new Map((localPatient.steps||[]).map(step=>[step.id,step]));
  const remoteSteps=new Map((remotePatient.steps||[]).map(step=>[step.id,step]));
  const stepIds=[...new Set([...localSteps.keys(),...remoteSteps.keys()])];
  const events=[...(localPatient.events||[]),...(remotePatient.events||[])].filter((event,index,all)=>index===all.findIndex(item=>event.id&&item.id?item.id===event.id:item.at===event.at&&item.text===event.text)).sort((a,b)=>(a.at||0)-(b.at||0));
  const patientTime=patient=>Math.max(0,Number(patient.updatedAt)||0,Number(patient.inboxCreatedAt)||0,Number(patient.inboxResolvedAt)||0,...(patient.steps||[]).map(stepTouchedAt),...(patient.events||[]).map(event=>Number(event.at)||0));
  const localTime=patientTime(localPatient), remoteTime=patientTime(remotePatient);
  let preferred=remoteTime>localTime?remotePatient:localPatient;
  if(localTime===remoteTime&&ownerId) {
    if(remotePatient.updatedBy===ownerId&&localPatient.updatedBy!==ownerId) preferred=remotePatient;
    if(localPatient.updatedBy===ownerId&&remotePatient.updatedBy!==ownerId) preferred=localPatient;
  }
  return {...clone(localPatient),...clone(remotePatient),...clone(preferred),steps:stepIds.map(id=>mergeStep(localSteps.get(id),remoteSteps.get(id))),events};
}
function mergeStates(localState,remoteState,{ownerId=''}={}) {
  const local=normalizeState(clone(localState)), remote=normalizeState(clone(remoteState));
  const localPatients=new Map(local.patients.map(patient=>[patient.id,patient]));
  const remotePatients=new Map(remote.patients.map(patient=>[patient.id,patient]));
  const patientIds=[...new Set([...localPatients.keys(),...remotePatients.keys()])];
  const localIncoming=new Map(local.incoming.map(patient=>[patient.id,patient]));
  const remoteIncoming=new Map(remote.incoming.map(patient=>[patient.id,patient]));
  const incomingIds=[...new Set([...localIncoming.keys(),...remoteIncoming.keys()])];
  const archives=[...(remote.archive||[]),...(local.archive||[])].filter((shift,index,all)=>index===all.findIndex(item=>item.id===shift.id));
  const directions=[...(local.directions||[]),...(remote.directions||[])].filter((item,index,all)=>index===all.findIndex(entry=>entry.id===item.id));
  const departments=[...(local.departments||[]),...(remote.departments||[])].filter((item,index,all)=>index===all.findIndex(entry=>entry.id===item.id));
  const contacts=[...(local.contacts||[]),...(remote.contacts||[])].filter((item,index,all)=>index===all.findIndex(entry=>entry.id===item.id));
  return normalizeState({...remote,...local,patients:patientIds.map(id=>mergePatient(localPatients.get(id),remotePatients.get(id),{ownerId})),incoming:incomingIds.map(id=>mergePatient(localIncoming.get(id),remoteIncoming.get(id),{ownerId})),archive:archives,directions,departments,contacts});
}
function concurrentPatientChanges(localState,remoteState,baselineAt=0) {
  const remotePatients=new Map([...(remoteState?.patients||[]),...(remoteState?.incoming||[])].map(patient=>[patient.id,patient]));
  return [...(localState?.patients||[]),...(localState?.incoming||[])].filter(localPatient=>{
    const remotePatient=remotePatients.get(localPatient.id);
    if(!remotePatient)return false;
    const localAt=Number(localPatient.updatedAt)||0, remoteAt=Number(remotePatient.updatedAt)||0;
    return localAt>baselineAt&&remoteAt>baselineAt&&localPatient.updatedBy&&remotePatient.updatedBy&&localPatient.updatedBy!==remotePatient.updatedBy;
  }).map(patient=>patient.id);
}
function backupEnvelope() {
  return {format:'medflow-backup',version:1,exportedAt:new Date().toISOString(),state:clone(state)};
}
function exportBackup() {
  const blob=new Blob([JSON.stringify(backupEnvelope(),null,2)],{type:'application/json'});
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=`medflow-${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(link.href);
}
async function requestPasswordReset(email) {
  const redirectTo=authRedirectUrl();
  return cloudRequest(`/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`,{method:'POST',body:JSON.stringify({email,redirect_to:redirectTo})},false);
}
function authUserFromToken(accessToken) {
  try {
    const encoded=String(accessToken||'').split('.')[1];
    if(!encoded||typeof globalThis.atob!=='function')return null;
    const base64=encoded.replace(/-/g,'+').replace(/_/g,'/');
    const claims=JSON.parse(globalThis.atob(base64.padEnd(Math.ceil(base64.length/4)*4,'=')));
    return {id:claims.sub||'',email:claims.email||'',user_metadata:claims.user_metadata||{}};
  } catch { return null; }
}
async function handleAuthRedirect() {
  if(typeof location==='undefined' || !location.hash) return;
  const params=new URLSearchParams(location.hash.slice(1));
  if(params.get('error')) {
    const message=params.get('error_description')||'Ссылка недействительна или уже использована';
    if(typeof history!=='undefined') history.replaceState(null,'',`${location.pathname}${location.search}`);
    modal={type:'cloud-auth',authMode:'recover',error:message};
    render();
    return;
  }
  if(!params.get('access_token')) return;
  const accessToken=params.get('access_token'), refreshToken=params.get('refresh_token');
  const recovery=params.get('type')==='recovery';
  const session={access_token:accessToken,refresh_token:refreshToken,expires_at:Math.floor(Date.now()/1000)+Number(params.get('expires_in')||3600),user:authUserFromToken(accessToken)};
  storeCloudSession(session);
  if(recovery){modal={type:'password-update',error:''};render();}
  const user=await cloudRequest('/auth/v1/user',{headers:{Authorization:`Bearer ${accessToken}`}},false);
  storeCloudSession({...session,user});
  if(typeof history!=='undefined') history.replaceState(null,'',`${location.pathname}${location.search}`);
  if(!recovery) modal={type:'auth-confirmed',email:user?.email||''};
  render();
}
function esc(value='') { return String(value).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
function validTimestamp(value) { return Number.isFinite(value) && value > 0 ? value : null; }
function normalizeDocumentRecord(value) {
  if (!value || !DOCUMENT_STATUSES.includes(value.status)) return null;
  return { status:value.status, at:validTimestamp(value.at) };
}
function normalizeStep(step) {
  if (!step || typeof step !== 'object') return null;
  step.documents = step.documents && typeof step.documents === 'object' ? step.documents : {};
  const start = normalizeDocumentRecord(step.documents.start);
  const finish = normalizeDocumentRecord(step.documents.finish);
  step.documents = {};
  if (start) step.documents.start = start;
  if (finish) step.documents.finish = finish;
  if (isOperationStep(step) && validTimestamp(step.startedAt) && !validTimestamp(step.arrivedAt) && ['in_or','pickup','done'].includes(step.state)) {
    step.arrivedAt = step.startedAt;
    delete step.startedAt;
  }
  step.time = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(step.time||'')) ? String(step.time) : '';
  step.timeFlexible = Boolean(step.timeFlexible && !step.time);
  if(step.externalHelper&&typeof step.externalHelper==='object') {
    const helperRole=String(step.externalHelper.role||'orderly');
    step.externalHelper={
      departmentId:String(step.externalHelper.departmentId||''),
      name:String(step.externalHelper.name||''),
      role:['orderly','nurse','doctor','other'].includes(helperRole)?helperRole:'orderly',
      status:['working','delivered','done'].includes(step.externalHelper.status)?step.externalHelper.status:'working',
      at:validTimestamp(step.externalHelper.at)
    };
  } else delete step.externalHelper;
  return step;
}
function normalizePatient(patient) {
  if (!patient || typeof patient !== 'object') return null;
  patient.steps = Array.isArray(patient.steps) ? patient.steps.map(normalizeStep).filter(Boolean) : [];
  patient.events = Array.isArray(patient.events) ? patient.events : [];
  patient.departmentId = String(patient.departmentId || '');
  patient.doctorId = String(patient.doctorId || '');
  patient.doctorName = String(patient.doctorName || '');
  patient.createdBy = String(patient.createdBy || '');
  patient.createdByName = String(patient.createdByName || '');
  patient.acceptedBy = String(patient.acceptedBy || '');
  patient.acceptedByName = String(patient.acceptedByName || '');
  patient.assignedTo = String(patient.assignedTo || '');
  patient.assignedToName = String(patient.assignedToName || '');
  patient.updatedAt = validTimestamp(patient.updatedAt) || 0;
  patient.updatedBy = String(patient.updatedBy || '');
  patient.block = ['gxo','xo','op'].includes(patient.block) ? 'op' : patient.block === 'angio' ? 'angio' : '';
  const allowedFlags=new Set(CARE_FLAGS.map(item=>item.id));
  patient.careFlags=Array.isArray(patient.careFlags)?[...new Set(patient.careFlags.map(flag=>['hygiene_caution','assisted_contact'].includes(flag)?'patient_attention':flag).filter(flag=>allowedFlags.has(flag)))]:[];
  return patient;
}
function normalizeContact(contact) {
  if (!contact || typeof contact !== 'object') return null;
  const name=String(contact.name||'').trim();
  if(!name) return null;
  return {id:String(contact.id||uid()),name,role:CONTACT_ROLES.some(item=>item.id===contact.role)?contact.role:'other',departmentId:String(contact.departmentId||''),phone:String(contact.phone||'').trim(),note:String(contact.note||'').trim()};
}
function inferShiftStart(patients) {
  const timestamps = (Array.isArray(patients) ? patients : []).flatMap(patient => [
    ...(Array.isArray(patient?.events) ? patient.events.map(event => validTimestamp(event?.at)) : []),
    ...(Array.isArray(patient?.steps) ? patient.steps.flatMap(step => ['startedAt','arrivedAt','readyAt','pickedUpAt','finishedAt'].map(key => validTimestamp(step?.[key]))) : [])
  ]).filter(Boolean);
  return timestamps.length ? Math.min(...timestamps) : null;
}
function normalizeState(value) {
  const next = value && typeof value === 'object' ? value : clone(seed);
  const incomingVersion = Number(next.schemaVersion) || 1;
  next.schemaVersion = 11;
  next.patients = Array.isArray(next.patients) ? next.patients.map(normalizePatient).filter(Boolean) : [];
  next.incoming = Array.isArray(next.incoming) ? next.incoming.map(normalizePatient).filter(Boolean) : [];
  next.shiftStartedAt = validTimestamp(next.shiftStartedAt) || inferShiftStart(next.patients) || Date.now();
  next.archive = Array.isArray(next.archive) ? next.archive.filter(shift => shift && typeof shift === 'object') : [];
  next.archive.forEach(shift => {
    shift.patients = Array.isArray(shift.patients) ? shift.patients.map(normalizePatient).filter(Boolean) : [];
    shift.startedAt = validTimestamp(shift.startedAt) || inferShiftStart(shift.patients);
    shift.closedAt = validTimestamp(shift.closedAt);
  });
  next.settings = next.settings && typeof next.settings === 'object' ? next.settings : {};
  if (!SORT_MODES.includes(next.settings.sortMode)) next.settings.sortMode = 'priority';
  if (!ADD_BUTTON_POSITIONS.includes(next.settings.addButtonPosition)) next.settings.addButtonPosition = 'floating';
  if (!['solo','team'].includes(next.settings.workMode)) next.settings.workMode = 'solo';
  next.settings.travelMode = Boolean(next.settings.travelMode);
  const thresholds=next.settings.waitThresholds&&typeof next.settings.waitThresholds==='object'?next.settings.waitThresholds:{};
  const warningMinutes=Math.max(1,Math.round(Number(thresholds.warningMinutes)||DEFAULT_WAIT_THRESHOLDS.warningMinutes));
  const criticalMinutes=Math.max(warningMinutes+1,Math.round(Number(thresholds.criticalMinutes)||DEFAULT_WAIT_THRESHOLDS.criticalMinutes));
  next.settings.waitThresholds={warningMinutes,criticalMinutes};
  if (!Array.isArray(next.departments)) next.departments = clone(DEFAULT_DEPARTMENTS);
  const departmentIds = new Set();
  next.departments = next.departments
    .filter(item => item && String(item.label || '').trim())
    .map(item => ({ id: String(item.id || `department-${uid()}`), label: String(item.label).trim() }))
    .filter(item => !departmentIds.has(item.id) && departmentIds.add(item.id));
  if (!next.departments.length) next.departments = clone(DEFAULT_DEPARTMENTS);
  if (!next.departments.some(item => item.id === next.settings.ownDepartmentId)) next.settings.ownDepartmentId = next.departments[0].id;
  const validDepartmentIds = new Set(next.departments.map(item => item.id));
  next.patients.forEach(patient => { if (!validDepartmentIds.has(patient.departmentId)) patient.departmentId = ''; });
  next.incoming.forEach(patient => { if (!validDepartmentIds.has(patient.departmentId)) patient.departmentId = ''; });
  next.archive.forEach(shift => shift.patients.forEach(patient => { if (!validDepartmentIds.has(patient.departmentId)) patient.departmentId = ''; }));
  next.contacts = Array.isArray(next.contacts) ? next.contacts.map(normalizeContact).filter(Boolean) : [];
  next.contacts.forEach(contact => { if(!validDepartmentIds.has(contact.departmentId)) contact.departmentId=''; });
  const validContactIds=new Set(next.contacts.map(contact=>contact.id));
  const normalizeDoctorLink=patient=>{ if(patient.doctorId && patient.doctorId!=='external' && !validContactIds.has(patient.doctorId)) patient.doctorId=patient.doctorName?'external':''; };
  next.patients.forEach(normalizeDoctorLink);
  next.archive.forEach(shift=>shift.patients.forEach(normalizeDoctorLink));
  if (!Array.isArray(next.directions)) next.directions = clone(DEFAULT_DIRECTIONS);
  next.directions = next.directions
    .filter(item => item && item.id && String(item.label || '').trim())
    .map(item => ({ id: String(item.id), label: String(item.label).trim(), locked: item.id === 'operation' }));
  if (!next.directions.some(item => item.id === 'operation')) next.directions.unshift(clone(DEFAULT_DIRECTIONS[0]));
  if (incomingVersion < 3 && !next.directions.some(item => item.id === 'fgs')) next.directions.push(clone(DEFAULT_DIRECTIONS.find(item=>item.id==='fgs')));
  return next;
}
function getDirections() { return state.directions || DEFAULT_DIRECTIONS; }
function getDepartments() { return state.departments || DEFAULT_DEPARTMENTS; }
function ownDepartmentId() { return state.settings?.ownDepartmentId || getDepartments()[0]?.id || ''; }
function departmentLabel(id) { return getDepartments().find(item => item.id === id)?.label || 'Не указано'; }
function isOwnDepartment(patient) { return Boolean(patient?.departmentId && patient.departmentId === ownDepartmentId()); }
function externalDepartmentLabel(patient) {
  if (!patient?.departmentId || isOwnDepartment(patient)) return '';
  return getDepartments().find(item => item.id === patient.departmentId)?.label || '';
}
function departmentOptions(selected='', includeUnknown=true) {
  return `${includeUnknown ? `<option value="" ${!selected?'selected':''}>Не указано</option>` : ''}${getDepartments().map(item => `<option value="${esc(item.id)}" ${item.id===selected?'selected':''}>${esc(item.label)}${item.id===ownDepartmentId()?' · наше':''}</option>`).join('')}`;
}
function patientMatchesDepartment(patient, selected=departmentFilter) {
  return selected === 'all' || (selected === 'none' ? !patient.departmentId : patient.departmentId === selected);
}
function getContacts() { return state.contacts || []; }
function contactRoleLabel(role) { return CONTACT_ROLES.find(item=>item.id===role)?.label || 'Другое'; }
function doctorContacts() { return getContacts().filter(contact=>contact.role==='doctor').sort((a,b)=>a.name.localeCompare(b.name,'ru')); }
function doctorOptions(patient={}) {
  return `<option value="">Не указан</option><option value="external" ${patient.doctorId==='external'?'selected':''}>Врач другого отделения / вручную</option>${doctorContacts().map(contact=>`<option value="${esc(contact.id)}" ${patient.doctorId===contact.id?'selected':''}>${esc(contact.name)} · ${esc(departmentLabel(contact.departmentId))}</option>`).join('')}`;
}
function patientDoctor(patient) {
  const contact=getContacts().find(item=>item.id===patient?.doctorId);
  if(contact) return {id:contact.id,name:contact.name,departmentId:contact.departmentId,phone:contact.phone,role:contact.role};
  if(patient?.doctorId==='external' || patient?.doctorName) return {name:patient.doctorName||'Врач другого отделения',departmentId:patient.departmentId||'',phone:'',role:'doctor'};
  return null;
}
function phoneHref(phone='') {
  const cleaned=String(phone).trim().replace(/[^\d+*#,;]/g,'');
  return cleaned ? `tel:${cleaned}` : '';
}
function normalizedSearch(value='') { return String(value).trim().toLocaleLowerCase('ru-RU'); }
function patientMatchesSearch(patient, query=patientSearch) {
  const needle=normalizedSearch(query); if(!needle)return true;
  const doctor=patientDoctor(patient);
  return [patient?.surname,patient?.room,patient?.transport,patient?.note,departmentLabel(patient?.departmentId),doctor?.name,...(patient?.steps||[]).map(step=>step.title)]
    .some(value=>normalizedSearch(value).includes(needle));
}
function contactMatchesSearch(contact, query=contactSearch) {
  const needle=normalizedSearch(query); if(!needle)return true;
  return [contact?.name,contact?.phone,contact?.note,contactRoleLabel(contact?.role),departmentLabel(contact?.departmentId)]
    .some(value=>normalizedSearch(value).includes(needle));
}
function patientMissingFields(patient) {
  const missing=[];
  if(!String(patient?.room||'').trim())missing.push('палата');
  if(!String(patient?.transport||'').trim())missing.push('способ передвижения');
  if(hasTodayOperation(patient)&&!patient?.block)missing.push('оперблок');
  const step=currentStep(patient);
  if(step&&!String(step.time||'').trim()&&!step.timeFlexible)missing.push('время');
  return missing;
}
function stepTimeLabel(step) { return step?.time || (step?.timeFlexible ? 'Без времени' : ''); }
function normalizeTimeInput(value='') {
  let compact=String(value).trim().replace(/[.\-\s]/g,':');
  if(/^\d{3,4}$/.test(compact)) {
    const digits=compact.padStart(4,'0');
    compact=`${digits.slice(0,2)}:${digits.slice(2)}`;
  }
  const match=/^(\d{1,2}):(\d{2})$/.exec(compact);
  if(!match)return '';
  const hour=Number(match[1]),minute=Number(match[2]);
  return hour<24&&minute<60?`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`:'';
}
function formatTimeTyping(value='') {
  const raw=String(value).replace(/[.\-\s]/g,':').replace(/[^\d:]/g,'').slice(0,5);
  if(/^\d{4}$/.test(raw)) return `${raw.slice(0,2)}:${raw.slice(2)}`;
  return raw;
}
function validateTimeInput(input,normalize=false) {
  if(!input)return true;
  const formatted=formatTimeTyping(input.value);
  const normalized=normalizeTimeInput(formatted);
  if(normalize&&normalized)input.value=normalized;
  else if(formatted!==input.value)input.value=formatted;
  const valid=!input.value||Boolean(normalized);
  input.setCustomValidity(valid?'':'Введите время четырьмя цифрами, например 0800, или как 08:00');
  return valid;
}
function bindTimeInput(input,onValue) {
  if(!input)return;
  const update=normalize=>{validateTimeInput(input,normalize);if(onValue)onValue(input.value);};
  input.oninput=()=>update(false);
  input.onblur=()=>update(true);
  update(false);
}
function readTimeChoice(fd,name='time') {
  if(fd.get(`${name}-none`)==='on')return {time:'',timeFlexible:true};
  const raw=String(fd.get(name)||'').trim();
  return {time:normalizeTimeInput(raw),timeFlexible:false,invalid:Boolean(raw&&!normalizeTimeInput(raw))};
}
function timeChoice(name='time',step={},label='Время') {
  const flexible=Boolean(step?.timeFlexible&&!step?.time);
  return `<div class="field time-choice"><label>${esc(label)}</label><div class="time-choice-row"><input type="text" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="08:00" name="${esc(name)}" value="${esc(step?.time||'')}" ${flexible?'disabled':''} data-time-input="${esc(name)}" /><div class="time-choice-actions"><button type="button" class="time-now" data-time-now="${esc(name)}">Сейчас</button><label class="no-time"><input type="checkbox" name="${esc(name)}-none" data-time-none="${esc(name)}" ${flexible?'checked':''}/><span>Без времени</span></label></div></div></div>`;
}
function entryTargetChoice(selected='queue', mode=workMode()) {
  if(mode==='team') return `<div class="entry-target team-entry-target full"><input type="hidden" name="entry-target" value="inbox" /><span><b>Добавится в «Новое»</b><small>В командной смене поручение сначала подтверждается, чтобы два сотрудника не взяли его одновременно.</small></span></div>`;
  return '<input type="hidden" name="entry-target" value="queue" />';
}
function careFlagsView(selected=[]) {
  const active=new Set(selected||[]);
  return `<fieldset class="care-flags"><legend>Рабочие предупреждения</legend><p>Без диагноза. Отмечай только то, что влияет на безопасное сопровождение.</p>${CARE_FLAGS.map(item=>`<label><input type="checkbox" name="care-flag" value="${item.id}" ${active.has(item.id)?'checked':''}/><span><b>${item.icon} ${esc(item.label)}</b><small>${esc(item.hint)}</small></span></label>`).join('')}</fieldset>`;
}
function patientCareFlags(patient) {
  const active=new Set(patient?.careFlags||[]);
  return CARE_FLAGS.filter(item=>active.has(item.id));
}
function hasOperationSelection(form) {
  if(!form)return false;
  const primary=form.querySelector('[name="type"]')?.value;
  return primary==='operation'||[...form.querySelectorAll('[name="extra-direction"]:checked')].some(input=>input.value==='operation');
}
function searchBox(id,value,placeholder) {
  return `<label class="search-box" for="${esc(id)}">${iconView('search','search-icon')}<input id="${esc(id)}" value="${esc(value)}" placeholder="${esc(placeholder)}" aria-label="Поиск" autocomplete="off" enterkeyhint="search" /><button type="button" data-action="search-close" aria-label="Закрыть поиск">×</button></label>`;
}
function searchKindForView() { return ['today','directions'].includes(view)?'patient':view==='contacts'?'contact':''; }
function searchToggleView() {
  const kind=searchKindForView();if(!kind)return '';
  const value=kind==='contact'?contactSearch:patientSearch;
  return `<button class="icon-btn search-toggle ${searchOpen||value?'active':''}" data-action="search-toggle" aria-label="${searchOpen?'Скрыть поиск':'Открыть поиск'}">${iconView('search','search-icon')}</button>`;
}
function activeSearchView() {
  const kind=searchKindForView();if(!kind||(!searchOpen&&!(kind==='contact'?contactSearch:patientSearch)))return '';
  return searchBox(kind==='contact'?'contact-search':'patient-search',kind==='contact'?contactSearch:patientSearch,kind==='contact'?'Имя, номер, отделение или роль':'Фамилия, палата, врач или направление');
}
function directionOptions(selected='', includeSystem=false) {
  const items = includeSystem ? [...getDirections(), ...SYSTEM_STEPS] : getDirections();
  return items.map(item => `<option value="${esc(item.id)}" ${item.id===selected?'selected':''}>${esc(item.label)}</option>`).join('');
}
function isStoppedStep(step) { return ['cancelled','postponed'].includes(step?.state); }
function isTerminalStep(step) { return step?.state === 'done' || isStoppedStep(step); }
function isHistoryStep(step) { return isTerminalStep(step); }
function currentStep(patient) { return patient.steps.find(step => !isTerminalStep(step)); }
function isComplete(patient) { return patient.steps.every(isTerminalStep); }
function isOperationStep(step) {
  return Boolean(step && (step.type === 'operation' || /операц|оперблок|операцион/i.test(step.title || '')));
}
function hasTodayOperation(patient) {
  return Boolean(patient?.steps?.some(step => !isStoppedStep(step) && isOperationStep(step)));
}
function syncPatientPriority(patient, urgent=false) {
  const hasOperation = hasTodayOperation(patient);
  patient.priority = urgent ? 'urgent' : hasOperation ? 'operation' : 'normal';
  if (!hasOperation) patient.block = '';
  return patient.priority;
}
function score(patient) {
  const step = currentStep(patient);
  if (!step) return -100;
  if (patient.pinned) return 10000;
  if (step.urgent || patient.priority === 'urgent') return 5000;
  if (hasTodayOperation(patient)) return 3000;
  if (step.time) return 2000;
  return 1000;
}
function parseTime(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(String(value || ''));
  if (!match) return null;
  const hours = Number(match[1]), minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}
function patientTimeMinutes(patient) {
  const pending = patient.steps.filter(step => !isTerminalStep(step));
  const source = pending.length ? pending : patient.steps.filter(step => step.state === 'done');
  const times = source.map(step => parseTime(step.time)).filter(value => value !== null);
  return times.length ? Math.min(...times) : null;
}
function operationBlockRank(patient) {
  if(!hasTodayOperation(patient)) return 9;
  return patient.block==='op'?0:patient.block==='angio'?1:2;
}
function compareOperationBlocks(a,b) {
  return operationBlockRank(a)-operationBlockRank(b);
}
function patientDestinationKey(patient) {
  const step=currentStep(patient) || patient?.steps?.find(item=>item.state==='done');
  if(!step) return 'яяя';
  const key=step.type==='other' ? step.title : step.type;
  return String(key||step.title||'яяя').trim().toLocaleLowerCase('ru');
}
function compareDestinations(a,b) {
  return patientDestinationKey(a).localeCompare(patientDestinationKey(b),'ru');
}
function departmentSortRank(patient) {
  if(isOwnDepartment(patient)) return 0;
  if(patient?.departmentId && getDepartments().some(item=>item.id===patient.departmentId)) return 1;
  return 2;
}
function compareDepartments(a,b) {
  return departmentSortRank(a)-departmentSortRank(b) || departmentLabel(a.departmentId).localeCompare(departmentLabel(b.departmentId),'ru');
}
function comparePatientTimes(a,b,descending=false) {
  const aTime=patientTimeMinutes(a), bTime=patientTimeMinutes(b);
  if(aTime===null && bTime===null) return 0;
  if(aTime===null) return 1;
  if(bTime===null) return -1;
  return descending ? bTime-aTime : aTime-bTime;
}
function compareSurnames(a,b) {
  return String(a.surname||'').localeCompare(String(b.surname||''),'ru');
}
function comparePatients(a, b, mode=state.settings.sortMode) {
  const priorityDifference=score(b)-score(a);
  const destinationDifference=compareDestinations(a,b);
  const blockDifference=compareOperationBlocks(a,b);
  const departmentDifference=compareDepartments(a,b);
  const timeDifference=comparePatientTimes(a,b);
  if (mode === 'priority') return priorityDifference || timeDifference || departmentDifference || destinationDifference || blockDifference || compareSurnames(a,b);
  if (mode === 'block') {
    return blockDifference || priorityDifference || departmentDifference || destinationDifference || timeDifference || compareSurnames(a,b);
  }
  if (mode === 'department') {
    return departmentDifference || priorityDifference || destinationDifference || blockDifference || timeDifference || compareSurnames(a,b);
  }
  if (mode === 'room') {
    const first = String(a.room ?? '').trim();
    const second = String(b.room ?? '').trim();
    return Number(!first) - Number(!second) || roomOrder.compare(first,second) ||
      departmentDifference || priorityDifference || timeDifference || compareSurnames(a,b);
  }
  if (mode === 'destination') {
    return destinationDifference || priorityDifference || blockDifference || departmentDifference || timeDifference || compareSurnames(a,b);
  }
  return comparePatientTimes(a,b,mode==='time-desc') || priorityDifference || destinationDifference || blockDifference || departmentDifference || compareSurnames(a,b);
}
function sortPatients(patients, mode=state.settings.sortMode) {
  return [...patients].sort((a,b) => comparePatients(a,b,mode));
}
function sortControl(compact=false) {
  return `<div class="sort-control ${compact?'compact-sort':''}">${compact?'':'<label for="sort-mode">Сортировка</label>'}<select id="sort-mode" data-sort-mode aria-label="Сортировка очереди">
    <option value="priority" ${state.settings.sortMode==='priority'?'selected':''}>${compact?'Приоритет':'По приоритету'}</option>
    <option value="destination" ${state.settings.sortMode==='destination'?'selected':''}>${compact?'Направление':'По направлению'}</option>
    <option value="block" ${state.settings.sortMode==='block'?'selected':''}>${compact?'Оперблок':'По оперблоку'}</option>
    <option value="department" ${state.settings.sortMode==='department'?'selected':''}>${compact?'Отделение':'По отделению'}</option>
    <option value="room" ${state.settings.sortMode==='room'?'selected':''}>${compact?'Палата ↑':'По палате ↑'}</option>
    <option value="time-asc" ${state.settings.sortMode==='time-asc'?'selected':''}>${compact?'Время ↑':'По времени: сначала ранние'}</option>
    <option value="time-desc" ${state.settings.sortMode==='time-desc'?'selected':''}>${compact?'Время ↓':'По времени: сначала поздние'}</option>
  </select></div>`;
}
function blockLabel(block) { return ({op:'ОПРБЛК',angio:'АНГБЛК'})[block] || ''; }
function typeLabel(type) {
  return getDirections().find(item => item.id === type)?.label || SYSTEM_STEPS.find(item => item.id === type)?.label || type;
}
function stepMatchesDirection(step, selected) {
  if (selected === 'all') return true;
  return selected === 'operation' ? isOperationStep(step) : step.type === selected;
}
function canEditRouteStep(step) { return Boolean(step && ['active','waiting'].includes(step.state)); }
function changeRouteStepType(step, type) {
  if(!canEditRouteStep(step)) return false;
  step.type=type;
  step.title=typeLabel(type);
  return true;
}
function fmtDuration(ms) {
  const mins = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(mins / 60), m = mins % 60;
  return h ? `${h} ч ${m} мин` : `${m} мин`;
}
function waitThresholds() { return state.settings?.waitThresholds || DEFAULT_WAIT_THRESHOLDS; }
function timerClass(ms, thresholds=waitThresholds()) {
  const m=ms/60000;
  return m < thresholds.warningMinutes ? 'green' : m < thresholds.criticalMinutes ? 'yellow' : 'red';
}
function fmtClock(value) {
  const timestamp = validTimestamp(value);
  return timestamp ? new Date(timestamp).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}) : '—';
}
function durationBetween(start, end) {
  const from = validTimestamp(start), to = validTimestamp(end);
  return from && to && to >= from ? to - from : null;
}
function operationElapsed(step, now=Date.now()) {
  const started = validTimestamp(step?.arrivedAt) || validTimestamp(step?.startedAt);
  if (!started) return 0;
  const ended = validTimestamp(step?.pickedUpAt) || validTimestamp(now);
  return ended && ended >= started ? ended - started : 0;
}
function pickupTravelElapsed(step, now=Date.now()) {
  const started=validTimestamp(step?.pickedUpAt);
  if(!started) return 0;
  const ended=validTimestamp(step?.finishedAt)||validTimestamp(now);
  return ended && ended>=started ? ended-started : 0;
}
function operationTimersView(step) {
  if(!step) return '';
  const operationTime=operationElapsed(step);
  if(validTimestamp(step.pickedUpAt)) {
    const travelTime=pickupTravelElapsed(step);
    return `<div class="timer-stack"><div class="timer operation-time ${timerClass(operationTime)}"><small>Оперблок</small><b>${fmtDuration(operationTime)}</b></div><div class="timer travel-time"><small>В пути</small><b>${fmtDuration(travelTime)}</b></div></div>`;
  }
  return `<div class="timer ${timerClass(operationTime)}"><small>В оперблоке</small><b>${fmtDuration(operationTime)}</b></div>`;
}
function setStepDocument(step, stage, status, at=Date.now()) {
  if (!step || !['start','finish'].includes(stage) || !DOCUMENT_STATUSES.includes(status)) return false;
  step.documents ||= {};
  step.documents[stage] = {status, at:validTimestamp(at)};
  return true;
}
function documentStatusLabel(record, stage='start') {
  if (record?.status === 'taken') return stage === 'finish' ? 'документы забраны' : 'документы взяты';
  if (record?.status === 'not_required') return 'документы не требовались';
  return 'документы не отмечены';
}
function stepHistoryFacts(step, now=Date.now()) {
  const operation = isOperationStep(step);
  const startedAt = validTimestamp(step?.startedAt);
  const arrivedAt = validTimestamp(step?.arrivedAt);
  const readyAt = validTimestamp(step?.readyAt);
  const pickedUpAt = validTimestamp(step?.pickedUpAt);
  const finishedAt = validTimestamp(step?.finishedAt);
  const preopCheckedAt = validTimestamp(step?.preopCheck?.at);
  const operationEnd = pickedUpAt || (['in_or','pickup'].includes(step?.state) ? validTimestamp(now) : finishedAt || readyAt);
  return {
    title:step?.title || typeLabel(step?.type),
    state:step?.state || 'waiting',
    operation,
    startedAt,
    arrivedAt,
    readyAt,
    pickedUpAt,
    finishedAt,
    preopCheckedAt,
    duration:durationBetween(operation ? arrivedAt : startedAt, operation ? operationEnd : finishedAt),
    travelDuration:operation && pickedUpAt ? durationBetween(pickedUpAt, finishedAt || (step?.state==='pickup' ? validTimestamp(now) : null)) : null,
    destination:step?.destination || '',
    startDocuments:documentStatusLabel(step?.documents?.start,'start'),
    finishDocuments:documentStatusLabel(step?.documents?.finish,'finish'),
    externalHelper:externalHelperLabel(step)
  };
}
function externalHelperLabel(step) {
  const helper=step?.externalHelper;
  if(!helper)return '';
  const department=helper.departmentId?departmentLabel(helper.departmentId):'другое отделение';
  const role=({orderly:'Санитар / санитарка',nurse:'Медсестра',doctor:'Врач',other:'Другой сотрудник'})[helper.role]||'Сотрудник';
  return `${helper.name?`${helper.name} · `:''}${role} · ${department}`;
}
function canUseExternalHelper(patient) {
  const step=patient&&currentStep(patient);
  return Boolean(step&&['active','waiting','in_progress'].includes(step.state));
}
function addButtonPosition(settings=state.settings) {
  return ADD_BUTTON_POSITIONS.includes(settings?.addButtonPosition) ? settings.addButtonPosition : 'floating';
}
function workMode() { return activeTeamShift() ? 'team' : 'solo'; }
function showFloatingAdd(currentView=view, settings=state.settings) {
  return canEditTeam() && ['today','inbox','directions'].includes(currentView) && addButtonPosition(settings) === 'floating';
}
function floatingAddView() {
  if(!showFloatingAdd())return '';
  if(uiState.fabCollapsed) return '<button class="fab collapsed" data-action="fab-expand" aria-label="Показать кнопку добавления">‹</button>';
  return `<button class="fab" data-action="add" aria-label="Записать пациента" title="Свайп вправо — скрыть">${iconView('plus','fab-icon')}</button>`;
}
function captureViewPosition() {
  const filters=Array.from(document.querySelectorAll?.('.filters') || []);
  return {
    top:Number.isFinite(globalThis.scrollY) ? globalThis.scrollY : 0,
    filtersLeft:(filters[0] || document.querySelector?.('.filters'))?.scrollLeft || 0,
    filterScrolls:filters.map(node=>node.scrollLeft || 0),
    modalTop:document.querySelector?.('.modal')?.scrollTop || 0
  };
}
function restoreViewPosition(position) {
  if (!position) return;
  const restore = () => {
    const filters=Array.from(document.querySelectorAll?.('.filters') || []);
    if(filters.length) filters.forEach((node,index)=>{ node.scrollLeft=position.filterScrolls?.[index] ?? (index===0?position.filtersLeft:0); });
    else {
      const filter=document.querySelector?.('.filters');
      if(filter) filter.scrollLeft=position.filtersLeft;
    }
    const modalNode=document.querySelector?.('.modal');
    if(modalNode) modalNode.scrollTop=position.modalTop || 0;
    globalThis.scrollTo?.(0, position.top);
  };
  if (typeof globalThis.requestAnimationFrame === 'function') globalThis.requestAnimationFrame(restore);
  else restore();
}
function shiftProgress(patients) {
  const counted = patients.filter(patient => patient.steps.length > 0);
  const taskSteps = counted.flatMap(patient => patient.steps);
  const taskDone = taskSteps.filter(step => step.state === 'done').length;
  const taskRunning = taskSteps.filter(step => ['in_progress','in_or','pickup'].includes(step.state)).length;
  const taskStopped = taskSteps.filter(isStoppedStep).length;
  const taskWaiting = Math.max(0, taskSteps.length - taskDone - taskRunning - taskStopped);
  return {
    patients: {
      done: counted.filter(isComplete).length,
      total: counted.length
    },
    tasks: {
      done: taskDone,
      total: taskSteps.length,
      active: taskRunning,
      cancelled: taskStopped,
      waiting: taskWaiting,
      handled: taskDone + taskStopped,
      remaining: taskRunning + taskWaiting
    }
  };
}
function stepTitle(step) {
  if (step.state === 'in_or') return 'В оперблоке — ожидается вызов';
  if (step.state === 'pickup') return step.pickedUpAt ? 'Забран — укажи место доставки' : 'Позвонили — нужно забрать';
  if (isOperationStep(step) && step.state === 'in_progress') return 'В пути в оперблок';
  if (step.state === 'in_progress') return `Сейчас: ${step.title}`;
  if (step.state === 'active') return step.title;
  if (step.state === 'waiting') return `Предстоит: ${step.title}`;
  return step.title;
}
function actionLabel(step) {
  if (isOperationStep(step) && step.state === 'in_progress') return 'Доставлен в оперблок';
  if (step.state === 'in_or') return 'Позвонили — забирать';
  if (step.state === 'pickup') return step.pickedUpAt ? 'Куда доставлен' : 'Забран из оперблока';
  if (step.state === 'in_progress') return 'Завершить';
  return 'Начать';
}

function modalDraftKey(value=modal) {
  if (!value) return '';
  return [value.type||'',value.patient||'',value.contact||'',value.mode||'',value.stopAction||''].join(':');
}
function captureModalDraft() {
  const key=modalDraftKey();
  if(!key || key!==renderedModalKey || !hasOpenWorkForm()) return;
  const form=document.querySelector?.('.modal form');
  if(!form)return;
  const controls=[...form.querySelectorAll('input[name],select[name],textarea[name]')];
  const focused=document.activeElement;
  modal.formDraft={
    key,
    values:controls.map(control=>({value:control.value,checked:Boolean(control.checked)})),
    focusIndex:controls.indexOf(focused),
    selectionStart:Number.isFinite(focused?.selectionStart)?focused.selectionStart:null,
    selectionEnd:Number.isFinite(focused?.selectionEnd)?focused.selectionEnd:null
  };
}
function restoreModalDraft() {
  const draft=modal?.formDraft, key=modalDraftKey();
  if(!draft || draft.key!==key)return;
  const form=document.querySelector?.('.modal form');
  if(!form)return;
  const controls=[...form.querySelectorAll('input[name],select[name],textarea[name]')];
  controls.forEach((control,index)=>{
    const saved=draft.values[index]; if(!saved)return;
    if(['checkbox','radio'].includes(control.type))control.checked=saved.checked;
    else control.value=saved.value;
  });
  const focus=controls[draft.focusIndex];
  if(focus)requestAnimationFrame(()=>{focus.focus();if(draft.selectionStart!==null)focus.setSelectionRange?.(draft.selectionStart,draft.selectionEnd);});
}

function render(preservePosition=false) {
  pendingBackgroundRender=false;
  if (view === 'inbox' && !activeTeamShift()) view = 'today';
  if (uiState.view !== view) storeUiState({view});
  captureModalDraft();
  const disclosures = () => document.querySelectorAll('#app details');
  const disclosureKey = panel => panel.dataset.shiftKey || panel.id || panel.className;
  const expanded = new Map(Array.from(disclosures(), panel => [disclosureKey(panel), panel.open]));
  const position = preservePosition ? captureViewPosition() : null;
  const active = sortPatients(state.patients.filter(p => !isComplete(p)));
  const completed = sortPatients(state.patients.filter(isComplete));
  document.getElementById('app').innerHTML = `
    <main class="shell v58-shell ${state.settings.travelMode?'travel-mode':''} ${workMode()}-mode">
      ${topbarView()}
      ${!appHydrating && view === 'directions' ? sortControl() : ''}
      ${appHydrating && activeTeamShift() ? sharedShiftLoadingView() : view === 'today' ? todayView(active, completed) : view === 'inbox' ? inboxView() : view === 'directions' ? directionsView() : view === 'contacts' ? contactsView() : view === 'history' ? historyView() : settingsView()}
    </main>
    ${appHydrating ? '' : floatingAddView()}
    <nav class="nav ${workMode()}-nav">
      ${navButton('today','house','Сегодня')}
      ${workMode()==='team'?navButton('inbox','inbox','Новое',pendingIncoming().length):''}
      ${navButton('directions','route','Направления')}
      ${moreNavButton()}
    </nav>
    <input id="backup-file" class="visually-hidden" type="file" accept="application/json,.json" />
    ${undoView()}
    ${teamNoticeView()}
    ${modal ? modalView() : ''}
    <output id="live-incoming" role="status" hidden></output>
  `;
  for (const panel of disclosures()) {
    const key = disclosureKey(panel);
    if (expanded.has(key)) panel.open = expanded.get(key);
  }
  restoreModalDraft();
  bind();
  renderedModalKey=modalDraftKey();
  restoreViewPosition(position);
}

function sharedShiftLoadingView() {
  return `<section class="shared-shift-loading" role="status" aria-live="polite">
    <i class="loading-spinner" aria-hidden="true"></i>
    <h2>Загружаем общую смену</h2>
    <p>Получаем актуальные поручения команды. Локальная копия останется доступна без сети.</p>
  </section>`;
}

function undoView() {
  return undoEntry ? `<div class="undo-toast" role="status"><span>${esc(undoEntry.label)}</span><button data-action="undo-last">Отменить</button></div>` : '';
}
function teamNoticeView() {
  const prominent=Boolean(teamNoticeTarget||teamNoticeImportant);
  return teamNotice ? `<button class="team-notice ${prominent?'prominent':''} ${teamNoticeImportant?'important':''}" data-action="team-notice-open" role="status"><span>${esc(teamNotice)}</span><b>${teamNoticeTarget?'Открыть':'Понятно'}</b></button>` : '';
}

function iconView(name, className='') { return `<img class="ui-icon ${esc(className)}" src="./icons/${esc(name)}.svg" alt="" aria-hidden="true" />`; }
function navButton(id, icon, text, count=0) { return `<button class="nav-btn ${view===id?'active':''}" data-view="${id}"><b>${iconView(icon,'nav-icon')}</b>${text}${count?`<i class="nav-count">${count>99?'99+':count}</i>`:''}</button>`; }
function moreNavButton() {
  const active=['contacts','history','settings'].includes(view);
  return `<button class="nav-btn ${active?'active':''}" data-action="open-more"><b>${iconView('ellipsis','nav-icon')}</b>Ещё</button>`;
}
function topbarView() {
  const inlineAdd = canEditTeam() && addButtonPosition() === 'inline';
  if (view !== 'today') {
    const title = view === 'inbox' ? 'Новое' : view === 'directions' ? 'Направления' : view === 'contacts' ? 'Контакты' : view === 'history' ? 'История' : 'Настройки';
    return `<header class="topbar section-topbar"><h1>${title}</h1><div class="topbar-actions">${searchToggleView()}${['inbox','directions'].includes(view)&&inlineAdd?'<button class="icon-btn quick-add-btn" data-action="add" aria-label="Записать пациента">＋</button>':''}</div></header>`;
  }
  const progress = shiftProgress(state.patients);
  const taskPercent = value => progress.tasks.total ? (value / progress.tasks.total * 100).toFixed(2) : 0;
  const patientCount = progress.patients.total ? `${progress.patients.done}/${progress.patients.total}` : '0';
  return `<header class="topbar today-topbar ${inlineAdd?'inline-add':''}">
    <div class="today-heading"><span>Сегодня · ${workMode()==='team'?'общая смена':'личная смена'}</span><h1>Очередь</h1></div>
    <div class="topbar-actions">${syncPillView()}${searchToggleView()}${inlineAdd?'<button class="icon-btn quick-add-btn" data-action="add" aria-label="Записать пациента">＋</button>':''}</div>
    <details class="shift-progress">
      <summary aria-label="Завершено маршрутов пациентов: ${progress.patients.done} из ${progress.patients.total}">
        <span class="progress-track" role="img" aria-label="Задачи: выполнено ${progress.tasks.done}, выполняется ${progress.tasks.active}, отменено или перенесено ${progress.tasks.cancelled}, ожидает ${progress.tasks.waiting}">
          <i class="progress-segment done" style="width:${taskPercent(progress.tasks.done)}%"></i>
          <i class="progress-segment running" style="width:${taskPercent(progress.tasks.active)}%"></i>
          <i class="progress-segment stopped" style="width:${taskPercent(progress.tasks.cancelled)}%"></i>
        </span>
        <b>${patientCount}</b><i class="toggle-chevron" aria-hidden="true"></i>
      </summary>
      <div class="progress-breakdown">
        <div class="done"><b>${progress.tasks.done}</b><span>выполнено</span></div>
        <div class="running"><b>${progress.tasks.active}</b><span>выполняется</span></div>
        <div class="stopped"><b>${progress.tasks.cancelled}</b><span>отмена / перенос</span></div>
        <div><b>${progress.tasks.waiting}</b><span>ожидает</span></div>
      </div>
      <p>Счётчик — пациенты, полоска — задачи. Удалённые ошибки не учитываются.</p>
    </details>
  </header>`;
}
function syncPillView() {
  const status=!navigator.onLine?'offline':!cloud.session?'local':cloud.status;
  const labels={local:'Локально',synced:'Сохранено',syncing:'Синхронизация',pending:'Ожидает',offline:'Офлайн',error:'Ошибка',conflict:'Конфликт'};
  const savedAt=activeTeamShift() ? (team.lastSyncedAt||0) : (cloud.lastSyncedAt||localUpdatedAt);
  const time=savedAt ? ` · ${fmtClock(savedAt)}` : '';
  return `<button class="sync-pill ${esc(status)}" data-action="cloud-status" title="${esc(cloud.message||cloudStatusLabel())}"><i aria-hidden="true"></i><span>${labels[status]||'Облако'}${time}</span></button>`;
}
function patientMatchesBlock(patient, selected=blockFilter) {
  return selected==='all' || (hasTodayOperation(patient) && patient.block===selected);
}
function departmentFiltersView(includeBlock=false) {
  const filters = [...getDepartments(), {id:'all',label:'Все отделения'}, {id:'none',label:'Не указано'}];
  const department=`<label class="department-filter-wrap"><span>Отделение</span><span class="department-select"><select data-department-filter aria-label="Фильтр по отделению">${filters.map(item=>`<option value="${esc(item.id)}" ${departmentFilter===item.id?'selected':''}>${esc(item.label)}${item.id===ownDepartmentId()?' · наше':''}</option>`).join('')}</select><i aria-hidden="true"></i></span></label>`;
  const blocks=`<label class="department-filter-wrap block-filter-wrap"><span>Оперблок</span><span class="department-select"><select data-block-filter aria-label="Фильтр по оперблоку"><option value="all" ${blockFilter==='all'?'selected':''}>Все</option><option value="op" ${blockFilter==='op'?'selected':''}>ОПРБЛК</option><option value="angio" ${blockFilter==='angio'?'selected':''}>АНГБЛК</option></select><i aria-hidden="true"></i></span></label>`;
  return includeBlock?`<div class="patient-filter-row">${department}${blocks}</div>`:department;
}
function todayView(active, completed) {
  const visibleActive = active.filter(patient => patientMatchesDepartment(patient) && patientMatchesBlock(patient) && patientMatchesSearch(patient));
  const visibleCompleted = completed.filter(patient => patientMatchesDepartment(patient) && patientMatchesBlock(patient) && patientMatchesSearch(patient));
  const ops = [...visibleActive, ...visibleCompleted].filter(hasTodayOperation).length;
  const inOr = visibleActive.filter(p => p.steps.some(s => ['in_or','pickup'].includes(s.state))).length;
  const engagedPatients = visibleActive.filter(p => p.steps.some(s => ['in_progress','in_or','pickup'].includes(s.state)));
  const queuedPatients = visibleActive.filter(p => !engagedPatients.includes(p));
  const engaged = engagedPatients.length;
  const previousDay=new Date(state.shiftStartedAt).toDateString()!==new Date().toDateString();
  const suggestShift=previousDay && Date.now()-state.shiftStartedAt>=18*3600000 && uiState.continuedShift!==shiftPromptKey() && (!activeTeamShift()||canManageTeam());
  return `
    ${suggestShift?`<aside class="notification-permission shift-prompt"><span>Продолжить прошлую смену?</span><button data-action="continue-shift">Продолжить</button><button data-action="new-shift">Начать новую</button></aside>`:''}
    ${activeTeamShift()&&notificationPermission()==='default'?`<aside class="notification-permission"><span><b>Уведомления команды выключены</b><small>Разреши их, чтобы не пропустить срочное поручение или задачу ко времени.</small></span><button data-action="notifications-enable">Включить</button></aside>`:''}
    ${pendingIncoming().length?`<button class="inbox-banner" data-view="inbox"><span><b>${pendingIncoming().length}</b><i>Новые поручения</i></span><strong>Посмотреть →</strong></button>`:''}
    ${activeSearchView()}
    <div class="today-filter-bar">${departmentFiltersView(true)}</div>
    <div class="today-stream">
      ${engagedPatients.length ? `
        <div class="section-head workstream-head status-section working"><div><h2>Сейчас главное</h2><span>${engaged} вне палаты</span></div></div>
        <div class="patient-list focus-list">${engagedPatients.map((patient,index)=>compactPatientCard(patient,index===0?'focus':'')).join('')}</div>
      ` : ''}
      <div class="section-head workstream-head queue-head status-section waiting"><div><h2>Дальше</h2><span>${queuedPatients.length} ожидают</span></div>${sortControl(true)}</div>
      <div class="patient-list">${queuedPatients.length ? queuedPatients.map(compactPatientCard).join('') : '<div class="empty compact-empty">Очередь свободна</div>'}</div>
    </div>
    <section class="shift-summary" aria-label="Сводка смены">
      <div class="stat"><strong>${engaged}</strong><span>активных сейчас</span></div>
      <div class="stat"><strong>${ops}</strong><span>операции сегодня</span></div>
      <div class="stat"><strong>${inOr}</strong><span>в оперблоке</span></div>
    </section>
    <button class="completed-toggle" data-action="toggle-completed" aria-expanded="${showCompleted}">
      <span>Обработано сегодня</span>
      <strong><span>${visibleCompleted.length}</span><i class="toggle-chevron ${showCompleted ? 'open' : ''}" aria-hidden="true"></i></strong>
    </button>
    ${showCompleted ? `<div class="patient-list" style="margin-top:10px">${visibleCompleted.map(compactPatientCard).join('') || '<div class="empty">Пока ничего</div>'}</div>` : ''}
  `;
}

function pendingIncoming() {
  if(!activeTeamShift())return [];
  return (state.incoming||[]).filter(patient=>(patient.inboxStatus||'pending')==='pending').sort((a,b)=>{
    const urgentA=Boolean(currentStep(a)?.urgent), urgentB=Boolean(currentStep(b)?.urgent);
    return Number(urgentB)-Number(urgentA)||(Number(a.inboxCreatedAt)||0)-(Number(b.inboxCreatedAt)||0);
  });
}
function shiftPromptKey() {
  return JSON.stringify([cloud.session?.user?.id||'',activeTeamShift()?team.shiftId:'solo',state.shiftStartedAt]);
}
function rejectedIncoming() {
  if(!activeTeamShift())return [];
  return (state.incoming||[]).filter(patient=>patient.inboxStatus==='rejected').sort((a,b)=>(Number(b.inboxResolvedAt)||0)-(Number(a.inboxResolvedAt)||0));
}
function incomingCard(patient) {
  const step=currentStep(patient), urgent=Boolean(step?.urgent);
  return `<article class="incoming-card ${urgent?'urgent':''}">
    <div class="incoming-head"><div><div class="patient-name">${esc(patient.surname)} <span class="patient-room">· п.${esc(patient.room||'?')}</span></div><small>${esc(departmentLabel(patient.departmentId))}${patient.inboxCreatedAt?` · ${fmtClock(patient.inboxCreatedAt)}`:''}</small></div>${urgent?'<span class="badge urgent">СРОЧНО</span>':''}</div>
    <div class="incoming-task"><span>Поручение</span><b>${esc(step?.title||'Уточнить')}</b>${stepTimeLabel(step)?`<small>${esc(stepTimeLabel(step))}</small>`:''}</div>
    ${teamPatientMetaView(patient)}
    ${canEditTeam()?`<button class="secondary-btn" data-action="edit-incoming" data-patient="${esc(patient.id)}">Редактировать поручение</button>`:''}
    ${patientCareFlags(patient).length?`<div class="care-flag-badges">${patientCareFlags(patient).map(item=>`<span>${item.icon} ${esc(item.label)}</span>`).join('')}</div>`:''}
    ${canOperateTeam()?`<div class="incoming-actions"><button class="primary-btn" data-action="accept-incoming" data-patient="${patient.id}">Принять в очередь</button><button class="secondary-btn" data-action="reject-incoming" data-patient="${patient.id}">Отклонить</button></div>`:'<p class="inbox-role-note">Ожидает решения санитара</p>'}
  </article>`;
}
function rejectedIncomingCard(patient) {
  const step=currentStep(patient);
  return `<article class="incoming-card rejected-card">
    <div class="incoming-head"><div><div class="patient-name">${esc(patient.surname)} <span class="patient-room">· п.${esc(patient.room||'?')}</span></div><small>${esc(departmentLabel(patient.departmentId))}${patient.inboxResolvedAt?` · отклонено ${fmtClock(patient.inboxResolvedAt)}`:''}</small></div><span class="badge rejected">ОТКЛОНЕНО</span></div>
    <div class="incoming-task"><span>Поручение</span><b>${esc(step?.title||'Уточнить')}</b>${stepTimeLabel(step)?`<small>${esc(stepTimeLabel(step))}</small>`:''}</div>
    ${canOperateTeam()?`<div class="incoming-actions single"><button class="secondary-btn" data-action="restore-incoming" data-patient="${patient.id}">Вернуть в «Новое»</button></div>`:'<p class="inbox-role-note">Вернуть поручение может санитар или владелец смены</p>'}
  </article>`;
}
function inboxView() {
  const incoming=pendingIncoming();
  const rejected=rejectedIncoming();
  return `<section class="inbox-intro"><p>Сюда можно отправить запись с поста или оставить её себе на подтверждение.</p></section>
    <div class="section-head"><h2>Ожидают решения</h2><span>${incoming.length}</span></div>
    <div class="patient-list">${incoming.length?incoming.map(incomingCard).join(''):'<div class="empty">Новых поручений нет</div>'}</div>
    <details class="rejected-incoming" ${rejected.length?'':'open'}><summary><span>Отклонённые</span><strong>${rejected.length}</strong><i class="toggle-chevron" aria-hidden="true"></i></summary><div class="patient-list">${rejected.length?rejected.map(rejectedIncomingCard).join(''):'<div class="empty compact-empty">Отклонённых поручений нет</div>'}</div></details>`;
}

function directionsView() {
  const dirs = [{id:'all',label:'Все'}, ...getDirections(), {id:'other',label:'Другое'}];
  const patients = state.patients.filter(patient=>patientMatchesDepartment(patient)&&patientMatchesBlock(patient)&&patientMatchesSearch(patient)&&patient.steps.some(step=>stepMatchesDirection(step,direction)));
  const statusFor=patient=>direction==='all'?(patient.steps.some(step=>['in_progress','in_or','pickup'].includes(step.state))?'working':patient.steps.some(step=>!isTerminalStep(step))?'waiting':'handled'):directionPatientStatus(patient,direction);
  const working=sortPatients(patients.filter(patient=>statusFor(patient)==='working'));
  const waiting=sortPatients(patients.filter(patient=>statusFor(patient)==='waiting'));
  const finished=patients.flatMap(patient=>patient.steps.filter(step=>stepMatchesDirection(step,direction)&&step.state==='done').map(step=>({patient,step})));
  const stopped=patients.flatMap(patient=>patient.steps.filter(step=>stepMatchesDirection(step,direction)&&isStoppedStep(step)).map(step=>({patient,step})));
  const outcomeRows=records=>records.map(({patient,step})=>`<div class="history-step"><b>${esc(patient.surname)} · п.${esc(patient.room||'?')}</b><p>${esc(step.title||typeLabel(step.type))} · ${step.state==='postponed'?'Перенесено':step.state==='cancelled'?'Отменено':'Выполнено'}${step.finishedAt?' · '+fmtClock(step.finishedAt):''}</p><button class="secondary-btn" data-action="details" data-patient="${esc(patient.id)}">Карточка</button></div>`).join('');
  const visibleSteps=state.patients.filter(p=>patientMatchesDepartment(p)&&patientMatchesBlock(p)&&patientMatchesSearch(p)).flatMap(p=>p.steps);
  const countFor=id=>{
    const steps=visibleSteps.filter(step=>stepMatchesDirection(step,id));
    return steps.filter(step=>!isTerminalStep(step)).length;
  };
  return `
    ${activeSearchView()}
    <div class="section-head directions-head"><div><h2>По направлениям</h2><span>Осталось процедур</span></div><button class="secondary-btn manage-directions-btn" data-action="manage-directions">Настроить</button></div>
    <div class="direction-filters filters" role="tablist" aria-label="Направления">${dirs.map(item=>`<button class="chip ${direction===item.id?'active':''}" data-direction="${esc(item.id)}" role="tab" aria-selected="${direction===item.id}"><span>${esc(item.label)}</span><b>${countFor(item.id)}</b></button>`).join('')}</div>
    ${departmentFiltersView(true)}
    ${working.length?`<div class="section-head status-section working"><h2>В работе</h2><span>${working.length}</span></div><div class="patient-list">${working.map(compactPatientCard).join('')}</div>`:''}
    <div class="section-head status-section waiting"><h2>Ожидают</h2><span>${waiting.length}</span></div>
    <div class="patient-list">${waiting.map(compactPatientCard).join('')||'<div class="empty compact-empty">Никого не ожидает</div>'}</div>
    <details id="handled-direction-${esc(direction)}" class="rejected-incoming">
      <summary><span>Сделано</span><strong>${finished.length}</strong><i class="toggle-chevron" aria-hidden="true"></i></summary>
      <div class="patient-list">${outcomeRows(finished)||'<div class="empty compact-empty">Пока ничего</div>'}</div>
    </details>
    ${stopped.length?`<details id="stopped-direction-${esc(direction)}" class="rejected-incoming"><summary>Отменено и перенесено <strong>${stopped.length}</strong></summary>${outcomeRows(stopped)}</details>`:''}
  `;
}

function directionPatientStatus(patient, directionId) {
  const steps=(patient.steps||[]).filter(step=>stepMatchesDirection(step,directionId));
  if(steps.some(step=>['in_progress','in_or','pickup'].includes(step.state))) return 'working';
  if(steps.some(step=>!isTerminalStep(step))) return 'waiting';
  return steps.some(isTerminalStep) ? 'handled' : '';
}
function directionRegistryGroup(item) {
  const patients=sortPatients(state.patients.filter(patient=>patientMatchesDepartment(patient)&&patientMatchesSearch(patient)&&directionPatientStatus(patient,item.id)));
  const working=patients.filter(patient=>directionPatientStatus(patient,item.id)==='working');
  const waiting=patients.filter(patient=>directionPatientStatus(patient,item.id)==='waiting');
  const handled=patients.filter(patient=>directionPatientStatus(patient,item.id)==='handled');
  const content=(title,list,kind)=>`<section class="registry-section ${kind}"><div class="registry-section-head"><b>${title}</b><span>${list.length}</span></div>${list.length?`<div class="patient-list">${list.map(compactPatientCard).join('')}</div>`:'<div class="registry-empty">Нет</div>'}</section>`;
  return `<details id="direction-${esc(item.id)}" class="direction-group ${patients.length?'has-items':''}" data-direction-group="${esc(item.id)}" ${item.id==='operation'&&patients.length?'open':''}>
    <summary><div><span class="direction-mark ${esc(item.id)}" aria-hidden="true"></span><b>${esc(item.label)}</b></div><span class="direction-total">${patients.length}</span><i class="toggle-chevron" aria-hidden="true"></i></summary>
    <div class="direction-group-body">${content('В работе',working,'working')}${content('Ожидают',waiting,'waiting')}${content('Обработано',handled,'handled')}</div>
  </details>`;
}

function contactsView() {
  const departments=[{id:'all',label:'Все отделения'},...getDepartments(),{id:'none',label:'Без отделения'}];
  const roles=[{id:'all',label:'Все роли'},...CONTACT_ROLES];
  const contacts=getContacts()
    .filter(contact=>contactDepartmentFilter==='all'||(contactDepartmentFilter==='none'?!contact.departmentId:contact.departmentId===contactDepartmentFilter))
    .filter(contact=>contactRoleFilter==='all'||contact.role===contactRoleFilter)
    .filter(contact=>contactMatchesSearch(contact))
    .sort((a,b)=>a.name.localeCompare(b.name,'ru'));
  return `<div class="contacts-toolbar"><div><h2>Контакты отделений</h2><span>${getContacts().length} сохранено</span></div><button class="primary-btn contact-add-btn" data-action="contact-add">＋ Добавить</button></div>
    ${activeSearchView()}
    <div class="filter-caption">Отделение</div><div class="filters">${departments.map(item=>`<button class="chip ${contactDepartmentFilter===item.id?'active':''}" data-contact-department="${esc(item.id)}">${esc(item.label)}${item.id===ownDepartmentId()?' · наше':''}</button>`).join('')}</div>
    <div class="filter-caption">Роль</div><div class="filters">${roles.map(item=>`<button class="chip ${contactRoleFilter===item.id?'active':''}" data-contact-role="${esc(item.id)}">${esc(item.label)}</button>`).join('')}</div>
    <div class="contact-list">${contacts.map(contactCard).join('')||'<div class="empty compact-empty">Добавь врача, медсестру или санитара — номер будет доступен в одно нажатие</div>'}</div>`;
}
function contactCard(contact) {
  const href=phoneHref(contact.phone);
  return `<article class="contact-card"><div class="contact-copy"><div class="contact-name">${esc(contact.name)}</div><div class="contact-meta"><span>${esc(contactRoleLabel(contact.role))}</span><span>${esc(departmentLabel(contact.departmentId))}${contact.departmentId===ownDepartmentId()?' · наше':''}</span>${contact.phone?`<span>${esc(contact.phone)}</span>`:''}</div>${contact.note?`<p>${esc(contact.note)}</p>`:''}</div><div class="contact-actions">${href?`<a class="call-btn" href="${esc(href)}" aria-label="Позвонить ${esc(contact.name)}">☎</a>`:''}<button class="secondary-btn contact-edit-btn" data-action="contact-edit" data-contact="${esc(contact.id)}" aria-label="Редактировать ${esc(contact.name)}">✎</button></div></article>`;
}

function historyStepView(step, patient={id:'',steps:[]}, source='current',at=Date.now()) {
  const facts = stepHistoryFacts(step,at);
  const stopped = isStoppedStep(step);
  const status = step.state === 'done' ? 'Готово' : step.state === 'cancelled' ? 'Отменено' : step.state === 'postponed' ? 'Перенесено' : ['in_progress','in_or','pickup'].includes(step.state) ? 'В работе' : 'Ожидает';
  const timeline = [];
  if (facts.operation) {
    if (facts.preopCheckedAt) timeline.push(`проверка перед операцией ${fmtClock(facts.preopCheckedAt)}`);
    if (facts.startedAt) timeline.push(`взял из палаты ${fmtClock(facts.startedAt)}`);
    if (facts.arrivedAt) timeline.push(`доставлен ${fmtClock(facts.arrivedAt)}`);
    if (facts.duration !== null) timeline.push(`в оперблоке ${fmtDuration(facts.duration)}`);
    if (facts.readyAt) timeline.push(`вызов ${fmtClock(facts.readyAt)}`);
    if (facts.pickedUpAt) timeline.push(`забран ${fmtClock(facts.pickedUpAt)}`);
    if (facts.travelDuration !== null) timeline.push(`в пути ${fmtDuration(facts.travelDuration)}`);
    if (!stopped && facts.finishedAt) timeline.push(`${facts.destination || 'завершено'} ${fmtClock(facts.finishedAt)}`);
  } else if (stopped) {
    if (facts.startedAt) timeline.push(`начато ${fmtClock(facts.startedAt)}`);
    if (facts.duration !== null) timeline.push(fmtDuration(facts.duration));
  } else {
    if (facts.startedAt && facts.finishedAt) timeline.push(`${fmtClock(facts.startedAt)}–${fmtClock(facts.finishedAt)}`);
    else if (facts.startedAt) timeline.push(`начато ${fmtClock(facts.startedAt)}`);
    else if (facts.finishedAt) timeline.push(`завершено ${fmtClock(facts.finishedAt)}`);
    if (facts.duration !== null) timeline.push(fmtDuration(facts.duration));
  }
  if (stopped) timeline.push(`${status}${facts.finishedAt ? ` ${fmtClock(facts.finishedAt)}` : ''}`);
  if (facts.externalHelper) timeline.push(`помог: ${facts.externalHelper}`);
  if (!timeline.length) timeline.push(step.state === 'done' ? 'выполнено · время не записано' : 'время пока не записано');
  return `<div class="history-step ${stopped?'stopped':step.state==='done'?'done':['in_progress','in_or','pickup'].includes(step.state)?'running':''}">
    <div class="history-step-head"><b>${esc(facts.title)}</b><span>${status}</span></div>
    <p>${timeline.map(esc).join(' · ')}</p>
    <small>Перед выходом: ${esc(facts.startDocuments)} · при завершении: ${esc(facts.finishDocuments)}</small>
    ${isHistoryStep(step)?`<button class="history-restore-btn" data-action="restore-step" data-patient="${esc(patient.id)}" data-step="${esc(step.id)}" data-source="${esc(source)}">${currentStep(patient)?'Добавить повторно':'Вернуть в очередь'}</button>`:''}
  </div>`;
}

function historyPatientCard(patient, source='current') {
  const steps = patient.steps.filter(isHistoryStep);
  if (!steps.length) return '';
  const doctor=patientDoctor(patient);
  return `<article class="history-patient">
    <div class="history-patient-head"><b>${esc(patient.surname || 'Без фамилии')} <span>· п.${esc(patient.room || '?')}</span></b><small>${esc(patient.transport || 'способ не указан')}${doctor?` · врач ${esc(doctor.name)}`:''}</small></div>
    <div class="history-steps">${steps.map(step=>historyStepView(step,patient,source)).join('')}</div>
    ${canEditTeam()?`<button class="secondary-btn" data-action="edit-route" data-patient="${esc(patient.id)}">Добавить этап сегодня</button>`:''}
  </article>`;
}

function shiftCardView(shift, current=false) {
  const patients = (shift.patients||[]).filter(patient=>!current||patient.steps.some(isHistoryStep));
  const progress = shiftProgress(current?patients.map(patient=>({...patient,steps:patient.steps.filter(isHistoryStep)})):patients);
  const source = current ? 'current' : shift.id;
  const datedAt = validTimestamp(shift.closedAt) || validTimestamp(shift.startedAt);
  const label = current ? 'Текущая смена' : datedAt ? new Date(datedAt).toLocaleDateString('ru-RU') : 'Дата не записана';
  const period = current
    ? `с ${fmtClock(shift.startedAt)}`
    : shift.startedAt && shift.closedAt ? `${fmtClock(shift.startedAt)}–${fmtClock(shift.closedAt)}` : shift.startedAt ? `с ${fmtClock(shift.startedAt)}` : shift.closedAt ? `до ${fmtClock(shift.closedAt)}` : 'время не записано';
  const shiftKey = current ? `current-${shift.startedAt}` : `archive-${shift.id || datedAt}`;
  return `<details class="shift-card ${current?'current':''}" data-shift-key="${esc(shiftKey)}">
    <summary><div><b>${label}</b><span>${patients.length} пациентов · ${progress.tasks.handled}/${progress.tasks.total} задач обработано</span></div><div class="shift-period"><small>${period}</small><i class="toggle-chevron" aria-hidden="true"></i></div></summary>
    <div class="shift-details">${patients.map((patient,index)=>current?historyPatientCard(patient,source):archivedRoute(patient,shiftKey,index,source,shift.closedAt)).join('') || '<div class="empty compact-empty">Нет записей</div>'}</div>
  </details>`;
}

function archivedRoute(patient,shiftKey,index,source,closedAt) {
  const events=patient.events||[];
  const route=patient.steps.map(s=>s.title||typeLabel(s.type)).join(' → ');
  return `<details class="shift-card" data-shift-key="${esc(JSON.stringify([shiftKey,patient.id||index]))}">
    <summary><div><b>${esc(patient.surname)} · п.${esc(patient.room||'?')}</b><span>${esc(route||'Маршрут не записан')}</span></div><i class="toggle-chevron" aria-hidden="true"></i></summary>
    <div class="shift-details"><p>${[patient.transport,blockLabel(patient.block),patient.doctorName].filter(Boolean).map(esc).join(' · ')}</p>
    ${patient.steps.map(s=>historyStepView(s,patient,source,closedAt||s.finishedAt||s.startedAt||0)).join('')}
    ${canEditTeam()?`<button class="secondary-btn" data-action="from-archive" data-source="${esc(source)}" data-patient="${esc(patient.id)}">Записать на сегодня</button>`:''}
    <h3>Действия сотрудников</h3>${events.map(e=>`<div class="history-step"><b>${e.at?fmtClock(e.at):'Время не записано'} · ${esc(e.byName||'Имя не записано')}</b><p>${esc(e.text||'')}</p></div>`).join('')||'<p>В этой карточке нет записанных действий.</p>'}
    </div></details>`;
}

function historyView() {
  const archived = state.archive || [];
  return `
    <div class="section-head"><h2>Смены</h2><span>${archived.length + 1}</span></div>
    ${shiftCardView({startedAt:state.shiftStartedAt,patients:state.patients},true)}
    <div class="section-head"><h2>Прошлые смены</h2><span>${archived.length}</span></div>
    <div class="shift-list">${archived.length ? archived.slice().reverse().map(shift=>shiftCardView(shift)).join('') : '<div class="empty">Завершённые смены появятся здесь</div>'}</div>
  `;
}

function cloudStatusLabel() {
  if (!cloud.session) return navigator.onLine ? 'Только на этом устройстве' : 'Офлайн · только на устройстве';
  return ({ synced:'Синхронизировано', syncing:'Синхронизация…', pending:'Есть несохранённые изменения', offline:'Офлайн · синхронизируем позже', error:'Ошибка синхронизации', conflict:'Нужно выбрать версию' })[cloud.status] || 'Облако подключено';
}
function cloudSettingsView() {
  if (!cloud.session) return `<section class="settings-card cloud-card">
    <div class="settings-card-head"><h2>Облачное хранение</h2><span>${cloudStatusLabel()}</span></div>
    <p>Войди, чтобы смены сохранялись в Supabase и открывались на другом устройстве. Без входа MedFlow по-прежнему работает локально и офлайн.</p>
    ${cloud.message?`<p class="cloud-message">${esc(cloud.message)}</p>`:''}
    <button class="primary-btn" data-action="cloud-auth">Войти или создать аккаунт</button>
  </section>`;
  return `<section class="settings-card cloud-card">
    <div class="settings-card-head"><h2>Облачное хранение</h2><span class="cloud-status ${esc(cloud.status)}">${cloudStatusLabel()}</span></div>
    <p><b>${esc(sessionEmail())}</b><br>Локальная копия остаётся на телефоне, а изменения отправляются в защищённое хранилище при появлении сети.</p>
    ${cloud.message?`<p class="cloud-message">${esc(cloud.message)}</p>`:''}
    <div class="settings-actions"><button class="primary-btn" data-action="cloud-sync" ${cloud.syncing?'disabled':''}>Синхронизировать сейчас</button><button class="secondary-btn" data-action="cloud-logout">Выйти</button></div>
  </section>`;
}

function teamSettingsView() {
  if(!cloud.session) return `<section class="settings-card team-settings-card"><div class="settings-card-head"><h2>Общая смена</h2><span>нужен аккаунт</span></div><p>Войди в облако выше, чтобы создать смену или подключиться по одноразовому коду.</p></section>`;
  if(!activeTeamShift()) return `<section class="settings-card team-settings-card"><div class="settings-card-head"><h2>Общая смена</h2><span>не подключена</span></div><p>Создай смену для своего отделения или введи код от владельца. Личные данные останутся отдельной копией.</p><div class="settings-actions"><button class="primary-btn" data-action="team-create-open">Создать смену</button><button class="secondary-btn" data-action="team-join-open">Ввести код</button></div></section>`;
  const actor=currentActor();
  const members=team.members.map(member=>`<div class="team-member"><div><b>${esc(member.display_name)}</b><span>${esc(roleLabel(member.role))}${member.user_id===actor.id?' · это вы':''} · ${esc(memberConnection(member))}</span></div>${canManageTeam()&&member.user_id!==actor.id?`<button class="secondary-btn" data-action="team-member-open" data-member="${esc(member.user_id)}">Права</button>`:''}</div>`).join('');
  const connection=team.liveStatus==='live'?'онлайн':team.liveStatus==='reconnecting'?'переподключение':'не в эфире';
  const liveLabel=`${connection} · ошибок синхронизации с открытия: ${syncFailures}/${syncChecks}`;
  return `<section class="settings-card team-settings-card active"><div class="settings-card-head"><h2>${esc(team.title||'Общая смена')}</h2><span>${esc(roleLabel(teamRole()))} · ${liveLabel}</span></div><p>Очередь обновляется между участниками в реальном времени. Открытая форма не перезаписывается входящими изменениями.</p><div class="team-members">${members||'<div class="team-member"><span>Загружаем участников…</span></div>'}</div>${team.invite?`<div class="invite-code"><span>Одноразовый код · ${esc(roleLabel(team.invite.role))}</span><b>${esc(team.invite.code)}</b><button class="secondary-btn" data-action="team-copy-code" data-code="${esc(team.invite.code)}">Копировать</button></div>`:''}<div class="settings-actions">${canManageTeam()?'<button class="primary-btn" data-action="team-invite-open">Пригласить</button>':''}<button class="secondary-btn" data-action="team-refresh">Обновить</button><button class="danger-btn" data-action="team-leave-open">${canManageTeam()?'Закрыть смену':'Покинуть'}</button></div>${team.error?`<p class="cloud-message">${esc(team.error)}</p>`:''}</section>`;
}

function notificationSettingsView() {
  const permission=notificationPermission();
  const permissionLabel=permission==='granted'?'разрешены':permission==='denied'?'запрещены браузером':permission==='unsupported'?'не поддерживаются':'нужно разрешение';
  const permissionButton=permission==='granted'?'<button class="secondary-btn" data-action="notifications-test">Проверить уведомление</button>':permission==='unsupported'?'':'<button class="primary-btn" data-action="notifications-enable">Разрешить уведомления</button>';
  return `<section class="settings-card notification-card">
    <div class="settings-card-head"><h2>Уведомления</h2><span>${permissionLabel}</span></div>
    <p>Обычные новые поручения приходят без тревожной пометки. Срочные и назначенные по времени выделяются как важные.</p>
    <div class="notification-settings">
      <label><span>Какие поручения показывать</span><select data-notification-level>
        <option value="all" ${uiState.notificationLevel==='all'?'selected':''}>Все новые поручения</option>
        <option value="important" ${uiState.notificationLevel==='important'?'selected':''}>Только важные</option>
        <option value="urgent" ${uiState.notificationLevel==='urgent'?'selected':''}>Только срочные</option>
        <option value="operation" ${uiState.notificationLevel==='operation'?'selected':''}>С операцией в маршруте</option>
        <option value="timed" ${uiState.notificationLevel==='timed'?'selected':''}>Ко времени</option>
        <option value="off" ${uiState.notificationLevel==='off'?'selected':''}>Выключить</option>
      </select></label>
      <small>Важные поручения включают срочные, операции и задачи ко времени.</small>
    </div>
    <fieldset class="notification-leads" ${uiState.notificationLevel==='off'?'disabled':''}>
      <legend>Напоминать до указанного времени</legend>
      <div>${NOTIFICATION_LEAD_OPTIONS.map(lead=>`<label><input type="checkbox" data-notification-lead value="${lead}" ${(uiState.notificationLeadTimes||[]).includes(lead)?'checked':''}><span>${lead===0?'В момент начала':`За ${lead} мин`}</span></label>`).join('')}</div>
      <small>Для поручений «без времени» отсчёт не создаётся — останется только уведомление о добавлении.</small>
    </fieldset>
    <div class="settings-actions">${permissionButton}${activeTeamShift()&&permission==='granted'?`<button class="secondary-btn" data-action="push-enable">${pushConfigured()?'Обновить подписку телефона':'Получать при закрытом MedFlow'}</button>`:''}</div>
  </section>`;
}

function settingsView() {
  const buttonPosition = addButtonPosition();
  const thresholds = waitThresholds();
  return `
    ${cloudSettingsView()}
    ${teamSettingsView()}
    ${notificationSettingsView()}
    <section class="settings-card">
      <div class="settings-card-head"><h2>Отделения</h2><span>${getDepartments().length} в списке</span></div>
      <p>Наше отделение: <b>${esc(departmentLabel(ownDepartmentId()))}</b>. Оно выбирается по умолчанию для новых пациентов.</p>
      <button class="secondary-btn" data-action="manage-departments">Настроить отделения</button>
    </section>
    <section class="settings-card">
      <div class="settings-card-head"><h2>Резервная копия</h2><span>файл на телефоне или ПК</span></div>
      <p>Скачай всю текущую смену, историю и настройки. Файл можно восстановить на этом или другом устройстве.</p>
      <div class="settings-actions backup-actions"><button class="primary-btn" data-action="export-backup">Скачать смену</button><button class="secondary-btn" data-action="import-backup">Восстановить из файла</button></div>
    </section>
    <section class="settings-card">
      <div class="settings-card-head"><h2>Быстрая запись</h2><span>положение кнопки «＋»</span></div>
      <p>Выбери, где удобнее держать кнопку добавления на экранах «Сегодня» и «Направления».</p>
      <div class="position-options">
        <button class="position-option ${buttonPosition==='floating'?'active':''}" data-action="set-add-position" data-position="floating" aria-pressed="${buttonPosition==='floating'}"><b>Справа снизу</b><span>Поверх экрана, над навигацией</span></button>
        <button class="position-option ${buttonPosition==='inline'?'active':''}" data-action="set-add-position" data-position="inline" aria-pressed="${buttonPosition==='inline'}"><b>В верхней строке</b><span>Рядом с прогрессом или заголовком</span></button>
      </div>
    </section>
    <section class="settings-card">
      <div class="settings-card-head"><h2>Ожидание в оперблоке</h2><span>цвет таймера</span></div>
      <p>Это только напоминание по прошедшему времени, а не оценка состояния пациента или срочности.</p>
      <form id="threshold-form" class="threshold-form">
        <label><span>Жёлтый после, мин</span><input name="warning" type="number" inputmode="numeric" min="1" max="720" value="${thresholds.warningMinutes}" required /></label>
        <label><span>Красный после, мин</span><input name="critical" type="number" inputmode="numeric" min="2" max="1440" value="${thresholds.criticalMinutes}" required /></label>
        <button type="submit" class="secondary-btn" data-action="save-thresholds">Сохранить пороги</button>
      </form>
    </section>
    <section class="settings-card">
      <div class="settings-card-head"><h2>Смена и данные</h2><span>служебные действия</span></div>
      <div class="settings-actions"><button class="primary-btn" data-action="new-shift">Начать новую пустую смену</button><button class="danger-btn" data-action="reset">Вернуть демонстрационные данные</button></div>
    </section>
    <details class="about-panel">
      <summary><div><b>О MedFlow</b><span>для кого и зачем создан прототип</span></div><i class="toggle-chevron" aria-hidden="true"></i></summary>
      <div class="about-content">
        <p><b>MedFlow</b> — личный рабочий прототип для координации перемещений пациентов, операций и процедур в течение смены.</p>
        <p><b>Для кого.</b> Первая версия сделана для сотрудника хирургического отделения, который подаёт и забирает пациентов и одновременно держит в голове несколько поручений.</p>
        <p><b>Зачем.</b> Чтобы быстрее видеть следующую задачу, не терять изменения плана и хранить цепочку «ЭКГ → рентген → операция → палата» в одном месте.</p>
        <p><b>Автор идеи.</b> Сотрудник стационара, ежедневно работающий с внутрибольничной транспортировкой пациентов.</p>
        <p class="about-note">Это личный MVP, а не официальная медицинская система. Он не назначает клинический приоритет. Без входа данные хранятся только на устройстве; после входа — ещё и в личной защищённой записи Supabase.</p>
      </div>
    </details>
  `;
}

function patientBadgesView(p, urgent=false) {
  const operation=hasTodayOperation(p);
  return `${urgent?`<span class="badge urgent">${iconView('siren','badge-icon')}СРОЧНО</span>`:''}${operation?`<span class="badge operation">${iconView('stethoscope','badge-icon')}ОПЕРАЦИЯ</span>`:''}${operation&&p.block?`<span class="badge ${p.block}">${blockLabel(p.block)}</span>`:''}${p.pinned?'<span class="badge warn">СЛЕДУЮЩИЙ</span>':''}`;
}

function transportIconName(value='') {
  const text=String(value).toLowerCase();
  if(text.includes('крес')) return 'armchair';
  if(text.includes('катал')||text.includes('леж')) return 'bed-single';
  if(text.includes('пеш')||text.includes('ходит')||text.includes('сам')) return 'footprints';
  return 'route';
}

function compactPatientCard(p, variant='') {
  const step = currentStep(p);
  const lastTerminal = [...p.steps].reverse().find(isTerminalStep);
  const next = nextWaitingStep(p);
  const urgent = step?.urgent || p.priority === 'urgent';
  const orStep = p.steps.find(s => ['in_or','pickup'].includes(s.state));
  const compactTitle = step?.state === 'in_progress' ? step.title : step ? stepTitle(step) : 'Маршрут завершён';
  const externalDepartment = externalDepartmentLabel(p);
  return `<article class="patient-card compact-card ${variant==='focus'?'focus-card':''} ${hasTodayOperation(p)?'operation-today':''} ${urgent?'urgent':''}" data-card-details="${esc(p.id)}" tabindex="0" aria-label="Открыть подробности: ${esc(p.surname)}">
    <div class="compact-head">
      <div class="patient-name">${esc(p.surname)} <span class="patient-room">· п.${esc(p.room || '?')}</span>${externalDepartment?` <span class="external-department" title="Другое отделение: ${esc(externalDepartment)}">${esc(externalDepartment)}</span>`:''}</div>
      <div class="badges">${patientBadgesView(p,urgent)}</div>
    </div>
    <div class="compact-body">
      <div class="compact-copy">
        <div class="current-label">Сейчас</div>
        <div class="compact-title">${esc(compactTitle)}</div>
        ${next?`<div class="compact-next">Далее: ${esc(next.title)}</div>`:''}
        ${step ? `<div class="compact-meta"><span>${iconView(transportIconName(p.transport),'meta-icon')}${esc(p.transport || 'уточнить')}</span>${stepTimeLabel(step)?`<span>${iconView('clock','meta-icon')}${esc(stepTimeLabel(step))}</span>`:''}</div>${patientCareFlags(p).length?`<div class="care-flag-badges compact-care-flags">${patientCareFlags(p).map(item=>`<span title="${esc(`${item.label}: ${item.hint}`)}" aria-label="${esc(`${item.label}: ${item.hint}`)}">${item.icon}</span>`).join('')}</div>`:''}` : ''}
        ${step?.externalHelper?`<div class="compact-external-helper">${step.externalHelper.status==='working'?'Выполняет':'Помог'}: ${esc(externalHelperLabel(step))}</div>`:''}
        ${teamPatientCompactView(p)}
      </div>
      <div class="compact-controls">
        ${operationTimersView(orStep)}
        ${step && canOperateTeam() ? `<button class="primary-btn" data-action="advance" data-patient="${p.id}">${actionLabel(step)}</button>${canContinueNow(p)?`<button class="secondary-btn continue-btn" data-action="advance-next" data-patient="${p.id}">Дальше: ${esc(next.title)}</button>`:''}` : !step && lastTerminal && canOperateTeam() ? `<button class="secondary-btn restore-btn" data-action="restore-step" data-patient="${p.id}" data-step="${lastTerminal.id}" data-source="current">Вернуть в очередь</button>` : ''}
      </div>
    </div>
  </article>`;
}

function teamPatientCompactView(patient) {
  if(workMode()!=='team') return '';
  const accepted=actorName(patient.acceptedBy,patient.acceptedByName);
  const assigned=actorName(patient.assignedTo,patient.assignedToName);
  const working=['in_progress','in_or','pickup'].includes(currentStep(patient)?.state);
  if(!accepted&&!assigned)return '';
  return `<div class="compact-assignee">${assigned?`${working?'В работе у':'Передано'}: ${esc(assigned)}`:`Принял: ${esc(accepted)}`}</div>`;
}

function teamPatientMetaView(patient) {
  if(workMode()!=='team') return '';
  const bits=[];
  const working=['in_progress','in_or','pickup'].includes(currentStep(patient)?.state);
  if(patient.createdBy||patient.createdByName) bits.push(`Добавил: ${actorName(patient.createdBy,patient.createdByName)||'сотрудник'}`);
  if(patient.acceptedBy||patient.acceptedByName) bits.push(`Принял: ${actorName(patient.acceptedBy,patient.acceptedByName)||'сотрудник'}`);
  if(patient.assignedTo||patient.assignedToName) bits.push(`${working?'В работе у':'Передано'}: ${actorName(patient.assignedTo,patient.assignedToName)||'сотрудник'}`);
  return bits.length?`<div class="team-patient-meta">${bits.map((text,index)=>`<span class="${index===bits.length-1&&patient.assignedTo?'assigned':''}">${esc(text)}</span>`).join('')}</div>`:'';
}

function patientCard(p) {
  const step = currentStep(p);
  const urgent = step?.urgent || p.priority==='urgent';
  const orStep = p.steps.find(s=>['in_or','pickup'].includes(s.state));
  const missing = patientMissingFields(p);
  return `<article class="patient-card ${hasTodayOperation(p)?'operation-today':''} ${urgent?'urgent':''}">
    <div class="patient-top">
      <div class="row between"><div><div class="patient-name">${esc(p.surname)} <span class="patient-room">· п.${esc(p.room||'?')}</span></div></div>
      <div class="badges">${patientBadgesView(p,urgent)}</div></div>
    </div>
    <div class="route">${p.steps.map((s,i)=>`<span class="step ${s.state==='done'?'done':s===step?'active':''}"><i>${s.state==='done'?'✓':i+1}</i>${esc(s.title)}</span>`).join('')}</div>
    <div class="current">
      <div class="row between"><div><div class="current-label">${step?'Текущий этап':'Маршрут завершён'}</div><div class="current-title">${step?esc(stepTitle(step)):'Всё выполнено'}</div></div>${operationTimersView(orStep)}</div>
      <div class="meta"><span>${iconView(transportIconName(p.transport),'meta-icon')}${esc(p.transport||'Способ уточнить')}</span>${stepTimeLabel(step)?`<span>${iconView('clock','meta-icon')}${esc(stepTimeLabel(step))}</span>`:''}</div>
      ${patientCareFlags(p).length?`<div class="care-flag-badges">${patientCareFlags(p).map(item=>`<span>${item.icon} ${esc(item.label)}</span>`).join('')}</div>`:''}
      ${missing.length?`<button class="missing-data" data-action="edit-patient" data-patient="${esc(p.id)}">⚠ Уточнить: ${esc(missing.join(', '))}</button>`:''}
      ${p.note?`<div class="note">${esc(p.note)}</div>`:''}
      ${step ? `<div class="actions"><button class="primary-btn" data-action="advance" data-patient="${p.id}">${actionLabel(step)}</button><button class="secondary-btn" data-action="pin" data-patient="${p.id}">${p.pinned?'Снять':'Следующей'}</button><button class="secondary-btn" data-action="more" data-patient="${p.id}">•••</button></div>`:''}
    </div>
  </article>`;
}

function documentChoice(name, stage, title) {
  const taken = stage === 'finish' ? 'Забрал историю / талон / направление' : 'Взял историю / талон / направление';
  return `<fieldset class="document-choice"><legend>${esc(title)}</legend>
    <label><input required type="radio" name="${name}" value="taken" /><span><b>${taken}</b><small>Отметка сохранится со временем телефона</small></span></label>
    <label><input required type="radio" name="${name}" value="not_required" /><span><b>Не требуется</b><small>Для этого этапа документы не нужны</small></span></label>
  </fieldset>`;
}

function preopChecklistView() {
  return `<fieldset class="document-choice preop-checklist"><legend>Перед выходом на операцию</legend>
    <p>Отметь после проверки или уточнения у медперсонала:</p>
    <label><input required type="checkbox" name="preop-dentures" /><span><b>Съёмные зубные протезы сняты или отсутствуют</b><small>В том числе съёмные «челюсти»</small></span></label>
    <label><input required type="checkbox" name="preop-jewelry" /><span><b>Украшения и часы сняты или отсутствуют</b><small>Цепочки, серьги, кольца, пирсинг и другие съёмные предметы</small></span></label>
    <label><input required type="checkbox" name="preop-belongings" /><span><b>Другие съёмные вещи уточнены</b><small>Очки, слуховой аппарат и личные вещи — по указанию медперсонала</small></span></label>
  </fieldset>`;
}

function modalView() {
  if(modal.type==='team-create'||modal.type==='team-join') {
    const joining=modal.type==='team-join';
    return `<div class="modal-backdrop" data-action="close"><section class="modal team-modal" onclick="event.stopPropagation()"><h2>${joining?'Подключиться к смене':'Создать общую смену'}</h2><p class="modal-sub">${joining?'Код одноразовый. После подключения очередь появится на этом устройстве.':'Ты станешь владельцем и сможешь приглашать сотрудников по ролям.'}</p><form id="team-shift-form" class="form-grid">${joining?'<div class="field full"><label>Код приглашения</label><input name="code" required maxlength="12" autocomplete="one-time-code" autocapitalize="characters" placeholder="Например, A1B2C3D4"></div>':'<div class="field full"><label>Название смены</label><input name="title" required value="Смена ГХО" placeholder="Смена ГХО"></div>'}<div class="field full"><label>Как тебя показывать коллегам</label><input name="display-name" required value="${esc(team.displayName||'')}" placeholder="Например, Михаил"></div>${modal.error?`<p class="form-error full">${esc(modal.error)}</p>`:''}</form><div class="modal-actions"><button class="secondary-btn" data-action="close">Отмена</button><button class="primary-btn" data-action="${joining?'team-join-submit':'team-create-submit'}">${joining?'Подключиться':'Создать'}</button></div></section></div>`;
  }
  if(modal.type==='team-invite') {
    return `<div class="modal-backdrop" data-action="close"><section class="modal team-modal" onclick="event.stopPropagation()"><h2>${modal.welcome?'Смена создана — кого пригласить?':'Пригласить сотрудника'}</h2><p class="modal-sub">Выбери роль. Одноразовый код будет действовать 24 часа.</p><div class="role-options"><button data-action="team-invite-create" data-role="orderly"><b>Санитар</b><span>Принимает, выполняет и передаёт пациентов</span></button><button data-action="team-invite-create" data-role="nurse"><b>Медсестра</b><span>Добавляет и уточняет поручения</span></button><button data-action="team-invite-create" data-role="viewer"><b>Просмотр</b><span>Только видит очередь и статусы</span></button></div>${modal.error?`<p class="form-error">${esc(modal.error)}</p>`:''}<div class="modal-actions"><button class="secondary-btn" data-action="close">${modal.welcome?'Позже':'Закрыть'}</button></div></section></div>`;
  }
  if(modal.type==='team-invite-code') {
    const invite=team.invite;
    if(!invite)return '';
    return `<div class="modal-backdrop" data-action="close"><section class="modal team-modal invite-result-modal" onclick="event.stopPropagation()"><h2>Код приглашения готов</h2><p class="modal-sub">Для роли «${esc(roleLabel(invite.role))}». Код одноразовый и действует 24 часа.</p><div class="invite-result-code">${esc(invite.code)}</div><div class="modal-actions"><button class="secondary-btn" data-action="close">Готово</button><button class="primary-btn" data-action="team-copy-code" data-code="${esc(invite.code)}">Копировать код</button></div></section></div>`;
  }
  if(modal.type==='team-member') {
    const member=memberById(modal.member);if(!member)return '';
    return `<div class="modal-backdrop" data-action="close"><section class="modal team-modal" onclick="event.stopPropagation()"><h2>${esc(member.display_name)}</h2><p class="modal-sub">Изменить права или отключить от общей смены.</p><div class="role-options"><button class="${member.role==='orderly'?'active':''}" data-action="team-member-save" data-member="${esc(member.user_id)}" data-role="orderly"><b>Санитар</b><span>Полная работа с очередью</span></button><button class="${member.role==='nurse'?'active':''}" data-action="team-member-save" data-member="${esc(member.user_id)}" data-role="nurse"><b>Медсестра</b><span>Добавление и уточнение</span></button><button class="${member.role==='viewer'?'active':''}" data-action="team-member-save" data-member="${esc(member.user_id)}" data-role="viewer"><b>Просмотр</b><span>Без изменений</span></button></div><button class="danger-btn full-btn" data-action="team-member-remove" data-member="${esc(member.user_id)}">Отключить от смены</button><div class="modal-actions"><button class="secondary-btn" data-action="close">Закрыть</button></div></section></div>`;
  }
  if(modal.type==='team-leave') {
    const closing=teamRole()==='owner';
    return `<div class="modal-backdrop" data-action="close"><section class="modal confirm-modal" onclick="event.stopPropagation()"><h2>${closing?'Закрыть общую смену?':'Покинуть общую смену?'}</h2><p class="modal-sub">${closing?'Доступ закроется у всех участников. Локальная копия останется на этом устройстве.':'Локальная копия останется на устройстве. Для повторного входа понадобится новый код.'}</p><div class="modal-actions"><button class="secondary-btn" data-action="close">Остаться</button><button class="danger-btn" data-action="team-leave-confirm">${closing?'Закрыть':'Покинуть'}</button></div></section></div>`;
  }
  if(modal.type==='team-handoff') {
    const patient=state.patients.find(item=>item.id===modal.patient);
    const workers=team.members.filter(member=>['owner','orderly'].includes(member.role)&&member.user_id!==cloud.session?.user?.id);
    if(!patient)return '';
    return `<div class="modal-backdrop" data-action="close"><section class="modal team-modal" onclick="event.stopPropagation()"><h2>Передать напарнику в MedFlow</h2><p class="modal-sub">${esc(patient.surname)} · выбранный участник смены получит поручение и уведомление. До его нажатия «Начать» карточка будет помечена «Передано», а не «В работе».</p><div class="role-options">${workers.map(member=>`<button data-action="team-handoff-confirm" data-patient="${esc(patient.id)}" data-member="${esc(member.user_id)}"><b>${esc(member.display_name)}</b><span>${esc(roleLabel(member.role))}</span></button>`).join('')||'<p class="empty compact-empty">Других санитаров в смене пока нет</p>'}</div><div class="modal-actions"><button class="secondary-btn" data-action="close">Отмена</button></div></section></div>`;
  }
  if(modal.type==='confirm-takeover') {
    const patient=state.patients.find(item=>item.id===modal.patient);
    if(!patient)return '';
    const previous=modal.previousName||actorName(patient.assignedTo,patient.assignedToName)||'другого сотрудника';
    return `<div class="modal-backdrop" data-action="close"><section class="modal confirm-modal" onclick="event.stopPropagation()"><h2>Перенять пациента?</h2><p class="modal-sub">${esc(patient.surname)} сейчас в работе у ${esc(previous)}. Перехватывай только если сотрудник не может сам передать пациента — действие сохранится в истории.</p><div class="takeover-warning">После подтверждения ответственным станешь ты. У коллеги пациент освободится.</div><div class="modal-actions"><button class="secondary-btn" data-action="close">Нет, назад</button><button class="danger-btn" data-action="confirm-takeover" data-patient="${esc(patient.id)}">Перенять у ${esc(previous)}</button></div></section></div>`;
  }
  if(modal.type==='external-helper') {
    const patient=state.patients.find(item=>item.id===modal.patient),step=patient&&currentStep(patient);
    if(!patient||!step)return '';
    const operation=isOperationStep(step);
    return `<div class="modal-backdrop" data-action="close"><section class="modal" onclick="event.stopPropagation()"><h2>Помог сотрудник без MedFlow</h2><p class="modal-sub">${esc(patient.surname)} · ${esc(step.title)}. Мы только запишем помощь в карточку и историю — на аккаунт поручение не передаётся.</p><form id="external-helper-form" class="form-grid external-helper-form"><div class="field full"><label>Кто помог</label><select name="helper-role"><option value="orderly">Санитар / санитарка</option><option value="nurse">Медсестра</option><option value="doctor">Врач</option><option value="other">Другой сотрудник</option></select></div><div class="field full"><label>Из какого отделения</label><select name="department">${departmentOptions(patient.departmentId||ownDepartmentId())}</select></div><div class="field full"><label>Имя, если известно</label><input name="helper-name" placeholder="Можно не указывать" /></div><fieldset class="document-choice full"><legend>Что произошло?</legend><label><input required type="radio" name="helper-result" value="working" /><span><b>Передал — сотрудник выполняет</b><small>Этап останется в работе, но не будет закреплён за аккаунтом</small></span></label><label><input required type="radio" name="helper-result" value="done" /><span><b>${operation?'Уже доставил в оперблок':'Уже выполнил этот этап'}</b><small>${operation?'Пациент перейдёт в статус «В оперблоке»':'Текущий этап завершится, откроется следующий'}</small></span></label></fieldset></form><div class="modal-actions"><button class="secondary-btn" data-action="close">Назад</button><button class="primary-btn" data-action="confirm-external-helper" data-patient="${esc(patient.id)}">Сохранить</button></div></section></div>`;
  }
  if(modal.type==='confirm-incoming') {
    const patient=state.incoming.find(item=>item.id===modal.patient), step=patient&&currentStep(patient);
    if(!patient)return '';
    const accepting=modal.decision==='accept';
    return `<div class="modal-backdrop" data-action="close"><section class="modal confirm-modal" onclick="event.stopPropagation()"><h2>${accepting?'Принять поручение?':'Отклонить поручение?'}</h2><p class="modal-sub">${esc(patient.surname)} · п.${esc(patient.room||'?')} · ${esc(step?.title||'Уточнить')}. ${accepting?'После подтверждения поручение появится в основной очереди.':'Поручение переместится в «Отклонённые», откуда его можно будет вернуть.'}</p><div class="modal-actions"><button class="secondary-btn" data-action="close">Нет, назад</button><button class="${accepting?'primary-btn':'danger-btn'}" data-action="confirm-incoming-decision">${accepting?'Да, принять':'Да, отклонить'}</button></div></section></div>`;
  }
  if (modal.type === 'more-menu') {
    const activeMode=Boolean(state.settings.travelMode);
    return `<div class="modal-backdrop" data-action="close"><section class="modal more-menu" onclick="event.stopPropagation()">
      <div class="more-menu-head"><div><h2>Ещё</h2><p class="modal-sub">Разделы и режим отображения</p></div><button class="secondary-btn more-close" data-action="close" aria-label="Закрыть">×</button></div>
      <button class="travel-mode-toggle ${activeMode?'active':''}" data-action="toggle-travel-mode"><span><b>${activeMode?'Режим в пути включён':'Режим в пути'}</b><small>${activeMode?'Крупные действия и минимум второстепенного':'Увеличить главные кнопки и убрать визуальный шум'}</small></span><i>${activeMode?'Вкл':'Выкл'}</i></button>
      <div class="more-links">
        <button data-view="contacts"><b>☎</b><span><strong>Контакты</strong><small>Врачи, посты и отделения</small></span></button>
        <button data-view="history"><b>↶</b><span><strong>История</strong><small>Завершённые смены и маршруты</small></span></button>
        <button data-view="settings"><b>⚙</b><span><strong>Настройки</strong><small>Данные, синхронизация и справочники</small></span></button>
      </div>
    </section></div>`;
  }
  if (modal.type === 'auth-check-email') {
    return `<div class="modal-backdrop"><section class="modal auth-modal auth-result-modal">
      <div class="auth-result-icon" aria-hidden="true">✉</div>
      <h2>Подтверди почту</h2>
      <p>Мы отправили письмо на <b>${esc(modal.email||'указанный email')}</b>.</p>
      <ol><li>Открой письмо от Supabase.</li><li>Нажми кнопку подтверждения.</li><li>Ты вернёшься в MedFlow уже авторизованным.</li></ol>
      <p class="auth-result-hint">Если письма нет, проверь папку «Спам». Эту страницу можно закрыть — данные на устройстве сохранятся.</p>
      <button class="primary-btn auth-submit" data-action="auth-result-signin">Вернуться ко входу</button>
    </section></div>`;
  }
  if (modal.type === 'auth-confirmed') {
    return `<div class="modal-backdrop"><section class="modal auth-modal auth-result-modal">
      <div class="auth-result-icon success" aria-hidden="true">✓</div>
      <h2>Почта подтверждена</h2>
      <p>${modal.email?`Аккаунт <b>${esc(modal.email)}</b> готов.`:'Аккаунт готов.'} MedFlow уже выполнил вход на этом устройстве.</p>
      <button class="primary-btn auth-submit" data-action="auth-result-continue">Продолжить</button>
    </section></div>`;
  }
  if (modal.type === 'cloud-auth') {
    const authMode=['signup','recover'].includes(modal.authMode)?modal.authMode:'signin';
    const isSignup=authMode==='signup';
    const isRecover=authMode==='recover';
    return `<div class="modal-backdrop" data-action="close"><section class="modal auth-modal" onclick="event.stopPropagation()">
      <div class="auth-heading"><div class="auth-mark" aria-hidden="true">M</div><div><h2>${isRecover?'Восстановить пароль':isSignup?'Создать аккаунт':'Войти в MedFlow'}</h2><p class="modal-sub">${isRecover?'Пришлём безопасную ссылку на почту':'Смены будут доступны на телефоне и компьютере'}</p></div></div>
      <div class="auth-benefits"><span>✓ Работает офлайн</span><span>✓ Синхронизирует после подключения</span></div>
      ${!isRecover?`<div class="auth-switch" role="tablist" aria-label="Вход или регистрация">
        <button type="button" role="tab" aria-selected="${!isSignup}" class="${!isSignup?'active':''}" data-action="cloud-auth-mode" data-mode="signin">Вход</button>
        <button type="button" role="tab" aria-selected="${isSignup}" class="${isSignup?'active':''}" data-action="cloud-auth-mode" data-mode="signup">Регистрация</button>
      </div>`:''}
      <form id="cloud-auth-form" class="auth-form" aria-busy="${authBusy}">
        <label class="auth-field"><span>Email</span><input name="email" type="email" inputmode="email" autocomplete="email" required placeholder="name@example.com" ${authBusy?'disabled':''}></label>
        ${!isRecover?`<label class="auth-field"><span>Пароль</span><div class="password-field"><input id="cloud-password" name="password" type="password" autocomplete="${isSignup?'new-password':'current-password'}" required minlength="8" placeholder="Минимум 8 символов" ${authBusy?'disabled':''}><button type="button" data-action="cloud-password-toggle" aria-label="Показать пароль" ${authBusy?'disabled':''}>Показать</button></div></label>`:''}
        ${modal.error?`<p class="form-error auth-error" role="alert">${esc(modal.error)}</p>`:''}
        <button type="submit" class="primary-btn auth-submit ${authBusy?'loading':''}" data-action="${isRecover?'cloud-recover':isSignup?'cloud-signup':'cloud-signin'}" ${authBusy?'disabled':''}>${authBusy?`<i class="button-spinner" aria-hidden="true"></i>${isRecover?'Отправляем…':isSignup?'Создаём аккаунт…':'Входим…'}`:isRecover?'Отправить ссылку':isSignup?'Создать аккаунт':'Войти'}</button>
      </form>
      ${!isSignup&&!isRecover?'<button type="button" class="auth-recover" data-action="cloud-auth-mode" data-mode="recover">Забыл пароль</button>':''}
      ${isRecover?'<button type="button" class="auth-recover" data-action="cloud-auth-mode" data-mode="signin">Вернуться ко входу</button>':''}
      <p class="auth-note">${isRecover?'Ссылка откроет MedFlow и предложит задать новый пароль.':isSignup?'После регистрации может понадобиться подтверждение email.':'Данные на этом устройстве останутся доступны даже без интернета.'}</p>
      <button type="button" class="auth-close" data-action="close">Не сейчас</button>
    </section></div>`;
  }
  if (modal.type === 'password-update') {
    return `<div class="modal-backdrop"><section class="modal auth-modal"><div class="auth-heading"><div class="auth-mark">M</div><div><h2>Новый пароль</h2><p class="modal-sub">Придумай пароль минимум из 8 символов</p></div></div>
      <form id="password-update-form" class="auth-form">
        <label class="auth-field"><span>Новый пароль</span><input name="password" type="password" required minlength="8" autocomplete="new-password"></label>
        <label class="auth-field"><span>Повтори пароль</span><input name="confirm" type="password" required minlength="8" autocomplete="new-password"></label>
        ${modal.error?`<p class="form-error auth-error">${esc(modal.error)}</p>`:''}
        <button class="primary-btn auth-submit" type="submit" data-action="cloud-password-update">Сохранить пароль</button>
      </form></section></div>`;
  }
  if (modal.type === 'sync-conflict') {
    const localCount=modal.localState?.patients?.length||0, remoteCount=modal.remoteState?.patients?.length||0;
    return `<div class="modal-backdrop"><section class="modal confirm-modal"><h2>Изменения на двух устройствах</h2><p class="modal-sub">Облачная версия изменилась после последней синхронизации. Ничего не будет перезаписано без твоего выбора.</p>
      <div class="conflict-versions"><div><b>Это устройство</b><span>${localCount} пациентов</span></div><div><b>Облако</b><span>${remoteCount} пациентов</span></div></div>
      <div class="conflict-actions"><button class="primary-btn" data-action="sync-conflict-merge">Объединить безопасно</button><button class="secondary-btn" data-action="sync-conflict-local">Оставить это устройство</button><button class="secondary-btn" data-action="sync-conflict-remote">Взять облачную версию</button></div>
      <p class="modal-sub">При объединении карточки и этапы с обоих устройств сохранятся; для одного и того же этапа берётся более поздний статус.</p></section></div>`;
  }
  if (modal.type === 'import-backup-confirm') {
    return `<div class="modal-backdrop" data-action="close"><section class="modal confirm-modal" onclick="event.stopPropagation()"><h2>Восстановить копию?</h2><p class="modal-sub">В файле: ${modal.importState?.patients?.length||0} пациентов в текущей смене и ${modal.importState?.archive?.length||0} прошлых смен. Текущие данные будут заменены.</p><div class="modal-actions"><button class="secondary-btn" data-action="close">Отмена</button><button class="primary-btn" data-action="confirm-import-backup">Восстановить</button></div></section></div>`;
  }
  if (modal.type === 'documents') {
    const p = state.patients.find(x => x.id === modal.patient);
    const step = p && currentStep(p);
    const next = p && nextWaitingStep(p);
    if (!p || !step) return '';
    const mode = modal.mode;
    const title = mode === 'start' ? 'Начало сопровождения' : mode === 'finish' ? 'Перед завершением' : mode === 'continue' ? 'Перейти к следующему этапу' : mode === 'handoff' ? 'Перед передачей' : mode === 'stop' ? (modal.stopAction === 'postpone-step' ? 'Перед переносом' : 'Перед отменой') : 'Перед забором пациента';
    const subtitle = mode === 'continue' && next ? `${step.title} → ${next.title}` : mode === 'start' ? `Погрузка / выход · ${step.title}` : step.title;
    const needsStart = ['start','continue'].includes(mode);
    const needsFinish = ['finish','continue','operation-pickup','handoff','stop'].includes(mode);
    const needsPreopCheck = mode === 'start' && isOperationStep(step);
    return `<div class="modal-backdrop" data-action="close"><section class="modal document-modal" onclick="event.stopPropagation()">
      <h2>${title}</h2><p class="modal-sub">${esc(subtitle)} · выбери один вариант в каждом блоке</p>
      <form id="documents-form" class="document-form">
        ${needsPreopCheck?preopChecklistView():''}
        ${needsFinish?documentChoice('finish-documents','finish','Что с документами при завершении?'):''}
        ${needsStart?documentChoice('start-documents','start',mode==='continue'?'Что взять на следующий этап?':'Что взять с собой?'):''}
      </form>
      <div class="modal-actions"><button class="secondary-btn" data-action="close">Назад</button><button class="primary-btn" data-action="confirm-documents">Подтвердить</button></div>
    </section></div>`;
  }
  if (modal.type === 'details') {
    const p = state.patients.find(x => x.id === modal.patient);
    if (!p) return '';
    return `<div class="modal-backdrop" data-action="close"><section class="modal" onclick="event.stopPropagation()">
      <div class="row between"><div><h2>${esc(p.surname)} · палата ${esc(p.room || 'уточнить')}</h2><p class="modal-sub">Полная карточка пациента</p></div>${hasTodayOperation(p)&&p.block?`<span class="badge ${p.block}">${blockLabel(p.block)}</span>`:''}</div>
      <div class="detail-block"><div class="current-label">Маршрут на сегодня</div><div class="route-detail">${p.steps.map((s,i)=>`<div class="route-detail-item ${s.state==='done'?'done':s===currentStep(p)?'active':''}"><span>${s.state==='done'?'✓':i+1}</span><b>${esc(s.title)}${stepTimeLabel(s)?` <small>· ${esc(stepTimeLabel(s))}</small>`:''}</b></div>`).join('')}</div></div>
      <div class="detail-grid">
        <button class="detail-field" data-action="edit-patient-field" data-patient="${p.id}" data-field="department" aria-label="Изменить отделение"><span>Отделение</span><b>${esc(departmentLabel(p.departmentId))}${isOwnDepartment(p)?' · наше':''}</b><i>Изменить</i></button>
        <button class="detail-field" data-action="edit-patient-field" data-patient="${p.id}" data-field="doctor" aria-label="Изменить врача"><span>Врач</span><b>${esc(patientDoctor(p)?.name||'Не указан')}</b><i>Изменить</i></button>
        <button class="detail-field" data-action="edit-patient-field" data-patient="${p.id}" data-field="transport" aria-label="Изменить способ передвижения"><span>Передвижение</span><b>${esc(p.transport || 'Не указано')}</b><i>Изменить</i></button>
        <button class="detail-field" data-action="edit-patient-field" data-patient="${p.id}" data-field="urgent" aria-label="Изменить приоритет"><span>Приоритет</span><b>${p.priority==='urgent'?'Срочный':hasTodayOperation(p)?'Операция сегодня':'Обычный'}</b><i>Изменить</i></button>
      </div>
      ${teamPatientMetaView(p)}
      ${currentStep(p)?.externalHelper?`<div class="external-helper-note">${currentStep(p).externalHelper.status==='working'?'Выполняет':'Помог'}: <b>${esc(externalHelperLabel(currentStep(p)))}</b></div>`:''}
      ${patientMissingFields(p).length?`<div class="detail-warning">⚠ Уточнить: ${esc(patientMissingFields(p).join(', '))}</div>`:''}
      ${patientCareFlags(p).length?`<div class="care-flag-badges">${patientCareFlags(p).map(item=>`<span>${item.icon} ${esc(item.label)}</span>`).join('')}</div>`:''}
      ${p.note?`<div class="note">${esc(p.note)}</div>`:''}
      <div class="patient-list detail-actions">
        <button class="secondary-btn" data-action="edit-patient" data-patient="${p.id}">Редактировать данные</button>
        <button class="primary-btn" data-action="edit-route" data-patient="${p.id}">Изменить цепочку</button>
        ${['in_progress','in_or','pickup'].includes(currentStep(p)?.state)?`<button class="secondary-btn" data-action="rollback-status" data-patient="${p.id}">↶ Вернуть предыдущий статус</button>`:''}
        <button class="secondary-btn" data-action="pin" data-patient="${p.id}">${p.pinned?'Снять ручной приоритет':'Сделать следующим'}</button>
        <button class="secondary-btn" data-action="cancel-step" data-patient="${p.id}">Отменить текущий этап</button>
        <button class="secondary-btn" data-action="postpone-step" data-patient="${p.id}">Перенести текущий этап</button>
        ${canUseExternalHelper(p)?`<button class="secondary-btn" data-action="external-helper-open" data-patient="${p.id}">Помог сотрудник без MedFlow</button>`:''}
        <button class="secondary-btn" data-action="handoff" data-patient="${p.id}">Передать напарнику в MedFlow</button>
        <button class="danger-btn" data-action="delete-patient" data-patient="${p.id}">Удалить ошибочную карточку</button>
      </div>
      <div class="modal-actions"><button class="secondary-btn" data-action="close">Закрыть</button></div>
    </section></div>`;
  }
  if (modal.type === 'edit-patient') {
    const p = editableRecord(modal.patient);
    if (!p) return '';
    const editedStep = currentStep(p);
    const urgent = editedStep?.urgent || p.priority === 'urgent';
    return `<div class="modal-backdrop" data-action="close"><section class="modal" onclick="event.stopPropagation()">
      <h2>Данные карточки</h2><p class="modal-sub">Быстрая правка без изменения маршрута</p>
      <form id="edit-patient-form" class="form-grid">
        ${modal.incoming&&editedStep?`<div class="field"><label>Направление</label><select name="incoming-type">${directionOptions(editedStep.type,true)}</select></div>`:''}
        <div class="field"><label>Фамилия</label><input required name="surname" value="${esc(p.surname)}" /></div>
        <div class="field"><label>Палата</label><input name="room" value="${esc(p.room || '')}" placeholder="Можно уточнить позже" /></div>
        <div class="field" data-edit-field="department"><label>Отделение</label><select name="department">${departmentOptions(p.departmentId)}</select></div>
        <div class="field" data-edit-field="doctor"><label>Врач</label><select name="doctor">${doctorOptions(p)}</select></div>
        <div class="field"><label>Врач вручную</label><input name="doctor-name" value="${esc(p.doctorName||'')}" placeholder="Если врача нет в контактах" /></div>
        <div class="field" data-edit-field="transport"><label>Передвижение</label><select name="transport">
          ${['','Пешком с сопровождением','Кресло','Каталка'].map(x=>`<option value="${x}" ${p.transport===x?'selected':''}>${x||'Уточнить позже'}</option>`).join('')}
        </select></div>
        ${hasTodayOperation(p)||modal.incoming?`<div class="field operation-field" ${modal.incoming?'data-incoming-block':''} ${hasTodayOperation(p)?'':'hidden'}><label>Оперблок</label><select name="block">
          <option value="" ${!p.block?'selected':''}>Не указан</option><option value="op" ${p.block==='op'?'selected':''}>Оперблок (ОПРБЛК)</option><option value="angio" ${p.block==='angio'?'selected':''}>Ангиоблок (АНГБЛК)</option>
        </select></div>`:''}
        ${timeChoice('time',editedStep,'Время текущего этапа')}
        <label class="urgent-toggle full" data-edit-field="urgent"><input type="checkbox" name="urgent" ${urgent?'checked':''} /><span><b>Срочно</b><small>Поднять пациента наверх очереди</small></span></label>
        <div class="field full">${careFlagsView(p.careFlags)}</div>
        <div class="field full"><label>Заметка</label><textarea name="note" placeholder="Короткое уточнение">${esc(p.note || '')}</textarea></div>
      </form>
      <div class="modal-actions"><button class="secondary-btn" data-action="details" data-patient="${p.id}">Назад</button><button class="primary-btn" data-action="save-patient" data-patient="${p.id}">Сохранить</button></div>
    </section></div>`;
  }
  if (modal.type === 'directions') {
    return `<div class="modal-backdrop" data-action="close"><section class="modal" onclick="event.stopPropagation()">
      <h2>Направления</h2><p class="modal-sub">Переименовывай существующие или добавляй свои. Изменения попадут в фильтры и новые цепочки.</p>
      <div class="direction-catalog">${modal.directions.map((item,i)=>`<div class="direction-catalog-item"><input data-direction-name="${esc(item.id)}" value="${esc(item.label)}" aria-label="Название направления" /><button class="direction-remove" data-action="direction-remove" data-index="${i}" ${item.locked?'disabled title="Операцию нельзя удалить"':'title="Убрать из списка"'}>×</button></div>`).join('')}</div>
      ${modal.error?`<p class="form-error">${esc(modal.error)}</p>`:''}
      <div class="direction-new"><input id="direction-new-name" placeholder="Например, ФГДС" /><button class="secondary-btn" data-action="direction-add">＋ Добавить</button></div>
      <div class="modal-actions"><button class="secondary-btn" data-action="close">Отмена</button><button class="primary-btn" data-action="direction-save">Сохранить</button></div>
    </section></div>`;
  }
  if (modal.type === 'departments') {
    return `<div class="modal-backdrop" data-action="close"><section class="modal" onclick="event.stopPropagation()">
      <h2>Отделения</h2><p class="modal-sub">Отметь своё отделение — оно будет выбрано у новых пациентов. Остальные можно добавлять, переименовывать и удалять.</p>
      <div class="department-catalog">${modal.departments.map((item,i)=>`<div class="department-catalog-item"><label class="own-department-choice"><input type="radio" name="own-department" data-department-own="${esc(item.id)}" ${item.id===modal.ownDepartmentId?'checked':''}><span>Наше</span></label><input data-department-name="${esc(item.id)}" value="${esc(item.label)}" aria-label="Название отделения"><button class="direction-remove" data-action="department-remove" data-index="${i}" ${modal.departments.length===1?'disabled title="Должно остаться хотя бы одно отделение"':'title="Убрать из списка"'}>×</button></div>`).join('')}</div>
      ${modal.error?`<p class="form-error">${esc(modal.error)}</p>`:''}
      <div class="direction-new"><input id="department-new-name" placeholder="Например, Урология" /><button class="secondary-btn" data-action="department-add">＋ Добавить</button></div>
      <div class="modal-actions"><button class="secondary-btn" data-action="close">Отмена</button><button class="primary-btn" data-action="department-save">Сохранить</button></div>
    </section></div>`;
  }
  if (modal.type === 'contact') {
    const contact = getContacts().find(item=>item.id===modal.contact) || {name:'',role:'doctor',departmentId:ownDepartmentId(),phone:'',note:''};
    return `<div class="modal-backdrop" data-action="close"><section class="modal" onclick="event.stopPropagation()">
      <h2>${modal.contact?'Редактировать контакт':'Новый контакт'}</h2><p class="modal-sub">Номер хранится вместе с личными данными MedFlow. Кнопка звонка только откроет приложение «Телефон».</p>
      <form id="contact-form" class="form-grid">
        <div class="field"><label>Имя / фамилия</label><input required name="name" value="${esc(contact.name)}" placeholder="Например, Иванов И.И." autofocus /></div>
        <div class="field"><label>Роль</label><select name="role">${CONTACT_ROLES.map(item=>`<option value="${item.id}" ${contact.role===item.id?'selected':''}>${esc(item.label)}</option>`).join('')}</select></div>
        <div class="field"><label>Отделение</label><select name="department">${departmentOptions(contact.departmentId)}</select></div>
        <div class="field"><label>Телефон</label><input name="phone" type="tel" inputmode="tel" value="${esc(contact.phone)}" placeholder="+7… или внутренний номер" /></div>
        <div class="field full"><label>Заметка</label><textarea name="note" placeholder="Когда звонить, кабинет, смена…">${esc(contact.note)}</textarea></div>
      </form>
      <div class="modal-actions"><button class="secondary-btn" data-action="close">Отмена</button>${modal.contact?'<button class="danger-btn" data-action="contact-delete">Удалить</button>':''}<button class="primary-btn" data-action="contact-save">Сохранить</button></div>
    </section></div>`;
  }
  if (modal.type === 'route') {
    const p = state.patients.find(x => x.id === modal.patient);
    const routeHasOperation = modal.steps.some(isOperationStep);
    return `<div class="modal-backdrop" data-action="close"><section class="modal route-modal" onclick="event.stopPropagation()">
      <h2>Цепочка · ${esc(p?.surname || '')}</h2><p class="modal-sub">Направление текущего этапа можно менять до начала выполнения</p>
      <div class="route-editor">${modal.steps.map((s,i)=>{const editable=canEditRouteStep(s);const movable=s.state==='waiting';const canUp=editable&&canEditRouteStep(modal.steps[i-1]);const canDown=editable&&canEditRouteStep(modal.steps[i+1]);const hint=!editable?'Этап уже выполняется или завершён':!movable?'Текущий этап можно изменить':'Можно изменить порядок или удалить';const customTitle=s.title===typeLabel(s.type)?'':s.title;return `<div class="route-editor-item ${editable?'':'locked'}"><div class="route-editor-head"><span class="route-index">${i+1}</span><select class="route-type-select" data-route-type="${i}" aria-label="Направление этапа ${i+1}" ${editable?'':'disabled'}>${directionOptions(s.type,true)}</select><div class="route-tools"><button data-action="route-up" data-index="${i}" aria-label="Поднять этап" ${canUp?'':'disabled'}>↑</button><button data-action="route-down" data-index="${i}" aria-label="Опустить этап" ${canDown?'':'disabled'}>↓</button><button data-action="route-delete" data-index="${i}" aria-label="Удалить этап" ${movable?'':'disabled'}>×</button></div></div><div class="route-item-copy"><input class="route-title-input" data-route-title="${i}" value="${esc(customTitle)}" placeholder="Уточнение (необязательно)" aria-label="Уточнение этапа ${i+1}" ${editable?'':'disabled'} /><div class="route-time-control"><input class="route-time-input" type="text" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="08:00" data-route-time="${i}" value="${esc(s.time || '')}" aria-label="Время этапа ${i+1}" ${!editable||s.timeFlexible?'disabled':''} /><label><input type="checkbox" data-route-time-none="${i}" ${s.timeFlexible?'checked':''} ${editable?'':'disabled'} />без времени</label></div></div><small class="route-item-hint">${hint}</small></div>`;}).join('')}</div>
      <section class="route-new-step"><b>Добавить следующий этап</b><div class="route-add"><select id="route-type" aria-label="Направление нового этапа">${directionOptions('', true)}</select><input id="route-custom" placeholder="Уточнение" aria-label="Уточнение нового этапа" /><div class="route-time-control"><input id="route-time" type="text" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="08:00" aria-label="Время нового этапа" /><label><input id="route-time-none" type="checkbox" />без времени</label></div><select id="route-position" aria-label="Положение этапа"><option value="">В конец маршрута</option>${modal.steps.filter(canEditRouteStep).map(step=>`<option value="${esc(step.id)}">Перед: ${esc(step.title)}</option>`).join('')}</select><button class="secondary-btn" data-action="route-add">＋ Добавить</button></div></section>
      <label class="route-operation-block" data-route-operation-block ${routeHasOperation?'':'hidden'}><span>Оперблок для операции</span><select data-route-block><option value="" ${!modal.block?'selected':''}>Не указан</option><option value="op" ${modal.block==='op'?'selected':''}>ОПРБЛК</option><option value="angio" ${modal.block==='angio'?'selected':''}>АНГБЛК</option></select><small>Один блок применяется ко всем операциям в этой цепочке</small></label>
      <div class="modal-actions"><button class="secondary-btn" data-action="details" data-patient="${modal.patient}">Назад</button><button class="primary-btn" data-action="route-save" data-patient="${modal.patient}">Сохранить цепочку</button></div>
    </section></div>`;
  }
  if (modal.type === 'quick') {
    return `<div class="modal-backdrop" data-action="close"><section class="modal quick-modal" onclick="event.stopPropagation()">
      <h2>Быстрая запись</h2><p class="modal-sub">Сейчас — только главное. Маршрут можно дополнить позже.</p>
      <form id="quick-form" class="quick-form">
        ${entryTargetChoice(modal.target)}
        <div class="field"><label>Фамилия</label><input required name="surname" value="${esc(modal.surname||'')}" placeholder="Иванов" autofocus /></div>
        <div class="field"><label>Палата</label><input name="room" value="${esc(modal.room||'')}" placeholder="Можно позже" /></div>
        <div class="field"><label>Что сейчас</label><select name="type">${directionOptions(modal.direction, true)}</select></div>
        <div class="field operation-field" data-operation-field hidden><label>Оперблок</label><select name="block"><option value="">Не указан</option><option value="op" ${modal.block==='op'?'selected':''}>Оперблок (ОПРБЛК)</option><option value="angio" ${modal.block==='angio'?'selected':''}>Ангиоблок (АНГБЛК)</option></select></div>
        ${timeChoice('time',{},'Время')}
        <div class="field"><label>Уточнение</label><input name="title" value="${esc(modal.title && modal.title!==typeLabel(modal.direction)?modal.title:'')}" placeholder="Например, ХО или срочное КТ" /></div>
        <div class="field"><label>Отделение</label><select name="department">${departmentOptions(modal.departmentId??ownDepartmentId())}</select></div>
        <div class="field"><label>Врач</label><select name="doctor">${doctorOptions(modal)}</select></div>
        ${modal.direction?`<div class="field"><label>Передвижение</label><select name="transport">${[...new Set(["","Пешком с сопровождением","Кресло","Каталка",modal.transport])].map(v=>`<option value="${esc(v)}" ${v===modal.transport?"selected":""}>${esc(v||"Уточнить позже")}</option>`).join("")}</select></div><div class="field"><label>Врач вручную</label><input name="doctor-name" value="${esc(modal.doctorId==="external"?modal.doctorName:"")}" /></div>`:""}
        <label class="urgent-toggle"><input type="checkbox" name="urgent" /><span><b>Срочно</b><small>Поднять поручение наверх</small></span></label>
        <div class="field full">${careFlagsView(modal.careFlags)}</div>
      </form>
      <div class="modal-actions"><button class="secondary-btn" data-action="close">Отмена</button><button class="primary-btn" data-action="submit-quick">Записать</button></div>
    </section></div>`;
  }
  if (modal.type === 'add' || modal.type === 'urgent') {
    const urgent = modal.type === 'urgent';
    return `<div class="modal-backdrop" data-action="close"><section class="modal" onclick="event.stopPropagation()">
      <h2>${urgent?'Срочное поручение':'Новый пациент'}</h2><p class="modal-sub">Только вымышленные данные для проверки прототипа</p>
      <form id="patient-form" class="form-grid">
        <input type="hidden" name="urgent" value="${urgent?'1':'0'}" />
        ${entryTargetChoice(modal.target)}
        <div class="field"><label>Фамилия / условное имя</label><input required name="surname" placeholder="Например, Иванов" autofocus /></div>
        <div class="field"><label>Палата</label><input name="room" placeholder="Можно уточнить позже" /></div>
        <div class="field"><label>Отделение</label><select name="department">${departmentOptions(ownDepartmentId())}</select></div>
        <div class="field"><label>Врач</label><select name="doctor">${doctorOptions()}</select></div>
        <div class="field"><label>Врач вручную</label><input name="doctor-name" placeholder="Если врача нет в контактах" /></div>
        <div class="field"><label>Ближайшее действие</label><select name="type">${directionOptions('', true)}</select></div>
        <div class="field"><label>Куда везти</label><input required name="destination" placeholder="ХО, КТ, кабинет…" /></div>
        ${timeChoice('time',{},'Время ближайшего действия')}
        <div class="field"><label>Способ передвижения</label><select name="transport"><option value="">Уточнить позже</option><option>Пешком с сопровождением</option><option>Кресло</option><option>Каталка</option></select></div>
        <div class="field operation-field" data-operation-field hidden><label>Оперблок</label><select name="block"><option value="">Не указан</option><option value="op">Оперблок (ОПРБЛК)</option><option value="angio">Ангиоблок (АНГБЛК)</option></select></div>
        <div class="field full"><label>Что ещё предстоит сегодня</label><div class="direction-checks">${getDirections().map(item=>`<label><input type="checkbox" name="extra-direction" value="${esc(item.id)}" /> ${esc(item.label)}</label>`).join('')}</div></div>
        <div class="field full">${careFlagsView()}</div>
        <div class="field full"><label>Заметка</label><textarea name="note" placeholder="Короткое уточнение"></textarea></div>
      </form>
      <div class="modal-actions"><button class="secondary-btn" data-action="close">Отмена</button><button class="primary-btn" data-action="submit-patient">Сохранить</button></div>
    </section></div>`;
  }
  if (modal.type === 'more') {
    return `<div class="modal-backdrop" data-action="close"><section class="modal" onclick="event.stopPropagation()"><h2>Изменить маршрут</h2><p class="modal-sub">Сохранить событие в истории</p>
      <div class="patient-list" style="margin-top:16px">
        <button class="secondary-btn" data-action="cancel-step" data-patient="${modal.patient}">Отменить текущий этап</button>
        <button class="secondary-btn" data-action="postpone-step" data-patient="${modal.patient}">Перенести на другой день</button>
        ${canUseExternalHelper(state.patients.find(item=>item.id===modal.patient))?`<button class="secondary-btn" data-action="external-helper-open" data-patient="${modal.patient}">Помог сотрудник без MedFlow</button>`:''}
        <button class="secondary-btn" data-action="handoff" data-patient="${modal.patient}">${activeTeamShift()?'Передать напарнику в MedFlow':'Передал другому сотруднику'}</button>
        <button class="danger-btn" data-action="delete-patient" data-patient="${modal.patient}">Удалить ошибочную карточку</button>
      </div><div class="modal-actions"><button class="secondary-btn" data-action="close">Закрыть</button></div></section></div>`;
  }
  if (modal.type === 'confirm-delete') {
    const p = state.patients.find(x => x.id === modal.patient);
    if (!p) return '';
    return `<div class="modal-backdrop" data-action="close"><section class="modal confirm-modal" onclick="event.stopPropagation()">
      <h2>Удалить карточку?</h2><p class="modal-sub">${esc(p.surname)} исчезнет из текущей смены вместе с историей этапов.</p>
      <div class="modal-actions"><button class="secondary-btn" data-action="details" data-patient="${p.id}">Не удалять</button><button class="danger-btn" data-action="confirm-delete-patient" data-patient="${p.id}">Удалить</button></div>
    </section></div>`;
  }
  if (modal.type === 'confirm-new-shift') {
    const final=modal.stage===2;
    return `<div class="modal-backdrop" data-action="close"><section class="modal confirm-modal" onclick="event.stopPropagation()"><h2>${final?'Точно завершить текущую смену?':'Начать новую смену?'}</h2><p class="modal-sub">${final?'Это второе подтверждение. Все текущие карточки уйдут в историю общей смены.':'Текущие карточки уйдут в «Прошлые смены», а главный экран станет пустым.'}</p><div class="modal-actions"><button class="secondary-btn" data-action="close">Отмена</button><button class="${final?'danger-btn':'primary-btn'}" data-action="${final?'confirm-new-shift-final':'confirm-new-shift'}">${final?'Да, начать новую':'Продолжить'}</button></div></section></div>`;
  }
  if (modal.type === 'confirm-reset') {
    const final=modal.stage===2;
    return `<div class="modal-backdrop" data-action="close"><section class="modal confirm-modal" onclick="event.stopPropagation()"><h2>${final?'Последнее подтверждение':'Вернуть демо-данные?'}</h2><p class="modal-sub">${final?'Текущая и прошлые смены будут безвозвратно заменены учебным примером.':'Это очистит рабочие данные. На следующем шаге потребуется подтвердить действие ещё раз.'}</p><div class="modal-actions"><button class="secondary-btn" data-action="close">Отмена</button><button class="danger-btn" data-action="${final?'confirm-reset-final':'confirm-reset'}">${final?'Да, заменить данные':'Продолжить'}</button></div></section></div>`;
  }
  if (modal.type === 'confirm-transition') {
    const p=state.patients.find(x=>x.id===modal.patient), s=p&&currentStep(p);
    if(!p||!s)return '';
    const arrived=modal.transition==='arrived';
    return `<div class="modal-backdrop" data-action="close"><section class="modal confirm-modal" onclick="event.stopPropagation()">
      <h2>${arrived?'Пациент доставлен?':'Поступил вызов забирать?'}</h2>
      <p class="modal-sub">${esc(p.surname)} · п.${esc(p.room||'?')}. ${arrived?'После подтверждения запустится таймер пребывания в оперблоке.':'Статус изменится на «Забирать из оперблока».'}</p>
      <div class="modal-actions"><button class="secondary-btn" data-action="close">Нет, назад</button><button class="primary-btn" data-action="confirm-transition">Да, подтвердить</button></div>
    </section></div>`;
  }
  if (modal.type === 'destination') {
    const p = state.patients.find(x => x.id === modal.patient);
    const next = p ? nextWaitingStep(p) : null;
    const destinations=[next?.title,'Вернулся в свою палату','Переведён в реанимацию','Переведён в другое отделение','Передан другому сотруднику','Другое место'].filter((item,index,all)=>item&&all.indexOf(item)===index);
    return `<div class="modal-backdrop"><section class="modal"><h2>Куда доставлен пациент?</h2><p class="modal-sub">Таймер пути остановится после выбора</p>
      ${next?`<label class="continue-toggle"><input id="continue-after-operation" type="checkbox" /><span><b>После доставки открыть следующий этап</b><small>Следующий этап: ${esc(next.title)} · документы подтвердим отдельно</small></span></label>`:''}
      <div class="patient-list" style="margin-top:16px">
      ${destinations.map((x,index)=>`<button class="secondary-btn ${index===0&&next?'next-destination':''}" data-action="finish-operation" data-patient="${modal.patient}" data-destination="${esc(x)}">${index===0&&next?'Следующий пункт: ':''}${esc(x)}</button>`).join('')}
      <button class="secondary-btn" data-action="close">Назад, пока не выбирать</button></div></section></div>`;
  }
  return '';
}

function bindFloatingAddGesture() {
  const button=document.querySelector('.fab');
  if(!button)return;
  if(button.classList.contains('collapsed')) {
    button.onclick=event=>handleAction('fab-expand',button,event);
    return;
  }
  let start=null;
  let swiped=false;
  button.onpointerdown=event=>{
    start={x:event.clientX,y:event.clientY,id:event.pointerId};
    swiped=false;
    button.setPointerCapture?.(event.pointerId);
  };
  button.onpointerup=event=>{
    if(!start)return;
    const dx=event.clientX-start.x,dy=event.clientY-start.y;
    swiped=dx>30&&Math.abs(dx)>Math.abs(dy)*1.2;
    start=null;
    if(swiped){storeUiState({fabCollapsed:true});render(true);}
  };
  button.onpointercancel=()=>{start=null;};
  button.onclick=event=>{
    if(swiped){swiped=false;event.preventDefault();return;}
    handleAction('add',button,event);
  };
}

function bind() {
  const incomingType=document.querySelector('[name="incoming-type"]');
  if(incomingType)incomingType.onchange=()=>{
    const field=document.querySelector('[data-incoming-block]');
    if(field)field.hidden=incomingType.value!=='operation'&&!editableRecord(modal.patient)?.steps.slice(1).some(isOperationStep);
  };
  document.querySelectorAll('[data-view]').forEach(el=>el.onclick=()=>{view=el.dataset.view;storeUiState({view});modal=null;searchOpen=false;render();});
  document.querySelectorAll('[data-direction]').forEach(el=>el.onclick=()=>{direction=el.dataset.direction; render(true);});
  document.querySelectorAll('[data-scroll-direction]').forEach(el=>el.onclick=()=>{
    const group=document.querySelector(`[data-direction-group="${CSS.escape(el.dataset.scrollDirection)}"]`);
    if(!group)return;
    group.open=true;
    group.scrollIntoView({behavior:'smooth',block:'start'});
  });
  document.querySelectorAll('select[data-department-filter]').forEach(el=>el.onchange=()=>{departmentFilter=el.value; render(true);});
  document.querySelectorAll('select[data-block-filter]').forEach(el=>el.onchange=()=>{blockFilter=['op','angio'].includes(el.value)?el.value:'all'; render(true);});
  document.querySelectorAll('[data-contact-department]').forEach(el=>el.onclick=()=>{contactDepartmentFilter=el.dataset.contactDepartment; render(true);});
  document.querySelectorAll('[data-contact-role]').forEach(el=>el.onclick=()=>{contactRoleFilter=el.dataset.contactRole; render(true);});
  const patientSearchInput=document.getElementById('patient-search');
  if(patientSearchInput) bindSearchInput(patientSearchInput,'patient');
  const contactSearchInput=document.getElementById('contact-search');
  if(contactSearchInput) bindSearchInput(contactSearchInput,'contact');
  document.querySelectorAll('[data-sort-mode]').forEach(el=>el.onchange=()=>{ state.settings.sortMode=SORT_MODES.includes(el.value)?el.value:'priority'; save(); render(true); });
  const routeOperationField=document.querySelector('[data-route-operation-block]');
  const routeNewType=document.getElementById('route-type');
  const refreshRouteOperationField=()=>{if(!routeOperationField||modal?.type!=='route')return;routeOperationField.hidden=!(modal.steps.some(isOperationStep)||routeNewType?.value==='operation');};
  document.querySelectorAll('[data-route-block]').forEach(el=>el.onchange=()=>{if(modal?.type==='route')modal.block=['op','angio'].includes(el.value)?el.value:'';});
  document.querySelectorAll('[data-route-title]').forEach(el=>el.oninput=()=>{const step=modal?.type==='route'?modal.steps[Number(el.dataset.routeTitle)]:null;if(step)step.title=el.value.trim()?el.value:typeLabel(step.type);});
  document.querySelectorAll('[data-route-time]').forEach(el=>bindTimeInput(el,value=>{ if(modal?.type==='route' && modal.steps[Number(el.dataset.routeTime)]) modal.steps[Number(el.dataset.routeTime)].time=value; }));
  document.querySelectorAll('[data-route-time-none]').forEach(el=>el.onchange=()=>{const index=Number(el.dataset.routeTimeNone),step=modal?.type==='route'?modal.steps[index]:null,input=document.querySelector(`[data-route-time="${index}"]`);if(step){step.timeFlexible=el.checked;if(el.checked)step.time='';}if(input){input.disabled=el.checked;input.value=el.checked?'':step?.time||'';if(el.checked)input.setCustomValidity('');}});
  document.querySelectorAll('[data-route-type]').forEach(el=>el.onchange=()=>{ const index=Number(el.dataset.routeType),step=modal?.type==='route'?modal.steps[index]:null;if(changeRouteStepType(step,el.value)){const title=document.querySelector(`[data-route-title="${index}"]`);if(title)title.value='';refreshRouteOperationField();} });
  document.querySelectorAll('[data-time-input]').forEach(el=>bindTimeInput(el));
  document.querySelectorAll('[data-time-none]').forEach(el=>{const update=()=>{const input=document.querySelector(`[data-time-input="${el.dataset.timeNone}"]`);if(input){input.disabled=el.checked;if(el.checked){input.value='';input.setCustomValidity('');}}};el.onchange=update;update();});
  document.querySelectorAll('[data-time-now]').forEach(el=>el.onclick=()=>{const name=el.dataset.timeNow,input=document.querySelector(`[data-time-input="${name}"]`),none=document.querySelector(`[data-time-none="${name}"]`);if(!input)return;if(none)none.checked=false;input.disabled=false;const now=new Date();input.value=`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;input.setCustomValidity('');});
  document.querySelectorAll('[data-notification-level]').forEach(el=>el.onchange=()=>handleAction('notification-level',el));
  document.querySelectorAll('[data-notification-lead]').forEach(el=>el.onchange=()=>handleAction('notification-lead',el));
  document.querySelectorAll('#quick-form,#patient-form').forEach(form=>{const update=()=>refreshOperationField(form);form.querySelectorAll('[name="type"],[name="extra-direction"]').forEach(el=>el.onchange=update);update();});
  focusPatientEditField();
  const routeTimeNone=document.getElementById('route-time-none');
  const routeTimeInput=document.getElementById('route-time');if(routeTimeInput)bindTimeInput(routeTimeInput);
  if(routeNewType)routeNewType.onchange=refreshRouteOperationField;
  refreshRouteOperationField();
  if(routeTimeNone)routeTimeNone.onchange=()=>{const input=document.getElementById('route-time');if(input){input.disabled=routeTimeNone.checked;if(routeTimeNone.checked){input.value='';input.setCustomValidity('');}}};
  document.querySelectorAll('[data-direction-name]').forEach(el=>el.oninput=()=>{ const item=modal?.directions?.find(item=>item.id===el.dataset.directionName); if(item) item.label=el.value; });
  document.querySelectorAll('[data-department-name]').forEach(el=>el.oninput=()=>{ const item=modal?.departments?.find(item=>item.id===el.dataset.departmentName); if(item) item.label=el.value; });
  document.querySelectorAll('[data-department-own]').forEach(el=>el.onchange=()=>{ if(modal?.type==='departments' && el.checked) modal.ownDepartmentId=el.dataset.departmentOwn; });
  document.querySelectorAll('[data-action]').forEach(el=>el.onclick=(e)=>handleAction(el.dataset.action, el, e));
  bindFloatingAddGesture();
  document.querySelectorAll('[data-card-details]').forEach(card=>{
    const open=event=>{if(event.target.closest('button,a,input,select,textarea,label,summary'))return;modal={type:'details',patient:card.dataset.cardDetails};render(true);};
    card.onclick=open;
    card.onkeydown=event=>{if(['Enter',' '].includes(event.key)&&!event.target.closest('button,a,input,select,textarea')){event.preventDefault();open(event);}};
  });
  const authForm=document.getElementById('cloud-auth-form');
  if(authForm) authForm.onsubmit=(e)=>{
    e.preventDefault();
    const action=modal?.authMode==='recover'?'cloud-recover':modal?.authMode==='signup'?'cloud-signup':'cloud-signin';
    const submit=authForm.querySelector(`[data-action="${action}"]`);
    if(submit) handleAction(action,submit,e);
  };
  const passwordForm=document.getElementById('password-update-form');
  if(passwordForm) passwordForm.onsubmit=(e)=>{e.preventDefault();handleAction('cloud-password-update',passwordForm.querySelector('[data-action="cloud-password-update"]'),e);};
  const thresholdForm=document.getElementById('threshold-form');
  if(thresholdForm) thresholdForm.onsubmit=(e)=>{e.preventDefault();handleAction('save-thresholds',thresholdForm.querySelector('[data-action="save-thresholds"]'),e);};
  const backupFile=document.getElementById('backup-file');
  if(backupFile) backupFile.onchange=async()=>{
    const file=backupFile.files?.[0]; if(!file)return;
    try {
      const raw=JSON.parse(await file.text());
      const imported=raw?.format==='medflow-backup'?raw.state:raw;
      if(!imported || !Array.isArray(imported.patients) || !Array.isArray(imported.archive)) throw new Error('Это не резервная копия MedFlow');
      modal={type:'import-backup-confirm',importState:normalizeState(clone(imported))}; render();
    } catch(error) { cloud.message=error.message||'Не удалось прочитать файл'; view='settings'; render(); }
  };
}
function archiveDraft(p){
  const steps=[...(p.steps||[])].reverse(), step=steps.find(isStoppedStep)||steps.find(s=>!SYSTEM_STEPS.some(x=>x.id===s.type))||steps[0];
  const type=isOperationStep(step)?'operation':step?.type;
  const block=step?.operationBlock||p.block;
  return {surname:p.surname,room:p.room,direction:[...getDirections(),...SYSTEM_STEPS].some(d=>d.id===type)?type:'other',title:step?.title||'',
    block:['xo','gxo'].includes(block)?'op':block,departmentId:p.departmentId||'',transport:p.transport||'',careFlags:[...(p.careFlags||[])],
    doctorId:doctorContacts().some(d=>d.id===p.doctorId)?p.doctorId:(p.doctorName||p.doctorId==='external'?'external':''),doctorName:p.doctorName||''};
}
function refreshOperationField(form) {
  const field=form?.querySelector('[data-operation-field]');if(!field)return;
  const operation=hasOperationSelection(form);field.hidden=!operation;
  // Only an operative route saves the selected block.
}
function focusPatientEditField() {
  if(modal?.type!=='edit-patient'||!modal.focusField)return;
  const field=document.querySelector(`[data-edit-field="${CSS.escape(modal.focusField)}"]`);
  const control=field?.querySelector('input,select,textarea');
  if(!field||!control)return;
  requestAnimationFrame(()=>{
    field.scrollIntoView({behavior:'smooth',block:'center'});
    control.focus();
  });
}
function bindSearchInput(input, kind) {
  input.oninput=()=>liveFilterSearch(input,kind);
  input.onchange=()=>setTimeout(()=>{if(document.getElementById(input.id))render(true);},0);
  input.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();input.blur();}};
  requestAnimationFrame(()=>{if(searchOpen&&document.activeElement!==input){input.focus();const end=input.value.length;input.setSelectionRange?.(end,end);}});
}
function liveFilterSearch(input, kind) {
  const value=input.value;
  if(kind==='contact')contactSearch=value; else patientSearch=value;
  const query=value.trim().toLocaleLowerCase('ru');
  const selector=kind==='contact'?'.contact-card':'.patient-card';
  document.querySelectorAll(selector).forEach(card=>{card.hidden=Boolean(query)&&!card.textContent.toLocaleLowerCase('ru').includes(query);});
}
function armUndo(label) {
  undoEntry={state:clone(state),label};
  if(undoTimer)clearTimeout(undoTimer);
  undoTimer=setTimeout(()=>{undoEntry=null;undoTimer=null;if(document.getElementById('app')&&!modal)render(true);},UNDO_TIMEOUT);
}
function clearUndo() { if(undoTimer)clearTimeout(undoTimer);undoTimer=null;undoEntry=null; }
function log(p,text) {
  const actor=currentActor(), at=Date.now();
  p.events ||= []; p.events.push({id:uid(),at,text,by:actor.id,byName:actor.name});
  p.updatedAt=at; p.updatedBy=actor.id;
}
function markPatientCreated(patient) {
  const actor=currentActor();
  patient.createdBy=actor.id; patient.createdByName=actor.name; patient.updatedBy=actor.id; patient.updatedAt=Date.now();
  return patient;
}
function editableRecord(id) {
  if(modal?.incoming)return activeTeamShift() && state.incoming.find(item=>item.id===id && item.inboxStatus==='pending');
  return state.patients.find(item=>item.id===id);
}
function assignPatient(patient,userId=cloud.session?.user?.id) {
  const member=memberById(userId), actor=currentActor();
  patient.assignedTo=userId||actor.id; patient.assignedToName=member?.display_name||(userId===actor.id?actor.name:'Сотрудник');
  patient.updatedAt=Date.now();patient.updatedBy=actor.id;
  return patient;
}
async function claimPatientForWork(patient) {
  const actor=currentActor(), ownId=cloud.session?.user?.id||actor.id;
  if(!activeTeamShift()) return {ok:true,newClaim:true};
  if(patient.assignedTo&&patient.assignedTo!==ownId) return {ok:false,user_id:patient.assignedTo,display_name:actorName(patient.assignedTo,patient.assignedToName)};
  const alreadyMine=patient.assignedTo===ownId;
  const claim=await teamRpc('medflow_claim_patient',{target_shift:team.shiftId,target_patient:patient.id});
  if(!claim?.ok) return claim||{ok:false};
  assignPatient(patient,ownId);
  return {...claim,ok:true,newClaim:!alreadyMine};
}
function nextWaitingStep(p) { return p.steps.find(s=>s.state==='waiting'); }
function activateNext(p) { const next=nextWaitingStep(p); if(next) next.state='active'; return next; }
function canContinueNow(p) { const step=currentStep(p); return step?.state==='in_progress' && !isOperationStep(step) && Boolean(nextWaitingStep(p)); }
function completeCurrentStep(p, startNext=false, at=Date.now()) {
  const step=currentStep(p);
  if(!step) return {step:null,next:null};
  step.state='done'; step.finishedAt=at;
  const next=activateNext(p);
  if(startNext && next) { next.state='in_progress'; next.startedAt ||= at; }
  if(!startNext) { p.assignedTo=''; p.assignedToName=''; queueTeamRelease(p.id); }
  return {step,next};
}
function stopCurrentStep(p, action, at=Date.now()) {
  const step=currentStep(p);
  if(!step || !['cancel-step','postpone-step'].includes(action)) return null;
  if(isOperationStep(step)&&p.block)step.operationBlock=p.block;
  step.state=action==='postpone-step'?'postponed':'cancelled';
  step.finishedAt=at;
  p.assignedTo=''; p.assignedToName=''; queueTeamRelease(p.id);
  activateNext(p);
  syncPatientPriority(p,Boolean(currentStep(p)?.urgent));
  return step;
}

function resetStepTracking(step) {
  ['startedAt','arrivedAt','readyAt','pickedUpAt','finishedAt','destination','documents','preopCheck','externalHelper'].forEach(key=>delete step[key]);
  step.urgent=false;
  return step;
}
function restoreOrRepeatStep(patient, stepId) {
  const original=patient?.steps?.find(step=>step.id===stepId && isTerminalStep(step));
  if(!original) return {mode:null,step:null};
  const hasOpen=Boolean(currentStep(patient));
  let step;
  if(hasOpen) {
    step=resetStepTracking({...clone(original),id:uid(),state:'waiting'});
    patient.steps.push(step);
  } else {
    step=resetStepTracking(original);
    step.state='active';
  }
  patient.pinned=false;
  syncPatientPriority(patient,false);
  return {mode:hasOpen?'repeat':'restore',step};
}
function restoreArchivedStep(shiftId, patientId, stepId) {
  const shift=(state.archive||[]).find(item=>item.id===shiftId);
  const sourcePatient=shift?.patients?.find(patient=>patient.id===patientId);
  const sourceStep=sourcePatient?.steps?.find(step=>step.id===stepId && isTerminalStep(step));
  if(!sourcePatient || !sourceStep) return null;
  const patient={...clone(sourcePatient),id:uid(),steps:[resetStepTracking({...clone(sourceStep),id:uid(),state:'active'})],events:[],pinned:false};
  if(isOperationStep(sourceStep)&&sourceStep.operationBlock)patient.block=sourceStep.operationBlock;
  syncPatientPriority(patient,false);
  state.patients.push(patient);
  return patient;
}

async function handleAction(action, el, e) {
  e?.stopPropagation?.();
  const writeActions=new Set(['submit-quick','submit-patient','contact-save','contact-delete','department-save','direction-save','route-save','save-patient','confirm-import-backup','confirm-reset','confirm-reset-final','confirm-new-shift','confirm-new-shift-final']);
  const operateActions=new Set(['accept-incoming','reject-incoming','confirm-incoming-decision','restore-incoming','advance','advance-next','confirm-documents','confirm-transition','finish-operation','cancel-step','postpone-step','restore-step','restore-history-step','pin','confirm-delete-patient','team-handoff-confirm','confirm-takeover','external-helper-open','confirm-external-helper']);
  const ownerOnlyActions=new Set(['confirm-reset','confirm-reset-final','confirm-new-shift','confirm-new-shift-final','confirm-import-backup']);
  if(activeTeamShift()&&writeActions.has(action)&&!canEditTeam()) { cloud.message='У этой роли нет права изменять смену'; return render(true); }
  if(activeTeamShift()&&operateActions.has(action)&&!canOperateTeam()) { cloud.message='Только санитар или владелец может менять ход выполнения'; return render(true); }
  if(activeTeamShift()&&ownerOnlyActions.has(action)&&!canManageTeam()) { cloud.message='Очистить или заменить общую смену может только её создатель'; modal=null; return render(true); }
  if (action==='undo-last') {
    if(!undoEntry)return;
    const snapshot=undoEntry.state; clearUndo(); state=normalizeState(clone(snapshot)); modal=null; save(); return render(true);
  }
  if (action==='team-notice-open') {
    const target=teamNoticeTarget;
    teamNotice=null;teamNoticeImportant=false;teamNoticeTarget='';
    await syncCloudState();
    if(target&&APP_VIEWS.includes(target)){view=target;storeUiState({view});}
    return render(true);
  }
  if (action==='notifications-enable') {
    if(!('Notification' in globalThis)){cloud.message='Уведомления не поддерживаются этим браузером';return render(true);}
    const permission=await Notification.requestPermission();
    cloud.message=permission==='granted'?'Уведомления общей смены включены':'Браузер не разрешил уведомления';
    if(permission==='granted')setTimeout(()=>checkTimedReminders(),0);
    return render(true);
  }
  if(action==='push-enable'){
    try {await registerTeamPush();cloud.message='Телефон подключён к уведомлениям этой смены';}
    catch(error){cloud.message='Push не подключён: '+error.message;}
    return render(true);
  }
  if (action==='notifications-test') {
    const shown=await showSystemNotification('Тест: новое поручение в MedFlow');
    cloud.message=shown?'Тестовое уведомление отправлено':'Сначала разреши уведомления для MedFlow';
    return render(true);
  }
  if (action==='notification-level') {
    storeUiState({notificationLevel:NOTICE_LEVELS.includes(el.value)?el.value:'all',notificationConfigVersion:1});
    cloud.message='Настройка уведомлений сохранена на этом устройстве';
    if(pushConfigured())try{await registerTeamPush();}catch{cloud.message='Фильтр на телефоне сохранён. Для фоновых уведомлений нажми «Обновить подписку телефона» при наличии сети.';}
    if(uiState.notificationLevel!=='off')setTimeout(()=>checkTimedReminders(),0);
    return render(true);
  }
  if (action==='notification-lead') {
    const lead=Number(el.value);
    if(!NOTIFICATION_LEAD_OPTIONS.includes(lead))return;
    const selected=new Set(uiState.notificationLeadTimes||[]);
    if(el.checked)selected.add(lead);else selected.delete(lead);
    storeUiState({notificationLeadTimes:[...selected].sort((a,b)=>b-a),notificationConfigVersion:1});
    cloud.message='Интервалы напоминаний сохранены на этом устройстве';
    setTimeout(()=>checkTimedReminders(),0);
    return render(true);
  }
  if (action==='fab-expand') { storeUiState({fabCollapsed:false}); return render(true); }
  if (action==='add') { modal={type:'quick',target:activeTeamShift()?'inbox':'queue'}; return render(true); }
  if (action==='open-more') { modal={type:'more-menu'}; return render(true); }
  if (action==='search-toggle') { searchOpen=!searchOpen; return render(true); }
  if (action==='search-close') {
    searchOpen=false;
    if(searchKindForView()==='contact')contactSearch='';else patientSearch='';
    return render(true);
  }
  if (action==='directions-home') { document.querySelector('.section-topbar')?.scrollIntoView({behavior:'smooth',block:'start'}); return; }
  if(action==='team-create-open'){modal={type:'team-create',error:''};return render(true);}
  if(action==='team-join-open'){modal={type:'team-join',error:''};return render(true);}
  if(action==='team-create-submit'||action==='team-join-submit'){
    if(team.loading||activeTeamShift()||!cloud.session?.user?.id)return;
    const form=document.getElementById('team-shift-form');if(!form?.reportValidity())return;
    const fd=new FormData(form), displayName=String(fd.get('display-name')||'').trim();modal.error='';team.loading=true;
    try {
      if(action==='team-create-submit') {
        await createTeamShift(String(fd.get('title')||'').trim(),displayName);
        team.loading=false;view='today';cloud.message='Общая смена создана';modal={type:'team-invite',welcome:true,error:''};return render();
      }
      await joinTeamShift(String(fd.get('code')||'').trim(),displayName);
      team.loading=false;modal=null;view='today';cloud.message='Общая смена подключена';return render();
    } catch(error){modal.error=error.message||'Не удалось подключить общую смену';team.loading=false;return render();}
  }
  if(action==='team-invite-open'){modal={type:'team-invite',welcome:false,error:''};return render(true);}
  if(action==='team-invite-create'){
    try{await createTeamInvite(el.dataset.role);modal={type:'team-invite-code'};return render(true);}
    catch(error){modal.error=error.message||'Не удалось создать код';return render();}
  }
  if(action==='team-copy-code'){
    try{await navigator.clipboard.writeText(el.dataset.code||'');cloud.message='Код скопирован';}catch{cloud.message=`Код: ${el.dataset.code||''}`;}
    return render(true);
  }
  if(action==='team-refresh'){await fetchTeamMembers();await syncSharedShift();return render(true);}
  if(action==='team-leave-open'){modal={type:'team-leave'};return render(true);}
  if(action==='team-leave-confirm'){
    try{await leaveTeamShift();modal=null;view='settings';cloud.message='Ты вышел из общей смены';return render();}
    catch(error){modal=null;team.error=error.message||'Не удалось выйти';view='settings';return render();}
  }
  if(action==='team-member-open'){modal={type:'team-member',member:el.dataset.member};return render(true);}
  if(action==='team-member-save'){
    try{await cloudRequest(`/rest/v1/medflow_shift_members?shift_id=eq.${encodeURIComponent(team.shiftId)}&user_id=eq.${encodeURIComponent(el.dataset.member)}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({role:el.dataset.role})});await fetchTeamMembers();modal=null;return render(true);}
    catch(error){team.error=error.message||'Не удалось изменить права';modal=null;return render(true);}
  }
  if(action==='team-member-remove'){
    try{await cloudRequest(`/rest/v1/medflow_shift_members?shift_id=eq.${encodeURIComponent(team.shiftId)}&user_id=eq.${encodeURIComponent(el.dataset.member)}`,{method:'DELETE'});await fetchTeamMembers();modal=null;return render(true);}
    catch(error){team.error=error.message||'Не удалось отключить участника';modal=null;return render(true);}
  }
  if(action==='team-handoff-confirm'){
    const patient=state.patients.find(item=>item.id===el.dataset.patient),member=memberById(el.dataset.member);if(!patient||!member)return;
    try {
      const result=await teamRpc('medflow_transfer_patient',{target_shift:team.shiftId,target_patient:patient.id,next_user:member.user_id});
      if(!result?.ok) throw new Error('Передача не подтверждена');
      assignPatient(patient,member.user_id);log(patient,`Передано напарнику в MedFlow: ${member.display_name}`);modal=null;cloud.message=`Передано: ${member.display_name}`;save();return render(true);
    } catch(error){cloud.message=error.message||'Не удалось передать пациента';modal=null;return render(true);}
  }
  if(action==='confirm-takeover') {
    const patient=state.patients.find(item=>item.id===(el.dataset.patient||modal?.patient));if(!patient)return;
    const previous=modal?.previousName||actorName(patient.assignedTo,patient.assignedToName)||'другого сотрудника';
    try {
      const result=await teamRpc('medflow_takeover_patient',{target_shift:team.shiftId,target_patient:patient.id});
      if(!result?.ok) throw new Error('Перехват не подтверждён');
      const previousName=result.previous_display_name||previous;
      assignPatient(patient);log(patient,`Перенял у ${previousName}`);modal=null;cloud.message=`Пациент перенят у ${previousName}`;save();return render(true);
    } catch(error) {
      modal=null;
      cloud.message=/medflow_takeover_patient|schema cache/i.test(error.message||'')?'Нужно применить обновление базы для безопасного перехвата':(error.message||'Не удалось перенять пациента');
      return render(true);
    }
  }
  if(action==='external-helper-open') {
    const patient=state.patients.find(item=>item.id===el.dataset.patient);if(!patient||!canUseExternalHelper(patient))return;
    if(activeTeamShift()&&patient.assignedTo&&patient.assignedTo!==cloud.session?.user?.id) {
      modal={type:'confirm-takeover',patient:patient.id,previousName:actorName(patient.assignedTo,patient.assignedToName)||'другого сотрудника'};return render(true);
    }
    modal={type:'external-helper',patient:patient.id};return render(true);
  }
  if(action==='confirm-external-helper') {
    const form=document.getElementById('external-helper-form');if(!form?.reportValidity())return;
    const patient=state.patients.find(item=>item.id===(el.dataset.patient||modal?.patient)),step=patient&&currentStep(patient);if(!patient||!step)return;
    const fd=new FormData(form),result=String(fd.get('helper-result')||''),departmentId=String(fd.get('department')||''),name=String(fd.get('helper-name')||'').trim(),role=String(fd.get('helper-role')||'orderly'),now=Date.now();
    if(!['working','done'].includes(result))return;
    try {
      const claim=await claimPatientForWork(patient);
      if(!claim?.ok) { modal={type:'confirm-takeover',patient:patient.id,previousName:claim?.display_name||'другого сотрудника'};return render(true); }
    } catch(error) { cloud.message=error.message||'Не удалось проверить исполнителя';modal=null;return render(true); }
    armUndo(result==='working'?'Этап передан сотруднику без MedFlow':'Отмечена помощь сотрудника без MedFlow');
    patient.assignedTo='';patient.assignedToName='';queueTeamRelease(patient.id);patient.pinned=false;
    step.externalHelper={departmentId,name,role,at:now,status:result==='working'?'working':isOperationStep(step)?'delivered':'done'};
    const helper=externalHelperLabel(step);
    if(result==='working') {
      step.state='in_progress';step.startedAt||=now;log(patient,`Передано: выполняет ${helper}`);
    } else if(isOperationStep(step)) {
      step.state='in_or';step.startedAt||=now;step.arrivedAt=now;log(patient,`Доставил в оперблок: ${helper}`);
    } else {
      const finished=completeCurrentStep(patient,false,now);log(patient,`Выполнил ${helper}: ${finished.step.title}`);
    }
    syncPatientPriority(patient,Boolean(currentStep(patient)?.urgent));modal={type:'details',patient:patient.id};save();return render(true);
  }
  if (action==='toggle-travel-mode') { state.settings.travelMode=!state.settings.travelMode; save(); modal={type:'more-menu'}; return render(true); }
  if (action==='contact-add') { modal={type:'contact',contact:null}; return render(true); }
  if (action==='contact-edit') { modal={type:'contact',contact:el.dataset.contact}; return render(true); }
  if (action==='contact-save') {
    const form=document.getElementById('contact-form'); if(!form?.reportValidity()) return;
    const fd=new FormData(form), value=normalizeContact({id:modal.contact||uid(),name:fd.get('name'),role:fd.get('role'),departmentId:fd.get('department'),phone:fd.get('phone'),note:fd.get('note')});
    if(!value)return;
    const index=getContacts().findIndex(item=>item.id===value.id);
    if(index>=0) state.contacts[index]=value; else state.contacts.push(value);
    modal=null; save(); return render(true);
  }
  if (action==='contact-delete') {
    const contact=getContacts().find(item=>item.id===modal.contact); if(!contact)return;
    armUndo(`Контакт «${contact.name}» удалён`);
    const preserve=patient=>{ if(patient.doctorId===contact.id){ patient.doctorId='external'; patient.doctorName=patient.doctorName||contact.name; } };
    state.patients.forEach(preserve); state.archive.forEach(shift=>(shift.patients||[]).forEach(preserve));
    state.contacts=state.contacts.filter(item=>item.id!==contact.id); modal=null; save(); return render(true);
  }
  if (action==='close') {
    authBusy=false; modal=null; render(true);
    if(cloud.session) setTimeout(()=>syncCloudState(),0);
    return;
  }
  if (action==='cloud-status') { view='settings'; return render(); }
  if (action==='cloud-auth') { authBusy=false; cloud.message=''; modal={type:'cloud-auth',authMode:'signin',error:''}; return render(); }
  if (action==='auth-result-signin') { modal={type:'cloud-auth',authMode:'signin',error:''}; return render(); }
  if (action==='auth-result-continue') { modal=null; view='today'; await restoreSelectedTeamShift(); await syncCloudState(); return render(true); }
  if (action==='cloud-auth-mode') { if(authBusy)return; modal.authMode=['signup','recover'].includes(el.dataset.mode)?el.dataset.mode:'signin'; modal.error=''; return render(); }
  if (action==='cloud-password-toggle') {
    const input=document.getElementById('cloud-password');
    if(!input) return;
    const showing=input.type==='text'; input.type=showing?'password':'text'; el.textContent=showing?'Показать':'Скрыть'; el.setAttribute('aria-label',showing?'Показать пароль':'Скрыть пароль'); return;
  }
  if (action==='cloud-signin' || action==='cloud-signup') {
    e?.preventDefault();
    if(authBusy)return;
    const form=document.getElementById('cloud-auth-form');
    if(!form?.reportValidity()) return;
    const fd=new FormData(form), email=String(fd.get('email')||'').trim(), password=String(fd.get('password')||'');
    modal.error='';authBusy=true;render(true);
    try {
      if(action==='cloud-signin') {
        await signInCloud(email,password); authBusy=false;modal=null; view='settings'; return render();
      }
      const result=await signUpCloud(email,password);
      authBusy=false;
      if(result.confirmed) { modal={type:'auth-confirmed',email}; return render(); }
      modal={type:'auth-check-email',email}; return render();
    } catch(error) {
      authBusy=false;
      modal.error=authErrorMessage(error);
      return render();
    }
  }
  if (action==='cloud-recover') {
    e?.preventDefault();
    if(authBusy)return;
    const form=document.getElementById('cloud-auth-form'); if(!form?.reportValidity())return;
    const email=String(new FormData(form).get('email')||'').trim(); modal.error='';authBusy=true;render(true);
    try { await requestPasswordReset(email); authBusy=false;cloud.message='Ссылка для восстановления отправлена на почту'; modal=null; view='settings'; return render(); }
    catch(error) { authBusy=false;modal.error=authErrorMessage(error); return render(); }
  }
  if (action==='cloud-password-update') {
    e?.preventDefault();
    const form=document.getElementById('password-update-form'); if(!form?.reportValidity())return;
    const fd=new FormData(form), password=String(fd.get('password')||''), confirm=String(fd.get('confirm')||'');
    if(password!==confirm){modal.error='Пароли не совпадают';return render();}
    try { await cloudRequest('/auth/v1/user',{method:'PUT',body:JSON.stringify({password})}); cloud.message='Пароль изменён'; modal=null; view='settings'; return render(); }
    catch(error){modal.error=authErrorMessage(error);return render();}
  }
  if (action==='sync-conflict-remote') {
    const remote={payload:modal.remoteState,updated_at:new Date(modal.remoteVersion).toISOString(),client_updated_at:new Date(modal.remoteAt||modal.remoteVersion).toISOString()};
    modal=null; applyRemoteState(remote,'Выбрана облачная версия'); return render();
  }
  if (action==='sync-conflict-local' || action==='sync-conflict-merge') {
    const conflict=modal;
    if(action==='sync-conflict-merge') state=stripTeamOnlyState(mergeStates(conflict.localState,conflict.remoteState));
    else state=stripTeamOnlyState(normalizeState(clone(conflict.localState)));
    localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); localUpdatedAt=Date.now(); localStorage.setItem(SYNC_META_KEY,String(localUpdatedAt));
    storeSyncMeta({lastRemoteVersion:conflict.remoteVersion}); modal=null; cloud.status='pending'; render();
    try { await pushCloudState(); } catch(error) { cloud.status='error'; cloud.message=error.message||'Не удалось сохранить выбранную версию'; scheduleCloudRetry(); }
    return render(true);
  }
  if (action==='cloud-sync') { cloud.message=''; await syncCloudState(); return render(true); }
  if (action==='cloud-logout') { await signOutCloud(); return render(true); }
  if (action==='export-backup') { exportBackup(); cloud.message='Резервная копия скачана'; return; }
  if (action==='import-backup') { document.getElementById('backup-file')?.click(); return; }
  if (action==='confirm-import-backup') { state=normalizeState(clone(modal.importState)); modal=null; save(); cloud.message='Резервная копия восстановлена'; view='today'; return render(); }
  if (action==='continue-shift') { storeUiState({continuedShift:shiftPromptKey()}); return render(true); }
  if (action==='toggle-completed') { showCompleted=!showCompleted; return render(true); }
  if (action==='save-thresholds') {
    e?.preventDefault();
    const form=document.getElementById('threshold-form'); if(!form?.reportValidity())return;
    const fd=new FormData(form), warning=Math.round(Number(fd.get('warning'))), critical=Math.round(Number(fd.get('critical')));
    if(!Number.isFinite(warning)||!Number.isFinite(critical)||warning<1||critical<=warning){cloud.message='Красный порог должен быть больше жёлтого';return render(true);}
    state.settings.waitThresholds={warningMinutes:warning,criticalMinutes:critical};cloud.message='Пороги ожидания сохранены';save();return render(true);
  }
  if (action==='set-add-position') {
    state.settings.addButtonPosition=ADD_BUTTON_POSITIONS.includes(el.dataset.position)?el.dataset.position:'floating';
    save();
    document.querySelectorAll('[data-action="set-add-position"]').forEach(button=>{
      const active=button.dataset.position===state.settings.addButtonPosition;
      button.classList.toggle('active',active); button.setAttribute('aria-pressed',String(active));
    });
    return;
  }
  if (action==='manage-departments') { modal={type:'departments',departments:clone(getDepartments()),ownDepartmentId:ownDepartmentId(),error:''}; return render(true); }
  if (action==='department-remove') {
    const index=Number(el.dataset.index);
    if(modal?.departments?.length>1 && modal.departments[index]) {
      const removed=modal.departments.splice(index,1)[0];
      if(removed.id===modal.ownDepartmentId) modal.ownDepartmentId=modal.departments[0].id;
    }
    return render(true);
  }
  if (action==='department-add') {
    const input=document.getElementById('department-new-name');
    const label=input?.value.trim();
    if(!label) { modal.error='Введи название отделения'; return render(); }
    if(modal.departments.some(item=>item.label.trim().toLocaleLowerCase('ru-RU')===label.toLocaleLowerCase('ru-RU'))) { modal.error='Такое отделение уже есть'; return render(); }
    modal.departments.push({id:`department-${uid()}`,label}); modal.error=''; return render(true);
  }
  if (action==='department-save') {
    const cleaned=[];
    const labels=new Set();
    for(const item of modal.departments) {
      const label=String(item.label||'').trim(), key=label.toLocaleLowerCase('ru-RU');
      if(!label || labels.has(key)) continue;
      labels.add(key); cleaned.push({id:item.id,label});
    }
    if(!cleaned.length) { modal.error='Добавь хотя бы одно отделение'; return render(); }
    const validIds=new Set(cleaned.map(item=>item.id));
    state.departments=cleaned;
    state.settings.ownDepartmentId=validIds.has(modal.ownDepartmentId)?modal.ownDepartmentId:cleaned[0].id;
    state.patients.forEach(patient=>{ if(!validIds.has(patient.departmentId)) patient.departmentId=''; });
    state.archive.forEach(shift=>(shift.patients||[]).forEach(patient=>{ if(!validIds.has(patient.departmentId)) patient.departmentId=''; }));
    state.contacts.forEach(contact=>{ if(!validIds.has(contact.departmentId)) contact.departmentId=''; });
    if(departmentFilter!=='all' && departmentFilter!=='none' && !validIds.has(departmentFilter)) departmentFilter=ownDepartmentId();
    modal=null; save(); return render(true);
  }
  if (action==='manage-directions') { modal={type:'directions',directions:clone(getDirections()),error:''}; return render(true); }
  if (action==='direction-remove') {
    const item=modal?.directions?.[Number(el.dataset.index)];
    if(item && !item.locked) modal.directions.splice(Number(el.dataset.index),1);
    return render(true);
  }
  if (action==='direction-add') {
    const input=document.getElementById('direction-new-name');
    const label=input?.value.trim();
    if(!label) { modal.error='Введи название направления'; return render(); }
    if(modal.directions.some(item=>item.label.trim().toLocaleLowerCase('ru-RU')===label.toLocaleLowerCase('ru-RU'))) { modal.error='Такое направление уже есть'; return render(); }
    modal.directions.push({id:`custom-${uid()}`,label,locked:false}); modal.error=''; return render(true);
  }
  if (action==='direction-save') {
    const cleaned=[];
    const labels=new Set();
    for(const item of modal.directions) {
      const label=String(item.label||'').trim();
      const key=label.toLocaleLowerCase('ru-RU');
      if(!label || labels.has(key)) continue;
      labels.add(key); cleaned.push({id:item.id,label,locked:item.id==='operation'});
    }
    if(!cleaned.some(item=>item.id==='operation')) cleaned.unshift(clone(DEFAULT_DIRECTIONS[0]));
    const oldLabels=new Map(getDirections().map(item=>[item.id,item.label]));
    const newLabels=new Map(cleaned.map(item=>[item.id,item.label]));
    state.patients.forEach(patient=>patient.steps.forEach(step=>{ if(newLabels.has(step.type) && step.title===oldLabels.get(step.type)) step.title=newLabels.get(step.type); }));
    state.directions=cleaned;
    if(direction!=='all' && direction!=='other' && !cleaned.some(item=>item.id===direction)) direction='all';
    modal=null; save(); return render(true);
  }
  if (action==='details') { modal={type:'details',patient:el.dataset.patient}; return render(true); }
  if (action==='edit-patient-field') { modal={type:'edit-patient',patient:el.dataset.patient,focusField:el.dataset.field}; return render(true); }
  if (action==='edit-patient') { modal={type:'edit-patient',patient:el.dataset.patient}; return render(true); }
  if (action==='edit-incoming' && activeTeamShift() && canEditTeam()) { modal={type:'edit-patient',incoming:true,patient:el.dataset.patient}; return render(true); }
  if (action==='rollback-status') {
    const p=state.patients.find(item=>item.id===el.dataset.patient), s=p&&currentStep(p); if(!p||!s)return;
    armUndo('Статус возвращён назад');
    if(s.state==='pickup') { s.state='in_or'; delete s.readyAt; delete s.pickedUpAt; log(p,'Отменена отметка «Позвонили — забирать»'); }
    else if(s.state==='in_or') { s.state='in_progress'; delete s.arrivedAt; log(p,'Отменена отметка доставки в оперблок'); }
    else if(s.state==='in_progress') { s.state='active'; delete s.startedAt; delete s.preopCheck; if(s.documents) delete s.documents.start; p.assignedTo='';p.assignedToName='';queueTeamRelease(p.id);log(p,'Отменено начало сопровождения'); }
    modal={type:'details',patient:p.id}; save(); return render(true);
  }
  if(action==='from-archive'&&canEditTeam()){
    const patient=state.archive.find(s=>s.id===el.dataset.source)?.patients.find(p=>p.id===el.dataset.patient);
    if(!patient)return;
    modal={type:'quick',...archiveDraft(patient),target:activeTeamShift()?'inbox':'queue'};
    return render(true);
  }
  if (action==='restore-step') {
    if(el.dataset.source && el.dataset.source!=='current') {
      const patient=restoreArchivedStep(el.dataset.source,el.dataset.patient,el.dataset.step);
      if(!patient) return;
      log(patient,`Возвращено из прошлой смены: ${patient.steps[0].title}`);
    } else {
      const patient=state.patients.find(item=>item.id===el.dataset.patient);
      const result=restoreOrRepeatStep(patient,el.dataset.step);
      if(!result.step) return;
      log(patient,result.mode==='repeat'?`Повторно добавлено: ${result.step.title}`:`Возвращено в очередь: ${result.step.title}`);
    }
    view='today'; modal=null; save(); return render();
  }
  if (action==='save-patient') {
    const form=document.getElementById('edit-patient-form'); if(!form.reportValidity()) return;
    const fd=new FormData(form), p=editableRecord(el.dataset.patient); if(!p)return;
    const step=currentStep(p), timeChoiceValue=readTimeChoice(fd);
    if(modal.incoming&&step&&fd.get('incoming-type')!==step.type)changeRouteStepType(step,fd.get('incoming-type'));
    p.surname=fd.get('surname').trim(); p.room=fd.get('room').trim(); p.departmentId=String(fd.get('department')||''); p.doctorId=String(fd.get('doctor')||''); p.doctorName=p.doctorId&&p.doctorId!=='external'?(getContacts().find(item=>item.id===p.doctorId)?.name||String(fd.get('doctor-name')||'').trim()):String(fd.get('doctor-name')||'').trim(); p.transport=fd.get('transport'); p.block=hasTodayOperation(p)?String(fd.get('block')||''):''; p.note=fd.get('note').trim(); p.careFlags=fd.getAll('care-flag').map(String);
    const urgent=fd.get('urgent')==='on';
    if(step) { step.urgent=urgent; step.time=timeChoiceValue.time; step.timeFlexible=timeChoiceValue.timeFlexible; step.needsClarification=!p.room||!p.transport; }
    syncPatientPriority(p,urgent);
    log(p,'Данные карточки изменены'); modal=modal.incoming?null:{type:'details',patient:p.id}; save(); return render(true);
  }
  if (action==='edit-route') {
    const p=state.patients.find(p=>p.id===el.dataset.patient);
    modal={type:'route',patient:p.id,steps:clone(p.steps),block:p.block||''};
    return render(true);
  }
  if (action==='route-up' || action==='route-down') {
    const i=Number(el.dataset.index), j=action==='route-up'?i-1:i+1;
    if(canEditRouteStep(modal.steps[i])&&canEditRouteStep(modal.steps[j])) {
      const steps=modal.steps;
      [steps[i].state,steps[j].state]=[steps[j].state,steps[i].state];
      [steps[i],steps[j]]=[steps[j],steps[i]];
    }
    return render(true);
  }
  if (action==='route-delete') { const i=Number(el.dataset.index); if(modal.steps[i]?.state==='waiting') modal.steps.splice(i,1); return render(true); }
  if (action==='route-add') {
    const type=document.getElementById('route-type').value;
    const custom=document.getElementById('route-custom').value.trim();
    const timeFlexible=Boolean(document.getElementById('route-time-none')?.checked);
    const timeInput=document.getElementById('route-time');
    if(!timeFlexible&&!validateTimeInput(timeInput,true)){timeInput.reportValidity();return;}
    const time=timeFlexible?'':normalizeTimeInput(timeInput.value);
    const before=modal.steps.findIndex(step=>step.id===document.getElementById('route-position')?.value && canEditRouteStep(step));
    const next={id:uid(),type,title:custom||typeLabel(type),time,timeFlexible,state:'waiting'};
    if(before<0)modal.steps.push(next);
    else {
      next.state=modal.steps[before].state;
      modal.steps[before].state='waiting';
      modal.steps.splice(before,0,next);
    }
    return render(true);
  }
  if (action==='route-save') {
    const invalidTime=[...document.querySelectorAll('[data-route-time]:not(:disabled)')].find(input=>!validateTimeInput(input,true));
    if(invalidTime){invalidTime.reportValidity();return;}
    const p=state.patients.find(p=>p.id===el.dataset.patient);
    p.steps=modal.steps.map(step=>({...step,time:step.timeFlexible?'':normalizeTimeInput(step.time),timeFlexible:Boolean(step.timeFlexible)}));
    if(!p.steps.length) {
      p.steps.push({id:uid(),type:'other',title:'Новый этап',state:'active'});
    }
    const pending=p.steps.filter(s=>!isTerminalStep(s));
    if(pending.length && !pending.some(s=>s.state!=='waiting')) pending[0].state='active';
    p.block=p.steps.some(isOperationStep) && ['op','angio'].includes(modal.block) ? modal.block : '';
    syncPatientPriority(p,p.priority==='urgent');
    log(p,'Маршрут изменён'); modal={type:'details',patient:p.id}; save(); return render(true);
  }
  if (action==='more') { modal={type:'more',patient:el.dataset.patient}; return render(true); }
  if (action==='pin') {
    state.patients.forEach(p=>{ if(p.id!==el.dataset.patient) p.pinned=false; });
    const p=state.patients.find(p=>p.id===el.dataset.patient); p.pinned=!p.pinned; log(p,p.pinned?'Назначен следующим':'Ручной приоритет снят'); save(); return render(true);
  }
  if (action==='confirm-documents') {
    const form=document.getElementById('documents-form'); if(!form?.reportValidity()) return;
    const fd=new FormData(form), p=state.patients.find(p=>p.id===modal.patient), s=p&&currentStep(p); if(!p||!s)return;
    const mode=modal.mode, stopAction=modal.stopAction, now=Date.now();
    const startStatus=fd.get('start-documents'), finishStatus=fd.get('finish-documents');
    if (['start','continue'].includes(mode) && !DOCUMENT_STATUSES.includes(startStatus)) return;
    if (['finish','continue','operation-pickup','handoff','stop'].includes(mode) && !DOCUMENT_STATUSES.includes(finishStatus)) return;
    if(['start','continue','operation-pickup'].includes(mode)) {
      try {
        if(el.disabled)return;
        el.disabled=true;el.textContent='Проверяем исполнителя…';
        const claim=await claimPatientForWork(p);
        if(!claim?.ok) { modal={type:'confirm-takeover',patient:p.id,previousName:claim?.display_name||'другого сотрудника'};return render(true); }
        if(claim.newClaim) log(p,'Взят в работу');
      } catch(error) { cloud.message=error.message||'Не удалось взять пациента в работу';modal=null;return render(true); }
    }
    if(['finish','continue','handoff','stop'].includes(mode)) armUndo(mode==='stop'?(stopAction==='postpone-step'?'Этап перенесён':'Этап отменён'):mode==='handoff'?'Этап передан другому сотруднику':'Этап завершён');
    p.pinned=false;
    if (mode==='start') {
      if(isOperationStep(s)) s.preopCheck={at:now,dentures:true,jewelry:true,belongings:true};
      setStepDocument(s,'start',startStatus,now); s.state='in_progress'; s.startedAt ||= now;
      assignPatient(p);
      log(p,`Начато сопровождение: ${s.title}`); modal=null;
    } else if (mode==='finish') {
      setStepDocument(s,'finish',finishStatus,now);
      const finished=completeCurrentStep(p,false,now); log(p,`Выполнено: ${finished.step.title}`); modal=null;
    } else if (mode==='continue') {
      const next=nextWaitingStep(p); if(!next)return;
      setStepDocument(s,'finish',finishStatus,now);
      const moved=completeCurrentStep(p,true,now);
      setStepDocument(moved.next,'start',startStatus,now);
      assignPatient(p);
      log(p,`Выполнено: ${moved.step.title} → начато сопровождение: ${moved.next.title}`); modal=null;
    } else if (mode==='operation-pickup') {
      setStepDocument(s,'finish',finishStatus,now); s.pickedUpAt ||= now;
      log(p,'Пациент забран из оперблока'); modal={type:'destination',patient:p.id};
    } else if (mode==='handoff') {
      setStepDocument(s,'finish',finishStatus,now); s.state='done'; s.finishedAt=now; s.destination='Передан другому сотруднику';
      log(p,`Передано другому сотруднику: ${s.title}`); activateNext(p); syncPatientPriority(p,Boolean(currentStep(p)?.urgent)); modal=null;
    } else if (mode==='stop') {
      setStepDocument(s,'finish',finishStatus,now);
      const stopped=stopCurrentStep(p,stopAction,now);
      log(p,`${stopped.state==='postponed'?'Перенесено':'Отменено'}: ${stopped.title}`); modal=null;
    }
    save(); return render();
  }
  if (action==='advance') {
    const p=state.patients.find(p=>p.id===el.dataset.patient), s=currentStep(p); if(!s)return;
    if(activeTeamShift()&&p.assignedTo&&p.assignedTo!==cloud.session?.user?.id) {
      modal={type:'confirm-takeover',patient:p.id,previousName:actorName(p.assignedTo,p.assignedToName)||'другого сотрудника'};return render(true);
    }
    p.pinned=false;
    if (isOperationStep(s) && ['active','waiting'].includes(s.state)) { modal={type:'documents',mode:'start',patient:p.id}; return render(); }
    if (isOperationStep(s) && s.state==='in_progress') { modal={type:'confirm-transition',transition:'arrived',patient:p.id}; return render(); }
    else if (s.state==='in_or') { modal={type:'confirm-transition',transition:'called',patient:p.id}; return render(); }
    else if (s.state==='pickup') { modal=s.pickedUpAt?{type:'destination',patient:p.id}:{type:'documents',mode:'operation-pickup',patient:p.id}; return render(); }
    else if (s.state==='in_progress') { modal={type:'documents',mode:'finish',patient:p.id}; return render(); }
    else { modal={type:'documents',mode:'start',patient:p.id}; return render(); }
    save(); return render();
  }
  if (action==='confirm-transition') {
    const p=state.patients.find(item=>item.id===modal?.patient), s=p&&currentStep(p); if(!p||!s)return;
    const transition=modal.transition;
    if(transition==='arrived'&&s.state==='in_progress') {
      armUndo('Пациент отмечен в оперблоке'); s.state='in_or'; s.arrivedAt=Date.now(); log(p,'Доставлен в оперблок, таймер запущен');
    } else if(transition==='called'&&s.state==='in_or') {
      armUndo('Отмечен вызов забирать'); s.state='pickup'; s.readyAt=Date.now(); log(p,'Поступил вызов: пациента нужно забрать');
    } else { modal=null; return render(true); }
    modal=null; save(); return render(true);
  }
  if (action==='advance-next') {
    const p=state.patients.find(p=>p.id===el.dataset.patient), s=currentStep(p);
    if(!p || !s || s.state!=='in_progress' || !nextWaitingStep(p)) return;
    modal={type:'documents',mode:'continue',patient:p.id}; return render();
  }
  if (action==='finish-operation') {
    const p=state.patients.find(p=>p.id===el.dataset.patient), s=p&&currentStep(p); if(!p||!s)return;
    const continueNow=Boolean(document.getElementById('continue-after-operation')?.checked);
    armUndo('Перевозка после операции завершена');
    const now=Date.now(); s.destination=el.dataset.destination;
    const finished=completeCurrentStep(p,false,now);
    log(p,`Доставлен после оперблока: ${el.dataset.destination}`);
    modal=continueNow&&finished.next?{type:'documents',mode:'start',patient:p.id}:null;
    save(); return render();
  }
  if (action==='submit-quick') {
    const form=document.getElementById('quick-form'); if(!form.reportValidity()) return;
    const fd=new FormData(form), type=fd.get('type'), urgent=fd.get('urgent')==='on', chosenTime=readTimeChoice(fd);
    const title=fd.get('title').trim() || typeLabel(type);
    const doctorId=String(fd.get('doctor')||''), doctorName=doctorId&&doctorId!=='external'?(getContacts().find(item=>item.id===doctorId)?.name||''):String(fd.get('doctor-name')||'').trim();
    const p={id:uid(),surname:fd.get('surname').trim(),room:fd.get('room').trim(),departmentId:String(fd.get('department')||''),doctorId,doctorName,block:type==='operation'?String(fd.get('block')||''):'',transport:String(fd.get('transport')||''),priority:'normal',pinned:false,careFlags:fd.getAll('care-flag').map(String),steps:[{id:uid(),type,title,time:chosenTime.time,timeFlexible:chosenTime.timeFlexible,state:'active',urgent,needsClarification:!fd.get('room')}],note:'',events:[]};
    markPatientCreated(p); syncPatientPriority(p,urgent);
    const target=activeTeamShift()?'inbox':'queue';
    log(p,urgent?'Добавлено срочное поручение':'Создана быстрая запись');
    if(target==='inbox') { p.inboxStatus='pending'; p.inboxCreatedAt=Date.now(); state.incoming.push(p); view='inbox'; }
    else state.patients.push(p);
    modal=null; save(); return render();
  }
  if (action==='submit-patient') {
    const form=document.getElementById('patient-form'); if(!form.reportValidity()) return;
    const fd=new FormData(form), type=fd.get('type'), urgent=fd.get('urgent')==='1', chosenTime=readTimeChoice(fd);
    let types=fd.getAll('extra-direction').map(String); if(!types.includes(type))types.unshift(type);
    types=[...new Set(types)];
    const steps=types.map((t,i)=>({id:uid(),type:t,title:t===type?fd.get('destination'):typeLabel(t),time:i===0?chosenTime.time:'',timeFlexible:i===0?chosenTime.timeFlexible:false,state:i===0?'active':'waiting',urgent:urgent&&i===0,needsClarification:!fd.get('room')||!fd.get('transport')}));
    const doctorId=String(fd.get('doctor')||''), doctorName=doctorId&&doctorId!=='external'?(getContacts().find(item=>item.id===doctorId)?.name||''):String(fd.get('doctor-name')||'').trim();
    const p={id:uid(),surname:fd.get('surname'),room:fd.get('room'),departmentId:String(fd.get('department')||''),doctorId,doctorName,block:types.includes('operation')?String(fd.get('block')||''):'',transport:fd.get('transport'),priority:'normal',pinned:false,careFlags:fd.getAll('care-flag').map(String),steps,note:fd.get('note'),events:[]};
    markPatientCreated(p); syncPatientPriority(p,urgent);
    const target=activeTeamShift()?'inbox':'queue';
    log(p,urgent?'Добавлено срочное поручение':'Создан маршрут на сегодня');
    if(target==='inbox') { p.inboxStatus='pending'; p.inboxCreatedAt=Date.now(); state.incoming.push(p); view='inbox'; }
    else state.patients.push(p);
    modal=null; save(); return render();
  }
  if (action==='accept-incoming' || action==='reject-incoming') {
    const patient=state.incoming.find(item=>item.id===el.dataset.patient&&item.inboxStatus==='pending'); if(!patient)return;
    modal={type:'confirm-incoming',patient:patient.id,decision:action==='accept-incoming'?'accept':'reject'};
    return render(true);
  }
  if (action==='confirm-incoming-decision') {
    const accepting=modal?.type==='confirm-incoming'&&modal.decision==='accept';
    const patient=state.incoming.find(item=>item.id===modal?.patient&&item.inboxStatus==='pending'); if(!patient)return;
    armUndo(accepting?'Поручение принято в очередь':'Поручение отклонено');
    const now=Date.now();
    if(accepting) {
      patient.inboxStatus='accepted'; patient.inboxResolvedAt=now;
      const accepted=clone(patient); delete accepted.inboxStatus; delete accepted.inboxCreatedAt; delete accepted.inboxResolvedAt;
      const actor=currentActor(); accepted.acceptedBy=actor.id; accepted.acceptedByName=actor.name; accepted.updatedAt=now; accepted.updatedBy=actor.id;
      log(accepted,'Принято из раздела «Новое»'); state.patients.push(accepted);
    } else { patient.inboxStatus='rejected'; patient.inboxResolvedAt=now; log(patient,'Отклонено во входящих'); }
    modal=null; save(); return render(true);
  }
  if (action==='restore-incoming') {
    const patient=state.incoming.find(item=>item.id===el.dataset.patient&&item.inboxStatus==='rejected'); if(!patient)return;
    armUndo('Поручение возвращено в «Новое»');
    patient.inboxStatus='pending'; delete patient.inboxResolvedAt; patient.inboxRestoredAt=Date.now(); log(patient,'Возвращено в раздел «Новое»');
    save(); return render(true);
  }
  if (action==='handoff') {
    if(activeTeamShift()) { modal={type:'team-handoff',patient:el.dataset.patient}; return render(); }
    modal={type:'documents',mode:'handoff',patient:el.dataset.patient}; return render();
  }
  if (['cancel-step','postpone-step'].includes(action)) {
    const p=state.patients.find(p=>p.id===el.dataset.patient), s=currentStep(p); if(!s)return;
    if (['in_progress','in_or','pickup'].includes(s.state) && !s.documents?.finish) {
      modal={type:'documents',mode:'stop',stopAction:action,patient:p.id}; return render();
    }
    armUndo(action==='postpone-step'?'Этап перенесён':'Этап отменён');
    const stopped=stopCurrentStep(p,action);
    log(p,`${stopped.state==='postponed'?'Перенесено':'Отменено'}: ${stopped.title}`); modal=null; save(); return render();
  }
  if (action==='delete-patient') { modal={type:'confirm-delete',patient:el.dataset.patient}; return render(); }
  if (action==='confirm-delete-patient') { const p=state.patients.find(item=>item.id===el.dataset.patient);armUndo(`Карточка ${p?.surname||'пациента'} удалена`);state.patients=state.patients.filter(p=>p.id!==el.dataset.patient); modal=null; save(); return render(); }
  if (action==='new-shift') { if(activeTeamShift()&&!canManageTeam()){cloud.message='Новую общую смену может начать только её создатель';return render(true);} modal={type:'confirm-new-shift',stage:1}; return render(); }
  if (action==='confirm-new-shift') {
    modal={type:'confirm-new-shift',stage:2}; return render();
  }
  if (action==='confirm-new-shift-final') {
    state.archive ||= [];
    if(state.patients.length) state.archive.push({id:uid(),startedAt:state.shiftStartedAt,closedAt:Date.now(),patients:clone(state.patients)});
    state.patients=[]; state.shiftStartedAt=Date.now(); modal=null; view='today'; save(); return render();
  }
  if (action==='reset') { if(activeTeamShift()&&!canManageTeam()){cloud.message='Сброс общей смены доступен только её создателю';return render(true);} modal={type:'confirm-reset',stage:1}; return render(); }
  if (action==='confirm-reset') { modal={type:'confirm-reset',stage:2}; return render(); }
  if (action==='confirm-reset-final') { localStorage.removeItem(STORAGE_KEY); state=normalizeState(clone(seed)); state.shiftStartedAt=Date.now(); modal=null; view='today'; save(); return render(); }
}

globalThis.__MEDFLOW_TEST__={
  isStoppedStep,isTerminalStep,isHistoryStep,currentStep,isComplete,score,nextWaitingStep,activateNext,canContinueNow,completeCurrentStep,stopCurrentStep,
  actionLabel,timerClass,shiftProgress,esc,isOperationStep,hasTodayOperation,normalizeState,normalizeStep,typeLabel,
  syncPatientPriority,stepMatchesDirection,canEditRouteStep,changeRouteStepType,parseTime,patientTimeMinutes,comparePatients,sortPatients,validTimestamp,
  fmtClock,durationBetween,operationElapsed,pickupTravelElapsed,operationTimersView,setStepDocument,documentStatusLabel,stepHistoryFacts,addButtonPosition,showFloatingAdd,
  captureViewPosition,restoreViewPosition,historyStepView,historyPatientCard,shiftCardView,inferShiftStart,historyView,settingsView,topbarView,
  resetStepTracking,restoreOrRepeatStep,restoreArchivedStep,mergeStep,mergePatient,mergeStates,concurrentPatientChanges,backupEnvelope,syncPillView,preopChecklistView,
  getDepartments,ownDepartmentId,departmentLabel,isOwnDepartment,externalDepartmentLabel,departmentOptions,patientMatchesDepartment,departmentFiltersView,
  normalizeContact,contactRoleLabel,doctorOptions,patientDoctor,phoneHref,contactsView,contactCard,
  patientMatchesSearch,contactMatchesSearch,patientMissingFields,waitThresholds,undoView,
  normalizeTimeInput,formatTimeTyping,validateTimeInput,stepTimeLabel,patientCareFlags,directionPatientStatus,directionRegistryGroup,moreNavButton,workMode,entryTargetChoice,
  operationBlockRank,compareOperationBlocks,patientDestinationKey,compareDestinations,departmentSortRank,patientMatchesBlock,safeDisplayName,compactPatientCard,teamPatientCompactView,
  floatingAddView,teamChangeSummary,timedNotificationCandidates,timedReminderMessage,markAddedTimedReminders,notificationSettingsView,
  externalHelperLabel,canUseExternalHelper,activeEditor,requestBackgroundRender,authUserFromToken,
  pendingIncoming,rejectedIncoming,stripTeamOnlyState,clearTeamRuntimeState,exitTeamModeLocal
};
setInterval(()=>{ if(document.querySelector('.timer')) requestBackgroundRender(true); },30000);
setInterval(()=>{ if(!modal)checkTimedReminders(); },30000);
setInterval(()=>{ if(!activeTeamShift()&&!modal&&cloud.session&&navigator.onLine&&!cloud.syncing) syncCloudState(); },20000);
setInterval(()=>{ if(activeTeamShift()&&!modal&&navigator.onLine&&!cloud.syncing) syncSharedShift(); },TEAM_POLL_INTERVAL);
window.addEventListener('online',()=>{
  cloud.status=cloud.session?'pending':'local';
  cloud.message=cloud.session?'Сеть появилась, синхронизируем…':'';
  if(activeTeamShift())connectTeamRealtime();
  if(cloud.session) syncCloudState(); else if(view==='settings'||view==='today') requestBackgroundRender(true);
});
window.addEventListener('offline',()=>{
  disconnectTeamRealtime();
  cloud.status='offline';
  cloud.message=cloud.session?'Изменения сохраняются на устройстве':'';
  if(view==='settings'||view==='today') requestBackgroundRender(true);
});
document.addEventListener?.('focusout',()=>setTimeout(()=>{
  if(pendingBackgroundRender&&!modal&&!activeEditor())requestBackgroundRender(true);
},0));
navigator.serviceWorker?.addEventListener?.('message',e=>{
  if(e.data?.type==='open-inbox'&&activeTeamShift()&&e.data.shift===team.shiftId&&!modal&&!activeEditor()){view='inbox';render();}
});
if(typeof location!=='undefined'&&activeTeamShift()&&new URLSearchParams(location.search).get('inboxShift')===team.shiftId)view='inbox';
document.addEventListener?.('visibilitychange',()=>{
  if(!document.hidden){
    if(activeTeamShift()&&navigator.onLine){connectTeamRealtime();syncSharedShift();}
    checkTimedReminders();
  }
});
render();
handleAuthRedirect().then(async()=>{
  if(cloud.session && modal?.type!=='password-update') {
    await restoreSelectedTeamShift();
    if(activeTeamShift()) {
      appHydrating=!team.remoteVersion; cloud.status='syncing'; render(true);
      await syncSharedShift();
    } else await syncCloudState();
  }
}).catch(error=>{
  appHydrating=false; cloud.message=authErrorMessage(error); if(cloud.session) setTimeout(()=>syncCloudState(),0); render(true);
});
setTimeout(()=>checkTimedReminders(),1500);
