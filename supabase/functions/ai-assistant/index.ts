// Run via Supabase Edge Functions; GROQ_API_KEY is a server-side secret, never in Expo.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const response = (data: unknown, status=200) =>
 new Response(JSON.stringify(data), {status, headers: {...cors,'Content-Type':'application/json'}});
const instruction = `You are a parser of swimming lesson manager instructions, not a conversational agent.
Return ONE JSON object with property "draft". Its "action" must be one of:
"create_parent", "create_student", "create_lesson", "record_payment", "unknown".
The draft may contain:
parent_name, student_name, date (YYYY-MM-DD), time (HH:mm), duration_minutes (integer 15-480),
price_cents (non-negative integer), amount_cents (positive integer), payment_method
(cash|mobilepay|bank_transfer|card|other), notes, question.
No other keys. Do not fabricate people, dates, times or payment amounts.
If important data is absent or ambiguous, use action "unknown" and a concise question.
For lessons: require student name, explicit or unambiguously relative date/time; duration defaults to 60
minutes only if not specified; price defaults to 0 only if price is not specified.
For students require a parent name and student name.
For payment requests return "unknown": payment accounting currently requires manual review.
For editing and deletion requests return "unknown": not enabled in this prototype.
Interpret dates using supplied current time and timezone. Return raw JSON, no markdown.
`;

Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return response({error:'Method not allowed'},405);
 const auth=req.headers.get('Authorization')||'';
 const url=Deno.env.get('SUPABASE_URL')||'';
 const anon=Deno.env.get('SUPABASE_ANON_KEY')||'';
 const apiKey=Deno.env.get('GROQ_API_KEY');
 if(!auth.startsWith('Bearer ')||!url||!anon)return response({error:'Not authenticated'},401);
 if(!apiKey)return response({error:'AI provider is not configured'},503);
 const client=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
 const {data:{user},error:userError}=await client.auth.getUser();
 if(userError||!user)return response({error:'Not authenticated'},401);
 let body:{message?:unknown;today?:unknown;timezone?:unknown};
 try{body=await req.json();}catch{return response({error:'Invalid JSON'},400);}
 const message=body.message;
 if(typeof message!=='string'||!message.trim()||message.length>1000)return response({error:'Enter up to 1000 characters'},400);
 const today=typeof body.today==='string' && !Number.isNaN(Date.parse(body.today)) ? body.today : new Date().toISOString();
 const timezone=typeof body.timezone==='string' && /^[A-Za-z_\/+-]{1,60}$/.test(body.timezone) ? body.timezone : 'Europe/Helsinki';
 const {data:allowed,error:quotaError}=await client.rpc('consume_ai_request');
 if(quotaError)return response({error:'Quota check unavailable'},503);
 if(!allowed)return response({error:'Daily AI limit reached (20 requests). Try tomorrow.'},429);
 try{
  const result=await fetch('https://api.groq.com/openai/v1/chat/completions',{
   method:'POST',
   headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'},
   body:JSON.stringify({model:Deno.env.get('GROQ_MODEL')||'openai/gpt-oss-20b',temperature:0,
    response_format:{type:'json_object'},
    messages:[{role:'system',content:instruction},{role:'user',content:`Current time: ${today}. Timezone: ${timezone}. Message: ${message}`}]})
  });
  if(!result.ok)return response({error:'AI provider unavailable'},502);
  const payload=await result.json();
  const content=payload?.choices?.[0]?.message?.content;
  if(typeof content!=='string')return response({error:'Empty AI output'},502);
  const parsed=JSON.parse(content);
  const draft=parsed?.draft;
  if(!draft||!['create_parent','create_student','create_lesson','record_payment','unknown'].includes(draft.action))
   return response({error:'Invalid AI draft'},502);
  // Never run model-generated database writes. Client must explicitly confirm and database RLS is enforced.
  return response({draft});
 }catch{return response({error:'AI inference failed'},502);}
});
