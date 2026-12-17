import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from './src/lib/supabase';

const green = '#087F65';
const ink = '#17231F';
type Chat = { id: string; type: string; title: string | null; last_message_at: string | null };
type Message = { id: string; sender_id: string; body: string | null; created_at: string; deleted_at: string | null };

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [chats, setChats] = useState<Chat[]>([]);
  const [active, setActive] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [tab, setTab] = useState('Chats');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session?.user) loadChats(); else setChats([]); }, [session?.user?.id]);

  async function loadChats() {
    const { data, error } = await supabase.from('conversation_members')
      .select('conversation_id, conversations(id,type,title,last_message_at)')
      .eq('user_id', session.user.id);
    if (error) { console.warn(error.message); return; }
    setChats((data || []).map((r: any) => r.conversations).filter(Boolean));
  }

  async function auth() {
    if (!email.trim() || !password) return Alert.alert('Taarifa hazijakamilika', 'Weka email na password.');
    if (register && password.length < 6) return Alert.alert('Password fupi', 'Tumia angalau herufi 6.');
    setBusy(true);
    const result = register
      ? await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim() || 'Smart Chat user' } } })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (result.error) Alert.alert('Imeshindikana', result.error.message);
    else if (register && !result.data.session) Alert.alert('Thibitisha email', 'Angalia inbox yako ili kuthibitisha akaunti.');
  }

  async function openChat(chat: Chat) {
    setActive(chat);
    const { data, error } = await supabase.from('messages').select('id,sender_id,body,created_at,deleted_at')
      .eq('conversation_id', chat.id).order('created_at', { ascending: true }).limit(100);
    if (error) Alert.alert('Hitilafu', error.message); else setMessages(data || []);
  }

  useEffect(() => {
    if (!active) return;
    const channel = supabase.channel('messages-' + active.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: 'conversation_id=eq.' + active.id }, payload => {
        if (payload.eventType === 'INSERT') setMessages(old => old.some(m => m.id === (payload.new as Message).id) ? old : [...old, payload.new as Message]);
        if (payload.eventType === 'UPDATE') setMessages(old => old.map(m => m.id === (payload.new as Message).id ? payload.new as Message : m));
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [active?.id]);

  async function send() {
    const body = draft.trim();
    if (!body || !active) return;
    setDraft('');
    const { error } = await supabase.from('messages').insert({ conversation_id: active.id, sender_id: session.user.id, message_type: 'text', body });
    if (error) { setDraft(body); Alert.alert('Ujumbe haukutumwa', error.message); }
    else await supabase.from('conversations').update({ last_message_at: new Date().toISOString() }).eq('id', active.id);
  }

  if (loading) return <Safe><ActivityIndicator color={green} size="large"/><Text style={styles.sub}>Inafungua Smart Chat…</Text></Safe>;
  if (!session) return <Safe style={styles.authPage}><StatusBar barStyle="dark-content"/><View style={styles.logo}><Text style={styles.logoText}>s</Text></View><Text style={styles.brand}>Smart Chat</Text><Text style={styles.sub}>Karibu. Ungana na watu wako.</Text><View style={styles.card}><Text style={styles.heading}>{register ? 'Tengeneza akaunti' : 'Ingia kwenye akaunti'}</Text>{register && <Input value={name} onChangeText={setName} placeholder="Jina lako"/>}<Input value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" keyboardType="email-address"/><Input value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry/><Pressable style={styles.primary} onPress={auth} disabled={busy}>{busy ? <ActivityIndicator color="#fff"/> : <Text style={styles.primaryText}>{register ? 'Jisajili' : 'Ingia'}</Text>}</Pressable><Pressable onPress={() => setRegister(!register)}><Text style={styles.link}>{register ? 'Tayari una akaunti? Ingia' : 'Huna akaunti? Jisajili'}</Text></Pressable></View><Text style={styles.foot}>Bure kutumia · Hakuna ada ya usajili</Text></Safe>;

  if (active) return <Safe style={{justifyContent:'flex-start'}}><StatusBar barStyle="dark-content"/><View style={styles.chatTop}><Pressable onPress={() => setActive(null)}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.chatName}>{active.title || 'Mazungumzo'}</Text></View><FlatList style={{flex:1,width:'100%'}} data={messages} keyExtractor={m=>m.id} contentContainerStyle={{padding:16,gap:9}} renderItem={({item}) => {const mine=item.sender_id===session.user.id;return <View style={[styles.bubble,mine?styles.mine:styles.theirs]}><Text style={{color:mine?'#fff':ink,fontSize:15}}>{item.deleted_at?'Ujumbe umefutwa':item.body}</Text><Text style={[styles.time,mine&&{color:'#D9F2E9'}]}>{new Date(item.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</Text></View>}}/><KeyboardAvoidingView style={{width:'100%'}} behavior={Platform.OS==='ios'?'padding':undefined}><View style={styles.composer}><TextInput value={draft} onChangeText={setDraft} placeholder="Andika ujumbe..." style={styles.compose}/><Pressable style={styles.send} onPress={send}><Text style={{color:'#fff',fontSize:19}}>➤</Text></Pressable></View></KeyboardAvoidingView></Safe>;

  return <Safe style={{justifyContent:'flex-start'}}><StatusBar barStyle="dark-content"/><View style={styles.top}><View><Text style={styles.brandMini}>SMART CHAT</Text><Text style={styles.welcome}>Karibu tena 👋</Text></View><Pressable style={styles.profile} onPress={()=>setTab('Settings')}><Text style={styles.profileText}>{(session.user.email||'S').slice(0,1).toUpperCase()}</Text></Pressable></View><View style={styles.search}><Text style={{fontSize:20,color:'#82928A'}}>⌕</Text><TextInput placeholder="Tafuta mazungumzo..." style={{flex:1,paddingLeft:10}}/></View><View style={styles.tabs}>{['Chats','Updates','Calls','Settings'].map(t=><Pressable key={t} onPress={()=>setTab(t)} style={[styles.tab,tab===t&&styles.tabOn]}><Text style={{fontSize:12,fontWeight:'700',color:tab===t?green:'#7B8982'}}>{t}</Text></Pressable>)}</View>
    {tab==='Chats' ? <><View style={styles.section}><Text style={styles.heading}>Ujumbe wako</Text><Text style={styles.sub}>{chats.length} chats</Text></View><FlatList style={{width:'100%'}} data={chats} keyExtractor={c=>c.id} renderItem={({item})=><Pressable style={styles.chatRow} onPress={()=>openChat(item)}><View style={styles.chatAvatar}><Text style={{color:green,fontWeight:'800',fontSize:20}}>{(item.title||'S').slice(0,1).toUpperCase()}</Text></View><View style={{flex:1}}><Text style={styles.chatName}>{item.title||'Mazungumzo binafsi'}</Text><Text style={styles.sub}>Fungua mazungumzo</Text></View></Pressable>} ListEmptyComponent={<View style={styles.empty}><Text style={{fontSize:34}}>✉</Text><Text style={styles.heading}>Bado huna mazungumzo</Text><Text style={styles.subCenter}>Chat zako zitaonekana hapa utakapoanza kuwasiliana.</Text></View>}/></> : tab==='Settings' ? <View style={styles.settings}><Text style={styles.heading}>Mipangilio</Text><Text style={styles.sub}>{session.user.email}</Text><Pressable style={styles.logout} onPress={()=>supabase.auth.signOut()}><Text style={{color:'#B54136',fontWeight:'800'}}>Toka kwenye akaunti</Text></Pressable></View> : <View style={styles.empty}><Text style={{fontSize:34}}>{tab==='Calls'?'☎':'◉'}</Text><Text style={styles.heading}>{tab==='Calls'?'Simu':'Updates'}</Text><Text style={styles.subCenter}>Sehemu hii itawezeshwa kwenye hatua inayofuata.</Text></View>}
    <View style={styles.bottom}><Text style={styles.sub}>Smart Chat · Bure kutumia</Text></View>
  </Safe>;
}
function Safe({children,style}:any){return <SafeAreaView style={[styles.page,style]}>{children}</SafeAreaView>}
function Input(p:any){return <TextInput {...p} placeholderTextColor="#96A39D" style={styles.input}/>}
const styles=StyleSheet.create({
 page:{flex:1,backgroundColor:'#F6F8F7',alignItems:'center',justifyContent:'center'},authPage:{padding:23},logo:{width:62,height:62,borderRadius:21,backgroundColor:green,alignItems:'center',justifyContent:'center',marginBottom:12},logoText:{fontSize:42,fontWeight:'900',color:'#fff'},brand:{fontSize:29,fontWeight:'900',color:ink},sub:{fontSize:12,color:'#829089',marginTop:5},card:{width:'100%',backgroundColor:'#fff',padding:19,borderRadius:22,marginTop:28,gap:12,borderWidth:1,borderColor:'#E7EEEA'},heading:{fontSize:18,fontWeight:'800',color:ink},input:{height:51,borderRadius:14,backgroundColor:'#F5F8F6',paddingHorizontal:14,color:ink,borderWidth:1,borderColor:'#E8EFEB'},primary:{height:51,borderRadius:14,backgroundColor:green,alignItems:'center',justifyContent:'center'},primaryText:{color:'#fff',fontWeight:'800'},link:{textAlign:'center',color:green,fontWeight:'700',padding:8},foot:{fontSize:11,color:'#829089',marginTop:18},top:{width:'100%',padding:20,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},brandMini:{fontSize:11,color:green,fontWeight:'900',letterSpacing:1},welcome:{fontSize:23,color:ink,fontWeight:'900',marginTop:4},profile:{width:43,height:43,borderRadius:15,backgroundColor:'#DDF1E9',alignItems:'center',justifyContent:'center'},profileText:{fontSize:18,color:green,fontWeight:'900'},search:{height:47,marginHorizontal:20,paddingHorizontal:14,backgroundColor:'#fff',borderRadius:14,flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:'#E7EEEA',alignSelf:'stretch'},tabs:{margin:18,marginBottom:16,alignSelf:'stretch',flexDirection:'row',padding:4,backgroundColor:'#EAF0ED',borderRadius:14},tab:{flex:1,paddingVertical:10,alignItems:'center',borderRadius:11},tabOn:{backgroundColor:'#fff'},section:{width:'100%',paddingHorizontal:20,paddingBottom:9,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},chatRow:{width:'100%',padding:14,backgroundColor:'#fff',borderBottomWidth:1,borderBottomColor:'#EFF3F0',flexDirection:'row',alignItems:'center',gap:12},chatAvatar:{width:49,height:49,borderRadius:17,backgroundColor:'#E2F2EC',alignItems:'center',justifyContent:'center'},chatName:{fontSize:15,fontWeight:'800',color:ink},empty:{alignItems:'center',padding:40,gap:10},subCenter:{fontSize:13,color:'#829089',textAlign:'center',lineHeight:20},bottom:{position:'absolute',bottom:0,padding:8},settings:{width:'100%',padding:20,gap:16},logout:{padding:15,backgroundColor:'#FCEBE9',borderRadius:13,alignItems:'center'},chatTop:{width:'100%',height:60,backgroundColor:'#fff',flexDirection:'row',alignItems:'center',gap:18,paddingHorizontal:16,borderBottomWidth:1,borderColor:'#E8EFEB'},back:{fontSize:36,color:green},bubble:{maxWidth:'82%',padding:12,borderRadius:16},mine:{alignSelf:'flex-end',backgroundColor:green,borderBottomRightRadius:4},theirs:{alignSelf:'flex-start',backgroundColor:'#fff',borderBottomLeftRadius:4},time:{fontSize:10,color:'#829089',textAlign:'right',marginTop:5},composer:{width:'100%',padding:10,backgroundColor:'#fff',flexDirection:'row',gap:9,alignItems:'center'},compose:{flex:1,minHeight:44,maxHeight:100,backgroundColor:'#F2F6F3',borderRadius:16,paddingHorizontal:14,paddingTop:11,color:ink},send:{width:44,height:44,borderRadius:15,backgroundColor:green,alignItems:'center',justifyContent:'center'}
});
