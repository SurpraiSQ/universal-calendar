import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import type { Student, Lesson } from '../lib/types';
import { supabase } from '../lib/supabase';

export type AiDraft = {
  action: 'create_lesson' | 'create_client' | 'create_student' | 'record_payment' | 'unknown';
  client_name?: string;
  student_name?: string;
  date?: string;
  time?: string;
  duration_minutes?: number;
  price_cents?: number;
  amount_cents?: number;
  payment_method?: string;
  lesson_id?: string;
  notes?: string;
  question?: string;
};

export default function Assistant({ students, lessons, confirmDraft, colors }: {
 students: Student[]; lessons: Lesson[];
 confirmDraft: (draft: AiDraft) => Promise<void>;
 colors: { bg: string; surface: string; text: string; muted: string; primary: string; border: string };
}) {
 const [message,setMessage] = useState('');
 const [busy,setBusy] = useState(false);
 const [draft,setDraft] = useState<AiDraft | null>(null);
 const [answer,setAnswer] = useState('');
 const [confirming,setConfirming] = useState(false);
 const submit = async () => {
  if (!message.trim() || !supabase) return;
  setBusy(true);setDraft(null);setAnswer('');
  try {
   // Client identity is validated again inside the Edge Function.
   // No phone numbers or full customer records are sent intentionally.
   const { data,error } = await supabase.functions.invoke('ai-assistant', {
    body: { message: message.trim(), today: new Date().toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }
   });
   if (error) throw error;
   if (!data || !data.draft) throw new Error('Invalid AI response');
   setDraft(data.draft);
   setAnswer(data.draft.question || 'Check this draft and confirm if it is correct.');
  } catch (e) {setAnswer(e instanceof Error ? e.message : 'AI is not configured or is temporarily unavailable.');}
  finally {setBusy(false);}
 };
 return (
  <View style={{ flex: 1 }}>
   <Text style={{ color: colors.text, fontSize: 23, fontWeight: '700', marginBottom: 8 }}>AI assistant ✨</Text>
   <Text style={{ color: colors.muted, marginBottom: 16 }}>Draft a lesson or a client from text. AI never saves changes automatically. Avoid including private details unnecessarily.</Text>
   <TextInput value={message} onChangeText={setMessage} multiline placeholder="For example: Lesson tomorrow at 14:30, 45 minutes, €35" placeholderTextColor={colors.muted}
    style={{ backgroundColor: colors.surface, borderRadius: 14, color: colors.text, padding: 14, minHeight: 105, textAlignVertical: 'top', borderWidth: 1, borderColor: colors.border }} />
   <Pressable onPress={submit} disabled={busy || !message.trim()} style={{ backgroundColor: colors.primary, padding: 14, marginTop: 10, borderRadius: 12, opacity: busy ? .6 : 1 }}>
    <Text style={{ color: 'white', textAlign: 'center', fontWeight: '700' }}>{busy ? 'Preparing…' : 'Prepare draft'}</Text>
   </Pressable>
   {Boolean(answer) && <Text style={{ color: colors.text, marginVertical: 12 }}>{answer}</Text>}
   {draft && draft.action !== 'unknown' && (
    <View style={{ borderWidth: 1, borderColor: colors.border, padding: 14, borderRadius: 14, backgroundColor: colors.surface, marginTop: 10 }}>
     <Text style={{ color: colors.text, fontWeight: '700', marginBottom: 8 }}>Unconfirmed proposal</Text>
     {Object.entries(draft).filter(([k,v])=> k!=='question' && v !== undefined).map(([k,v])=><Text key={k} style={{ color: colors.muted, marginVertical: 2 }}>{k}: {String(v)}</Text>)}
     <Text style={{ color: colors.muted, marginTop: 10, fontSize: 12 }}>Review the date, person, amount and action carefully. The server will check permissions on save.</Text>
     <Pressable onPress={async()=>{if(confirming)return;setConfirming(true);try {await confirmDraft(draft);setAnswer('Saved after your confirmation.');setDraft(null);setMessage('');} catch(e){Alert.alert('Not saved',e instanceof Error?e.message:'Unknown error');}finally{setConfirming(false);}}} disabled={confirming}
      style={{ backgroundColor: colors.primary, padding: 13, borderRadius: 12, marginTop: 12 }}>
      <Text style={{ textAlign: 'center', color: 'white', fontWeight: '700' }}>{confirming ? 'Saving…' : 'Confirm and save'}</Text>
     </Pressable>
     <Pressable onPress={()=>setDraft(null)} style={{ padding: 10 }}><Text style={{ textAlign: 'center', color: colors.muted }}>Discard</Text></Pressable>
    </View>
   )}
  </View>
 );
}
