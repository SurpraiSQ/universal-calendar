import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Pressable, SafeAreaView, ScrollView, Text, View, useColorScheme } from 'react-native';
import type { User } from '@supabase/supabase-js';
import { Contact, ContactField } from 'expo-contacts';
import Field from './components/Field';
import Wheel from './components/Wheel';
import Assistant, { type AiDraft } from './components/Assistant';
import { configured, supabase } from './lib/supabase';
import { palette } from './lib/colors';
import { euros, isValidDate, localDate, moneyToCents, timeString } from './lib/date';
import type { Lesson, Client, Payment, Student } from './lib/types';

type Tab = 'schedule' | 'clients' | 'payments' | 'assistant';
type Editor = 'client' | 'student' | 'lesson' | 'payment' | null;
const hours = Array.from({length:24},(_,i)=>String(i).padStart(2,'0'));
const minutes = ['00','15','30','45'];
const durations = ['15','30','45','60','75','90','120'];
const methods: Payment['method'][] = ['cash','mobilepay','bank_transfer','card','other'];

export default function LessonManager() {
 const scheme = useColorScheme();
 const c = scheme === 'dark' ? palette.dark : palette.light;
 const [user,setUser] = useState<User|null>(null);
 const [booting,setBooting] = useState(true);
 const [tab,setTab] = useState<Tab>('schedule');
 const [editor,setEditor] = useState<Editor>(null);
 const [error,setError] = useState('');
 const [clients,setClients] = useState<Client[]>([]);
 const [students,setStudents] = useState<Student[]>([]);
 const [lessons,setLessons] = useState<Lesson[]>([]);
 const [payments,setPayments] = useState<Payment[]>([]);
 const [selectedDate,setSelectedDate] = useState(localDate(new Date()));
 const [email,setEmail] = useState('');const [password,setPassword] = useState('');const [authBusy,setAuthBusy] = useState(false);
 const [clientName,setClientName] = useState('');const [clientPhone,setClientPhone] = useState('');const [clientTelegram,setClientTelegram] = useState('');
 const [studentName,setStudentName] = useState('');const [studentClient,setStudentClient] = useState('');
 const [lessonStudent,setLessonStudent] = useState('');const [lessonClient,setLessonClient] = useState('');const [lessonDate,setLessonDate] = useState(localDate(new Date()));
 const [lessonHour,setLessonHour] = useState('14');const [lessonMinute,setLessonMinute] = useState('00');
 const [lessonDuration,setLessonDuration] = useState('45');const [lessonPrice,setLessonPrice] = useState('35');
 const [lessonLocation,setLessonLocation] = useState('');const [lessonNotes,setLessonNotes] = useState('');
 const [selectedLesson,setSelectedLesson] = useState('');
 const [editingClient,setEditingClient] = useState<string|null>(null);
 const [editingStudent,setEditingStudent] = useState<string|null>(null);
 const [editingLesson,setEditingLesson] = useState<string|null>(null);
 const [paidAmount,setPaidAmount] = useState('');const [paidMethod,setPaidMethod] = useState<Payment['method']>('mobilepay');
 const [saving,setSaving] = useState(false);

 useEffect(()=>{
  if(!supabase){setBooting(false);return;}
  supabase.auth.getUser().then(({data})=>{setUser(data.user);setBooting(false);}).catch(()=>setBooting(false));
  const {data:sub}=supabase.auth.onAuthStateChange((_event,session)=>{setUser(session?.user || null);if(!session){setClients([]);setStudents([]);setLessons([]);setPayments([]);}});
  return ()=>sub.subscription.unsubscribe();
 },[]);
 const refresh = useCallback(async () => {
  if(!supabase || !user)return;
  const [p,s,l,pm]=await Promise.all([
    supabase.from('clients').select('*').order('name'),
    supabase.from('students').select('*').order('name'),
    supabase.from('lessons').select('*').order('starts_at'),
    supabase.from('payments').select('*').order('paid_at',{ascending:false}),
  ]);
  const failure=[p.error,s.error,l.error,pm.error].find(Boolean);
  if(failure){setError(failure.message);return;}
  setClients((p.data||[]) as Client[]);
  setStudents((s.data||[]) as Student[]);
  setLessons((l.data||[]) as Lesson[]);
  setPayments((pm.data||[]) as Payment[]);
  setError('');
 },[user]);
 useEffect(()=>{void refresh();},[refresh]);

 const dateLessons=useMemo(()=>lessons.filter(x=>localDate(new Date(x.starts_at))===selectedDate).sort((a,b)=>a.starts_at.localeCompare(b.starts_at)),[lessons,selectedDate]);
 const totalRevenue=payments.reduce((sum,p)=>sum+p.amount_cents,0);
 const paidFor=(id:string)=>payments.filter(p=>p.lesson_id===id).reduce((sum,p)=>sum+p.amount_cents,0);
 const studentById=(id:string)=>students.find(s=>s.id===id);
 const clientById=(id:string)=>clients.find(p=>p.id===id);
 const person=(lesson:Lesson)=>{const s=lesson.student_id?studentById(lesson.student_id):null;const client=clientById(lesson.client_id);return s ? `${s.name} · ${client?.name || 'Client'}` : (client?.name || 'Unknown client');};
 const shiftDate=(amount:number)=>{const d=new Date(selectedDate+'T12:00:00');d.setDate(d.getDate()+amount);setSelectedDate(localDate(d));};
 const call = async (fn:()=>Promise<void>)=>{setSaving(true);try{await fn();setEditor(null);await refresh();}catch(e){Alert.alert('Could not save',e instanceof Error?e.message:'Unknown error');}finally{setSaving(false);}};
 const insert = async (table:string,row:Record<string,unknown>)=>{if(!supabase||!user)throw Error('Sign in first');const {error:e}=await supabase.from(table).insert({...row,owner_id:user.id});if(e)throw e;};
 const updateLesson = (id:string,status:Lesson['status'])=>call(async()=>{if(!supabase)throw Error('Not connected');const {error:e}=await supabase.from('lessons').update({status}).eq('id',id);if(e)throw e;});
 const open = (e:Editor)=>{
  setEditingClient(null);setEditingStudent(null);setEditingLesson(null);
  setEditor(e);setError('');
  if(e==='lesson'){setLessonDate(selectedDate);setLessonClient(clients[0]?.id||'');setLessonStudent('');}
  if(e==='student')setStudentClient(clients[0]?.id||'');
  if(e==='payment'){setSelectedLesson(lessons[0]?.id||'');setPaidAmount('');}
 };
 const editClient=(p:Client)=>{setEditingClient(p.id);setClientName(p.name);setClientPhone(p.phone||'');setClientTelegram(p.telegram_username||'');setEditor('client');};
 const editStudent=(s:Student)=>{setEditingStudent(s.id);setStudentName(s.name);setStudentClient(s.client_id);setEditor('student');};
 const editLesson=(l:Lesson)=>{
  const d=new Date(l.starts_at);
  setEditingLesson(l.id);setLessonClient(l.client_id);setLessonStudent(l.student_id||'');setLessonDate(localDate(d));
  setLessonHour(String(d.getHours()).padStart(2,'0'));setLessonMinute(String(Math.floor(d.getMinutes()/15)*15).padStart(2,'0'));
  setLessonDuration(String(l.duration_minutes));setLessonPrice(String(l.price_cents/100));
  setLessonLocation(l.location||'');setLessonNotes(l.notes||'');setEditor('lesson');
 };
 const chooseContact = async () => {
  try {
   // Explicit selection; the app never imports the whole address book.
   const chosen = await Contact.presentPicker();
   if (!chosen) return;
   const details = await chosen.getDetails([ContactField.FULL_NAME, ContactField.PHONES]);
   if(details.fullName)setClientName(details.fullName);
   if(details.phones?.[0]?.number)setClientPhone(details.phones[0].number);
  } catch(e) { Alert.alert('Contacts unavailable',e instanceof Error ? e.message : 'Enter details manually'); }
 };
 const saveClient=()=>call(async()=>{
  if(!clientName.trim())throw Error('Name is required');
  const row={name:clientName.trim(),phone:clientPhone.trim()||null,telegram_username:clientTelegram.trim()||null};
  if(editingClient){if(!supabase)throw Error('Not connected');const {error:e}=await supabase.from('clients').update(row).eq('id',editingClient);if(e)throw e;}
  else await insert('clients',row);
  setEditingClient(null);setClientName('');setClientPhone('');setClientTelegram('');
 });
 const saveStudent=()=>call(async()=>{
  if(!studentName.trim()||!studentClient)throw Error('Select a client and enter a student name');
  const row={name:studentName.trim(),client_id:studentClient};
  if(editingStudent){if(!supabase)throw Error('Not connected');const {error:e}=await supabase.from('students').update(row).eq('id',editingStudent);if(e)throw e;}
  else await insert('students',row);
  setEditingStudent(null);setStudentName('');
 });
 const saveLesson=()=>call(async()=>{
  if(!lessonClient)throw Error('Create a client first');
  if(!isValidDate(lessonDate))throw Error('Date must be YYYY-MM-DD');
  const cents=moneyToCents(lessonPrice);if(cents===null)throw Error('Enter a valid price');
  const start=new Date(`${lessonDate}T${lessonHour}:${lessonMinute}:00`);
  if(Number.isNaN(start.getTime()))throw Error('Invalid time');
  const row={client_id:lessonClient,student_id:lessonStudent||null,starts_at:start.toISOString(),duration_minutes:Number(lessonDuration),price_cents:cents,location:lessonLocation.trim()||null,notes:lessonNotes.trim()||null};
  if(editingLesson){if(!supabase)throw Error('Not connected');const {error:e}=await supabase.from('lessons').update(row).eq('id',editingLesson);if(e)throw e;}
  else await insert('lessons',{...row,status:'scheduled'});
  setEditingLesson(null);
  setLessonNotes('');
 });
 const savePayment=()=>call(async()=>{const cents=moneyToCents(paidAmount);if(!selectedLesson||cents===null||cents<=0)throw Error('Select a lesson and positive amount');await insert('payments',{lesson_id:selectedLesson,amount_cents:cents,method:paidMethod});setPaidAmount('');});
 const confirmDraft=async(d:AiDraft)=>{
  if(d.action==='create_client' && d.client_name?.trim()){
   await insert('clients',{name:d.client_name.trim()});await refresh();return;
  }
  if(d.action==='create_student' && d.student_name?.trim() && d.client_name?.trim()){
   const matches=clients.filter(p=>p.name.toLowerCase()===d.client_name!.toLowerCase());
   if(matches.length!==1)throw Error('Client not found uniquely. Create/select client manually.');
   await insert('students',{name:d.student_name.trim(),client_id:matches[0].id});await refresh();return;
  }
  if(d.action==='create_lesson'){
   const matches=students.filter(s=>s.name.toLowerCase()===d.student_name?.toLowerCase());
   if(matches.length!==1)throw Error('Student not found uniquely. Choose a student manually.');
   if(!d.date||!isValidDate(d.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time||''))throw Error('Precise date and time are required.');
   const dt=new Date(d.date+'T'+d.time+':00');
   if(Number.isNaN(dt.getTime()))throw Error('Invalid date');
   const duration=d.duration_minutes ?? 60;
   const price=d.price_cents ?? 0;
   if(!Number.isInteger(duration)||duration<15||duration>480||!Number.isInteger(price)||price<0)throw Error('Invalid duration or price');
   await insert('lessons',{client_id:matches[0].client_id,student_id:matches[0].id,starts_at:dt.toISOString(),duration_minutes:duration,price_cents:price,status:'scheduled',notes:d.notes||null});await refresh();return;
  }
  throw Error('This AI operation is not enabled yet. Use the normal editor.');
 };
 const button=(label:string,onPress:()=>void,primary=false)=>(
  <Pressable accessibilityRole="button" onPress={onPress} style={{ backgroundColor: primary?c.primary:c.surface, paddingVertical:12,paddingHorizontal:15,borderRadius:12,borderWidth:primary?0:1,borderColor:c.border,marginTop:5 }}>
   <Text style={{ color:primary?'#fff':c.text,fontWeight:'700',textAlign:'center' }}>{label}</Text>
  </Pressable>
 );
 const chip=(label:string,onPress:()=>void,selected=false)=>(
  <Pressable key={label} onPress={onPress} style={{ borderRadius:18,backgroundColor:selected?c.primary:c.surface,borderWidth:1,borderColor:selected?c.primary:c.border,paddingVertical:9,paddingHorizontal:12,marginRight:8,marginBottom:8 }}>
   <Text style={{ color:selected?'white':c.text }}>{label}</Text>
  </Pressable>
 );
 const card=(children:React.ReactNode)=>(
  <View style={{ backgroundColor:c.surface,borderRadius:15,padding:14,borderWidth:1,borderColor:c.border,marginBottom:10 }}>{children}</View>
 );
 const text=(s:string,bold=false)=> <Text style={{color:c.text,fontWeight:bold?'700':'400',fontSize:bold?16:14}}>{s}</Text>;
 const muted=(s:string)=> <Text style={{color:c.muted,fontSize:13,marginTop:4}}>{s}</Text>;

 if(booting)return <SafeAreaView style={{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:c.bg}}><ActivityIndicator color={c.primary}/></SafeAreaView>;
 if(!configured)return <SafeAreaView style={{flex:1,backgroundColor:c.bg,padding:24,justifyContent:'center'}}><Text style={{fontWeight:'700',color:c.text,fontSize:24}}>Universal Calendar</Text><Text style={{color:c.muted,marginTop:16}}>Connect Supabase first. Copy .env.example to .env, set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and apply the SQL migration. Never put secret keys in the mobile app.</Text></SafeAreaView>;
 if(!user)return <SafeAreaView style={{flex:1,backgroundColor:c.bg,padding:24,justifyContent:'center'}}>
  <Text style={{fontSize:30,fontWeight:'800',color:c.text,marginBottom:8}}>Universal Calendar</Text>
  <Text style={{color:c.muted,marginBottom:24}}>Private lesson manager</Text>
  <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" colors={c}/>
  <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry colors={c}/>
  {Boolean(error)&&<Text style={{color:'#CF6A6A'}}>{error}</Text>}
  {button(authBusy?'Signing in…':'Sign in',()=>{if(!supabase||authBusy)return;setAuthBusy(true);supabase.auth.signInWithPassword({email:email.trim(),password}).then(({error:e})=>setError(e?.message||'')).finally(()=>setAuthBusy(false));},true)}
  {button('Register',()=>{if(!supabase||authBusy)return;setAuthBusy(true);supabase.auth.signUp({email:email.trim(),password}).then(({error:e})=>Alert.alert(e?'Registration error':'Check your email',e?.message||'Confirm your email if required by Supabase.')).finally(()=>setAuthBusy(false));})}
 </SafeAreaView>;

 return <SafeAreaView style={{flex:1,backgroundColor:c.bg}}>
  <View style={{padding:18,paddingBottom:8,flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
   <View><Text style={{color:c.text,fontSize:23,fontWeight:'800'}}>Universal Calendar</Text><Text style={{color:c.muted,fontSize:12}}>Lesson Manager</Text></View>
   <View style={{flexDirection:"row",alignItems:"center"}}><Pressable onPress={()=>void refresh()} style={{padding:10}}><Text style={{color:c.primary,fontWeight:"700"}}>Refresh</Text></Pressable><Pressable onPress={()=>void supabase?.auth.signOut()} style={{padding:10}}><Text style={{color:c.muted}}>Sign out</Text></Pressable></View>
  </View>
  {Boolean(error)&&<Text style={{color:'#C96E6E',paddingHorizontal:18}}>{error}</Text>}
  <ScrollView contentContainerStyle={{paddingHorizontal:18,paddingBottom:25}} keyboardShouldPersistTaps="handled">
   {tab==='schedule'&&<>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
     {button('‹',()=>shiftDate(-1))}
     <View style={{alignItems:'center'}}>{text(new Date(selectedDate+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}),true)}{muted(`${dateLessons.length} lessons`)}</View>
     {button('›',()=>shiftDate(1))}
    </View>
    {button('+ New lesson',()=>open('lesson'),true)}
    <View style={{height:12}}/>
    {dateLessons.length===0?card(muted('No lessons scheduled for this date.')):dateLessons.map(l=><View key={l.id}>{card(<>
      <View style={{flexDirection:'row',justifyContent:'space-between'}}>{text(`${timeString(l.starts_at)}  ·  ${l.duration_minutes} min`,true)}{text(euros(l.price_cents),true)}</View>
      {muted(person(l))}{muted(`Status: ${l.status} · Paid: ${euros(paidFor(l.id))}`)}
      <View style={{flexDirection:'row',gap:8,marginTop:10}}>
       <Pressable onPress={()=>editLesson(l)}><Text style={{color:c.primary}}>Edit</Text></Pressable>
       <Pressable onPress={()=>{setSelectedLesson(l.id);setPaidAmount(String(Math.max(0,l.price_cents-paidFor(l.id))/100));setEditor('payment');}}><Text style={{color:c.primary}}>Payment</Text></Pressable>
       {l.status==='scheduled'&&<Pressable onPress={()=>void updateLesson(l.id,'completed')}><Text style={{color:c.mint}}>Complete</Text></Pressable>}
       {l.status==='scheduled'&&<Pressable onPress={()=>Alert.alert('Cancel lesson?','The lesson will remain in history.',[{text:'Keep',style:'cancel'},{text:'Cancel lesson',style:'destructive',onPress:()=>void updateLesson(l.id,'cancelled')}])}><Text style={{color:'#C96E6E'}}>Cancel</Text></Pressable>}
      </View>
     </>)}</View>)}
   </>}
   {tab==='clients'&&<>
    <Text style={{color:c.text,fontSize:22,fontWeight:'700',marginBottom:10}}>Clients</Text>
    <View style={{flexDirection:'row',gap:8,marginBottom:13}}><View style={{flex:1}}>{button('+ Client',()=>open('client'),true)}</View><View style={{flex:1}}>{button('+ Student',()=>open('student'))}</View></View>
    {clients.length===0?card(muted('Create your first client contact.')):clients.map(p=><View key={p.id}>{card(<>
     <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>{text(p.name,true)}<Pressable onPress={()=>editClient(p)}><Text style={{color:c.primary}}>Edit</Text></Pressable></View>{p.phone&&muted(p.phone)}
     {students.filter(s=>s.client_id===p.id).map(s=><Pressable key={s.id} onPress={()=>editStudent(s)}><Text style={{color:c.muted,marginTop:8}}>• {s.name}  ·  Edit</Text></Pressable>)}
     <View style={{flexDirection:'row',gap:14,marginTop:12}}>
      {p.phone&&<Pressable onPress={()=>void Linking.openURL('https://wa.me/'+p.phone!.replace(/\D/g,''))}><Text style={{color:c.primary}}>WhatsApp</Text></Pressable>}
      {p.telegram_username&&<Pressable onPress={()=>void Linking.openURL('https://t.me/'+p.telegram_username!.replace(/^@/,''))}><Text style={{color:c.primary}}>Telegram</Text></Pressable>}
      {p.phone&&<Pressable onPress={()=>void Linking.openURL('sms:'+p.phone)}><Text style={{color:c.primary}}>SMS</Text></Pressable>}
     </View>
    </>)}</View>)}
   </>}
   {tab==='payments'&&<>
    <Text style={{color:c.text,fontSize:22,fontWeight:'700',marginBottom:8}}>Payments</Text>
    {card(<>{muted('Recorded income')}{text(euros(totalRevenue),true)}</>)}
    {button('+ Record payment',()=>open('payment'),true)}
    <View style={{height:12}}/>
    {payments.map(p=><View key={p.id}>{card(<>{text(`${euros(p.amount_cents)} · ${p.method}`,true)}{muted(new Date(p.paid_at).toLocaleDateString())}{muted(person(lessons.find(l=>l.id===p.lesson_id)||{client_id:'',student_id:null} as Lesson))}</>)}</View>)}
   </>}
   {tab==='assistant'&&<Assistant students={students} lessons={lessons} confirmDraft={confirmDraft} colors={c}/>}
  </ScrollView>
  <View style={{flexDirection:'row',justifyContent:'space-around',backgroundColor:c.surface,borderTopWidth:1,borderTopColor:c.border,paddingTop:12,paddingBottom:12}}>
   {([['schedule','Calendar'],['clients','Clients'],['payments','Payments'],['assistant','AI ✨']] as [Tab,string][]).map(([id,label])=><Pressable key={id} onPress={()=>setTab(id)} style={{padding:7}}><Text style={{color:tab===id?c.primary:c.muted,fontWeight:tab===id?'800':'500'}}>{label}</Text></Pressable>)}
  </View>
  <Modal visible={editor!==null} animationType="slide" onRequestClose={()=>setEditor(null)}>
   <SafeAreaView style={{flex:1,backgroundColor:c.bg}}>
    <ScrollView contentContainerStyle={{padding:20,paddingBottom:50}} keyboardShouldPersistTaps="handled">
     <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:20}}>
      <Text style={{fontSize:22,fontWeight:'700',color:c.text}}>{editor==='client'?(editingClient?'Edit client':'New client'):editor==='student'?(editingStudent?'Edit student':'New student'):editor==='lesson'?(editingLesson?'Edit lesson':'New lesson'):'Record payment'}</Text>
      <Pressable onPress={()=>setEditor(null)}><Text style={{color:c.primary}}>Cancel</Text></Pressable>
     </View>
     {editor==='client'&&<>
      {button('Choose from iPhone contacts',()=>void chooseContact())}
      <View style={{height:12}}/>
      <Field label="Client / client name" value={clientName} onChangeText={setClientName} colors={c}/>
      <Field label="Phone (+country code)" value={clientPhone} onChangeText={setClientPhone} keyboardType="phone-pad" colors={c}/>
      <Field label="Telegram username (optional)" value={clientTelegram} onChangeText={setClientTelegram} colors={c}/>
      {button(saving?'Saving…':'Save client',saveClient,true)}
     </>}
     {editor==='student'&&<>
      <Field label="Student / child name" value={studentName} onChangeText={setStudentName} colors={c}/>
      <Text style={{color:c.muted,marginBottom:8}}>Client</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap'}}>{clients.map(p=>chip(p.name,()=>setStudentClient(p.id),studentClient===p.id))}</View>
      {clients.length===0&&muted('Create a client first.')}
      {button(saving?'Saving…':'Save student',saveStudent,true)}
     </>}
     {editor==='lesson'&&<>
      <Text style={{color:c.muted,marginBottom:6}}>Client</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap'}}>{clients.map(cl=>chip(cl.name,()=>{setLessonClient(cl.id);setLessonStudent('');},lessonClient===cl.id))}</View>
      <Text style={{color:c.muted,marginBottom:6}}>Student (optional)</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap'}}>{chip('No student',()=>setLessonStudent(''),!lessonStudent)}{students.filter(s=>s.client_id===lessonClient).map(s=>chip(s.name,()=>setLessonStudent(s.id),lessonStudent===s.id))}</View>
      {clients.length===0&&muted('Create a client first. Students are optional.')}
      <Field label="Date (YYYY-MM-DD)" value={lessonDate} onChangeText={setLessonDate} colors={c}/>
      <View style={{flexDirection:'row',gap:8,marginBottom:12}}>
       <Wheel label="Hour" values={hours} value={lessonHour} onChange={setLessonHour} colors={c}/>
       <Wheel label="Minute" values={minutes} value={lessonMinute} onChange={setLessonMinute} colors={c}/>
       <Wheel label="Duration (min)" values={durations} value={lessonDuration} onChange={setLessonDuration} colors={c}/>
      </View>
      <Field label="Price (€)" value={lessonPrice} onChangeText={setLessonPrice} keyboardType="decimal-pad" colors={c}/>
      <Field label="Location (optional)" value={lessonLocation} onChangeText={setLessonLocation} colors={c}/>
      <Field label="Notes (optional)" value={lessonNotes} onChangeText={setLessonNotes} multiline colors={c}/>
      {button(saving?'Saving…':'Save lesson',saveLesson,true)}
     </>}
     {editor==='payment'&&<>
      <Text style={{color:c.muted,marginBottom:6}}>Lesson</Text>
      {lessons.map(l=>chip(`${timeString(l.starts_at)} ${localDate(new Date(l.starts_at))} · ${(l.student_id ? studentById(l.student_id)?.name : clientById(l.client_id)?.name)||''}`,()=>setSelectedLesson(l.id),selectedLesson===l.id))}
      <Field label="Amount received (€)" value={paidAmount} onChangeText={setPaidAmount} keyboardType="decimal-pad" colors={c}/>
      <Text style={{color:c.muted,marginBottom:6}}>Payment method</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap'}}>{methods.map(m=>chip(m,()=>setPaidMethod(m),paidMethod===m))}</View>
      {button(saving?'Saving…':'Save payment',savePayment,true)}
     </>}
    </ScrollView>
   </SafeAreaView>
  </Modal>
 </SafeAreaView>;
}
