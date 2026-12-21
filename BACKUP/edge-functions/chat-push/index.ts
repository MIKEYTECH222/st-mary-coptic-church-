import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import webpush from "npm:web-push@3.6.7";
const PROJECT_URL = "https://gqbtgkshqjvohezbedcz.supabase.co";
const VAPID_SUBJECT = "https://mikeytech222.github.io/st-mary-coptic-church-/";
const cors = {"Access-Control-Allow-Origin":"https://mikeytech222.github.io","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async (req: Request) => {
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return Response.json({error:"Method not allowed"},{status:405,headers:cors});
 try{
  const keys=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}"),serviceKey=keys.default||Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!serviceKey)return Response.json({error:"Server database key is unavailable"},{status:500,headers:cors});
  const admin=createClient(PROJECT_URL,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const token=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
  if(!token)return Response.json({error:"Unauthorized"},{status:401,headers:cors});
  const {data:authData,error:authError}=await admin.auth.getUser(token);
  if(authError||!authData.user)return Response.json({error:"Unauthorized"},{status:401,headers:cors});
  const senderId=authData.user.id,body=await req.json();
  let recipients:string[]=[],notificationTitle="",messageBody="",targetUrl="./chat.html",tag="";
  if(body.message_id){
   const {data:m,error}=await admin.from("chat_messages").select("id,sender_id,recipient_id,body").eq("id",body.message_id).maybeSingle();
   if(error||!m||m.sender_id!==senderId)return Response.json({error:"Message not found"},{status:404,headers:cors});
   const {data:s}=await admin.from("profiles").select("full_name").eq("id",senderId).maybeSingle();
   recipients=[m.recipient_id];notificationTitle="💬 رسالة جديدة من "+(s?.full_name||"عضو في الخدمة");messageBody=String(m.body||"").slice(0,180);
   targetUrl="./chat.html?with="+encodeURIComponent(senderId);tag="chat-message-"+senderId;
  }else if(body.group_message_id){
   const {data:m,error}=await admin.from("chat_group_messages").select("id,group_id,sender_id,body").eq("id",body.group_message_id).maybeSingle();
   if(error||!m||m.sender_id!==senderId)return Response.json({error:"Group message not found"},{status:404,headers:cors});
   const [{data:g},{data:s},{data:members}]=await Promise.all([
    admin.from("chat_groups").select("name").eq("id",m.group_id).maybeSingle(),
    admin.from("profiles").select("full_name").eq("id",senderId).maybeSingle(),
    admin.from("chat_group_members").select("user_id").eq("group_id",m.group_id).neq("user_id",senderId)
   ]);
   recipients=(members||[]).map((x:{user_id:string})=>x.user_id);notificationTitle="👥 "+(g?.name||"جروب")+" • "+(s?.full_name||"عضو");
   messageBody=String(m.body||"").slice(0,180);targetUrl="./chat.html?group="+encodeURIComponent(m.group_id);tag="chat-group-"+m.group_id;
  }else if(body.question_message_id){
   const {data:m,error}=await admin.from("servant_question_messages").select("id,question_id,sender_id,body").eq("id",body.question_message_id).maybeSingle();
   if(error||!m||m.sender_id!==senderId)return Response.json({error:"Question message not found"},{status:404,headers:cors});
   const [{data:q},{data:s}]=await Promise.all([
    admin.from("servant_questions").select("id,member_id,servant_id").eq("id",m.question_id).maybeSingle(),
    admin.from("profiles").select("full_name,role").eq("id",senderId).maybeSingle()
   ]);
   if(!q)return Response.json({error:"Question not found"},{status:404,headers:cors});
   if(senderId===q.member_id){
    if(q.servant_id)recipients=[q.servant_id];
    else{const {data:a}=await admin.from("profiles").select("id").eq("role","admin").eq("approval_status","approved");recipients=(a||[]).map((x:{id:string})=>x.id)}
    notificationTitle="📖 رسالة جديدة في سؤال الكتاب المقدس";
   }else{recipients=[q.member_id];notificationTitle="📖 رد جديد من "+(s?.full_name||(s?.role==="admin"?"الإدارة":"الخادم"))}
   messageBody=String(m.body||"").slice(0,180);targetUrl="./chat.html?tab=questions";tag="bible-question-"+q.id;
  }else if(body.question_id){
   const {data:q,error}=await admin.from("servant_questions").select("id,member_id,servant_id,question").eq("id",body.question_id).maybeSingle();
   if(error||!q||q.member_id!==senderId)return Response.json({error:"Question not found"},{status:404,headers:cors});
   if(q.servant_id)recipients=[q.servant_id];
   else{const {data:a}=await admin.from("profiles").select("id").eq("role","admin").eq("approval_status","approved");recipients=(a||[]).map((x:{id:string})=>x.id)}
   notificationTitle="📖 سؤال جديد عن الكتاب المقدس";messageBody=String(q.question||"").slice(0,180);targetUrl="./chat.html?tab=questions";tag="bible-question-"+q.id;
  }else return Response.json({error:"Missing notification target"},{status:400,headers:cors});
  recipients=[...new Set(recipients.filter(x=>x&&x!==senderId))];
  if(!recipients.length)return Response.json({ok:true,delivered:0},{headers:cors});
  const {data:secrets,error:secretError}=await admin.rpc("get_liturgy_push_secrets");
  if(secretError||!secrets?.liturgy_vapid_public_key||!secrets?.liturgy_vapid_private_key)return Response.json({error:"Push settings are not ready"},{status:503,headers:cors});
  webpush.setVapidDetails(VAPID_SUBJECT,secrets.liturgy_vapid_public_key,secrets.liturgy_vapid_private_key);
  const {data:subs,error:subsError}=await admin.from("push_subscriptions").select("id,user_id,endpoint,p256dh,auth").in("user_id",recipients);
  if(subsError)return Response.json({error:"Could not load push subscriptions"},{status:500,headers:cors});
  if(!subs?.length)return Response.json({ok:true,delivered:0,reason:"No device subscription"},{headers:cors});
  const payload=JSON.stringify({title:notificationTitle,body:messageBody,url:targetUrl,tag,renotify:true});
  let delivered=0,removed=0;
  for(const sub of subs){
   try{await webpush.sendNotification({endpoint:sub.endpoint,expirationTime:null,keys:{p256dh:sub.p256dh,auth:sub.auth}},payload,{TTL:86400,urgency:"high"});delivered++}
   catch(error){const status=Number((error as {statusCode?:number})?.statusCode||0);if(status===404||status===410){await admin.from("push_subscriptions").delete().eq("id",sub.id);removed++}else console.error("Chat push delivery failed:",status,String(error))}
  }
  return Response.json({ok:true,delivered,removed},{headers:cors});
 }catch(error){console.error("Chat push worker error:",error);return Response.json({error:"Push delivery failed"},{status:500,headers:cors})}
});