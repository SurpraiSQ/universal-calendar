import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Pressable, SafeAreaView, ScrollView, Text, View, useColorScheme } from 'react-native';
import type { User } from '@supabase/supabase-js';
import { Contact, ContactField } from 'expo-contacts';
import Field from './components/Field';
import Wheel from './components/Wheel';
import { configured, supabase } from './lib/supabase';
import { palette } from './lib/colors';
import { euros, isValidDate, localDate, moneyToCents, timeString } from './lib/date';
import type { Lesson, Client, Payment, Student } from './lib/types';
import { asDate, daysInRange, monthGrid, paymentLabels, paymentMethods as methods, paymentSummary, periodRange, periodTitle, shiftPeriod } from './lib/period';
import type { CalendarView } from './lib/period';
import { useBiometricLock } from './lib/biometrics';

type Tab = 'schedule' | 'clients' | 'payments' | 'settings';
type Editor = 'client' | 'student' | 'lesson' | 'payment' | null;
const hours = Array.from({length:24},(_,i)=>String(i).padStart(2,'0'));
const minutes = ['00','15','30','45'];
const durations = ['15','30','45','60','75','90','120'];


export default function LessonManager() {
 const scheme = useColorScheme();
 const c = scheme === 'dark' ? palette.dark : palette.light;
 const [user,setUser] = useState<User|null>(null);
 const biometric = useBiometricLock(user?.id ?? null);
 const activeOwner = useRef<string|null>(null);
 const refreshSequence = useRef(0);
 const [calendarView,setCalendarView] = useState<CalendarView>('day');
 const [reportView,setReportView] = useState<'week'|'month'|'custom'>('month');
 const [reportDate,setReportDate] = useState(localDate(new Date()));
 const [customFrom,setCustomFrom] = useState(periodRange(localDate(new Date()),'month').from);
 const [customTo,setCustomTo] = useState(localDate(new Date()));
 const [paymentFilter,setPaymentFilter] = useState<Payment['method']|'all'>('all');
 const [booting,setBooting] = useState(true);
 const [tab,setTab] = useState<Tab>('schedule');
 const [detailClient,setDetailClient] = useState<string|null>(null);
 const [editor,setEditor] = useState<Editor>(null);
 const [error,setError] = useState('');
 const [clients,setClients] = useState<Client[]>([]);
 const [students,setStudents] = useState<Student[]>([]);
 const [lessons,setLessons] = useState<Lesson[]>([]);
 const [payments,setPayments] = useState<Payment[]>([]);
 const [selectedDate,setSelectedDate] = useState(localDate(new Date()));
 const [email,setEmail] = useState('');const [password,setPassword] = useState('');const [authBusy,setAuthBusy] = useState(false);
 const [clientName,setClientName] = useState('');const [clientPhone,setClientPhone] = useState('');const [clientTelegram,setClientTelegram] = useState('');const [clientNotes,setClientNotes] = useState('');
 const [studentName,setStudentName] = useState('');const [studentClient,setStudentClient] = useState('');
 const [lessonStudent,setLessonStudent] = useState('');const [lessonClient,setLessonClient] = useState('');const [lessonDate,setLessonDate] = useState(localDate(new Date()));
 const [lessonHour,setLessonHour] = useState('14');const [lessonMinute,setLessonMinute] = useState('00');
 const [lessonDuration,setLessonDuration] = useState('45');const [lessonPrice,setLessonPrice] = useState('35');
 const [lessonLocation,setLessonLocation] = useState('');const [lessonNotes,setLessonNotes] = useState('');
 const [selectedLesson,setSelectedLesson] = useState('');
 const [editingClient,setEditingClient] = useState<string|null>(null);
 const [editingStudent,setEditingStudent] = useState<string|null>(null);
 const [editingLesson,setEditingLesson] = useState<string|null>(null);
 const [paidDate,setPaidDate] = useState(localDate(new Date()));
 const [paidAmount,setPaidAmount] = useState('');const [paidMethod,setPaidMethod] = useState<Payment['method']>('mobilepay');
 const [loadingData,setLoadingData] = useState(true);
 const [dataFailed,setDataFailed] = useState(false);
 const [saving,setSaving] = useState(false);
 const savePending = useRef(false);

 useEffect(()=>{
  if(!supabase){setBooting(false);return;}
  supabase.auth.getUser().then(({data})=>{activeOwner.current=data.user?.id??null;setUser(data.user);setBooting(false);}).catch(()=>setBooting(false));
  const {data:sub}=supabase.auth.onAuthStateChange((_event,session)=>{const id=session?.user.id??null;if(activeOwner.current!==id){setClients([]);setStudents([]);setLessons([]);setPayments([]);setEditor(null);setDetailClient(null);setLoadingData(true);}activeOwner.current=id;setUser(session?.user || null);});
  return ()=>sub.subscription.unsubscribe();
 },[]);
 const refresh = useCallback(async () => {
  if(!supabase || !user || biometric.locked)return;
  const db=supabase, owner=user.id, sequence=++refreshSequence.current;
  setLoadingData(true);setDataFailed(false);
  async function fetchAll<T>(table:string, sort:string, ascending=true) {
    const rows:T[]=[];
    for(let offset=0;;offset+=500) {
      const {data,error}=await db.from(table).select('*').eq('owner_id',owner).order(sort,{ascending}).order('id').range(offset,offset+499);
      if(error) throw error;
      rows.push(...(data as T[]));
      if(data.length<500)return rows;
    }
  }
  try {
    const [p,s,l,pm]=await Promise.all([
      fetchAll<Client>('clients','name'),fetchAll<Student>('students','name'),
      fetchAll<Lesson>('lessons','starts_at'),fetchAll<Payment>('payments','paid_at',false),
    ]);
    if(activeOwner.current!==owner||refreshSequence.current!==sequence)return;
    setClients(p);setStudents(s);setLessons(l);setPayments(pm);setError('');
  } catch(e) {
    if(activeOwner.current===owner&&refreshSequence.current===sequence){setError(e instanceof Error?e.message:String((e as {message?:string})?.message??e));setClients([]);setStudents([]);setLessons([]);setPayments([]);setDataFailed(true);}
  } finally {if(activeOwner.current===owner&&refreshSequence.current===sequence)setLoadingData(false);}
 },[user?.id,biometric.locked]);
 useEffect(()=>{void refresh();},[refresh]);

 const lessonsByDay=useMemo(()=>{
   const grouped=new Map<string,Lesson[]>();
   for(const lesson of lessons){const day=localDate(new Date(lesson.starts_at));const rows=grouped.get(day)??[];rows.push(lesson);grouped.set(day,rows);}
   return grouped;
 },[lessons]);
 const calendarRange=periodRange(selectedDate,calendarView);
 const dateLessons=lessonsByDay.get(selectedDate)??[];
 const reportRange=reportView==='custom'?{from:customFrom,to:customTo}:periodRange(reportDate,reportView);
 const validRange=isValidDate(reportRange.from)&&isValidDate(reportRange.to)&&reportRange.from<=reportRange.to;
 const report=useMemo(()=>validRange?paymentSummary(payments,lessons,reportRange):null,[payments,lessons,validRange,reportRange.from,reportRange.to]);
 const filteredPayments=report?.received.filter(p=>paymentFilter==='all'||p.method===paymentFilter)??[];
 const signOut=async()=>{const result=await supabase?.auth.signOut({scope:'local'});if(result?.error)Alert.alert('Sign out failed',result.error.message);};
 const paidFor=(id:string)=>payments.filter(p=>p.lesson_id===id).reduce((sum,p)=>sum+p.amount_cents,0);
 const studentById=(id:string)=>students.find(s=>s.id===id);
 const clientById=(id:string)=>clients.find(p=>p.id===id);
 const person=(lesson:Lesson)=>{const s=lesson.student_id?studentById(lesson.student_id):null;const client=clientById(lesson.client_id);return s ? `${s.name} · ${client?.name || 'Client'}` : (client?.name || 'Unknown client');};
 const shiftDate=(amount:number)=>setSelectedDate(d=>shiftPeriod(d,calendarView,amount));
 const call = async (fn:()=>Promise<void>)=>{if(savePending.current)return;savePending.current=true;setSaving(true);try{await fn();setEditor(null);await refresh();}catch(e){Alert.alert('Could not save',e instanceof Error?e.message:'Unknown error');}finally{savePending.current=false;setSaving(false);}};
 const insert = async (table:string,row:Record<string,unknown>)=>{if(!supabase||!user)throw Error('Sign in first');const {error:e}=await supabase.from(table).insert({...row,owner_id:user.id});if(e)throw e;};
 const updateLesson = (id:string,status:Lesson['status'])=>call(async()=>{if(!supabase)throw Error('Not connected');const {error:e}=await supabase.from('lessons').update({status}).eq('id',id);if(e)throw e;});
 const open = (e:Editor)=>{
  setEditingClient(null);setEditingStudent(null);setEditingLesson(null);
  setEditor(e);setError('');
  if(e==='client'){setClientName('');setClientPhone('');setClientTelegram('');setClientNotes('');}
  if(e==='lesson'){setLessonDate(selectedDate);setLessonClient(clients[0]?.id||'');setLessonStudent('');}
  if(e==='student')setStudentClient(clients[0]?.id||'');
  if(e==='payment'){setPaidDate(localDate(new Date()));setSelectedLesson(lessons[0]?.id||'');setPaidAmount('');}
 };
 const editClient=(p:Client)=>{setDetailClient(null);setClientNotes(p.notes||'');setEditingClient(p.id);setClientName(p.name);setClientPhone(p.phone||'');setClientTelegram(p.telegram_username||'');setEditor('client');};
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
  const row={name:clientName.trim(),phone:clientPhone.trim()||null,telegram_username:clientTelegram.trim()||null,notes:clientNotes.trim()||null};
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
 const savePayment=()=>call(async()=>{const cents=moneyToCents(paidAmount);if(!selectedLesson||cents===null||cents<=0)throw Error('Select a lesson and positive amount');if(!isValidDate(paidDate)||paidDate>localDate(new Date()))throw Error('Enter a valid payment date, today or earlier');await insert('payments',{lesson_id:selectedLesson,amount_cents:cents,method:paidMethod,paid_at:(paidDate===localDate(new Date())?new Date():asDate(paidDate)).toISOString()});setPaidAmount('');});
 const deleteRow = (table:'payments'|'lessons'|'clients'|'students', id:string, label:string, blocked?:string) => {
  if(blocked){Alert.alert('Cannot delete',blocked);return;}
  Alert.alert('Delete '+label+'?',table==='payments'?'This removes the payment record and updates statistics. Money is not refunded.':'This permanently deletes the record.',[
   {text:'Keep',style:'cancel'},
   {text:'Delete',style:'destructive',onPress:()=>void call(async()=>{
    if(!supabase||!user)throw Error('Sign in first');
    const {data,error:e}=await supabase.from(table).delete().eq('id',id).eq('owner_id',user.id).select('id');
    if(e){if(e.code==='23503')throw Error('This record has related lessons or payments. Remove those first.');throw Error(e.message);}
    if(!data?.length)throw Error('Record was not deleted. Refresh and try again.');
    if(table==='clients')setDetailClient(null);
   })}
  ]);
 };
 const openContact = async (url:string) => {
  try {await Linking.openURL(url);} catch {Alert.alert('Could not open','Check the contact details and whether the app is installed.');}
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

 const lessonCards=(rows:Lesson[])=>rows.length===0?card(muted('No lessons scheduled for this date.')):rows.map(l=><View key={l.id}>{card(<>
      <View style={{flexDirection:'row',justifyContent:'space-between'}}>{text(`${timeString(l.starts_at)}  ·  ${l.duration_minutes} min`,true)}{text(euros(l.price_cents),true)}</View>
      {muted(person(l))}{muted(`Status: ${l.status} · Paid: ${euros(paidFor(l.id))}`)}
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:12,marginTop:10}}>
       <Pressable onPress={()=>editLesson(l)}><Text style={{color:c.primary}}>Edit</Text></Pressable>
       <Pressable onPress={()=>{setPaidDate(localDate(new Date()));setSelectedLesson(l.id);setPaidAmount(String(Math.max(0,l.price_cents-paidFor(l.id))/100));setEditor('payment');}}><Text style={{color:c.primary}}>Payment</Text></Pressable>
       {l.status==='scheduled'&&<Pressable onPress={()=>void updateLesson(l.id,'completed')}><Text style={{color:c.mint}}>Complete</Text></Pressable>}
       {l.status==='scheduled'&&<Pressable onPress={()=>Alert.alert('Cancel lesson?','The lesson will remain in history.',[{text:'Keep',style:'cancel'},{text:'Cancel lesson',style:'destructive',onPress:()=>void updateLesson(l.id,'cancelled')}])}><Text style={{color:'#C96E6E'}}>Cancel</Text></Pressable>}
       <Pressable accessibilityRole="button" onPress={()=>deleteRow('lessons',l.id,'lesson',payments.some(p=>p.lesson_id===l.id)?'Delete the related payments first.':undefined)}><Text style={{color:'#C96E6E'}}>Delete</Text></Pressable>
      </View>
      {payments.filter(p=>p.lesson_id===l.id).map(p=><View key={p.id} style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:10}}>
       <Text style={{color:c.muted,flex:1}}>{euros(p.amount_cents)} · {paymentLabels[p.method]} · {new Date(p.paid_at).toLocaleDateString()}</Text>
       <Pressable accessibilityRole="button" onPress={()=>deleteRow('payments',p.id,'payment')}><Text style={{color:'#C96E6E',padding:5}}>Delete payment</Text></Pressable>
      </View>)}
     </>)}</View>);
 const openDay=(day:string)=>{setSelectedDate(day);setCalendarView('day');};

 if(booting || (user && (!biometric.ready||authBusy)))return <SafeAreaView style={{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:c.bg}}><ActivityIndicator color={c.primary}/></SafeAreaView>;
 if(!configured)return <SafeAreaView style={{flex:1,backgroundColor:c.bg,padding:24,justifyContent:'center'}}><Text style={{fontWeight:'700',color:c.text,fontSize:24}}>Universal Calendar</Text><Text style={{color:c.muted,marginTop:16}}>Connect Supabase first. Copy .env.example to .env, set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and apply the SQL migration. Never put secret keys in the mobile app.</Text></SafeAreaView>;
 if(user && biometric.locked)return <SafeAreaView style={{flex:1,backgroundColor:c.bg,padding:24,justifyContent:'center'}}>
  <Text style={{fontSize:30,fontWeight:'800',color:c.text,marginBottom:12}}>Universal Calendar</Text>
  {muted('Your calendar is locked.')}
  {biometric.available?button(biometric.busy?'Authenticating…':'Unlock with '+biometric.label,()=>void biometric.authenticate(false),true):muted(biometric.reason)}
  {Boolean(biometric.error)&&muted(biometric.error)}
  {button('Sign out and use password',()=>void signOut())}
 </SafeAreaView>;
 if(!user)return <SafeAreaView style={{flex:1,backgroundColor:c.bg,padding:24,justifyContent:'center'}}>
  <Text style={{fontSize:30,fontWeight:'800',color:c.text,marginBottom:8}}>Universal Calendar</Text>
  <Text style={{color:c.muted,marginBottom:24}}>Private lesson manager</Text>
  <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" colors={c}/>
  <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry colors={c}/>
  {Boolean(error)&&<Text style={{color:'#CF6A6A'}}>{error}</Text>}
  {button(authBusy?'Signing in…':'Sign in',()=>{if(!supabase||authBusy)return;setAuthBusy(true);supabase.auth.signInWithPassword({email:email.trim(),password}).then(async ({data,error:e})=>{if(e){setError(e.message);return;}if(data.user)await biometric.passwordVerified(data.user.id);setPassword('');setError('');}).catch(e=>setError(String(e))).finally(()=>setAuthBusy(false));},true)}
  {button('Register',()=>{if(!supabase||authBusy)return;setAuthBusy(true);supabase.auth.signUp({email:email.trim(),password}).then(({error:e})=>Alert.alert(e?'Registration error':'Check your email',e?.message||'Confirm your email if required by Supabase.')).finally(()=>setAuthBusy(false));})}
 </SafeAreaView>;

 return <SafeAreaView style={{flex:1,backgroundColor:c.bg}}>
  <View style={{padding:18,paddingBottom:8,flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
   <View><Text style={{color:c.text,fontSize:23,fontWeight:'800'}}>Universal Calendar</Text><Text style={{color:c.muted,fontSize:12}}>Lesson Manager</Text></View>
   <Pressable onPress={()=>void refresh()} style={{padding:10}}><Text style={{color:c.primary,fontWeight:"700"}}>Refresh</Text></Pressable>
  </View>
  {Boolean(error)&&<Text style={{color:'#C96E6E',paddingHorizontal:18}}>{error}</Text>}
  <ScrollView contentContainerStyle={{paddingHorizontal:18,paddingBottom:25}} keyboardShouldPersistTaps="handled">
   {tab==='schedule'&&<>
    <View style={{flexDirection:'row',justifyContent:'center',marginTop:8}}>
     {(['day','week','month'] as CalendarView[]).map(v=>chip(v[0].toUpperCase()+v.slice(1),()=>setCalendarView(v),calendarView===v))}
    </View>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:12}}>
     {button('‹',()=>shiftDate(-1))}
     <Pressable accessibilityRole="button" accessibilityLabel="Open month calendar" onPress={()=>setCalendarView('month')} style={{flex:1,alignItems:'center',paddingHorizontal:6}}>
      <Text style={{color:c.text,fontWeight:'700',fontSize:16,textAlign:'center'}}>{periodTitle(selectedDate,calendarView)} ▾</Text>
      {muted(calendarView==='day'?`${dateLessons.length} lessons`:'Tap a date to open day')}
     </Pressable>
     {button('›',()=>shiftDate(1))}
    </View>
    <View style={{flexDirection:'row',gap:8,marginBottom:12}}>
     <View style={{flex:1}}>{button('Today',()=>{setSelectedDate(localDate(new Date()));setCalendarView('day');})}</View>
     <View style={{flex:2}}>{button('+ New lesson',()=>open('lesson'),true)}</View>
    </View>
    {calendarView==='day'&&lessonCards(dateLessons)}
    {calendarView==='week'&&daysInRange(calendarRange).map(day=>{
      const rows=lessonsByDay.get(day)??[];
      return <View key={day} style={{marginBottom:8}}>
       <Pressable accessibilityRole="button" onPress={()=>openDay(day)} style={{flexDirection:'row',justifyContent:'space-between',paddingVertical:10}}>
        <Text style={{color:day===localDate(new Date())?c.primary:c.text,fontSize:16,fontWeight:'700'}}>{asDate(day).toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'short'})}</Text>
        <Text style={{color:c.muted}}>{rows.length} · ›</Text>
       </Pressable>
       {rows.length?lessonCards(rows):muted('No lessons')}
      </View>;
    })}
    {calendarView==='month'&&<>
      <View style={{flexDirection:'row',marginBottom:6}}>
       {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><Text key={d} style={{flex:1,textAlign:'center',fontSize:11,color:c.muted}}>{d}</Text>)}
      </View>
      <View style={{borderWidth:1,borderColor:c.border,borderRadius:12,overflow:'hidden'}}>
       {monthGrid(selectedDate).filter((_,i)=>i%7===0).map((first,i)=><View key={first} style={{flexDirection:'row'}}>
       {monthGrid(selectedDate).slice(i*7,i*7+7).map(day=>{
         const rows=lessonsByDay.get(day)??[];
         const outside=day<calendarRange.from||day>calendarRange.to;
         const today=day===localDate(new Date());
         const selected=day===selectedDate;
         return <Pressable key={day} accessibilityRole="button" accessibilityLabel={`${day}, ${rows.length} lessons`} onPress={()=>openDay(day)} style={{flex:1,minHeight:70,padding:4,alignItems:'center',borderBottomWidth:1,borderRightWidth:1,borderColor:c.border,backgroundColor:selected?c.primary:c.surface,opacity:outside?0.55:1}}>
          <Text style={{fontWeight:today||selected?'800':'500',color:selected?'white':today?c.primary:c.text}}>{asDate(day).getDate()}</Text>
          {rows.length>0&&<View style={{marginTop:6,backgroundColor:selected?'#FFFFFF33':c.bg,borderRadius:8,padding:4}}><Text style={{fontSize:12,color:selected?'white':c.primary,fontWeight:'700'}}>{rows.length}</Text></View>}
         </Pressable>;
       })}
       </View>)}
      </View>
      {muted('Numbers show lessons per day. Tap any day for details.')}
    </>}
   </>}
   {tab==='settings'&&<>
    <Text style={{color:c.text,fontSize:22,fontWeight:'700',marginBottom:10}}>Settings</Text>
    {card(<>
     {text('Device security',true)}
     {biometric.available?button(biometric.enabled?'Disable '+biometric.label:'Enable '+biometric.label,()=>void (biometric.enabled?biometric.disable():biometric.authenticate(true))):muted(biometric.reason)}
     {biometric.enabled&&muted('The calendar locks when you leave the app.')}
     {Boolean(biometric.error)&&muted(biometric.error)}
    </>)}
    {card(<>{text('Account',true)}{muted(user.email??'')}{button('Sign out',()=>void signOut())}</>)}
   </>}
   {tab==='clients'&&<>
    <Text style={{color:c.text,fontSize:22,fontWeight:'700',marginBottom:10}}>Clients</Text>
    <View style={{flexDirection:'row',gap:8,marginBottom:13}}><View style={{flex:1}}>{button('+ Client',()=>open('client'),true)}</View><View style={{flex:1}}>{button('+ Student',()=>open('student'))}</View></View>
    {clients.length===0?card(muted('Create your first client contact.')):clients.map(p=><View key={p.id}>{card(<>
     <Pressable accessibilityRole="button" onPress={()=>setDetailClient(p.id)} style={{paddingVertical:8}}>
      {text(p.name,true)}{p.phone&&muted(p.phone)}
      {muted('View contact and students  ›')}
     </Pressable>
    </>)}</View>)}

   </>}
   {tab==='payments'&&<>
    <Text style={{color:c.text,fontSize:22,fontWeight:'700',marginBottom:8}}>Payments & statistics</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap'}}>
     {(['week','month','custom'] as const).map(v=>chip(v==='custom'?'Date range':v[0].toUpperCase()+v.slice(1),()=>setReportView(v),reportView===v))}
    </View>
    {reportView==='custom'?<View style={{flexDirection:'row',gap:8}}>
     <View style={{flex:1}}><Field label="From (YYYY-MM-DD)" value={customFrom} onChangeText={setCustomFrom} colors={c}/></View>
     <View style={{flex:1}}><Field label="To (YYYY-MM-DD)" value={customTo} onChangeText={setCustomTo} colors={c}/></View>
    </View>:<View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
     {button('‹',()=>setReportDate(d=>shiftPeriod(d,reportView,-1)))}
     <View style={{flex:1,alignItems:'center'}}>{text(periodTitle(reportDate,reportView),true)}</View>
     {button('›',()=>setReportDate(d=>shiftPeriod(d,reportView,1)))}
    </View>}
    {button('+ Record payment',()=>open('payment'),true)}
    <View style={{height:12}}/>
    {!validRange?card(muted('Enter a valid date range.')):loadingData?card(muted('Loading payment records…')):dataFailed?card(muted('Could not load records. Tap Refresh to try again.')):report&&<>
     {card(<>
      {muted('Total received in period')}
      <Text style={{fontSize:32,color:c.text,fontWeight:'800',marginTop:5}}>{euros(report.total)}</Text>
      {muted(`${report.received.length} payments · by payment date`)}
     </>)}
     {card(<>
      {text('By payment method',true)}
      {report.byMethod.map(m=><View key={m.method} style={{marginTop:13}}>
       <View style={{flexDirection:'row',justifyContent:'space-between'}}>{text(paymentLabels[m.method])}{text(euros(m.cents),true)}</View>
       <View style={{height:6,backgroundColor:c.bg,borderRadius:3,marginTop:5,overflow:'hidden'}}><View style={{height:6,backgroundColor:c.primary,width:`${report.total?m.cents/report.total*100:0}%`}}/></View>
       {muted(`${m.count} payments`)}
      </View>)}
     </>)}
     {card(<>{text('Lessons in period',true)}
      {muted(`${report.lessons} lessons · ${report.completed} completed · ${report.cancelled} cancelled · ${report.noShow} no-show`)}
      <View style={{marginTop:10,flexDirection:'row',justifyContent:'space-between'}}>{text('Scheduled + completed value')}{text(euros(report.planned),true)}</View>
      <View style={{marginTop:10,flexDirection:'row',justifyContent:'space-between'}}>{text('Unpaid completed lessons')}{text(euros(report.outstanding),true)}</View>
      {muted('Outstanding includes payments recorded on any date.')}
     </>)}
     <Text style={{color:c.text,fontSize:18,fontWeight:'700',marginVertical:8}}>Payment history</Text>
     <View style={{flexDirection:'row',flexWrap:'wrap'}}>
      {chip('All',()=>setPaymentFilter('all'),paymentFilter==='all')}
      {methods.map(m=>chip(paymentLabels[m],()=>setPaymentFilter(m),paymentFilter===m))}
     </View>
     {muted(`${filteredPayments.length} payments · ${euros(filteredPayments.reduce((sum,p)=>sum+p.amount_cents,0))}`)}
     <View style={{height:8}}/>
     {filteredPayments.length===0?card(muted('No payments in this period.')):filteredPayments.map(p=><View key={p.id}>{card(<>{text(`${euros(p.amount_cents)} · ${paymentLabels[p.method]}`,true)}{muted(new Date(p.paid_at).toLocaleDateString())}{muted(person(lessons.find(l=>l.id===p.lesson_id)||{client_id:'',student_id:null} as Lesson))}{button('Delete payment',()=>deleteRow('payments',p.id,'payment'))}</>)}</View>)}
    </>}
   </>}

  </ScrollView>
  <View style={{flexDirection:'row',justifyContent:'space-around',backgroundColor:c.surface,borderTopWidth:1,borderTopColor:c.border,paddingTop:12,paddingBottom:12}}>
   {([['schedule','Calendar'],['clients','Clients'],['payments','Payments'],['settings','Settings']] as [Tab,string][]).map(([id,label])=><Pressable key={id} onPress={()=>setTab(id)} style={{padding:7}}><Text style={{color:tab===id?c.primary:c.muted,fontWeight:tab===id?'800':'500'}}>{label}</Text></Pressable>)}
  </View>
  <Modal visible={detailClient!==null} animationType="slide" onRequestClose={()=>setDetailClient(null)}>
   <SafeAreaView style={{flex:1,backgroundColor:c.bg}}>
    <ScrollView contentContainerStyle={{padding:20,paddingBottom:50}}>
     {(()=>{const client=clients.find(p=>p.id===detailClient);if(!client)return null;
       const phone=client.phone?.replace(/[^+0-9]/g,'')||'';
       const digits=phone.replace(/\D/g,'');
       const username=(client.telegram_username||'').replace(/^@/,'');
       const relatedStudents=students.filter(s=>s.client_id===client.id);
       const blocked=lessons.some(l=>l.client_id===client.id)?'Delete this client’s related lessons first.':relatedStudents.length?'Delete this client’s students first.':undefined;
       return <>
        <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:20}}>
         <Text style={{color:c.text,fontSize:24,fontWeight:'800',flex:1}}>{client.name}</Text>
         <Pressable onPress={()=>setDetailClient(null)}><Text style={{color:c.primary,padding:8}}>Close</Text></Pressable>
        </View>
        {client.phone&&text(client.phone)}
        {client.telegram_username&&muted('@'+username)}
        {client.notes&&muted(client.notes)}
        <View style={{height:12}}/>
        {button('Edit client',()=>editClient(client),true)}
        {phone&&button('Call',()=>void openContact('tel:'+phone))}
        {phone&&button('SMS',()=>void openContact('sms:'+phone))}
        {digits&&button('WhatsApp',()=>void openContact('https://wa.me/'+digits))}
        {username&&button('Telegram',()=>void openContact('https://t.me/'+encodeURIComponent(username)))}
        {phone&&button('Viber',()=>void openContact('viber://chat?number='+encodeURIComponent(phone)))}
        {!client.phone&&muted('Add a phone number to call or message this client.')}
        {!username&&muted('Add a Telegram username to open Telegram.')}
        <Text style={{color:c.text,fontSize:18,fontWeight:'700',marginTop:24,marginBottom:8}}>Students</Text>
        {relatedStudents.length===0?muted('No students'):relatedStudents.map(student=><View key={student.id} style={{marginBottom:8}}>
         {card(<>{text(student.name,true)}{button('Edit student',()=>{setDetailClient(null);editStudent(student);})}{button('Delete student',()=>deleteRow('students',student.id,'student',lessons.some(l=>l.student_id===student.id)?'Delete the student’s related lessons first.':undefined))}</>)}
        </View>)}
        <View style={{height:16}}/>
        {button('Delete client',()=>deleteRow('clients',client.id,'client',blocked))}
       </>;
     })()}
    </ScrollView>
   </SafeAreaView>
  </Modal>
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
      <Field label="Notes (optional)" value={clientNotes} onChangeText={setClientNotes} multiline colors={c}/>
      {button(saving?'Saving…':'Save client',saveClient,true)}
     </>}
     {editor==='student'&&<>
      <Field label="Student / child name" value={studentName} onChangeText={setStudentName} colors={c}/>
      <Text style={{color:c.muted,marginBottom:8}}>Client</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap'}}>{clients.map(p=>chip(p.name,()=>setStudentClient(p.id),studentClient===p.id))}</View>
      {clients.length===0&&muted('Create a client first.')}
      {button(saving?'Saving…':'Save student',saveStudent,true)}
      {editingStudent&&button('Delete student',()=>deleteRow('students',editingStudent,'student',lessons.some(l=>l.student_id===editingStudent)?'Delete the student’s related lessons first.':undefined))}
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
      <Field label="Payment date (YYYY-MM-DD)" value={paidDate} onChangeText={setPaidDate} colors={c}/>
      <Field label="Amount received (€)" value={paidAmount} onChangeText={setPaidAmount} keyboardType="decimal-pad" colors={c}/>
      <Text style={{color:c.muted,marginBottom:6}}>Payment method</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap'}}>{methods.map(m=>chip(paymentLabels[m],()=>setPaidMethod(m),paidMethod===m))}</View>
      {button(saving?'Saving…':'Save payment',savePayment,true)}
     </>}
    </ScrollView>
   </SafeAreaView>
  </Modal>
 </SafeAreaView>;
}
