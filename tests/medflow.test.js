const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'dist', 'app.js'), 'utf8');
const storage = new Map();
const appRoot = { innerHTML: '' };
const sandbox = {
  console,
  Date,
  Math,
  JSON,
  scrollY: 0,
  scrollTo: () => {},
  requestAnimationFrame: callback => callback(),
  crypto: { randomUUID: (() => { let id = 0; return () => `test-${++id}`; })() },
  localStorage: {
    getItem: key => storage.get(key) || null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key)
  },
  document: {
    getElementById: id => id === 'app' ? appRoot : null,
    querySelectorAll: () => [],
    querySelector: () => null
  },
  setInterval: () => 0,
  setTimeout: () => 0,
  clearTimeout: () => {},
  navigator: { onLine: true },
  FormData: class {}
};
sandbox.globalThis = sandbox;
sandbox.window = { addEventListener: () => {} };
vm.runInNewContext(source, sandbox, { filename: 'app.js' });

const api = sandbox.__MEDFLOW_TEST__;
{
  const patient={surname:'Тест',room:'2',block:'angio',departmentId:'other',transport:'Кресло',steps:[{id:'one',type:'operation',state:'active',urgent:true,time:'09:45'}]};
  api.stopCurrentStep(patient,'postpone-step',1234);
  const draft=sandbox.archiveDraft(patient);
  assert.equal(draft.block,'angio');
  assert.equal(draft.direction,'operation');
  assert.equal(draft.transport,'Кресло');
  assert.equal(draft.departmentId,'other');
  assert.equal(draft.time,undefined);
  assert.equal(draft.urgent,undefined);
}
const step = (title, state='waiting', type='other') => ({ id:title, title, state, type });

{
  const patient = { steps:[step('КТ','in_progress','ct'),step('Рентген')] };
  const result = api.completeCurrentStep(patient, false, 123456);
  assert.equal(result.step.state, 'done');
  assert.equal(result.step.finishedAt, 123456);
  assert.equal(result.next.state, 'active');
  assert.equal(api.canContinueNow(patient), false);
}

{
  const active={...step('ФГС','active','fgs')};
  assert.equal(api.canEditRouteStep(active),true);
  assert.equal(api.changeRouteStepType(active,'ultrasound'),true);
  assert.equal(active.type,'ultrasound');
  assert.equal(active.title,'УЗИ');

  const running={...step('ФГС','in_progress','fgs')};
  assert.equal(api.canEditRouteStep(running),false);
  assert.equal(api.changeRouteStepType(running,'ultrasound'),false);
  assert.equal(running.type,'fgs');

  const changedFromOperation={priority:'operation',block:'xo',steps:[{...step('Операция','active','operation')}]};
  api.changeRouteStepType(changedFromOperation.steps[0],'ultrasound');
  api.syncPatientPriority(changedFromOperation,false);
  assert.equal(changedFromOperation.priority,'normal');
  assert.equal(changedFromOperation.block,'');
}

{
  const patient = { steps:[step('КТ','in_progress','ct'),step('Рентген')] };
  assert.equal(api.canContinueNow(patient), true);
  const result = api.completeCurrentStep(patient, true);
  assert.equal(result.step.state, 'done');
  assert.equal(result.next.state, 'in_progress');
  assert.equal(api.currentStep(patient).title, 'Рентген');
}

{
  const operation = step('Операция','in_progress','operation');
  assert.equal(api.actionLabel(operation), 'Доставлен в оперблок');
  assert.equal(api.canContinueNow({steps:[operation,step('Рентген')]}), false);
}

{
  const urgent = { pinned:false, priority:'urgent', steps:[step('КТ','active','ct')] };
  const operation = { pinned:false, priority:'operation', steps:[step('Операция','active','operation')] };
  const normal = { pinned:false, priority:'normal', steps:[step('УЗИ','active','ultrasound')] };
  assert.ok(api.score(urgent) > api.score(operation));
  assert.ok(api.score(operation) > api.score(normal));
}

{
  const patient = { steps:[step('КТ','done','ct'),step('Рентген','cancelled','xray')] };
  assert.equal(api.isComplete(patient), true);
}

{
  assert.equal(api.timerClass(59 * 60000), 'green');
  assert.equal(api.timerClass(60 * 60000), 'yellow');
  assert.equal(api.timerClass(120 * 60000), 'red');
  assert.equal(api.timerClass(89 * 60000,{warningMinutes:90,criticalMinutes:180}), 'green');
  assert.equal(api.timerClass(90 * 60000,{warningMinutes:90,criticalMinutes:180}), 'yellow');
  assert.equal(api.timerClass(180 * 60000,{warningMinutes:90,criticalMinutes:180}), 'red');
  assert.equal(api.esc('<script>'), '&lt;script&gt;');
}

{
  const operationLater = {
    pinned:false, priority:'normal',
    steps:[step('КТ','active','ct'),step('Операция','waiting','operation')]
  };
  const ordinary = { pinned:false, priority:'normal', steps:[step('КТ','active','ct')] };
  assert.equal(api.hasTodayOperation(operationLater), true);
  assert.ok(api.score(operationLater) > api.score(ordinary));
}

{
  const afterOperation = {
    pinned:false, priority:'normal',
    steps:[step('Операция','done','operation'),step('Рентген','active','xray')]
  };
  const ordinary = { pinned:false, priority:'normal', steps:[step('Рентген','active','xray')] };
  assert.equal(api.hasTodayOperation(afterOperation), true);
  assert.ok(api.score(afterOperation) > api.score(ordinary));
}

{
  const cancelledOperation = {
    pinned:false, priority:'operation',
    steps:[step('Операция','cancelled','operation'),step('ЭКГ','active','ecg')]
  };
  const ordinary = { pinned:false, priority:'normal', steps:[step('ЭКГ','active','ecg')] };
  assert.equal(api.hasTodayOperation(cancelledOperation), false);
  assert.equal(api.score(cancelledOperation), api.score(ordinary));
}

{
  const mentionedOperation = {
    pinned:false, priority:'normal',
    steps:[step('На операцию в ХО','waiting','other'),step('Палата','active','ward')]
  };
  assert.equal(api.hasTodayOperation(mentionedOperation), true);
  assert.equal(api.stepMatchesDirection(mentionedOperation.steps[0], 'operation'), true);
  assert.equal(api.actionLabel(mentionedOperation.steps[0]), 'Начать');
  mentionedOperation.steps[0].state = 'in_progress';
  assert.equal(api.actionLabel(mentionedOperation.steps[0]), 'Доставлен в оперблок');
}

{
  const oldPatients = [{ id:'legacy', steps:[] }];
  const oldArchive = [{ id:'shift' }];
  const migrated = api.normalizeState({ patients:oldPatients, archive:oldArchive });
  assert.equal(migrated.patients.length, 1);
  assert.equal(migrated.patients[0].id, 'legacy');
  assert.equal(migrated.archive.length, 1);
  assert.equal(migrated.archive[0].id, 'shift');
  assert.equal(migrated.schemaVersion, 11);
  assert.ok(Array.isArray(migrated.incoming));
  assert.ok(migrated.departments.length >= 1);
  assert.ok(Array.isArray(migrated.contacts));
  assert.equal(migrated.settings.ownDepartmentId, migrated.departments[0].id);
  assert.ok(migrated.shiftStartedAt > 0);
  assert.deepEqual({...migrated.settings.waitThresholds},{warningMinutes:60,criticalMinutes:120});
  for (const label of ['Операция','Рентген','ЭКГ','УЗИ','КТ','МРТ','Эхо','Барокамера','ФГС']) {
    assert.ok(migrated.directions.some(item => item.label === label));
  }
}

{
  const custom = api.normalizeState({
    patients:[], archive:[],
    directions:[{id:'operation',label:'Операция'},{id:'custom-fgds',label:'ФГДС'}]
  });
  assert.ok(custom.directions.some(item => item.id === 'custom-fgds' && item.label === 'ФГДС'));
  assert.equal(custom.directions.find(item => item.id === 'operation').locked, true);
}

{
  const migrated = api.normalizeState({
    patients:[{id:'legacy-department',surname:'Старый',steps:[],events:[]}],
    archive:[], settings:{}
  });
  assert.equal(migrated.patients[0].departmentId, '');
  assert.equal(api.patientMatchesDepartment({departmentId:''}, 'none'), true);
  assert.equal(api.patientMatchesDepartment({departmentId:'department-own'}, 'department-own'), true);
  assert.ok(api.departmentOptions('department-own').includes('наше'));
  const departmentFilterView=api.departmentFiltersView();
  assert.ok(departmentFilterView.includes('<select data-department-filter'));
  assert.ok(departmentFilterView.includes('value="all" selected'));
}

{
  const contact=api.normalizeContact({id:'c1',name:' Иванов И.И. ',role:'doctor',departmentId:'department-own',phone:'+7 (900) 123-45-67'});
  assert.equal(contact.name,'Иванов И.И.');
  assert.equal(contact.role,'doctor');
  assert.equal(api.contactRoleLabel('orderly'),'Санитар / санитарка');
  assert.equal(api.phoneHref(contact.phone),'tel:+79001234567');
  assert.equal(api.normalizeContact({name:'   '}),null);
  assert.ok(api.contactsView().includes('Контакты отделений'));
}

{
  const patient={surname:'Смирнов',room:'7',transport:'Кресло',departmentId:'department-own',doctorName:'Петров',steps:[step('Рентген','active','xray')]};
  assert.equal(api.patientMatchesSearch(patient,'смир'),true);
  assert.equal(api.patientMatchesSearch(patient,'рент'),true);
  assert.equal(api.patientMatchesSearch(patient,'999'),false);
  assert.equal(api.contactMatchesSearch({name:'Ординатор',phone:'123',role:'doctor',departmentId:'department-own'},'123'),true);
  assert.deepEqual([...api.patientMissingFields(patient)],['время']);
  const operationPatient={...patient,room:'',transport:'',block:'',steps:[step('Операция','active','operation')]};
  assert.deepEqual([...api.patientMissingFields(operationPatient)],['палата','способ передвижения','оперблок','время']);
}

{
  assert.equal(api.parseTime('08:30'), 510);
  assert.equal(api.parseTime('23:59'), 1439);
  assert.equal(api.parseTime('24:00'), null);
  assert.equal(api.parseTime(''), null);
}

{
  assert.equal(api.normalizeTimeInput('8:30'), '08:30');
  assert.equal(api.normalizeTimeInput('0800'), '08:00');
  assert.equal(api.normalizeTimeInput('1554'), '15:54');
  assert.equal(api.normalizeTimeInput('803'), '08:03');
  assert.equal(api.normalizeTimeInput('11:03'), '11:03');
  assert.equal(api.normalizeTimeInput('18.05'), '18:05');
  assert.equal(api.normalizeTimeInput('2400'), '');
  assert.equal(api.normalizeTimeInput('24:00'), '');
  assert.equal(api.normalizeTimeInput('примерно утром'), '');
  assert.equal(api.formatTimeTyping('0800'), '08:00');
  assert.equal(api.formatTimeTyping('1554'), '15:54');
  assert.equal(api.formatTimeTyping('11:03'), '11:03');
  assert.equal(api.stepTimeLabel({time:'09:10'}), '09:10');
  assert.equal(api.stepTimeLabel({time:'',timeFlexible:true}), 'Без времени');
  const flexible={surname:'Иванов',room:'1',transport:'Кресло',steps:[{...step('УЗИ','active','ultrasound'),timeFlexible:true}]};
  assert.deepEqual([...api.patientMissingFields(flexible)],[]);
}

{
  const normalized=api.normalizeState({
    patients:[{id:'flags',surname:'Иванов',careFlags:['extra_protection','diagnosis-hiv','assisted_contact'],steps:[],events:[]}],
    archive:[],directions:[{id:'operation',label:'Операция'}]
  });
  assert.deepEqual([...normalized.patients[0].careFlags],['extra_protection','patient_attention']);
  assert.deepEqual([...api.patientCareFlags(normalized.patients[0]).map(item=>item.id)],['patient_attention','extra_protection']);
}

{
  const normalized=api.normalizeState({
    patients:[], incoming:[{id:'new-one',surname:'Новый',room:'2',inboxStatus:'pending',steps:[step('КТ','active','ct')],events:[]}], archive:[]
  });
  assert.equal(normalized.incoming.length,1);
  assert.equal(normalized.incoming[0].surname,'Новый');
}

{
  const early = { pinned:false, priority:'normal', steps:[{...step('ЭКГ','active','ecg'),time:'08:30'}] };
  const late = { pinned:false, priority:'normal', steps:[{...step('УЗИ','active','ultrasound'),time:'12:10'}] };
  assert.ok(api.comparePatients(early, late, 'time-asc') < 0);
  assert.ok(api.comparePatients(early, late, 'time-desc') > 0);
}

{
  const timed = { pinned:false, priority:'normal', steps:[{...step('ЭКГ','active','ecg'),time:'09:00'}] };
  const withoutTime = { pinned:false, priority:'normal', steps:[step('УЗИ','active','ultrasound')] };
  assert.ok(api.comparePatients(timed, withoutTime, 'time-asc') < 0);
  assert.ok(api.comparePatients(timed, withoutTime, 'time-desc') < 0);
}

{
  const patient = {
    pinned:false, priority:'normal',
    steps:[{...step('ЭКГ','done','ecg'),time:'07:00'},{...step('Рентген','active','xray'),time:'11:20'}]
  };
  assert.equal(api.patientTimeMinutes(patient), 680);
}

{
  const operation = { pinned:false, priority:'normal', steps:[step('Операция','active','operation')] };
  const earlyProcedure = { pinned:false, priority:'normal', steps:[{...step('ЭКГ','active','ecg'),time:'07:00'}] };
  assert.ok(api.comparePatients(operation, earlyProcedure, 'time-asc') > 0);
  const repeat={steps:[{...step('Операция','in_progress','operation'),id:'op1'},{...step('Операция','waiting','operation'),id:'op2'}]};
  api.completeCurrentStep(repeat,false,1234);
  assert.equal(api.currentStep(repeat).id,'op2');
  assert.equal(repeat.steps[0].state,'done');
  assert.equal(api.stepMatchesDirection(step('УВЧ','active','other'), 'other'), true);
}

{
  const migrated = api.normalizeState({ patients:[], archive:[], directions:[{id:'operation',label:'Операция'}] });
  assert.equal(migrated.settings.sortMode, 'priority');
  assert.equal(migrated.settings.addButtonPosition, 'floating');
  const preserved = api.normalizeState({ patients:[], archive:[], directions:[{id:'operation',label:'Операция'}], settings:{sortMode:'time-desc'} });
  assert.equal(preserved.settings.sortMode, 'time-desc');
  const inline = api.normalizeState({ patients:[], archive:[], directions:[{id:'operation',label:'Операция'}], settings:{sortMode:'priority',addButtonPosition:'inline'} });
  assert.equal(inline.settings.addButtonPosition, 'inline');
  const invalid = api.normalizeState({ patients:[], archive:[], directions:[{id:'operation',label:'Операция'}], settings:{addButtonPosition:'corner'} });
  assert.equal(invalid.settings.addButtonPosition, 'floating');
}

{
  const s = step('ЭКГ','in_progress','ecg');
  assert.equal(api.setStepDocument(s,'start','taken',1000), true);
  assert.equal(api.setStepDocument(s,'finish','not_required',5000), true);
  assert.equal(s.documents.start.status, 'taken');
  assert.equal(s.documents.start.at, 1000);
  assert.equal(api.documentStatusLabel(s.documents.start,'start'), 'документы взяты');
  assert.equal(api.documentStatusLabel(s.documents.finish,'finish'), 'документы не требовались');
  assert.equal(api.setStepDocument(s,'middle','taken',6000), false);
}

{
  const procedure = {...step('Рентген','done','xray'),startedAt:1000,finishedAt:61000,documents:{start:{status:'taken',at:1000},finish:{status:'not_required',at:61000}}};
  const facts = api.stepHistoryFacts(procedure);
  assert.equal(facts.duration, 60000);
  assert.equal(facts.startDocuments, 'документы взяты');
  assert.equal(facts.finishDocuments, 'документы не требовались');
  assert.equal(api.durationBetween(61000,1000), null);
}

{
  const operation = {...step('Операция','done','operation'),preopCheck:{at:900,dentures:true,jewelry:true,belongings:true},startedAt:1000,arrivedAt:11000,readyAt:131000,pickedUpAt:141000,finishedAt:201000,destination:'Палата'};
  const facts = api.stepHistoryFacts(operation);
  assert.equal(facts.operation, true);
  assert.equal(facts.preopCheckedAt, 900);
  assert.equal(facts.duration, 130000);
  assert.equal(facts.travelDuration, 60000);
  assert.equal(facts.destination, 'Палата');
  const html = api.historyStepView(operation);
  assert.ok(html.includes('доставлен'));
  assert.ok(html.includes('проверка перед операцией'));
  assert.ok(html.includes('в оперблоке 2 мин'));
  assert.ok(html.includes('в пути 1 мин'));
  assert.ok(html.includes('Палата'));
}

{
  const html=api.preopChecklistView();
  assert.ok(html.includes('Съёмные зубные протезы'));
  assert.ok(html.includes('Украшения и часы'));
  assert.ok(html.includes('Другие съёмные вещи'));
  assert.equal((html.match(/required type="checkbox"/g)||[]).length,3);
}

{
  const liveInOr = {...step('Операция','in_or','operation'),arrivedAt:1000};
  const livePickup = {...step('Операция','pickup','operation'),arrivedAt:1000,readyAt:31000};
  assert.equal(api.stepHistoryFacts(liveInOr,61000).duration, 60000);
  assert.equal(api.stepHistoryFacts(livePickup,61000).duration, 60000);
  livePickup.pickedUpAt = 41000;
  assert.equal(api.operationElapsed(livePickup,91000), 40000);
  assert.equal(api.pickupTravelElapsed(livePickup,91000), 50000);
  assert.equal(api.stepHistoryFacts(livePickup,91000).duration, 40000);
  assert.equal(api.stepHistoryFacts(livePickup,91000).travelDuration, 50000);
  assert.ok(api.operationTimersView(livePickup).includes('В пути'));
}

{
  const migrated = api.normalizeState({
    patients:[{id:'p',steps:[{id:'op',type:'operation',title:'Операция',state:'in_or',startedAt:1000}],events:[]}],
    archive:[], directions:[{id:'operation',label:'Операция'}]
  });
  const operation = migrated.patients[0].steps[0];
  assert.equal(operation.arrivedAt, 1000);
  assert.equal(operation.startedAt, undefined);
  assert.ok(migrated.directions.some(item=>item.id==='fgs'&&item.label==='ФГС'));
}

{
  const normalized = api.normalizeState({
    patients:[{id:'kept',steps:[{...step('ЭКГ','done','ecg'),startedAt:5000,finishedAt:9000}],events:[]}],
    archive:[null,{id:'old',patients:[{id:'archived',steps:[{...step('КТ','done','ct'),startedAt:1000,finishedAt:4000}],events:[]}]}],
    directions:[{id:'operation',label:'Операция'}]
  });
  assert.equal(normalized.patients[0].id, 'kept');
  assert.equal(normalized.shiftStartedAt, 5000);
  assert.equal(normalized.archive.length, 1);
  assert.equal(normalized.archive[0].startedAt, 1000);
}

{
  const patient = {priority:'operation',steps:[
    {...step('Операция','in_or','operation'),startedAt:1000,arrivedAt:11000,documents:{start:{status:'taken',at:1000}}},
    step('Палата','waiting','ward')
  ]};
  api.setStepDocument(patient.steps[0],'finish','not_required',71000);
  const stopped = api.stopCurrentStep(patient,'cancel-step',71000);
  assert.equal(stopped.state, 'cancelled');
  assert.equal(stopped.finishedAt, 71000);
  assert.equal(api.currentStep(patient).title, 'Палата');
  const html = api.historyStepView(stopped);
  assert.ok(html.includes('доставлен'));
  assert.ok(html.includes('Отменено'));
  assert.ok(html.includes('документы не требовались'));
}

{
  assert.equal(api.addButtonPosition({}), 'floating');
  assert.equal(api.addButtonPosition({addButtonPosition:'inline'}), 'inline');
  assert.equal(api.showFloatingAdd('today',{addButtonPosition:'floating'}), true);
  assert.equal(api.showFloatingAdd('directions',{addButtonPosition:'floating'}), true);
  assert.equal(api.showFloatingAdd('history',{addButtonPosition:'floating'}), false);
  assert.equal(api.showFloatingAdd('today',{addButtonPosition:'inline'}), false);
}

{
  const filterNode = {scrollLeft:73};
  const secondFilterNode = {scrollLeft:141};
  const oldQuerySelector = sandbox.document.querySelector;
  const oldQuerySelectorAll = sandbox.document.querySelectorAll;
  const oldScrollTo = sandbox.scrollTo;
  let restoredTop = null;
  sandbox.scrollY = 240;
  sandbox.document.querySelector = selector => selector === '.filters' ? filterNode : null;
  sandbox.document.querySelectorAll = selector => selector === '.filters' ? [filterNode,secondFilterNode] : [];
  sandbox.scrollTo = (_x,y) => { restoredTop = y; };
  const position = api.captureViewPosition();
  filterNode.scrollLeft = 0;
  secondFilterNode.scrollLeft = 0;
  sandbox.scrollY = 0;
  api.restoreViewPosition(position);
  assert.equal(filterNode.scrollLeft, 73);
  assert.equal(secondFilterNode.scrollLeft, 141);
  assert.equal(restoredTop, 240);
  sandbox.document.querySelector = oldQuerySelector;
  sandbox.document.querySelectorAll = oldQuerySelectorAll;
  sandbox.scrollTo = oldScrollTo;
}

{
  const migrated=api.normalizeState({patients:[{id:'old-xo',block:'xo',steps:[],events:[]},{id:'old-gxo',block:'gxo',steps:[],events:[]},{id:'old-angio',block:'angio',steps:[],events:[]}],archive:[],settings:{}});
  assert.equal(migrated.patients[0].block,'op');
  assert.equal(migrated.patients[1].block,'op');
  assert.equal(migrated.patients[2].block,'angio');
}

{
  const shiftHtml = api.shiftCardView({startedAt:1000,closedAt:61000,patients:[{surname:'Иванов',room:'4',transport:'Кресло',steps:[{...step('КТ','done','ct'),startedAt:1000,finishedAt:61000}],events:[]}]});
  assert.ok(shiftHtml.includes('class="shift-card'));
  assert.ok(shiftHtml.includes('Иванов'));
  assert.ok(shiftHtml.includes('КТ'));
  assert.ok(shiftHtml.includes('1 пациентов'));
  const archived=api.shiftCardView({id:'archive',startedAt:1000,closedAt:61000,patients:[{id:'person',surname:'Тест',steps:[step('УЗИ','waiting')],events:[{at:2000,text:'Передано напарнику',byName:'Михаил'}]}]});
  assert.ok(archived.includes('УЗИ') && archived.includes('Ожидает') && archived.includes('Михаил') && archived.includes('Передано напарнику'));
}

{
  const progress = api.shiftProgress([{ steps:[
    step('ЭКГ','done','ecg'),
    step('КТ','in_progress','ct'),
    step('Операция','in_or','operation'),
    step('Забрать','pickup','operation'),
    step('Рентген','cancelled','xray'),
    step('УЗИ','postponed','ultrasound'),
    step('Эхо','active','echo'),
    step('МРТ','waiting','mri')
  ] }]);
  assert.equal(progress.patients.done, 0);
  assert.equal(progress.patients.total, 1);
  assert.equal(progress.tasks.done, 1);
  assert.equal(progress.tasks.total, 8);
  assert.equal(progress.tasks.active, 3);
  assert.equal(progress.tasks.cancelled, 2);
  assert.equal(progress.tasks.waiting, 2);
  assert.equal(progress.tasks.handled, 3);
  assert.equal(progress.tasks.remaining, 5);

  const cancelledOnly = api.shiftProgress([{ steps:[step('КТ','cancelled','ct')] }]);
  assert.equal(cancelledOnly.patients.done, 1);
  assert.equal(cancelledOnly.patients.total, 1);
  assert.equal(cancelledOnly.tasks.total, 1);
  assert.equal(cancelledOnly.tasks.cancelled, 1);

  const postponedOnly = api.shiftProgress([{ steps:[step('Операция','postponed','operation')] }]);
  assert.equal(postponedOnly.patients.done, 1);
  assert.equal(postponedOnly.patients.total, 1);
  assert.equal(postponedOnly.tasks.cancelled, 1);

  const removed = api.shiftProgress([{ steps:[] }]);
  assert.equal(removed.patients.total, 0);
  assert.equal(removed.tasks.total, 0);
}

{
  const patient = { steps:[
    step('Операция','postponed','operation'),
    step('ЭКГ','active','ecg')
  ] };
  assert.equal(api.isStoppedStep(patient.steps[0]), true);
  assert.equal(api.isTerminalStep(patient.steps[0]), true);
  assert.equal(api.currentStep(patient).title, 'ЭКГ');
  assert.equal(api.hasTodayOperation(patient), false);
  assert.equal(api.isComplete({steps:[step('КТ','done','ct'),step('УЗИ','postponed','ultrasound')]}), true);
}

{
  const historyHtml = api.historyView();
  const settingsHtml = api.settingsView();
  assert.ok(historyHtml.includes('Прошлые смены'));
  assert.ok(!historyHtml.includes('Настройки интерфейса'));
  assert.ok(!historyHtml.includes('Управление сменой'));
  assert.ok(!historyHtml.includes('О MedFlow'));
  assert.ok(settingsHtml.includes('Быстрая запись'));
  assert.ok(settingsHtml.includes('Смена и данные'));
  assert.ok(settingsHtml.includes('Ожидание в оперблоке'));
  assert.ok(settingsHtml.includes('data-action="save-thresholds"'));
  assert.ok(settingsHtml.includes('О MedFlow'));
}

{
  const patient = {id:'history-filter',surname:'FILTER',room:'1',transport:'walk',steps:[
    step('DONE-ONLY','done','ct'),
    step('ACTIVE-HIDDEN','active','ecg'),
    step('WAITING-HIDDEN','waiting','xray')
  ]};
  const html = api.historyPatientCard(patient);
  assert.ok(html.includes('DONE-ONLY'));
  assert.ok(!html.includes('ACTIVE-HIDDEN'));
  assert.ok(!html.includes('WAITING-HIDDEN'));
  assert.equal(api.isHistoryStep(patient.steps[0]), true);
  assert.equal(api.isHistoryStep(patient.steps[1]), false);
}

{
  const patient = {id:'restore-one',priority:'normal',block:'',pinned:true,steps:[{
    ...step('RETURN-ME','done','ct'),startedAt:100,finishedAt:200,documents:{start:'taken'},preopCheck:{at:90}
  }]};
  const result = api.restoreOrRepeatStep(patient,'RETURN-ME');
  assert.equal(result.mode,'restore');
  assert.equal(patient.steps[0].state,'active');
  assert.equal(patient.steps[0].startedAt,undefined);
  assert.equal(patient.steps[0].finishedAt,undefined);
  assert.equal(patient.steps[0].documents,undefined);
  assert.equal(patient.steps[0].preopCheck,undefined);
  assert.equal(patient.pinned,false);
}

{
  const patient = {id:'repeat-one',priority:'normal',block:'',pinned:false,steps:[
    step('OLD-DONE','done','ct'),step('CURRENT','active','ecg')
  ]};
  const result = api.restoreOrRepeatStep(patient,'OLD-DONE');
  assert.equal(result.mode,'repeat');
  assert.equal(patient.steps.length,3);
  assert.equal(patient.steps[0].state,'done');
  assert.equal(api.currentStep(patient).title,'CURRENT');
  assert.equal(patient.steps[2].title,'OLD-DONE');
  assert.equal(patient.steps[2].state,'waiting');
  assert.notEqual(patient.steps[2].id,'OLD-DONE');
}

{
  const sw = fs.readFileSync(path.join(__dirname,'..','dist','sw.js'),'utf8');
  assert.ok(sw.includes("medflow-shell-v75"));
  assert.ok(sw.includes("'./index.html', './styles.css', './app.js'"));
  assert.ok(sw.includes("'./icons/house.svg'"));
  assert.ok(sw.includes("'./icons/stethoscope.svg'"));
  assert.ok(fs.existsSync(path.join(__dirname,'..','dist','icons','house.svg')));
  assert.ok(fs.existsSync(path.join(__dirname,'..','dist','icons','LUCIDE-LICENSE.txt')));
  assert.ok(sw.includes('ignoreSearch: true'));
  assert.ok(sw.includes("caches.match('./index.html')"));
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname,'..','dist','manifest.webmanifest'),'utf8'));
  assert.equal(manifest.start_url,'./?pwa=51');
  assert.equal(manifest.scope,'./');
  assert.equal(manifest.display,'standalone');
}

{
  const styles = fs.readFileSync(path.join(__dirname,'..','dist','styles.css'),'utf8');
  assert.ok(styles.includes('.v58-shell .patient-filter-row { grid-template-columns:minmax(0,1.35fr) minmax(0,.9fr); gap:6px; }'));
}

{
  assert.ok(appRoot.innerHTML.includes('class="shift-progress"'));
  assert.ok(appRoot.innerHTML.includes('progress-segment done'));
  assert.ok(appRoot.innerHTML.includes('progress-segment running'));
  assert.ok(appRoot.innerHTML.includes('progress-segment stopped'));
  assert.ok(appRoot.innerHTML.includes('Удалённые ошибки не учитываются'));
  assert.ok(appRoot.innerHTML.includes('class="compact-body"'));
  assert.ok(appRoot.innerHTML.includes('class="fab"'));
  assert.ok(appRoot.innerHTML.includes('data-action="open-more"'));
  assert.equal((appRoot.innerHTML.match(/class="nav-btn/g) || []).length, 3);
  assert.ok(appRoot.innerHTML.includes('class="nav solo-nav"'));
  assert.ok(!appRoot.innerHTML.includes('data-view="inbox"'));
  assert.ok(source.includes("workMode()==='team'?navButton('inbox'"));
  const styles = fs.readFileSync(path.join(__dirname,'..','dist','styles.css'),'utf8');
  assert.ok(styles.includes('.nav.solo-nav { grid-template-columns:repeat(3,minmax(0,1fr)); }'));
  assert.ok(styles.includes('.nav.team-nav { grid-template-columns:repeat(4,minmax(0,1fr)); }'));
  assert.ok(!appRoot.innerHTML.includes('class="brand"'));
  assert.ok(appRoot.innerHTML.indexOf('queue-head') < appRoot.innerHTML.indexOf('shift-summary'));
}

{
  assert.ok(source.includes('sb_publishable_'));
  assert.ok(!source.includes('sb_secret_'));
  assert.ok(!source.includes('service_role'));
  assert.ok(source.includes('/auth/v1/token?grant_type=password'));
  assert.ok(source.includes('/rest/v1/medflow_states?on_conflict=user_id'));
  assert.ok(source.includes('class="auth-switch"'));
  assert.ok(source.includes('data-action="cloud-password-toggle"'));
  assert.ok(source.includes('authErrorMessage(error)'));
  assert.ok(source.includes("'https://medflow-shift.onrender.com'"));
  assert.ok(source.includes('function authRedirectUrl()'));
  assert.ok(source.includes('/auth/v1/signup?redirect_to='));
  assert.ok(source.includes("modal={type:'auth-check-email',email}"));
  assert.ok(source.includes("modal={type:'auth-confirmed',email:user?.email||''}"));
  assert.ok(source.includes('RETRY_DELAYS = [5000, 15000, 30000]'));
  assert.ok(source.includes("modal={type:'sync-conflict'"));
  assert.ok(source.includes('data-action="sync-conflict-merge"'));
  assert.ok(source.includes("finally {if(initial)teamHydrating=false;appHydrating=false;cloud.syncing=false;requestBackgroundRender(true);}"));
  assert.ok(source.includes('data-action="export-backup"'));
  assert.ok(source.includes('data-action="import-backup"'));
  assert.ok(source.includes('/auth/v1/recover'));
  assert.ok(source.includes('body:JSON.stringify({email,redirect_to:redirectTo})'));
  assert.ok(source.includes("modal={type:'password-update',error:''};render();"));
  assert.ok(source.includes("cloudRequest('/auth/v1/user'"));
  assert.ok(source.includes('data-route-type'));
  assert.ok(source.includes('data-route-operation-block'));
  assert.ok(source.includes('data-route-block'));
  assert.ok(source.includes("block:p.block||''"));
  assert.ok(source.includes("p.block=p.steps.some(isOperationStep)"));
  assert.ok(source.includes('Направление текущего этапа можно менять до начала выполнения'));
  assert.ok(source.includes('data-action="manage-departments"'));
  assert.ok(source.includes('data-department-filter'));
  assert.ok(source.includes('name="department"'));
  assert.ok(source.includes("mode === 'department'"));
  assert.ok(source.includes("modal.type === 'more-menu'"));
  assert.ok(source.includes('data-action="contact-save"'));
  assert.ok(source.includes('href="${esc(href)}"'));
  assert.ok(source.includes('name="doctor"'));
  assert.ok(source.includes("op:'ОПРБЛК'"));
  assert.ok(source.includes("angio:'АНГБЛК'"));
  assert.ok(source.includes("hasTodayOperation(p)?'operation-today'"));
  assert.ok(source.includes('data-action="undo-last"'));
  assert.ok(source.includes('data-action="rollback-status"'));
  assert.ok(source.includes("modal.type === 'confirm-transition'"));
  assert.ok(source.includes('Без времени'));
  assert.ok(source.includes('data-operation-field'));
  assert.ok(source.includes('Доп. меры защиты'));
  assert.ok(source.includes('Внимание к пациенту'));
  assert.ok(!source.includes('Гигиеническая осторожность'));
  assert.ok(source.includes('data-action="accept-incoming"'));
  assert.ok(source.includes("modal={type:'confirm-incoming'"));
  assert.ok(source.includes('data-action="confirm-incoming-decision"'));
  assert.ok(source.includes('data-action="restore-incoming"'));
  assert.ok(source.includes('class="rejected-incoming"'));
  assert.ok(source.includes('Вернуть в «Новое»'));
  assert.ok(source.includes('name="entry-target"'));
  assert.ok(source.includes('},20000);'));
  assert.ok(source.includes('hasOpenWorkForm()'));
  assert.ok(source.includes('inputmode="numeric"'));
  assert.ok(!source.includes('step="300"'));
  assert.ok(source.includes('data-time-now'));
  assert.ok(source.includes('deferSyncForOpenForm()'));
  assert.ok(source.includes('captureModalDraft()'));
  assert.ok(source.includes('restoreModalDraft()'));
  assert.ok(source.includes('data-action="search-toggle"'));
  assert.ok(source.includes('data-action="search-close"'));
  assert.ok(source.includes('liveFilterSearch(input,kind)'));
  assert.ok(source.includes('class="direction-filters filters"'));
  assert.ok(source.includes('data-card-details'));
  assert.ok(source.includes('data-block-filter'));
  assert.ok(source.includes('connectTeamRealtime()'));
  assert.ok(source.includes('queueSharedShiftPull()'));
  assert.ok(source.includes('teamHydrating||!team.remoteVersion'));
  assert.ok(source.includes('personalContextValid()'));
  assert.ok(source.includes('requestBackgroundRender(true)'));
  assert.ok(source.includes("notificationPermission()!=='granted'"));
  assert.ok(source.includes('data-action="edit-patient-field"'));
  assert.ok(source.includes('data-edit-field="department"'));
  assert.ok(source.includes('data-operation-field hidden'));
  assert.ok(source.includes('bindFloatingAddGesture()'));
  assert.ok(source.includes("data-action=\"fab-expand\""));
  assert.ok(source.includes('showSystemNotification'));
  assert.ok(source.includes('data-notification-level'));
  assert.ok(source.includes("storeUiState({view})"));
  assert.ok(source.includes('sharedShiftLoadingView()'));
  assert.ok(source.includes("activeTeamShift() ? (team.lastSyncedAt||0)"));
  assert.ok(source.includes("authBusy=true;render(true)"));
  assert.ok(fs.readFileSync(path.join(__dirname,'..','dist','styles.css'),'utf8').includes('.patient-card.operation-today:not(.urgent)'));
  assert.ok(!source.includes('<option value="gxo"'));
  assert.ok(!source.includes('<option value="xo"'));
  assert.ok(source.includes("const UNDO_TIMEOUT = 5000"));
  assert.ok(source.includes('confirm-new-shift-final'));
  assert.ok(source.includes('confirm-reset-final'));
}

{
  const local={schemaVersion:2,shiftStartedAt:1,patients:[{id:'same',surname:'Локальный',room:'1',steps:[{id:'step-a',title:'КТ',type:'ct',state:'in_progress',startedAt:100}],events:[]}],archive:[],directions:[],settings:{}};
  const remote={schemaVersion:2,shiftStartedAt:1,patients:[{id:'same',surname:'Облачный',room:'2',steps:[{id:'step-a',title:'КТ',type:'ct',state:'done',startedAt:100,finishedAt:200},{id:'step-b',title:'ЭКГ',type:'ecg',state:'waiting'}],events:[]},{id:'remote-only',surname:'Новый',room:'3',steps:[step('УЗИ','active','ultrasound')],events:[]}],archive:[],directions:[],settings:{}};
  const merged=api.mergeStates(local,remote);
  assert.equal(merged.patients.length,2);
  const same=merged.patients.find(patient=>patient.id==='same');
  assert.equal(same.steps.length,2);
  assert.equal(same.steps.find(item=>item.id==='step-a').state,'done');
}

{
  const local={id:'team-patient',surname:'Иванов',room:'1',assignedTo:'worker-a',assignedToName:'Анна',updatedAt:100,steps:[{id:'s',title:'КТ',type:'ct',state:'active'}],events:[]};
  const remote={id:'team-patient',surname:'Иванов',room:'1',assignedTo:'worker-b',assignedToName:'Михаил',updatedAt:200,steps:[{id:'s',title:'КТ',type:'ct',state:'in_progress',startedAt:200}],events:[{id:'e',at:200,text:'Взят в работу',by:'worker-b',byName:'Михаил'}]};
  const merged=api.mergePatient(local,remote);
  assert.equal(merged.assignedTo,'worker-b');
  assert.equal(merged.assignedToName,'Михаил');
  assert.equal(merged.events.length,1);
}

{
  const local={id:'same',surname:'Версия напарника',updatedAt:500,updatedBy:'worker',steps:[],events:[]};
  const remote={id:'same',surname:'Версия создателя',updatedAt:500,updatedBy:'owner',steps:[],events:[]};
  const merged=api.mergePatient(local,remote,{ownerId:'owner'});
  assert.equal(merged.surname,'Версия создателя');
}

{
  const local={patients:[{id:'same',updatedAt:500,updatedBy:'worker'}],incoming:[]};
  const remote={patients:[{id:'same',updatedAt:600,updatedBy:'owner'}],incoming:[]};
  assert.deepEqual([...api.concurrentPatientChanges(local,remote,400)],['same']);
  assert.equal(api.concurrentPatientChanges(local,remote,550).length,0);
}

{
  const personal=api.stripTeamOnlyState({
    settings:{workMode:'team'},
    incoming:[{id:'team-incoming'}],
    patients:[{id:'assigned',assignedTo:'worker',assignedToName:'Сотрудник'}]
  });
  assert.equal(personal.settings.workMode,'solo');
  assert.equal(personal.incoming.length,0);
  assert.equal(personal.patients[0].assignedTo,'');
  assert.equal(personal.patients[0].assignedToName,'');
}

{
  const local={patients:[],incoming:[]};
  const remote={patients:[],incoming:[{id:'urgent-new',inboxStatus:'pending',priority:'urgent',steps:[step('КТ','active','ct')]}]};
  const summary=api.teamChangeSummary(local,remote);
  assert.equal(summary.message,'Срочное поручение — открой «Новое»');
  assert.equal(summary.important,true);
  assert.equal(summary.target,'inbox');
}

{
  const before=appRoot.innerHTML;
  sandbox.document.activeElement={matches:selector=>selector.includes('input')};
  assert.equal(api.activeEditor(),true);
  assert.equal(api.requestBackgroundRender(true),false);
  assert.equal(appRoot.innerHTML,before,'background updates must not replace the DOM while typing');
  sandbox.document.activeElement=null;
  assert.equal(api.requestBackgroundRender(true),true);
}

{
  sandbox.atob=value=>Buffer.from(value,'base64').toString('utf8');
  const claims=Buffer.from(JSON.stringify({sub:'recovery-user',email:'recover@example.test'})).toString('base64url');
  const user=api.authUserFromToken(`header.${claims}.signature`);
  assert.equal(user.id,'recovery-user');
  assert.equal(user.email,'recover@example.test');
}

{
  const local={patients:[],incoming:[]};
  const timed={patients:[],incoming:[{id:'timed-new',inboxStatus:'pending',priority:'normal',steps:[{...step('УЗИ','active','ultrasound'),time:'14:30'}]}]};
  const ordinary={patients:[],incoming:[{id:'ordinary-new',inboxStatus:'pending',priority:'normal',steps:[step('ЭКГ','active','ecg')]}]};
  const timedSummary=api.teamChangeSummary(local,timed);
  const ordinarySummary=api.teamChangeSummary(local,ordinary);
  assert.equal(timedSummary.important,true);
  assert.ok(timedSummary.message.includes('14:30'));
  assert.equal(ordinarySummary.important,false);
  assert.equal(ordinarySummary.target,'inbox');
  assert.equal(api.teamChangeSummary(local,local),null);
  const acceptHandler=source.slice(source.indexOf("if (action==='confirm-incoming-decision')"),source.indexOf("if (action==='restore-incoming')"));
  assert.ok(!acceptHandler.includes('medflow_claim_patient'));
  assert.ok(source.includes("await claimPatientForWork(p)"));
  assert.ok(source.includes("modal={type:'confirm-takeover'"));
}

{
  const now=new Date(2026,10,27,14,0,0,0).getTime();
  const timedPatient={id:'patient-time',steps:[{id:'step-time',type:'xray',title:'Рентген',state:'active',time:'14:20'}]};
  const withoutTime={id:'patient-flex',steps:[{id:'step-flex',type:'ecg',title:'ЭКГ',state:'active',time:'',timeFlexible:true}]};
  const finished={id:'patient-done',steps:[{id:'step-done',type:'ct',title:'КТ',state:'done',time:'14:10'}]};
  const candidates=api.timedNotificationCandidates({patients:[timedPatient,withoutTime,finished],incoming:[]},now);
  assert.equal(candidates.length,1);
  assert.equal(candidates[0].remaining,20);
  assert.equal(candidates[0].lead,20);
  assert.equal(api.timedReminderMessage(candidates[0]),'Через 20 мин: Рентген');
  assert.ok(api.notificationSettingsView().includes('Все новые поручения'));
  assert.ok(api.notificationSettingsView().includes('В момент начала'));
}

{
  const backup=api.backupEnvelope();
  assert.equal(backup.format,'medflow-backup');
  assert.equal(backup.version,1);
  assert.ok(Array.isArray(backup.state.patients));
  assert.ok(api.syncPillView().includes('sync-pill'));
}

{
  const working={steps:[step('Рентген','in_progress','xray')]};
  const waiting={steps:[step('Рентген','waiting','xray')]};
  const handled={steps:[step('Рентген','done','xray')]};
  assert.equal(api.directionPatientStatus(working,'xray'),'working');
  assert.equal(api.directionPatientStatus(waiting,'xray'),'waiting');
  assert.equal(api.directionPatientStatus(handled,'xray'),'handled');
  assert.ok(api.moreNavButton().includes('data-action="open-more"'));
  assert.equal(api.workMode(),'solo');
  assert.ok(source.includes("function workMode() { return activeTeamShift() ? 'team' : 'solo'; }"));
  assert.ok(!source.includes('data-action="set-work-mode"'));
  assert.ok(api.entryTargetChoice('queue','solo').includes('type="hidden" name="entry-target" value="queue"'));
  assert.ok(!api.entryTargetChoice('queue','solo').includes('value="inbox"'));
  assert.ok(api.entryTargetChoice('queue','team').includes('type="hidden" name="entry-target" value="inbox"'));
  assert.ok(source.includes('data-direction="${esc(item.id)}"'));
  assert.ok(source.includes("const target=activeTeamShift()?'inbox':'queue';"));
}

{
  const op={surname:'Б',block:'op',priority:'operation',steps:[step('Операция','active','operation')]};
  const angio={surname:'А',block:'angio',priority:'operation',steps:[step('Операция','active','operation')]};
  const ordinary={surname:'В',block:'',priority:'normal',steps:[step('ЭКГ','active','ecg')]};
  const sorted=api.sortPatients([angio,ordinary,op],'priority');
  const rooms=['10','  ','2Б','2','2А'].map(room=>({...ordinary,room}));
  assert.deepEqual(Array.from(api.sortPatients(rooms,'room'),p=>p.room),['2','2А','2Б','10','  ']);
  assert.equal(sorted[0],op);
  assert.equal(sorted[1],angio);
  const secondOp={surname:'Г',block:'op',priority:'operation',steps:[step('Операция','active','operation')]};
  const secondAngio={surname:'Д',block:'angio',priority:'operation',steps:[step('Операция','active','operation')]};
  const grouped=api.sortPatients([angio,ordinary,secondOp,secondAngio,op],'block');
  assert.equal(grouped.map(patient=>patient.block).join(','),'op,op,angio,angio,');
  assert.ok(source.includes('<option value="block"'));
  assert.ok(source.includes('<option value="destination"'));
  const xrayA={surname:'Е',departmentId:'department-own',block:'',priority:'normal',steps:[step('Рентген','active','xray')]};
  const xrayB={surname:'Ж',departmentId:'department-own',block:'',priority:'normal',steps:[step('Рентген','active','xray')]};
  const ecg={surname:'З',departmentId:'department-own',block:'',priority:'normal',steps:[step('ЭКГ','active','ecg')]};
  const byDestination=api.sortPatients([xrayA,ecg,xrayB],'destination');
  assert.equal(byDestination.map(patient=>api.patientDestinationKey(patient)).join(','),'ecg,xray,xray');
  const externalSamePriority={surname:'И',departmentId:'external-department',block:'',priority:'normal',steps:[step('Рентген','active','xray')]};
  const ownSamePriority={surname:'К',departmentId:'department-own',block:'',priority:'normal',steps:[step('Рентген','active','xray')]};
  assert.equal(api.sortPatients([externalSamePriority,ownSamePriority],'priority')[0],ownSamePriority);
  assert.equal(api.sortPatients([externalSamePriority,ownSamePriority],'department')[0],ownSamePriority);
  assert.equal(api.patientMatchesBlock(op,'op'),true);
  assert.equal(api.patientMatchesBlock(angio,'op'),false);
  assert.equal(api.safeDisplayName('worker@example.com'),'');
  assert.equal(api.safeDisplayName('Михаил'),'Михаил');
}

{
  const patient={
    id:'compact-one',surname:'Смирнова',room:'4',departmentId:'gxo',doctorName:'Иванов',transport:'Кресло',
    priority:'operation',block:'op',pinned:false,note:'Подробная заметка',careFlags:[],
    steps:[step('Операция','active','operation')]
  };
  const html=api.compactPatientCard(patient);
  assert.equal(api.externalDepartmentLabel({departmentId:'department-own'}),'');
  assert.ok(source.includes('class="external-department"'));
  assert.ok(html.includes('Смирнова'));
  assert.ok(html.includes('п.4'));
  assert.ok(html.includes('ОПРБЛК'));
  assert.ok(html.includes('Кресло'));
  assert.ok(!html.includes('Врач:'));
  assert.ok(!html.includes('Подробная заметка'));
  assert.ok(!html.includes('compact-next'));
  assert.equal(api.teamPatientCompactView(patient),'');
}

{
  const helperStep={...step('Рентген','in_progress','xray'),externalHelper:{departmentId:'department-own',name:'Алексей',role:'nurse',status:'working',at:123}};
  const patient={id:'external-help',surname:'Иванов',room:'2',departmentId:'department-own',transport:'Кресло',priority:'normal',block:'',pinned:false,careFlags:[],steps:[helperStep]};
  assert.equal(api.canUseExternalHelper(patient),true);
  assert.ok(api.externalHelperLabel(helperStep).includes('Алексей'));
  assert.ok(api.externalHelperLabel(helperStep).includes('Наше отделение'));
  assert.ok(api.compactPatientCard(patient).includes('Выполняет'));
  const history=api.stepHistoryFacts({...helperStep,state:'done',finishedAt:456});
  assert.ok(history.externalHelper.includes('Медсестра'));
  const reset=api.resetStepTracking({...helperStep});
  assert.equal(reset.externalHelper,undefined);
  assert.ok(source.includes("modal={type:'team-invite',welcome:true"));
  assert.ok(source.includes("modal={type:'team-invite-code'}"));
}

{
  const css=fs.readFileSync(path.join(__dirname,'..','dist','styles.css'),'utf8');
  assert.ok(css.includes('[hidden] { display:none!important; }'));
  assert.ok(css.includes('.fab.collapsed'));
  assert.ok(css.includes('cursor:pointer; opacity:1;'));
  assert.ok(css.includes('.detail-field'));
}

{
  const migration=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','002_shared_shifts.sql'),'utf8');
  assert.ok(migration.includes('medflow_shift_members'));
  assert.ok(migration.includes('medflow_create_shift_invite'));
  assert.ok(migration.includes("role in ('owner','orderly','nurse','viewer')"));
  assert.ok(!migration.includes('gen_random_bytes'));
}

{
  const migration=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','004_refresh_team_rpc_schema.sql'),'utf8');
  assert.ok(migration.includes("notify pgrst, 'reload schema'"));
}

{
  const migration=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','005_fix_invite_code_generator.sql'),'utf8');
  assert.ok(migration.includes('gen_random_uuid'));
  assert.ok(!migration.includes('encode(gen_random_bytes'));
  assert.ok(migration.includes('medflow_create_shift_invite'));
}

{
  const migration=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','006_enable_shared_shift_realtime.sql'),'utf8');
  assert.ok(migration.includes('publication supabase_realtime'));
  assert.ok(migration.includes('public.medflow_shifts'));
}

{
  const migration=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','007_safe_patient_takeover.sql'),'utf8');
  assert.ok(migration.includes('medflow_takeover_patient'));
  assert.ok(migration.includes("role in ('owner', 'orderly')"));
  assert.ok(migration.includes('previous_display_name'));
  assert.ok(migration.includes("notify pgrst, 'reload schema'"));
}

{
  const migration=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','003_shared_shift_safe_sync.sql'),'utf8');
  assert.ok(migration.includes('medflow_update_shift'));
  assert.ok(migration.includes('for update'));
  assert.ok(migration.includes('medflow_shift_claims'));
  assert.ok(migration.includes('medflow_claim_patient'));
  assert.ok(migration.includes('medflow_transfer_patient'));
  assert.ok(migration.includes('medflow_release_patient'));
  assert.ok(source.includes('data-action="team-create-open"'));
  assert.ok(source.includes('data-action="team-join-open"'));
  assert.ok(source.includes('data-action="team-invite-create"'));
  assert.ok(source.includes('data-action="team-handoff-confirm"'));
  assert.ok(source.includes('Передать напарнику в MedFlow'));
  assert.ok(source.includes('Помог сотрудник без MedFlow'));
  assert.ok(source.includes('name="helper-role"'));
  assert.ok(source.includes('Добавил:'));
  assert.ok(source.includes('Принял:'));
  assert.ok(source.includes("working?'В работе у':'Передано'"));
  assert.ok(source.includes("['owner','orderly'].includes(teamRole())"));
  assert.ok(source.includes("['owner','orderly','nurse'].includes(teamRole())"));
}

// Exercise real mode transitions with a mocked Supabase transport.
async function testExplicitTeamSelection() {
  // Let the initial auth redirect microtask complete before introducing a session.
  await Promise.resolve();
  await vm.runInNewContext(`
    (async()=>{
      const assert=globalThis.__teamAssert;
      const savedSync=syncSharedShift;
      const user={id:'account-one'};
      const auth={user,access_token:'test-token'};
      const oldMembership={shift_id:'old-shift',user_id:user.id,role:'owner',display_name:'Test'};
      let requests=[];
      cloudRequest=async(path,options={})=>{
        requests.push(path);
        if(path.includes('medflow_create_shift'))return 'new-shift';
        if(path.includes('medflow_join_shift'))return 'joined-shift';
        if(options.method==='DELETE')return null;
        if(path.includes('medflow_shift_members'))return [oldMembership];
        throw Error('Unexpected request: '+path);
      };
      storeCloudSession(auth);
      state.settings.workMode='solo';
      localStorage.setItem(TEAM_STORAGE_KEY,JSON.stringify({shiftId:'old-shift',members:[oldMembership]}));
      team=loadTeamSession();
      assert.equal(workMode(),'solo');
      assert.equal(await restoreSelectedTeamShift(),false);
      assert.equal(requests.length,0,'personal mode must not query memberships');

      // v56 could persist an automatically discovered membership with team
      // mode but without an account binding. It must migrate to personal mode.
      state.settings.workMode='team';
      localStorage.setItem(TEAM_STORAGE_KEY,JSON.stringify({shiftId:'legacy-shift',members:[oldMembership]}));
      team=loadTeamSession();
      assert.equal(team.shiftId,'');
      assert.equal(workMode(),'solo');
      assert.equal(await restoreSelectedTeamShift(),false);
      assert.equal(requests.length,0,'legacy membership must not be restored');
      state.settings.workMode='solo';

      // Personal cloud data is not allowed to select team mode.
      const now=new Date().toISOString();
      applyRemoteState({payload:{...state,settings:{...state.settings,workMode:'team'}},updated_at:now});
      assert.equal(state.settings.workMode,'solo');
      assert.equal(workMode(),'solo');

      // Stale shared inbox data must be inert while the user is in solo mode.
      state.incoming=[{id:'stale-incoming',surname:'Старое поручение',inboxStatus:'pending',steps:[{id:'stale-step',title:'КТ',type:'ct',state:'active'}],events:[]}];
      state.patients=[{id:'assigned-before-leave',surname:'Назначенный',assignedTo:'worker-a',assignedToName:'Анна',steps:[],events:[]}];
      assert.equal(pendingIncoming().length,0);
      assert.equal(rejectedIncoming().length,0);
      render();
      assert.equal(document.getElementById('app').innerHTML.includes('inbox-banner'),false);

      syncSharedShift=async()=>{};
      await createTeamShift('Test','Test');
      assert.equal(workMode(),'team');
      assert.equal(pendingIncoming().length,1);
      render();
      assert.equal(document.getElementById('app').innerHTML.includes('inbox-banner'),true);
      assert.equal(team.shiftId,'new-shift');
      const observed=[];
      const originalNotice=showTeamNotice;
      showTeamNotice=(...args)=>observed.push(args[4]);
      const snapshot={incoming:['first','second'].map(id=>({id,inboxStatus:'pending',createdBy:'partner',steps:[]}))};
      announceIncoming({incoming:[]},snapshot);
      announceIncoming({incoming:[]},snapshot);
      assert.equal(observed.length,2);
      assert.equal(new Set(observed).size,2);
      showTeamNotice=originalNotice;
      assert.equal(JSON.parse(localStorage.getItem(TEAM_STORAGE_KEY)).accountId,user.id);
      team=loadTeamSession();
      assert.equal(await restoreSelectedTeamShift(),true);
      assert.equal(team.shiftId,'new-shift');

      await leaveTeamShift();
      const before=requests.length;
      assert.equal(workMode(),'solo');
      assert.equal(localStorage.getItem(TEAM_STORAGE_KEY),null);
      assert.equal(state.incoming.length,0,'leaving must clear team-only incoming tasks');
      assert.equal(state.patients[0].assignedTo,'','leaving must release stale team ownership');
      assert.equal(state.patients[0].assignedToName,'');
      render();
      assert.equal(document.getElementById('app').innerHTML.includes('inbox-banner'),false);
      assert.equal(await restoreSelectedTeamShift(),false);
      assert.equal(requests.length,before,'leaving must not rediscover another membership');

      await joinTeamShift('code','Test');
      assert.equal(team.shiftId,'joined-shift');
      assert.equal(workMode(),'team');
      storeCloudSession({user:{id:'another-account'},access_token:'other-token'});
      assert.equal(workMode(),'solo','a different account cannot inherit the selected shift');
      assert.equal(await restoreSelectedTeamShift(),false);
      storeCloudSession(auth);

      // A team response arriving after the user leaves must not replace personal state.
      syncSharedShift=savedSync;
      let resolveRemote,startedRemote;
      const remoteStarted=new Promise(resolve=>{startedRemote=resolve;});
      cloudRequest=async(path,options={})=>{
        if(options.method==='DELETE')return null;
        if(path.includes('medflow_shifts')){
          return new Promise(resolve=>{resolveRemote=resolve;startedRemote();});
        }
        throw Error('Unexpected request: '+path);
      };
      cloud.syncing=false;
      const pending=syncSharedShift({preferRemote:true});
      await remoteStarted;
      await leaveTeamShift();
      const personalState=JSON.stringify(state);
      resolveRemote([{id:'joined-shift',payload:{...state,shiftStartedAt:123},updated_at:now}]);
      await pending;
      assert.equal(workMode(),'solo');
      assert.equal(JSON.stringify(state),personalState);

      // A newly joined device must hydrate from the owner's shared payload
      // before it is allowed to write anything to that shift.
      state=normalizeState({...state,departments:[{id:'local-only',label:'Локальное'}],patients:[]});
      localUpdatedAt=Date.now();
      const ownerPayload=normalizeState({...state,departments:[{id:'owner-department',label:'Отделение владельца'}],patients:[{id:'owner-patient',surname:'Тест',room:'1',steps:[],events:[]}]});
      let sharedWrites=0;
      cloudRequest=async(path,options={})=>{
        if(path.includes('medflow_join_shift'))return 'safe-shift';
        if(path.includes('medflow_shift_members'))return [{shift_id:'safe-shift',user_id:user.id,role:'orderly',display_name:'Test'}];
        if(path.includes('medflow_shifts?'))return [{id:'safe-shift',title:'Safe',payload:ownerPayload,updated_at:now,closed_at:null}];
        if(path.includes('medflow_update_shift')){sharedWrites+=1;return {ok:true,updated_at:now};}
        throw Error('Unexpected request: '+path);
      };
      cloud.syncing=false;
      await joinTeamShift('safe-code','Test');
      assert.equal(state.departments[0].id,'owner-department');
      assert.equal(state.patients[0].id,'owner-patient');
      assert.equal(sharedWrites,0,'joining must not upload the new member local state');
      assert.equal(team.remoteVersion,now);

      // If the owner closes the shift, members must leave team mode without
      // keeping its inbox or assignments in the personal interface.
      state.incoming=[{id:'closed-incoming',surname:'Закрыто',inboxStatus:'pending',steps:[],events:[]}];
      state.patients[0].assignedTo='owner';state.patients[0].assignedToName='Владелец';
      cloudRequest=async(path)=>path.includes('medflow_shifts?')?[]:[];
      cloud.syncing=false;
      await syncSharedShift({preferRemote:true});
      assert.equal(workMode(),'solo');
      assert.equal(state.incoming.length,0);
      assert.equal(state.patients[0].assignedTo,'');
      assert.equal(localStorage.getItem(TEAM_STORAGE_KEY),null);
    })()
  `,sandbox);
}
sandbox.__teamAssert=assert;
{
  const patient={priority:'normal',steps:[step('УЗИ','active','ultrasound'),step('Операция','waiting','operation')]};
  const accepts=vm.runInNewContext('acceptsNotice',sandbox);
  assert.equal(accepts('urgent',patient),false);
  assert.equal(accepts('operation',patient),true);
  assert.equal(accepts('important',patient),true);
  patient.steps[1].state='cancelled';
  assert.equal(accepts('operation',patient),false);
  patient.steps[0].urgent=true;
  assert.equal(accepts('urgent',patient),true);
}
{
  const original = sandbox.document.querySelectorAll;
  const panel = (id, open) => ({dataset:{shiftKey:id}, open});
  const before = [panel('current-1',true), panel('archive-2',false)];
  const after = [panel('archive-3',false), panel('archive-2',true), panel('current-1',false)];
  let reads = 0;
  sandbox.document.querySelectorAll = selector => selector === '#app details' ? (++reads === 1 ? before : after) : original(selector);
  api.requestBackgroundRender(true);
  assert.deepEqual(after.map(p=>p.open),[false,false,true]);
  sandbox.document.querySelectorAll = original;
}
testExplicitTeamSelection().then(()=>{
  console.log('MedFlow: все сценарии пройдены');
}).catch(error=>{
  console.error(error);
  process.exitCode=1;
});
