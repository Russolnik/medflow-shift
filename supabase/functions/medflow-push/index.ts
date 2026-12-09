import webpush from 'npm:web-push@3.6.7';
import {createClient} from 'npm:@supabase/supabase-js@2.49.1';
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'apikey,authorization,content-type','content-type':'application/json'};
const reply=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers});
const levels=['all','important','urgent','operation','timed','off'];
function allowedEndpoint(value:string){
  const u=new URL(value);
  return u.protocol==='https:' && !u.username && !u.password && !u.port &&
    (['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(u.hostname) ||
    u.hostname.endsWith('.notify.windows.com') || u.hostname.endsWith('.push.apple.com'));
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST')return reply({},405);
  try{
    const hook=req.headers.get('x-medflow-hook');
    let user='';
    if(!hook){
      const auth=await db.auth.getUser((req.headers.get('authorization')||'').replace(/^Bearer /i,''));
      if(!auth.data.user)return reply({},401);
      user=auth.data.user.id;
    }
    const body=await req.json();
    let config=(await db.from('medflow_push_config').select('*').eq('id',true).single().throwOnError()).data!;
    if(hook && hook!==config.webhook)return reply({},403);
    if(!config.vapid){
      await db.from('medflow_push_config').update({vapid:webpush.generateVAPIDKeys()}).eq('id',true).is('vapid',null).throwOnError();
      config=(await db.from('medflow_push_config').select('*').single().throwOnError()).data!;
    }
    if(!hook){
      if(body.action==='key')return reply({key:config.vapid.publicKey});
      const sub=body.subscription;
      if(!sub||!allowedEndpoint(sub.endpoint)||!levels.includes(body.level)||!sub.keys?.p256dh||!sub.keys?.auth)return reply({},400);
      const member=await db.from('medflow_shift_members').select('user_id').eq('shift_id',body.shift).eq('user_id',user).maybeSingle().throwOnError();
      if(!member.data)return reply({},403);
      await db.from('medflow_push_devices').upsert({endpoint:sub.endpoint,subscription:sub,shift_id:body.shift,user_id:user,level:body.level}).throwOnError();
      return reply({ok:true});
    }
    const shift=(await db.from('medflow_shifts').select('payload,closed_at').eq('id',body.shift).maybeSingle().throwOnError()).data;
    if(!shift||shift.closed_at)return reply({sent:0});
    const devices=(await db.from('medflow_push_devices').select('*').eq('shift_id',body.shift).neq('level','off').throwOnError()).data;
    let sent=0, failed=0;
    for(const task of shift.payload.incoming||[]){
      if(task.inboxStatus!=='pending'||!body.ids.includes(task.id))continue;
      const steps=(task.steps||[]).filter(s=>!['done','postponed','cancelled'].includes(s.state));
      const urgent=task.priority==='urgent'||steps.some(s=>s.urgent), operation=steps.some(s=>s.type==='operation'),time=steps[0]?.time;
      for(const device of devices){
        if(device.user_id===body.sender || device.user_id===task.createdBy)continue;
        if(!({all:true,important:urgent||operation||time,urgent,operation,timed:time})[device.level])continue;
        try{
          if(!allowedEndpoint(device.endpoint))continue;
          const message=[urgent?'Срочно':'Новое поручение',operation?'Операция':'',time?'к '+time:''].filter(Boolean).join(' · ');
          const details=webpush.generateRequestDetails(device.subscription,JSON.stringify({body:message,tag:'task-'+task.id,shift:body.shift,task:task.id}),{TTL:300,vapidDetails:{subject:'https://medflow-shift.onrender.com',...config.vapid}});
          const res=await fetch(details.endpoint,{method:'POST',headers:details.headers,body:details.body,redirect:'error',signal:AbortSignal.timeout(6000)});
          if(res.ok)sent++;
          else if([404,410].includes(res.status))await db.from('medflow_push_devices').delete().eq('endpoint',device.endpoint);
          else failed++;
        }catch{failed++;}
      }
    }
    return reply({sent,failed},failed?502:200);
  }catch{return reply({error:'Push request failed'},500);}
});
