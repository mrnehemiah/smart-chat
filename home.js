import{createClient}from"https://esm.sh/@supabase/supabase-js@2.49.1";
if("serviceWorker" in navigator){navigator.serviceWorker.register("./sw.js").catch(()=>{});}
const AUTH_STORAGE_KEY="sb-sbgppsuvajxvphuuzgbh-auth-token";
const authStorage={
  getItem(key){return localStorage.getItem(key)??sessionStorage.getItem(key);},
  setItem(key,value){const target=sessionStorage.getItem(key)&&!localStorage.getItem(key)?sessionStorage:localStorage;target.setItem(key,value);},
  removeItem(key){localStorage.removeItem(key);sessionStorage.removeItem(key);}
};
const sb=createClient("https://sbgppsuvajxvphuuzgbh.supabase.co","sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",{auth:{persistSession:true,autoRefreshToken:true,storage:authStorage}});
const $=s=>document.querySelector(s);
const homeTranslations={
sw:{greeting:"Habari",welcome:"Karibu Smart Chat",search:"Tafuta mazungumzo",all:"Zote",unread:"Hazijasomwa",favorites:"Zilizopendwa",groups:"Vikundi",personal:"Mazungumzo binafsi",archived:"Yaliyohifadhiwa",communities:"Jamii",muted:"Zilizonyamazishwa",messages:"Ujumbe",status:"Hali",community:"Jamii",calls:"Simu",settings:"Mipangilio",newChat:"Chaguo za mazungumzo"},
en:{greeting:"Hello",welcome:"Welcome to Smart Chat",search:"Search conversations",all:"All",unread:"Unread",favorites:"Favorites",groups:"Groups",personal:"Personal",archived:"Archived",communities:"Communities",muted:"Muted chats",messages:"Chats",status:"Hali",community:"Communities",calls:"Calls",settings:"Settings",newChat:"Chat options"},
ar:{greeting:"مرحبًا",welcome:"مرحبًا بك في Smart Chat",search:"ابحث في المحادثات",all:"الكل",unread:"غير مقروءة",favorites:"المفضلة",groups:"المجموعات",personal:"شخصية",archived:"المؤرشفة",communities:"المجتمعات",muted:"المكتومة",messages:"الدردشات",status:"الحالة",community:"المجتمعات",calls:"المكالمات",settings:"الإعدادات",newChat:"خيارات الدردشة"},
fr:{greeting:"Bonjour",welcome:"Bienvenue sur Smart Chat",search:"Rechercher des conversations",all:"Tout",unread:"Non lus",favorites:"Favoris",groups:"Groupes",personal:"Personnels",archived:"Archivés",communities:"Communautés",muted:"Discussions muettes",messages:"Messages",status:"Statut",community:"Communautés",calls:"Appels",settings:"Paramètres",newChat:"Options de discussion"},
es:{greeting:"Hola",welcome:"Te damos la bienvenida a Smart Chat",search:"Buscar conversaciones",all:"Todos",unread:"No leídos",favorites:"Favoritos",groups:"Grupos",personal:"Personales",archived:"Archivados",communities:"Comunidades",muted:"Chats silenciados",messages:"Chats",status:"Estado",community:"Comunidades",calls:"Llamadas",settings:"Ajustes",newChat:"Opciones de chat"},
pt:{greeting:"Olá",welcome:"Boas-vindas ao Smart Chat",search:"Pesquisar conversas",all:"Todas",unread:"Não lidas",favorites:"Favoritas",groups:"Grupos",personal:"Pessoais",archived:"Arquivadas",communities:"Comunidades",muted:"Conversas silenciadas",messages:"Conversas",status:"Hali",community:"Comunidades",calls:"Chamadas",settings:"Configurações",newChat:"Opções de conversa"},
hi:{greeting:"नमस्ते",welcome:"Smart Chat में आपका स्वागत है",search:"चैट खोजें",all:"सभी",unread:"अपठित",favorites:"पसंदीदा",groups:"समूह",personal:"व्यक्तिगत",archived:"संग्रहीत",communities:"समुदाय",muted:"म्यूट चैट",messages:"चैट",status:"स्टेटस",community:"समुदाय",calls:"कॉल",settings:"सेटिंग्स",newChat:"चैट विकल्प"},
zh:{greeting:"你好",welcome:"欢迎使用 Smart Chat",search:"搜索聊天",all:"全部",unread:"未读",favorites:"收藏",groups:"群组",personal:"个人",archived:"已归档",communities:"社区",muted:"已静音聊天",messages:"聊天",status:"动态",community:"社区",calls:"通话",settings:"设置",newChat:"聊天选项"},
ur:{greeting:"السلام علیکم",welcome:"Smart Chat میں خوش آمدید",search:"گفتگو تلاش کریں",all:"تمام",unread:"غیر پڑھے",favorites:"پسندیدہ",groups:"گروپس",personal:"ذاتی",archived:"محفوظ شدہ",communities:"کمیونٹیز",muted:"خاموش چیٹس",messages:"چیٹس",status:"اسٹیٹس",community:"کمیونٹیز",calls:"کالز",settings:"ترتیبات",newChat:"چیٹ کے اختیارات"}
};
const homeExtraTranslations={"sw":{"more":"Zaidi","settings":"Mipangilio","calls":"Simu","status":"Status","community":"Jamii","archived":"Mazungumzo yaliyohifadhiwa","newChatAction":"Mazungumzo mapya","newGroup":"Kikundi kipya","newFilter":"Kichujio kipya","newCommunity":"Jumuiya","newChatTitle":"Mazungumzo mapya","choosePerson":"Chagua mtu wa kuanza naye mazungumzo","searchPrompt":"Andika jina au jina la mtumiaji kutafuta watu.","filterTitle":"Kichujio kipya","filterCopy":"Chagua mazungumzo unayotaka kuyaweka pamoja.","filterName":"Jina la kichujio","filterNamePlaceholder":"Mfano: Wateja wangu","chooseChats":"Chagua watu au vikundi","searchChat":"Tafuta mazungumzo...","selectedChats":"mazungumzo yamechaguliwa","createFilter":"Tengeneza kichujio","noResults":"Hakuna matokeo","tryAgain":"Jaribu jina jingine au ujumbe tofauti.","startChat":"Anza mazungumzo","startFirst":"Hujaanza mazungumzo bado. Tafuta mtu na utume ujumbe wako wa kwanza.","startHint":"Fungua mazungumzo mapya ili kuwasiliana.","online":"Mtandaoni","welcomeError":"Imeshindikana kufungua mazungumzo","retry":"Jaribu tena"},"en":{"more":"More","settings":"Settings","calls":"Calls","status":"Status","community":"Communities","archived":"Archived chats","newChatAction":"New chat","newGroup":"New group","newFilter":"New filter","newCommunity":"Jumuiya","newChatTitle":"New chat","choosePerson":"Choose someone to start chatting with","searchPrompt":"Enter a name or username to find people.","filterTitle":"New filter","filterCopy":"Choose the chats you want to group together.","filterName":"Filter name","filterNamePlaceholder":"Example: My customers","chooseChats":"Choose people or groups","searchChat":"Search chats...","selectedChats":"chats selected","createFilter":"Create filter","noResults":"No results","tryAgain":"Try another name or message.","startChat":"Start chat","startFirst":"You haven't started a conversation yet. Find someone and send your first message.","startHint":"Start a new chat to connect.","online":"Online","welcomeError":"Could not load conversations","retry":"Try again"},"ar":{"more":"المزيد","settings":"الإعدادات","calls":"المكالمات","status":"الحالة","community":"المجتمعات","archived":"الدردشات المؤرشفة","newChatAction":"محادثة جديدة","newGroup":"مجموعة جديدة","newFilter":"فلتر جديد","newCommunity":"مجتمع","newChatTitle":"محادثة جديدة","choosePerson":"اختر شخصاً لبدء المحادثة","searchPrompt":"اكتب اسماً أو اسم مستخدم للبحث.","filterTitle":"فلتر جديد","filterCopy":"اختر المحادثات التي تريد جمعها معاً.","filterName":"اسم الفلتر","filterNamePlaceholder":"مثال: عملائي","chooseChats":"اختر أشخاصاً أو مجموعات","searchChat":"ابحث في المحادثات...","selectedChats":"محادثات محددة","createFilter":"إنشاء فلتر","noResults":"لا توجد نتائج","tryAgain":"جرّب اسماً أو رسالة أخرى.","startChat":"ابدأ محادثة","startFirst":"لم تبدأ محادثة بعد. ابحث عن شخص وأرسل رسالتك الأولى.","startHint":"ابدأ محادثة جديدة للتواصل.","online":"متصل","welcomeError":"تعذر تحميل المحادثات","retry":"حاول مرة أخرى"},"fr":{"more":"Plus","settings":"Paramètres","calls":"Appels","status":"Statut","community":"Communautés","archived":"Discussions archivées","newChatAction":"Nouvelle discussion","newGroup":"Nouveau groupe","newFilter":"Nouveau filtre","newCommunity":"Communauté","newChatTitle":"Nouvelle discussion","choosePerson":"Choisissez une personne","searchPrompt":"Saisissez un nom ou un identifiant.","filterTitle":"Nouveau filtre","filterCopy":"Choisissez les discussions à regrouper.","filterName":"Nom du filtre","filterNamePlaceholder":"Exemple : Mes clients","chooseChats":"Choisir des personnes ou groupes","searchChat":"Rechercher des discussions...","selectedChats":"discussions sélectionnées","createFilter":"Créer le filtre","noResults":"Aucun résultat","tryAgain":"Essayez un autre nom ou message.","startChat":"Démarrer","startFirst":"Vous n'avez pas encore de discussion. Trouvez quelqu'un et envoyez votre premier message.","startHint":"Démarrez une discussion.","online":"En ligne","welcomeError":"Impossible de charger les discussions","retry":"Réessayer"},"es":{"more":"Más","settings":"Ajustes","calls":"Llamadas","status":"Estado","community":"Comunidades","archived":"Chats archivados","newChatAction":"Nuevo chat","newGroup":"Nuevo grupo","newFilter":"Nuevo filtro","newCommunity":"Comunidad","newChatTitle":"Nuevo chat","choosePerson":"Elige a alguien para conversar","searchPrompt":"Escribe un nombre o usuario para buscar.","filterTitle":"Nuevo filtro","filterCopy":"Elige los chats que quieres agrupar.","filterName":"Nombre del filtro","filterNamePlaceholder":"Ejemplo: Mis clientes","chooseChats":"Elegir personas o grupos","searchChat":"Buscar chats...","selectedChats":"chats seleccionados","createFilter":"Crear filtro","noResults":"Sin resultados","tryAgain":"Prueba otro nombre o mensaje.","startChat":"Iniciar chat","startFirst":"Aún no has iniciado una conversación. Busca a alguien y envía tu primer mensaje.","startHint":"Inicia un chat para conectar.","online":"En línea","welcomeError":"No se pudieron cargar los chats","retry":"Intentar de nuevo"},"pt":{"more":"Mais","settings":"Configurações","calls":"Chamadas","status":"Status","community":"Comunidades","archived":"Conversas arquivadas","newChatAction":"Nova conversa","newGroup":"Novo grupo","newFilter":"Novo filtro","newCommunity":"Comunidade","newChatTitle":"Nova conversa","choosePerson":"Escolha alguém para conversar","searchPrompt":"Digite um nome ou usuário para pesquisar.","filterTitle":"Novo filtro","filterCopy":"Escolha as conversas que deseja agrupar.","filterName":"Nome do filtro","filterNamePlaceholder":"Exemplo: Meus clientes","chooseChats":"Escolher pessoas ou grupos","searchChat":"Pesquisar conversas...","selectedChats":"conversas selecionadas","createFilter":"Criar filtro","noResults":"Nenhum resultado","tryAgain":"Tente outro nome ou mensagem.","startChat":"Iniciar conversa","startFirst":"Você ainda não iniciou uma conversa. Encontre alguém e envie sua primeira mensagem.","startHint":"Inicie uma conversa para conectar-se.","online":"Online","welcomeError":"Não foi possível carregar as conversas","retry":"Tentar novamente"},"hi":{"more":"अधिक","settings":"सेटिंग","calls":"कॉल","status":"स्टेटस","community":"समुदाय","archived":"संग्रहीत चैट","newChatAction":"नई चैट","newGroup":"नया समूह","newFilter":"नया फ़िल्टर","newCommunity":"समुदाय","newChatTitle":"नई चैट","choosePerson":"बातचीत शुरू करने के लिए व्यक्ति चुनें","searchPrompt":"लोग खोजने के लिए नाम या उपयोगकर्ता नाम लिखें।","filterTitle":"नया फ़िल्टर","filterCopy":"एक साथ रखने के लिए चैट चुनें।","filterName":"फ़िल्टर का नाम","filterNamePlaceholder":"उदाहरण: मेरे ग्राहक","chooseChats":"लोग या समूह चुनें","searchChat":"चैट खोजें...","selectedChats":"चैट चुनी गईं","createFilter":"फ़िल्टर बनाएँ","noResults":"कोई परिणाम नहीं","tryAgain":"दूसरा नाम या संदेश आज़माएँ।","startChat":"चैट शुरू करें","startFirst":"आपने अभी बातचीत शुरू नहीं की है। किसी को खोजें और पहला संदेश भेजें।","startHint":"संपर्क करने के लिए नई चैट शुरू करें।","online":"ऑनलाइन","welcomeError":"चैट लोड नहीं हो सकीं","retry":"फिर कोशिश करें"},"zh":{"more":"更多","settings":"设置","calls":"通话","status":"动态","community":"社区","archived":"已归档聊天","newChatAction":"新建聊天","newGroup":"新建群组","newFilter":"新建筛选","newCommunity":"社区","newChatTitle":"新聊天","choosePerson":"选择聊天对象","searchPrompt":"输入姓名或用户名进行搜索。","filterTitle":"新建筛选","filterCopy":"选择要归为一组的聊天。","filterName":"筛选名称","filterNamePlaceholder":"例如：我的客户","chooseChats":"选择联系人或群组","searchChat":"搜索聊天...","selectedChats":"个聊天已选择","createFilter":"创建筛选","noResults":"没有结果","tryAgain":"尝试其他名称或消息。","startChat":"开始聊天","startFirst":"你还没有开始聊天。查找联系人并发送第一条消息。","startHint":"开始新聊天以保持联系。","online":"在线","welcomeError":"无法加载聊天","retry":"重试"},"ur":{"more":"مزید","settings":"ترتیبات","calls":"کالز","status":"اسٹیٹس","community":"کمیونٹیز","archived":"محفوظ شدہ چیٹس","newChatAction":"نئی چیٹ","newGroup":"نیا گروپ","newFilter":"نیا فلٹر","newCommunity":"کمیونٹی","newChatTitle":"نئی چیٹ","choosePerson":"گفتگو شروع کرنے کے لیے کسی کو منتخب کریں","searchPrompt":"تلاش کے لیے نام یا صارف نام لکھیں۔","filterTitle":"نیا فلٹر","filterCopy":"وہ چیٹس منتخب کریں جنہیں اکٹھا کرنا ہے۔","filterName":"فلٹر کا نام","filterNamePlaceholder":"مثال: میرے گاہک","chooseChats":"لوگ یا گروپس منتخب کریں","searchChat":"چیٹس تلاش کریں...","selectedChats":"چیٹس منتخب","createFilter":"فلٹر بنائیں","noResults":"کوئی نتیجہ نہیں","tryAgain":"دوسرا نام یا پیغام آزمائیں۔","startChat":"چیٹ شروع کریں","startFirst":"آپ نے ابھی گفتگو شروع نہیں کی۔ کسی کو تلاش کریں اور پہلا پیغام بھیجیں۔","startHint":"رابطے کے لیے نئی چیٹ شروع کریں۔","online":"آن لائن","welcomeError":"چیٹس لوڈ نہیں ہو سکیں","retry":"دوبارہ کوشش کریں"}};
Object.assign(homeExtraTranslations,{"sw":{"emptyTitle":"Mazungumzo yako","emptyCopy":"Chagua mazungumzo au anza mazungumzo mapya.","groupChat":"Mazungumzo ya kikundi","groupDesc":"Unda kundi jipya na uchague washiriki","findPeople":"Tafuta watu","findPeopleDesc":"Angalia anwani zako na marafiki wa Smart Chat","peoplePrompt":"Tafuta kwa jina, jina la mtumiaji au chagua anwani za simu.","noChats":"Hakuna mazungumzo yaliyopatikana.","group":"Kikundi","personalChat":"Mazungumzo binafsi"},"en":{"emptyTitle":"Your conversations","emptyCopy":"Choose a conversation or start a new chat.","groupChat":"Group chat","groupDesc":"Create a new group and choose participants","findPeople":"Find people","findPeopleDesc":"Browse your contacts and Smart Chat friends","peoplePrompt":"Search by name, username or choose phone contacts.","noChats":"No chats found.","group":"Kikundi","personalChat":"Direct chat"},"ar":{"emptyTitle":"محادثاتك","emptyCopy":"اختر محادثة أو ابدأ محادثة جديدة.","groupChat":"محادثة جماعية","groupDesc":"أنشئ مجموعة جديدة واختر المشاركين","findPeople":"ابحث عن أشخاص","findPeopleDesc":"تصفح جهات اتصالك وأصدقاء Smart Chat","peoplePrompt":"ابحث بالاسم أو اسم المستخدم أو اختر جهات اتصال الهاتف.","noChats":"لم يتم العثور على محادثات.","group":"مجموعة","personalChat":"محادثة شخصية"},"fr":{"emptyTitle":"Vos discussions","emptyCopy":"Choisissez une discussion ou démarrez-en une nouvelle.","groupChat":"Discussion de groupe","groupDesc":"Créez un groupe et choisissez les participants","findPeople":"Trouver des personnes","findPeopleDesc":"Parcourez vos contacts et amis Smart Chat","peoplePrompt":"Recherchez par nom, identifiant ou contacts du téléphone.","noChats":"Aucune discussion trouvée.","group":"Groupe","personalChat":"Discussion privée"},"es":{"emptyTitle":"Tus conversaciones","emptyCopy":"Elige una conversación o inicia un chat nuevo.","groupChat":"Chat grupal","groupDesc":"Crea un grupo nuevo y elige participantes","findPeople":"Buscar personas","findPeopleDesc":"Explora tus contactos y amigos de Smart Chat","peoplePrompt":"Busca por nombre, usuario o contactos del teléfono.","noChats":"No se encontraron chats.","group":"Grupo","personalChat":"Chat privado"},"pt":{"emptyTitle":"Suas conversas","emptyCopy":"Escolha uma conversa ou inicie uma nova.","groupChat":"Conversa em grupo","groupDesc":"Crie um grupo e escolha os participantes","findPeople":"Encontrar pessoas","findPeopleDesc":"Veja seus contatos e amigos do Smart Chat","peoplePrompt":"Pesquise por nome, usuário ou contatos do telefone.","noChats":"Nenhuma conversa encontrada.","group":"Grupo","personalChat":"Conversa privada"},"hi":{"emptyTitle":"आपकी बातचीत","emptyCopy":"बातचीत चुनें या नई चैट शुरू करें।","groupChat":"ग्रुप चैट","groupDesc":"नया समूह बनाएँ और सदस्य चुनें","findPeople":"लोग खोजें","findPeopleDesc":"अपने संपर्क और Smart Chat मित्र देखें","peoplePrompt":"नाम, उपयोगकर्ता नाम या फ़ोन संपर्क से खोजें।","noChats":"कोई चैट नहीं मिली।","group":"समूह","personalChat":"निजी चैट"},"zh":{"emptyTitle":"你的聊天","emptyCopy":"选择一段聊天或开始新聊天。","groupChat":"群聊","groupDesc":"创建新群组并选择成员","findPeople":"查找联系人","findPeopleDesc":"浏览联系人和 Smart Chat 好友","peoplePrompt":"按姓名、用户名搜索或选择手机联系人。","noChats":"未找到聊天。","group":"群组","personalChat":"私人聊天"},"ur":{"emptyTitle":"آپ کی گفتگو","emptyCopy":"گفتگو منتخب کریں یا نئی چیٹ شروع کریں۔","groupChat":"گروپ چیٹ","groupDesc":"نیا گروپ بنائیں اور شرکاء منتخب کریں","findPeople":"لوگ تلاش کریں","findPeopleDesc":"اپنے رابطے اور Smart Chat دوست دیکھیں","peoplePrompt":"نام، صارف نام یا فون رابطوں سے تلاش کریں۔","noChats":"کوئی چیٹ نہیں ملی۔","group":"گروپ","personalChat":"ذاتی چیٹ"}});

// Additional translations used by the Home header and accessibility labels.
const homeMenuTranslations={
  sw:{newBroadcast:"Orodha mpya ya matangazo",openBroadcast:"Fungua na tuma ujumbe",manageBroadcast:"Dhibiti orodha",noBroadcasts:"Bado hakuna orodha za matangazo.",broadcastName:"Weka jina la orodha",broadcastRecipients:"Ingiza majina ya watumiaji (username) yakitenganishwa kwa nafasi au koma",broadcastMissing:"Majina haya hayajapatikana",broadcastCreated:"Orodha imetengenezwa. Washiriki",broadcastMessage:"Andika ujumbe wa matangazo",confirmBroadcast:"Tuma ujumbe huu kwa washiriki wote wa orodha?",broadcastSent:"Ujumbe umetumwa kwa",broadcastManagePrompt:"Chagua: 1 kuongeza washiriki, 2 kuondoa mshiriki, 3 kufuta orodha",broadcastRemovePrompt:"Ingiza namba ya mshiriki wa kuondoa",confirmDeleteBroadcast:"Una uhakika unataka kufuta orodha hii?",mediaMessage:"Ujumbe wa media",removeStar:"Ondoa nyota",noStarred:"Hakuna ujumbe uliowekwa nyota.",createEvent:"Tengeneza tukio",noEventChats:"Huna mazungumzo ya kuchagua.",eventGoing:"Nitaenda",eventGoingSaved:"Umejibu: Nitaenda",openChat:"Fungua chat",noEvents:"Hakuna matukio bado.",eventTitle:"Jina la tukio",eventDate:"Tarehe na muda",eventLocation:"Mahali (hiari)",eventDescription:"Maelezo (hiari)",eventChat:"Mazungumzo",saveEvent:"Hifadhi tukio",eventDateInvalid:"Chagua tarehe ya baadaye iliyo sahihi.",devicePairingPending:"Kuunganisha kifaa kwa QR na kuondoa session bado hakujawashwa. Hapa unaona vifaa vilivyosajiliwa tu.",deviceRevoked:"Kimeondolewa",deviceLastSeen:"Mara ya mwisho",noLinkedDevices:"Hakuna vifaa vilivyounganishwa.",navigation:"Urambazaji wa Smart Chat",filters:"Vichujio vya mazungumzo",moreNewGroup:"Kikundi kipya",moreBroadcast:"Orodha za matangazo",moreDevices:"Vifaa vilivyounganishwa",moreStarred:"Ujumbe uliowekwa nyota",moreReadAll:"Soma yote",moreEvents:"Matukio",moreSwitchAccount:"Badili akaunti",contactsUnavailable:"Kipengele cha kuchagua anwani hakipatikani kwenye kivinjari hiki. Fungua Smart Chat kupitia Chrome ya Android au tafuta mtu kwa jina.",choosePhoneContacts:"Chagua anwani kwenye simu yako…",noContactsSelected:"Hujachagua anwani yoyote.",noValidNumbers:"Hakuna namba zinazotambulika. Tumia namba za kimataifa au za Tanzania.",matchingContacts:"Inalinganisha anwani kwa usalama…",contact:"Anwani",inviteText:"Jiunge nami kwenye Smart Chat ili tuwasiliane kwa urahisi.",linkCopied:"Kiungo cha Smart Chat kimenakiliwa. Unaweza kumtumia rafiki yako.",shareLink:"Shiriki kiungo hiki na",friend:"rafiki yako",noNewMessages:"Hakuna ujumbe mpya.",allRead:"Ujumbe wote tayari umesomwa.",allMarkedRead:"Ujumbe wote umewekwa kuwa umesomwa.",broadcastUnavailable:"Orodha za matangazo bado hazijaunganishwa na hifadhidata ya Smart Chat.",devicesUnavailable:"Usimamizi wa vifaa vilivyounganishwa bado haujaunganishwa.",starredUnavailable:"Ujumbe uliowekwa nyota bado haujahifadhiwa kwenye hifadhidata.",eventsUnavailable:"Matukio bado hayajaunganishwa na huduma ya matukio.",featureUnavailable:"Kipengele hiki bado hakijaunganishwa.",failed:"Imeshindikana:"},
  en:{newBroadcast:"New broadcast list",openBroadcast:"Open and send a message",manageBroadcast:"Manage list",noBroadcasts:"No broadcast lists yet.",broadcastName:"Enter a list name",broadcastRecipients:"Enter usernames separated by spaces or commas",broadcastMissing:"These usernames were not found",broadcastCreated:"List created. Members",broadcastMessage:"Write your broadcast message",confirmBroadcast:"Send this message to everyone on the list?",broadcastSent:"Message sent to",broadcastManagePrompt:"Choose: 1 add members, 2 remove a member, 3 delete list",broadcastRemovePrompt:"Enter the number of the member to remove",confirmDeleteBroadcast:"Are you sure you want to delete this list?",mediaMessage:"Media message",removeStar:"Remove star",noStarred:"No starred messages yet.",createEvent:"Create event",noEventChats:"You have no conversations to choose from.",eventGoing:"Going",eventGoingSaved:"RSVP saved: Going",openChat:"Open chat",noEvents:"No events yet.",eventTitle:"Event title",eventDate:"Date and time",eventLocation:"Location (optional)",eventDescription:"Description (optional)",eventChat:"Conversation",saveEvent:"Save event",eventDateInvalid:"Choose a valid future date and time.",devicePairingPending:"QR pairing and remote session removal are not enabled yet. This page only lists registered devices.",deviceRevoked:"Revoked",deviceLastSeen:"Last seen",noLinkedDevices:"No linked devices.",camera:"Camera",navigation:"Smart Chat navigation",filters:"Conversation filters",moreNewGroup:"New group",moreBroadcast:"Broadcast lists",moreDevices:"Linked devices",moreStarred:"Starred",moreReadAll:"Read all",moreEvents:"Events",moreSwitchAccount:"Switch account"},
  ar:{camera:"الكاميرا",navigation:"التنقل في Smart Chat",filters:"فلاتر المحادثات",moreNewGroup:"مجموعة جديدة",moreBroadcast:"قوائم البث",moreDevices:"الأجهزة المرتبطة",moreStarred:"المميزة بنجمة",moreReadAll:"قراءة الكل",moreEvents:"الأحداث",moreSwitchAccount:"تبديل الحساب"},
  fr:{camera:"Appareil photo",navigation:"Navigation Smart Chat",filters:"Filtres de discussion",moreNewGroup:"Nouveau groupe",moreBroadcast:"Listes de diffusion",moreDevices:"Appareils connectés",moreStarred:"Messages favoris",moreReadAll:"Tout lire",moreEvents:"Événements",moreSwitchAccount:"Changer de compte"},
  es:{camera:"Cámara",navigation:"Navegación de Smart Chat",filters:"Filtros de chat",moreNewGroup:"Nuevo grupo",moreBroadcast:"Listas de difusión",moreDevices:"Dispositivos vinculados",moreStarred:"Destacados",moreReadAll:"Marcar todo como leído",moreEvents:"Eventos",moreSwitchAccount:"Cambiar cuenta"},
  pt:{camera:"Câmera",navigation:"Navegação do Smart Chat",filters:"Filtros de conversa",moreNewGroup:"Novo grupo",moreBroadcast:"Listas de transmissão",moreDevices:"Dispositivos conectados",moreStarred:"Favoritos",moreReadAll:"Ler tudo",moreEvents:"Eventos",moreSwitchAccount:"Trocar de conta"},
  hi:{camera:"कैमरा",navigation:"Smart Chat नेविगेशन",filters:"चैट फ़िल्टर",moreNewGroup:"नया समूह",moreBroadcast:"ब्रॉडकास्ट सूची",moreDevices:"लिंक किए गए डिवाइस",moreStarred:"तारांकित",moreReadAll:"सभी पढ़ें",moreEvents:"कार्यक्रम",moreSwitchAccount:"खाता बदलें"},
  zh:{camera:"相机",navigation:"Smart Chat 导航",filters:"聊天筛选",moreNewGroup:"新建群组",moreBroadcast:"广播列表",moreDevices:"已关联设备",moreStarred:"星标消息",moreReadAll:"全部标为已读",moreEvents:"活动",moreSwitchAccount:"切换账户"},
  ur:{camera:"کیمرہ",navigation:"Smart Chat نیویگیشن",filters:"چیٹ فلٹرز",moreNewGroup:"نیا گروپ",moreBroadcast:"براڈکاسٹ فہرستیں",moreDevices:"منسلک آلات",moreStarred:"ستارہ شدہ",moreReadAll:"سب پڑھیں",moreEvents:"تقریبات",moreSwitchAccount:"اکاؤنٹ تبدیل کریں"}
};


const homeOverflowTranslations={
ar:{newBroadcast:"قائمة بث جديدة",openBroadcast:"افتح وأرسل رسالة",manageBroadcast:"إدارة القائمة",noBroadcasts:"لا توجد قوائم بث بعد.",broadcastName:"أدخل اسم القائمة",broadcastRecipients:"أدخل أسماء المستخدمين مفصولة بمسافات أو فواصل",broadcastMissing:"لم يتم العثور على أسماء المستخدمين التالية",broadcastCreated:"تم إنشاء القائمة. الأعضاء",broadcastMessage:"اكتب رسالة البث",confirmBroadcast:"هل تريد إرسال الرسالة إلى جميع أعضاء القائمة؟",broadcastSent:"تم إرسال الرسالة إلى",broadcastManagePrompt:"اختر: 1 إضافة أعضاء، 2 إزالة عضو، 3 حذف القائمة",broadcastRemovePrompt:"أدخل رقم العضو المراد إزالته",confirmDeleteBroadcast:"هل أنت متأكد من حذف هذه القائمة؟",mediaMessage:"رسالة وسائط",removeStar:"إزالة النجمة",noStarred:"لا توجد رسائل مميزة بنجمة.",createEvent:"إنشاء فعالية",noEventChats:"لا توجد محادثات للاختيار منها.",eventGoing:"سأحضر",eventGoingSaved:"تم حفظ الرد: سأحضر",openChat:"فتح المحادثة",noEvents:"لا توجد فعاليات بعد.",eventTitle:"عنوان الفعالية",eventDate:"التاريخ والوقت",eventLocation:"الموقع (اختياري)",eventDescription:"الوصف (اختياري)",eventChat:"المحادثة",saveEvent:"حفظ الفعالية",eventDateInvalid:"اختر تاريخاً ووقتاً مستقبلياً صحيحاً.",devicePairingPending:"اقتران QR وإزالة الجلسات عن بُعد غير متاحين بعد. تعرض هذه الصفحة الأجهزة المسجلة فقط.",deviceRevoked:"تم الإلغاء",deviceLastSeen:"آخر ظهور",noLinkedDevices:"لا توجد أجهزة مرتبطة."},
fr:{newBroadcast:"Nouvelle liste de diffusion",openBroadcast:"Ouvrir et envoyer un message",manageBroadcast:"Gérer la liste",noBroadcasts:"Aucune liste de diffusion.",broadcastName:"Nom de la liste",broadcastRecipients:"Saisissez les identifiants séparés par des espaces ou des virgules",broadcastMissing:"Identifiants introuvables",broadcastCreated:"Liste créée. Membres",broadcastMessage:"Rédigez votre message",confirmBroadcast:"Envoyer ce message à tous les membres ?",broadcastSent:"Message envoyé à",broadcastManagePrompt:"Choisissez : 1 ajouter, 2 retirer, 3 supprimer la liste",broadcastRemovePrompt:"Numéro du membre à retirer",confirmDeleteBroadcast:"Supprimer cette liste ?",mediaMessage:"Message multimédia",removeStar:"Retirer des favoris",noStarred:"Aucun message favori.",createEvent:"Créer un événement",noEventChats:"Aucune conversation disponible.",eventGoing:"Je participe",eventGoingSaved:"Réponse enregistrée",openChat:"Ouvrir la discussion",noEvents:"Aucun événement.",eventTitle:"Titre",eventDate:"Date et heure",eventLocation:"Lieu (facultatif)",eventDescription:"Description (facultatif)",eventChat:"Conversation",saveEvent:"Enregistrer",eventDateInvalid:"Choisissez une date future valide.",devicePairingPending:"L’association QR et la révocation à distance ne sont pas encore activées. Cette page affiche uniquement les appareils enregistrés.",deviceRevoked:"Révoqué",deviceLastSeen:"Dernière activité",noLinkedDevices:"Aucun appareil associé."},
es:{newBroadcast:"Nueva lista de difusión",openBroadcast:"Abrir y enviar mensaje",manageBroadcast:"Administrar lista",noBroadcasts:"Aún no hay listas de difusión.",broadcastName:"Nombre de la lista",broadcastRecipients:"Introduce usuarios separados por espacios o comas",broadcastMissing:"No se encontraron estos usuarios",broadcastCreated:"Lista creada. Miembros",broadcastMessage:"Escribe el mensaje",confirmBroadcast:"¿Enviar este mensaje a todos los miembros?",broadcastSent:"Mensaje enviado a",broadcastManagePrompt:"Elige: 1 añadir, 2 quitar, 3 eliminar lista",broadcastRemovePrompt:"Número del miembro que quieres quitar",confirmDeleteBroadcast:"¿Seguro que quieres eliminar esta lista?",mediaMessage:"Mensaje multimedia",removeStar:"Quitar destacado",noStarred:"No hay mensajes destacados.",createEvent:"Crear evento",noEventChats:"No hay conversaciones disponibles.",eventGoing:"Asistiré",eventGoingSaved:"Respuesta guardada",openChat:"Abrir chat",noEvents:"Aún no hay eventos.",eventTitle:"Título del evento",eventDate:"Fecha y hora",eventLocation:"Lugar (opcional)",eventDescription:"Descripción (opcional)",eventChat:"Conversación",saveEvent:"Guardar evento",eventDateInvalid:"Elige una fecha futura válida.",devicePairingPending:"El emparejamiento QR y la revocación remota aún no están disponibles. Aquí solo se muestran dispositivos registrados.",deviceRevoked:"Revocado",deviceLastSeen:"Última conexión",noLinkedDevices:"No hay dispositivos vinculados."},
pt:{newBroadcast:"Nova lista de transmissão",openBroadcast:"Abrir e enviar mensagem",manageBroadcast:"Gerenciar lista",noBroadcasts:"Ainda não há listas de transmissão.",broadcastName:"Nome da lista",broadcastRecipients:"Digite usuários separados por espaços ou vírgulas",broadcastMissing:"Estes usuários não foram encontrados",broadcastCreated:"Lista criada. Membros",broadcastMessage:"Escreva a mensagem",confirmBroadcast:"Enviar esta mensagem a todos da lista?",broadcastSent:"Mensagem enviada para",broadcastManagePrompt:"Escolha: 1 adicionar, 2 remover, 3 excluir lista",broadcastRemovePrompt:"Número do membro para remover",confirmDeleteBroadcast:"Tem certeza de que deseja excluir esta lista?",mediaMessage:"Mensagem de mídia",removeStar:"Remover estrela",noStarred:"Nenhuma mensagem favorita.",createEvent:"Criar evento",noEventChats:"Não há conversas disponíveis.",eventGoing:"Vou participar",eventGoingSaved:"Resposta salva",openChat:"Abrir conversa",noEvents:"Ainda não há eventos.",eventTitle:"Título do evento",eventDate:"Data e hora",eventLocation:"Local (opcional)",eventDescription:"Descrição (opcional)",eventChat:"Conversa",saveEvent:"Salvar evento",eventDateInvalid:"Escolha uma data futura válida.",devicePairingPending:"O pareamento QR e a revogação remota ainda não estão disponíveis. Esta página mostra apenas dispositivos registrados.",deviceRevoked:"Revogado",deviceLastSeen:"Última atividade",noLinkedDevices:"Nenhum dispositivo conectado."},
hi:{newBroadcast:"नई ब्रॉडकास्ट सूची",openBroadcast:"खोलें और संदेश भेजें",manageBroadcast:"सूची प्रबंधित करें",noBroadcasts:"अभी कोई ब्रॉडकास्ट सूची नहीं है।",broadcastName:"सूची का नाम",broadcastRecipients:"उपयोगकर्ता नाम स्पेस या कॉमा से अलग करके लिखें",broadcastMissing:"ये उपयोगकर्ता नहीं मिले",broadcastCreated:"सूची बनाई गई। सदस्य",broadcastMessage:"ब्रॉडकास्ट संदेश लिखें",confirmBroadcast:"क्या यह संदेश सूची के सभी सदस्यों को भेजें?",broadcastSent:"संदेश भेजा गया",broadcastManagePrompt:"चुनें: 1 सदस्य जोड़ें, 2 हटाएँ, 3 सूची मिटाएँ",broadcastRemovePrompt:"हटाने वाले सदस्य का नंबर",confirmDeleteBroadcast:"क्या आप यह सूची मिटाना चाहते हैं?",mediaMessage:"मीडिया संदेश",removeStar:"स्टार हटाएँ",noStarred:"कोई स्टार संदेश नहीं है।",createEvent:"कार्यक्रम बनाएँ",noEventChats:"चुनने के लिए कोई चैट नहीं है।",eventGoing:"आऊँगा/आऊँगी",eventGoingSaved:"जवाब सहेजा गया",openChat:"चैट खोलें",noEvents:"अभी कोई कार्यक्रम नहीं है।",eventTitle:"कार्यक्रम का नाम",eventDate:"तारीख और समय",eventLocation:"स्थान (वैकल्पिक)",eventDescription:"विवरण (वैकल्पिक)",eventChat:"चैट",saveEvent:"कार्यक्रम सहेजें",eventDateInvalid:"सही भविष्य की तारीख और समय चुनें।",devicePairingPending:"QR पेयरिंग और दूरस्थ सत्र हटाना अभी उपलब्ध नहीं है। यहाँ केवल पंजीकृत डिवाइस दिखते हैं।",deviceRevoked:"हटाया गया",deviceLastSeen:"अंतिम बार देखा",noLinkedDevices:"कोई लिंक किया गया डिवाइस नहीं है।"},
zh:{newBroadcast:"新建广播列表",openBroadcast:"打开并发送消息",manageBroadcast:"管理列表",noBroadcasts:"暂无广播列表。",broadcastName:"列表名称",broadcastRecipients:"输入用户名，以空格或逗号分隔",broadcastMissing:"未找到这些用户名",broadcastCreated:"列表已创建。成员",broadcastMessage:"输入广播消息",confirmBroadcast:"向列表中的所有成员发送此消息？",broadcastSent:"消息已发送给",broadcastManagePrompt:"选择：1 添加成员，2 移除成员，3 删除列表",broadcastRemovePrompt:"输入要移除成员的编号",confirmDeleteBroadcast:"确定删除此列表吗？",mediaMessage:"媒体消息",removeStar:"取消星标",noStarred:"暂无星标消息。",createEvent:"创建活动",noEventChats:"没有可选择的聊天。",eventGoing:"参加",eventGoingSaved:"回复已保存",openChat:"打开聊天",noEvents:"暂无活动。",eventTitle:"活动标题",eventDate:"日期和时间",eventLocation:"地点（可选）",eventDescription:"说明（可选）",eventChat:"聊天",saveEvent:"保存活动",eventDateInvalid:"请选择有效的未来日期和时间。",devicePairingPending:"二维码配对和远程撤销尚未启用。此处仅显示已注册设备。",deviceRevoked:"已撤销",deviceLastSeen:"上次在线",noLinkedDevices:"没有已关联的设备。"},
ur:{newBroadcast:"نئی براڈکاسٹ فہرست",openBroadcast:"کھولیں اور پیغام بھیجیں",manageBroadcast:"فہرست کا انتظام",noBroadcasts:"ابھی کوئی براڈکاسٹ فہرست نہیں۔",broadcastName:"فہرست کا نام",broadcastRecipients:"صارف نام خالی جگہ یا کوما سے الگ کرکے لکھیں",broadcastMissing:"یہ صارف نام نہیں ملے",broadcastCreated:"فہرست بن گئی۔ اراکین",broadcastMessage:"براڈکاسٹ پیغام لکھیں",confirmBroadcast:"کیا یہ پیغام فہرست کے تمام اراکین کو بھیجنا ہے؟",broadcastSent:"پیغام بھیجا گیا",broadcastManagePrompt:"منتخب کریں: 1 اراکین شامل کریں، 2 رکن ہٹائیں، 3 فہرست حذف کریں",broadcastRemovePrompt:"ہٹانے والے رکن کا نمبر",confirmDeleteBroadcast:"کیا آپ یہ فہرست حذف کرنا چاہتے ہیں؟",mediaMessage:"میڈیا پیغام",removeStar:"ستارہ ہٹائیں",noStarred:"کوئی ستارہ شدہ پیغام نہیں۔",createEvent:"تقریب بنائیں",noEventChats:"منتخب کرنے کے لیے کوئی چیٹ نہیں۔",eventGoing:"میں آؤں گا",eventGoingSaved:"جواب محفوظ ہوگیا",openChat:"چیٹ کھولیں",noEvents:"ابھی کوئی تقریب نہیں۔",eventTitle:"تقریب کا عنوان",eventDate:"تاریخ اور وقت",eventLocation:"مقام (اختیاری)",eventDescription:"تفصیل (اختیاری)",eventChat:"گفتگو",saveEvent:"تقریب محفوظ کریں",eventDateInvalid:"درست مستقبل کی تاریخ اور وقت منتخب کریں۔",devicePairingPending:"QR pairing اور remote session ختم کرنا ابھی دستیاب نہیں۔ یہاں صرف رجسٹرڈ آلات دکھائے جاتے ہیں۔",deviceRevoked:"منسوخ",deviceLastSeen:"آخری بار دیکھا گیا",noLinkedDevices:"کوئی منسلک آلہ نہیں۔"}
};

function homeText(key){const lang=window.SmartChatLanguage?.translationLanguage||window.SmartChatLanguage?.language||document.documentElement.lang||"en";return homeMenuTranslations[lang]?.[key]||homeOverflowTranslations[lang]?.[key]||homeExtraTranslations[lang]?.[key]||homeTranslations[lang]?.[key]||homeMenuTranslations.en[key]||homeOverflowTranslations.en?.[key]||homeExtraTranslations.en[key]||homeTranslations.en[key]||key;}
function applyHomeLanguage(){
 const welcome=$("#welcome-user");if(welcome){welcome.textContent=welcome.dataset.displayName?homeText("greeting")+", "+welcome.dataset.displayName:homeText("welcome");}
 const search=$("#search");if(search){search.placeholder=homeText("search");search.setAttribute("aria-label",homeText("search"));}
 document.querySelectorAll(".home-filter .filter-chip[data-filter]").forEach(b=>{const key=({all:"all",unread:"unread",favorites:"favorites",groups:"groups",personal:"personal",archived:"archived",communities:"communities",muted:"muted"})[b.dataset.filter];if(key)b.textContent=homeText(key);});
 document.querySelectorAll(".bottom-nav .nav-item").forEach(a=>{const key=({messages:"messages",status:"status",communities:"community",calls:"calls",settings:"settings"})[a.dataset.tab];const label=a.querySelector("small");if(key&&label){label.textContent=homeText(key);a.setAttribute("aria-label",homeText(key));}});
 document.querySelectorAll("[data-i18n]").forEach(node=>{const key=node.dataset.i18n;if(key)node.textContent=homeText(key);});
 const fab=$("#new-chat");if(fab){fab.title=homeText("newChat");fab.setAttribute("aria-label",homeText("newChat"));}
 const more=$("#home-more-button");if(more){more.title=homeText("more");more.setAttribute("aria-label",homeText("more"));} const camera=$(".home-camera-button");if(camera){camera.title=homeText("camera");camera.setAttribute("aria-label",homeText("camera"));} const nav=document.querySelector(".bottom-nav");if(nav)nav.setAttribute("aria-label",homeText("navigation")); const filterHost=document.querySelector(".home-filter");if(filterHost)filterHost.setAttribute("aria-label",homeText("filters"));
 const peopleSearch=$("#people-search");if(peopleSearch){peopleSearch.placeholder=homeText("search");peopleSearch.setAttribute("aria-label",homeText("search"));} document.querySelectorAll("[data-i18n-aria]").forEach(node=>{const key=node.dataset.i18nAria;if(key)node.setAttribute("aria-label",homeText(key));});
 const filterSearch=$("#filter-chat-search");if(filterSearch)filterSearch.placeholder=homeText("searchChat");
 const filterTitle=$("#filter-modal-title");if(filterTitle)filterTitle.textContent=homeText("filterTitle");
 const filterCopy=$("#filter-modal header p");if(filterCopy)filterCopy.textContent=homeText("filterCopy");
 const nameLabel=document.querySelector('label[for="custom-filter-name"]');if(nameLabel)nameLabel.textContent=homeText("filterName");
 const nameInput=$("#custom-filter-name");if(nameInput)nameInput.placeholder=homeText("filterNamePlaceholder");
 const chatLabel=document.querySelector('label[for="filter-chat-search"]');if(chatLabel)chatLabel.textContent=homeText("chooseChats");
 const saveFilter=$("#save-custom-filter");if(saveFilter)saveFilter.textContent=homeText("createFilter");
 const peopleTitle=$("#people-title");if(peopleTitle)peopleTitle.textContent=homeText("newChatTitle");
 const peopleCopy=$("#people-modal header p");if(peopleCopy)peopleCopy.textContent=homeText("choosePerson");
}
applyHomeLanguage();
window.addEventListener("languagechange",applyHomeLanguage);window.addEventListener("smartchatlanguagechange",applyHomeLanguage);
let conversations=[],filter="all",searchTerm="",searchTimer=null,hasInboxCache=false,inboxHasLoaded=false,customFilters=[],activeCustomFilter=null,selectedFilterChats=new Set();
function loadCustomFilters(){try{return JSON.parse(localStorage.getItem("smartchat-custom-filters-"+me)||"[]");}catch{return[];}}
function saveCustomFilters(){localStorage.setItem("smartchat-custom-filters-"+me,JSON.stringify(customFilters));}

// Keep cached conversations visible if a background refresh encounters an error.
function showHomeStartupError(error){
  console.error("Smart Chat inbox error:",error);
  if(hasInboxCache) return;
  const host=$("#home-content");
  if(!host) return;
  const wrap=document.createElement("div");
  wrap.className="empty-chat";
  const heading=document.createElement("h2");
  heading.textContent=homeText("welcomeError");
  const detail=document.createElement("p");
  detail.textContent=String(error?.message||error||"Hitilafu isiyojulikana");
  const retry=document.createElement("button");
  retry.className="primary-button";
  retry.type="button";
  retry.textContent=homeText("retry");
  retry.addEventListener("click",()=>location.reload());
  wrap.append(heading,detail,retry);
  host.replaceChildren(wrap);
}
window.addEventListener("unhandledrejection",event=>showHomeStartupError(event.reason));
window.addEventListener("error",event=>showHomeStartupError(event.error||event.message));
const {data:{session}}=await sb.auth.getSession();if(!session){location.replace("./index.html");throw new Error("No session");}const me=session.user.id;customFilters=loadCustomFilters();
document.querySelectorAll(".nav-item").forEach(a=>a.classList.toggle("active",a.dataset.tab===document.body.dataset.tab));

async function refreshWelcomeProfile(){
  try{
    const {data:profile,error}=await sb.from("public_profiles").select("display_name,avatar_url,avatar_path").eq("id",me).maybeSingle();
    if(error) throw error;
    if(profile?.avatar_path){
      const {data:avatarData}=await sb.storage.from("chat-media").createSignedUrl(profile.avatar_path,3600);
      if(avatarData) profile.avatar_url=avatarData.signedUrl;
    }
    $("#welcome-user").dataset.displayName=profile?.display_name||"";$("#welcome-user").textContent=profile?.display_name?(homeText("greeting")+", "+profile.display_name):homeText("welcome");$("#welcome-user").dataset.personalized=profile?.display_name?"true":"";
  }catch(error){console.warn("Welcome profile refresh failed:",error);}
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function initials(s){return esc((s||"?").trim().slice(0,1).toUpperCase());}
function time(v){if(!v)return "";const d=new Date(v),now=new Date();return d.toDateString()===now.toDateString()?d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):d.toLocaleDateString([],{day:"numeric",month:"short"});}
function avatar(p){return p?.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="">':initials(p?.display_name||p?.username);}
const inboxCacheKey="smartchat-inbox-v2-"+me;
function persistInboxCache(){
  try{
    const snapshot=conversations.map(c=>{
      const copy={...c,person:c.person?{...c.person}:null,last:c.last?{...c.last}:null};
      if(copy.person?.avatar_path) delete copy.person.avatar_url;
      return copy;
    });
    localStorage.setItem(inboxCacheKey,JSON.stringify({savedAt:Date.now(),conversations:snapshot}));
  }catch(error){console.warn("Could not save inbox cache:",error);}
}
try{
  const cached=JSON.parse(localStorage.getItem(inboxCacheKey)||"null");
  if(Array.isArray(cached?.conversations)){
    conversations=cached.conversations;
    hasInboxCache=true;
    render();
  }
}catch(error){console.warn("Could not restore inbox cache:",error);}
refreshWelcomeProfile();

async function countUnreadForConversation(conversationId,joinedAt){
  const since=joinedAt||"1970-01-01T00:00:00.000Z";
  const [incoming,read]=await Promise.all([
    sb.from("messages").select("id",{count:"exact",head:true}).eq("conversation_id",conversationId).neq("sender_id",me).is("deleted_at",null).gte("created_at",since),
    sb.from("message_receipts").select("message_id,messages!inner(conversation_id,sender_id,created_at,deleted_at)",{count:"exact",head:true}).eq("user_id",me).not("read_at","is",null).eq("messages.conversation_id",conversationId).neq("messages.sender_id",me).gte("messages.created_at",since).is("messages.deleted_at",null)
  ]);
  if(incoming.error)throw incoming.error;
  if(read.error)throw read.error;
  return Math.max(0,(incoming.count||0)-(read.count||0));
}
async function loadChats(){
  const {data:members,error}=await sb.from("conversation_members").select("conversation_id,archived_at,muted_until,joined_at").eq("user_id",me);
  if(error)throw error;
  const archivedIds=new Set((members||[]).filter(x=>x.archived_at).map(x=>x.conversation_id));
  const ids=[...new Set((members||[]).map(x=>x.conversation_id))];
  if(!ids.length){conversations=[];inboxHasLoaded=true;hasInboxCache=true;persistInboxCache();render();return;}
  const {data:rows,error:e}=await sb.from("conversations").select("id,type,title,photo_url,last_message_at").in("id",ids).order("last_message_at",{ascending:false,nullsFirst:false});
  if(e)throw e;
  const {data:roster,error:re}=await sb.from("conversation_members").select("conversation_id,user_id").in("conversation_id",ids);
  if(re)throw re;
  const otherIds=[...new Set((roster||[]).filter(x=>x.user_id!==me).map(x=>x.user_id))];
  const people={};
  if(otherIds.length){
    const {data:p,error:pe}=await sb.from("public_profiles").select("id,username,display_name,avatar_url,avatar_path,is_online,last_seen_at").in("id",otherIds);
    if(pe)throw pe;
    for(const x of(p||[])){if(x.avatar_path){const{data:avatar}=await sb.storage.from("chat-media").createSignedUrl(x.avatar_path,3600);if(avatar)x.avatar_url=avatar.signedUrl;}people[x.id]=x;}
  }
  const {data:msgs,error:meErr}=await sb.from("messages").select("id,conversation_id,sender_id,body,message_type,created_at").in("conversation_id",ids).is("deleted_at",null).order("created_at",{ascending:false}).limit(200);
  if(meErr)throw meErr;
  const last={};(msgs||[]).forEach(m=>{if(!last[m.conversation_id])last[m.conversation_id]=m;});
  const unread={};
  for(let i=0;i<(members||[]).length;i+=6){
    const batch=members.slice(i,i+6);
    const counts=await Promise.all(batch.map(async membership=>[membership.conversation_id,await countUnreadForConversation(membership.conversation_id,membership.joined_at)]));
    counts.forEach(([id,count])=>{unread[id]=count;});
  }
  conversations=(rows||[]).map(c=>{
    const other=(roster||[]).filter(x=>x.conversation_id===c.id&&x.user_id!==me).map(x=>people[x.user_id]).find(Boolean);
    const membership=(members||[]).find(x=>x.conversation_id===c.id);
    const mutedUntil=membership?.muted_until?new Date(membership.muted_until):null;
    return {...c,person:other,last:last[c.id]||null,unreadCount:unread[c.id]||0,isArchived:archivedIds.has(c.id),isMuted:!!mutedUntil&&mutedUntil.getTime()>Date.now()};
  });
  inboxHasLoaded=true;hasInboxCache=true;persistInboxCache();renderCustomFilterChips();render();
}
function render(){const pinned=new Set(JSON.parse(localStorage.getItem("smartchat-pinned-"+me)||"[]"));let items=conversations.filter(c=>{const name=(c.type==="group"?c.title:c.person?.display_name)||c.person?.username||"Mazungumzo";const match=(name+" "+(c.last?.body||"")).toLowerCase().includes(searchTerm);if(!match)return false;if(filter==="unread"&&!c.unreadCount)return false;if(filter==="favorites"&&!pinned.has(c.id))return false;if(filter==="groups"&&c.type!=="group")return false;if(filter==="personal"&&c.type!=="direct")return false;if(filter==="archived"&&!c.isArchived)return false;if(filter==="communities"&&c.type!=="community")return false;if(filter==="muted"&&!c.isMuted)return false;if(activeCustomFilter&&!activeCustomFilter.conversationIds.includes(c.id))return false;if(filter!=="archived"&&c.isArchived&&!activeCustomFilter)return false;return true;});if(!items.length){$("#home-content").innerHTML='<div class="empty-chat"><div class="empty-chat-icon">✉</div><h2>'+ (searchTerm?homeText("noResults"):homeText("emptyTitle")) +'</h2><p>'+ (searchTerm?homeText("tryAgain"):(!inboxHasLoaded?homeText("startHint"):homeText("startFirst"))) +'</p><button class="primary-button" id="empty-new">'+homeText("startChat")+' <b>→</b></button></div>';$("#empty-new").addEventListener("click",openPeople);return;}$("#home-content").innerHTML=items.map(c=>{const p=c.person,name=c.type==="group"?(c.title||"Kikundi"):(p?.display_name||p?.username||"Mtumiaji wa SmartChat");const preview=c.last?(c.last.message_type==="text"?c.last.body||"Ujumbe":({image:"📷 Picha",video:"🎥 Video",audio:"🎤 Sauti",file:"📎 Faili"}[c.last.message_type]||"Ujumbe")):homeText("startHint");return'<button class="chat-row" data-id="'+c.id+'"><span class="chat-avatar">'+(c.type==="group"?"♧":avatar(p))+(p?.is_online?'<i class="home-online-indicator" aria-label="Online"></i>':'')+'</span><span class="chat-info"><strong>'+esc(name)+'</strong><small>'+esc(preview)+'</small></span><span class="chat-time">'+(c.unreadCount?'<i class="chat-unread-badge">'+c.unreadCount+'</i>':'')+time(c.last?.created_at||c.last_message_at)+'</span></button>';}).join("");document.querySelectorAll(".chat-row").forEach(b=>b.addEventListener("click",()=>location.href="./chat.html?id="+encodeURIComponent(b.dataset.id)));}

function openPeople(){$("#people-modal").classList.remove("hidden");$("#people-search").value="";$("#people-results").innerHTML='<p class="search-prompt">'+homeText("peoplePrompt")+"</p>";setTimeout(()=>$("#people-search").focus(),80);}
function normalizeContactPhone(value){
  const raw=String(value||"").trim();let digits=raw.replace(/\D/g,"");if(!digits)return null;
  let normalized="";
  if(raw.startsWith("+"))normalized="+"+digits;
  else if(digits.startsWith("00"))normalized="+"+digits.slice(2);
  else if(digits.startsWith("255"))normalized="+"+digits;
  else if(digits.startsWith("0")&&digits.length===10)normalized="+255"+digits.slice(1);
  else if(digits.length===9&&/^[67]/.test(digits))normalized="+255"+digits;
  else return null;
  return /^\+[1-9]\d{7,14}$/.test(normalized)?normalized:null;
}
function inviteContact(name){
  const url=new URL("./index.html",location.href).href;
  const text=homeText("inviteText");
  if(navigator.share){navigator.share({title:"Smart Chat",text,url}).catch(()=>{});}
  else if(navigator.clipboard?.writeText){navigator.clipboard.writeText(url).then(()=>alert(homeText("linkCopied")),()=>alert(url));}
  else alert("Shiriki kiungo hiki na "+(name||"rafiki yako")+": "+url);
}
async function pickPhoneContacts(){
  const button=$("#phone-contacts"),results=$("#people-results");
  if(!("contacts" in navigator)||typeof navigator.contacts?.select!=="function"){
    results.innerHTML='<p class="search-prompt">Contact Picker haipatikani kwenye browser hii. Fungua Smart Chat kupitia Chrome ya Android, au tafuta mtu kwa jina/@username.</p>';return;
  }
  button.disabled=true;button.classList.add("loading");
  results.innerHTML='<p class="search-prompt">Chagua contacts kwenye simu yako…</p>';
  try{
    const picked=await navigator.contacts.select(["name","tel"],{multiple:true});
    if(!picked?.length){results.innerHTML='<p class="search-prompt">Hujachagua contact yoyote.</p>';return;}
    const contacts=[],seen=new Set();
    for(const item of picked){
      const name=(Array.isArray(item.name)?item.name[0]:item.name)||homeText("contact");
      for(const raw of (item.tel||[])){
        const phone=normalizeContactPhone(raw);if(!phone||seen.has(phone))continue;
        seen.add(phone);contacts.push({name,phone});
      }
    }
    if(!contacts.length){results.innerHTML='<p class="search-prompt">Hakuna namba zinazotambulika. Tumia namba za kimataifa au namba za Tanzania.</p>';return;}
    results.innerHTML='<p class="search-prompt">Inalinganisha contacts kwa usalama…</p>';
    const {data,error}=await sb.functions.invoke("match-contacts",{body:{phoneNumbers:contacts.map(x=>x.phone)}});
    if(error)throw error;
    const matches=new Map((data?.matches||[]).map(x=>[x.matched_phone,x]));
    const rows=contacts.map((contact,index)=>({contact,index,person:matches.get(contact.phone)||null}));
    for(const row of rows){if(row.person?.avatar_path){const{data:avatarData}=await sb.storage.from("chat-media").createSignedUrl(row.person.avatar_path,3600);if(avatarData)row.person.avatar_url=avatarData.signedUrl;}}
    results.innerHTML=rows.map(({contact,index,person})=>person
      ? '<button class="person-result" data-user="'+esc(person.id)+'"><span class="chat-avatar">'+avatar(person)+'</span><span class="chat-info"><strong>'+esc(person.display_name||contact.name)+'</strong><small>@'+esc(person.username||"Smart Chat")+'</small></span><span class="online-dot '+(person.is_online?"online":"")+'"></span></button>'
      : '<div class="phone-contact-row"><span class="chat-avatar">'+initials(contact.name)+'</span><span class="chat-info"><strong>'+esc(contact.name)+'</strong><small>Bado hajajiunga Smart Chat</small></span><button class="contact-invite" data-invite="'+index+'">Alika</button></div>'
    ).join("");
    results.querySelectorAll("[data-user]").forEach(el=>el.addEventListener("click",()=>createDirect(el.dataset.user)));
    results.querySelectorAll("[data-invite]").forEach(el=>el.addEventListener("click",()=>inviteContact(rows[Number(el.dataset.invite)]?.contact.name)));
  }catch(error){
    const message=String(error?.message||error);
    results.innerHTML='<p class="inline-error">Imeshindikana kusoma contacts: '+esc(message)+'</p>';
  }finally{button.disabled=false;button.classList.remove("loading");}
}
$("#phone-contacts").addEventListener("click",pickPhoneContacts);
$("#close-people").addEventListener("click",()=>$("#people-modal").classList.add("hidden"));$("#people-modal").addEventListener("click",e=>{if(e.target.id==="people-modal")$("#people-modal").classList.add("hidden");});
async function findPeople(q){if(q.length<2){$("#people-results").innerHTML='<p class="search-prompt">Andika angalau herufi 2.</p>';return;}$("#people-results").innerHTML='<p class="search-prompt">Inatafuta…</p>';const term=q.replace(/[,%]/g," ").trim();const {data,error}=await sb.from("public_profiles").select("id,username,display_name,avatar_url,avatar_path,about,is_online").neq("id",me).or("display_name.ilike.%"+term+"%,username.ilike.%"+term+"%").limit(25);if(error){$("#people-results").innerHTML='<p class="search-prompt">Imeshindikana kutafuta: '+esc(error.message)+'</p>';return;}if(!data?.length){$("#people-results").innerHTML='<p class="search-prompt">Hakuna mtu aliyepatikana.</p>';return;}for(const person of data){if(person.avatar_path){const{data:avatar}=await sb.storage.from("chat-media").createSignedUrl(person.avatar_path,3600);if(avatar)person.avatar_url=avatar.signedUrl;}}$("#people-results").innerHTML=data.map(p=>'<button class="person-result" data-user="'+p.id+'"><span class="chat-avatar">'+avatar(p)+'</span><span class="chat-info"><strong>'+esc(p.display_name||"Mtumiaji wa Smart Chat")+'</strong><small>@'+esc(p.username||"jina la mtumiaji halijawekwa")+'</small></span><span class="online-dot '+(p.is_online?"online":"")+'"></span></button>').join("");document.querySelectorAll(".person-result").forEach(b=>b.addEventListener("click",()=>createDirect(b.dataset.user)));}
$("#people-search").addEventListener("input",e=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>findPeople(e.target.value.trim()),300);});
async function createDirect(other){const results=document.querySelectorAll(".person-result");results.forEach(b=>b.disabled=true);try{const {data:mine,error}=await sb.from("conversation_members").select("conversation_id").eq("user_id",me);if(error)throw error;const ids=(mine||[]).map(x=>x.conversation_id);if(ids.length){const {data:theirs,error:e}=await sb.from("conversation_members").select("conversation_id").eq("user_id",other).in("conversation_id",ids);if(e)throw e;const common=(theirs||[]).map(x=>x.conversation_id);if(common.length){const {data:existing,error:ce}=await sb.from("conversations").select("id,type").in("id",common).eq("type","direct").limit(1).maybeSingle();if(ce)throw ce;if(existing){location.href="./chat.html?id="+existing.id;return;}}}const {data:cId,error:rpcError}=await sb.rpc("create_direct_conversation",{p_other_user:other});
if(rpcError)throw new Error("Imeshindikana kuunda mazungumzo: "+rpcError.message);
if(!cId)throw new Error("Database haikurudisha kitambulisho cha mazungumzo.");
location.href="./chat.html?id="+cId;}catch(e){$("#people-results").insertAdjacentHTML("afterbegin",'<p class="inline-error">'+esc(e.message)+'</p>');results.forEach(b=>b.disabled=false);}}
$("#search").addEventListener("input",e=>{searchTerm=e.target.value.toLowerCase().trim();render();});
function renderCustomFilterChips(){document.querySelectorAll(".custom-filter-chip").forEach(x=>x.remove());const host=document.querySelector(".home-filter");customFilters.forEach(item=>{const b=document.createElement("button");b.type="button";b.className="filter-chip custom-filter-chip";b.dataset.customFilter=item.id;b.textContent=item.name;b.addEventListener("click",()=>selectFilterChip(b));host?.appendChild(b);});}
function selectFilterChip(button){document.querySelectorAll(".filter-chip").forEach(x=>x.classList.toggle("active",x===button));activeCustomFilter=button.dataset.customFilter?customFilters.find(x=>x.id===button.dataset.customFilter)||null:null;filter=button.dataset.filter||"custom";render();}
document.querySelectorAll(".filter-chip").forEach(b=>b.addEventListener("click",()=>selectFilterChip(b)));
function openFilterModal(){selectedFilterChats=new Set();$("#custom-filter-name").value="";$("#filter-chat-search").value="";renderFilterChatList();$("#filter-modal").classList.remove("hidden");setTimeout(()=>$("#custom-filter-name").focus(),80);}
function renderFilterChatList(){const q=$("#filter-chat-search").value.trim().toLowerCase();const rows=conversations.filter(c=>{const n=c.type==="group"?(c.title||homeText("group")):(c.person?.display_name||c.person?.username||homeText("personalChat"));return(n+" "+(c.person?.username||"")).toLowerCase().includes(q);});$("#filter-chat-list").innerHTML=rows.map(c=>{const n=c.type==="group"?(c.title||homeText("group")):(c.person?.display_name||c.person?.username||homeText("personalChat"));return '<label class="filter-chat-option"><input type="checkbox" data-filter-chat="'+esc(c.id)+'" '+(selectedFilterChats.has(c.id)?"checked":"")+'><span class="chat-avatar">'+(c.type==="group"?"♧":avatar(c.person))+'</span><span>'+esc(n)+'<small>'+(c.type==="group"?homeText("group"):homeText("personalChat"))+'</small></span></label>';}).join("")||'<p class="search-prompt">Hakuna chat iliyopatikana.</p>';$("#filter-selection-count").textContent=selectedFilterChats.size+" "+homeText("selectedChats");$("#save-custom-filter").disabled=!$("#custom-filter-name").value.trim()||selectedFilterChats.size===0;$("#filter-chat-list").querySelectorAll("[data-filter-chat]").forEach(input=>input.addEventListener("change",()=>{if(input.checked)selectedFilterChats.add(input.dataset.filterChat);else selectedFilterChats.delete(input.dataset.filterChat);$("#filter-selection-count").textContent=selectedFilterChats.size+" "+homeText("selectedChats");$("#save-custom-filter").disabled=!$("#custom-filter-name").value.trim()||selectedFilterChats.size===0;}));}
$("#new-chat").addEventListener("click",()=>$("#home-action-menu").classList.toggle("hidden"));
$("#home-more-button").addEventListener("click",e=>{e.preventDefault();e.stopPropagation();const menu=$("#home-more-menu");const shouldOpen=menu.classList.contains("hidden");$("#home-action-menu").classList.add("hidden");menu.classList.toggle("hidden",!shouldOpen);$("#home-more-button").setAttribute("aria-expanded",String(shouldOpen));});
function showMoreNotice(message){let toast=$("#home-more-toast");if(!toast){toast=document.createElement("div");toast.id="home-more-toast";toast.setAttribute("role","status");toast.style.cssText="position:fixed;left:50%;bottom:calc(88px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:120;background:#17251e;color:#fff;padding:12px 16px;border-radius:12px;max-width:88vw;font-size:14px;box-shadow:0 8px 24px #0003;text-align:center";document.body.appendChild(toast);}toast.textContent=message;toast.hidden=false;clearTimeout(window.__homeMoreToastTimer);window.__homeMoreToastTimer=setTimeout(()=>{toast.hidden=true;},2800);}
async function markAllChatsRead(){
 const {data:members,error:memberError}=await sb.from("conversation_members").select("conversation_id").eq("user_id",me);
 if(memberError)throw memberError;
 const ids=[...new Set((members||[]).map(x=>x.conversation_id))];if(!ids.length){showMoreNotice(homeText("noNewMessages"));return;}
 const messages=[];for(let offset=0;;offset+=1000){const {data:page,error:messageError}=await sb.from("messages").select("id").in("conversation_id",ids).neq("sender_id",me).is("deleted_at",null).order("created_at",{ascending:false}).range(offset,offset+999);if(messageError)throw messageError;messages.push(...(page||[]));if(!page||page.length<1000)break;}
 const messageIds=messages.map(x=>x.id);if(!messageIds.length){showMoreNotice(homeText("noNewMessages"));return;}
 const {data:receipts,error:receiptError}=await sb.from("message_receipts").select("message_id,read_at").eq("user_id",me).in("message_id",messageIds);
 if(receiptError)throw receiptError;
 const readSet=new Set((receipts||[]).filter(x=>x.read_at).map(x=>x.message_id));
 const unreadIds=messageIds.filter(id=>!readSet.has(id));if(!unreadIds.length){showMoreNotice(homeText("allRead"));return;}
 const existing=new Set((receipts||[]).map(x=>x.message_id)),existingUnread=unreadIds.filter(id=>existing.has(id)),missing=unreadIds.filter(id=>!existing.has(id)),now=new Date().toISOString();
 if(existingUnread.length){const {error}=await sb.from("message_receipts").update({delivered_at:now,read_at:now}).eq("user_id",me).in("message_id",existingUnread);if(error)throw error;}
 for(let i=0;i<missing.length;i+=200){const rows=missing.slice(i,i+200).map(message_id=>({message_id,user_id:me,delivered_at:now,read_at:now}));const {error}=await sb.from("message_receipts").insert(rows);if(error)throw error;}
 await refreshInbox();showMoreNotice(homeText("allMarkedRead"));
}
function openMoreDialog(title,body){
 let host=$("#home-feature-dialog");if(!host){host=document.createElement("div");host.id="home-feature-dialog";host.className="modal-backdrop home-feature-dialog";host.innerHTML='<section class="filter-modal" role="dialog" aria-modal="true"><header><button type="button" class="modal-back-icon" data-close>×</button><div><h2 data-title></h2><p data-subtitle></p></div></header><div data-body></div></section>';document.body.appendChild(host);host.addEventListener("click",e=>{if(e.target===host||e.target.closest("[data-close]"))host.classList.add("hidden");});}
 host.querySelector("[data-title]").textContent=title;host.querySelector("[data-subtitle]").textContent="Smart Chat";host.querySelector("[data-body]").innerHTML=body;host.classList.remove("hidden");return host;
}
async function showBroadcastLists(){
 const d=openMoreDialog(homeText("moreBroadcast"),'<button class="primary-button" id="bc-new">+ '+esc(homeText("newBroadcast"))+'</button><div id="bc-list" class="filter-chat-list">…</div>');
 const list=d.querySelector("#bc-list");
 const {data:rows,error}=await sb.from("broadcast_lists").select("id,name,created_at").eq("owner_id",me).order("created_at",{ascending:false});
 if(error){list.textContent=error.message;return;}
 list.innerHTML=(rows||[]).map(x=>'<div class="person-result"><button class="chat-info" data-bc="'+esc(x.id)+'"><strong>'+esc(x.name)+'</strong><small>'+esc(homeText("openBroadcast"))+'</small></button><button type="button" data-bc-manage="'+esc(x.id)+'" aria-label="'+esc(homeText("manageBroadcast"))+'">⋯</button></div>').join("")||'<p class="search-prompt">'+esc(homeText("noBroadcasts"))+'</p>';
 d.querySelector("#bc-new").onclick=async()=>{
  const name=prompt(homeText("broadcastName"));if(!name?.trim())return;
  const raw=prompt(homeText("broadcastRecipients"));if(!raw?.trim())return;
  const usernames=[...new Set(raw.split(/[;,\\s]+/).map(x=>x.trim().replace(/^@/,"").toLowerCase()).filter(Boolean))];
  if(!usernames.length)return;
  const {data:profiles,error:pe}=await sb.from("public_profiles").select("id,username").in("username",usernames).neq("id",me);
  if(pe){showMoreNotice(pe.message);return;}
  const found=new Set((profiles||[]).map(x=>String(x.username).toLowerCase()));
  const missing=usernames.filter(x=>!found.has(x));
  if(missing.length){showMoreNotice(homeText("broadcastMissing")+": "+missing.join(", "));return;}
  const {data:created,error:ce}=await sb.from("broadcast_lists").insert({owner_id:me,name:name.trim()}).select("id").single();
  if(ce){showMoreNotice(ce.message);return;}
  const {error:ae}=await sb.from("broadcast_list_members").insert(profiles.map(p=>({list_id:created.id,recipient_id:p.id})));
  if(ae){await sb.from("broadcast_lists").delete().eq("id",created.id).eq("owner_id",me);showMoreNotice(ae.message);return;}
  showMoreNotice(homeText("broadcastCreated")+" ("+profiles.length+")");await showBroadcastLists();
 };
 list.querySelectorAll("[data-bc]").forEach(b=>b.onclick=async()=>{
  const id=b.dataset.bc;const body=prompt(homeText("broadcastMessage"));if(!body?.trim())return;
  if(!confirm(homeText("confirmBroadcast")))return;
  const {data,error}=await sb.rpc("send_smartchat_broadcast",{p_list_id:id,p_body:body.trim()});
  if(error)showMoreNotice(error.message);else showMoreNotice(homeText("broadcastSent")+" "+data);
 });
 list.querySelectorAll("[data-bc-manage]").forEach(b=>b.onclick=async()=>{
  const id=b.dataset.bcManage;
  const choice=prompt(homeText("broadcastManagePrompt"));
  if(choice==="1"){
   const raw=prompt(homeText("broadcastRecipients"));if(!raw?.trim())return;
   const names=[...new Set(raw.split(/[;,\\s]+/).map(x=>x.trim().replace(/^@/,"").toLowerCase()).filter(Boolean))];
   const {data:profiles,error}=await sb.from("public_profiles").select("id,username").in("username",names).neq("id",me);
   if(error){showMoreNotice(error.message);return;}
   const found=new Set((profiles||[]).map(x=>String(x.username).toLowerCase()));
   const missing=names.filter(x=>!found.has(x));if(missing.length){showMoreNotice(homeText("broadcastMissing")+": "+missing.join(", "));return;}
   const {error:ae}=await sb.from("broadcast_list_members").upsert(profiles.map(p=>({list_id:id,recipient_id:p.id})),{onConflict:"list_id,recipient_id",ignoreDuplicates:true});
   if(ae)showMoreNotice(ae.message);else await showBroadcastLists();
  }else if(choice==="2"){
   const {data:members,error}=await sb.from("broadcast_list_members").select("recipient_id,public_profiles(username)").eq("list_id",id);
   if(error){showMoreNotice(error.message);return;}
   const choices=(members||[]).map((m,i)=>(i+1)+". @"+(m.public_profiles?.username||m.recipient_id)).join("\\n");
   const n=Number(prompt(homeText("broadcastRemovePrompt")+"\\n"+choices));
   const member=members?.[n-1];if(!member)return;
   const {error:de}=await sb.from("broadcast_list_members").delete().eq("list_id",id).eq("recipient_id",member.recipient_id);
   if(de)showMoreNotice(de.message);else await showBroadcastLists();
  }else if(choice==="3"){
   if(!confirm(homeText("confirmDeleteBroadcast")))return;
   const {error:de}=await sb.from("broadcast_lists").delete().eq("id",id).eq("owner_id",me);
   if(de)showMoreNotice(de.message);else await showBroadcastLists();
  }
 });
}
async function showStarredMessages(){
 const d=openMoreDialog(homeText("moreStarred"),'<div id="starred-list" class="filter-chat-list">…</div>');const host=d.querySelector("#starred-list");
 const {data,error}=await sb.from("starred_messages").select("message_id,note,created_at,messages(id,body,conversation_id,sender_id,created_at)").eq("user_id",me).order("created_at",{ascending:false}).limit(100);
 if(error){host.textContent=error.message;return;}
 host.innerHTML=(data||[]).filter(x=>x.messages).map(x=>'<div class="person-result"><button class="chat-info" data-open-star="'+esc(x.messages.conversation_id)+'"><strong>'+esc(x.messages.body||homeText("mediaMessage"))+'</strong><small>'+esc(new Date(x.messages.created_at).toLocaleString())+'</small></button><button type="button" data-unstar="'+esc(x.message_id)+'" aria-label="'+esc(homeText("removeStar"))+'">★</button></div>').join("")||'<p class="search-prompt">'+esc(homeText("noStarred"))+'</p>';
 host.querySelectorAll("[data-open-star]").forEach(b=>b.onclick=()=>location.href="./chat.html?id="+encodeURIComponent(b.dataset.openStar));
 host.querySelectorAll("[data-unstar]").forEach(b=>b.onclick=async()=>{const {error}=await sb.from("starred_messages").delete().eq("user_id",me).eq("message_id",b.dataset.unstar);if(error)showMoreNotice(error.message);else b.closest(".person-result").remove();});
}
async function showChatEvents(){
 const T={
  create:"Create event",empty:"No events yet. Create an event in one of your conversations.",
  noChats:"You need a conversation before you can create an event.",upcoming:"Upcoming",past:"Past",
  all:"All events",title:"Event title",start:"Start date and time",end:"End date and time (optional)",
  location:"Location (optional)",description:"Description (optional)",conversation:"Share in conversation",
  save:"Save event",update:"Save changes",cancel:"Cancel",going:"Going",maybe:"Maybe",
  notGoing:"Can't go",attendees:"Attendees",openChat:"Open chat",details:"Event details",
  edit:"Edit event",delete:"Delete event",share:"Share event",calendar:"Add to calendar",
  close:"Close",rsvpSaved:"Your response has been saved.",created:"Event created.",
  updated:"Event updated.",deleted:"Event deleted.",confirmDelete:"Delete this event? This cannot be undone.",
  invalidDate:"Choose a valid future start date and an end time after the start.",
  selectConversation:"Choose a conversation",noAttendees:"No responses yet",
  creator:"Created by you",eventIn:"In",loading:"Loading events…",failed:"Could not load events: ",
  goingCount:"going",maybeCount:"maybe",notGoingCount:"can't go",shareFallback:"Event details copied.",
  event:"Event",date:"Date",time:"Time",place:"Location",descriptionLabel:"Description",
  invite:"Invite people through the conversation"
 };
 const dateText=value=>value?new Date(value).toLocaleString([], {dateStyle:"medium",timeStyle:"short"}):"";
 const localInput=value=>{if(!value)return "";const d=new Date(value);const p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"T"+p(d.getHours())+":"+p(d.getMinutes());};
 const ids=[...new Set(conversations.map(c=>c.id))];
 const names=new Map(conversations.map(c=>[c.id,c.type==="group"?(c.title||homeText("group")):(c.person?.display_name||c.person?.username||"Direct chat")]));
 const root=openMoreDialog(homeText("moreEvents"),'<div class="events-shell"><div class="events-toolbar"><div><p class="events-eyebrow">SMART CHAT</p><h3>Events</h3><p class="events-subtitle">Plan together. Stay in sync.</p></div><button type="button" class="events-create-button" id="event-new"><span>＋</span> Create</button></div><div class="events-tabs" role="tablist"><button type="button" class="active" data-event-filter="upcoming">Upcoming</button><button type="button" data-event-filter="past">Past</button><button type="button" data-event-filter="all">All</button></div><div id="event-list" class="events-list" aria-live="polite"><p class="events-loading">Loading events…</p></div></div>');
 const list=root.querySelector("#event-list");
 let eventRows=[],responseRows=[],filter="upcoming";
 const eventById=id=>eventRows.find(x=>x.id===id);
 const counts=id=>{const rows=responseRows.filter(x=>x.event_id===id);return {going:rows.filter(x=>x.response==="going").length,interested:rows.filter(x=>x.response==="interested").length,not_going:rows.filter(x=>x.response==="not_going").length,mine:rows.find(x=>x.user_id===me)?.response||""};};
 function render(){
  const now=Date.now();
  const visible=eventRows.filter(x=>filter==="all"||(filter==="past"?new Date(x.starts_at).getTime()<now:new Date(x.starts_at).getTime()>=now));
  if(!visible.length){list.innerHTML='<div class="events-empty"><span class="events-empty-icon">✦</span><strong>'+ (filter==="past"?"No past events":T.empty) +'</strong><p>Events you create in chats and groups will appear here.</p></div>';return;}
  list.innerHTML=visible.map(x=>{
   const c=counts(x.id),past=new Date(x.starts_at).getTime()<now;
   const month=new Date(x.starts_at).toLocaleDateString([],{month:"short"}),day=new Date(x.starts_at).toLocaleDateString([],{day:"2-digit"});
   const response=c.mine==="going"?T.going:c.mine==="interested"?T.maybe:c.mine==="not_going"?T.notGoing:"RSVP";
   return '<button type="button" class="event-card" data-event-detail="'+esc(x.id)+'"><span class="event-date-tile"><small>'+esc(month)+'</small><strong>'+esc(day)+'</strong></span><span class="event-card-main"><strong>'+esc(x.title)+'</strong><small>'+esc(dateText(x.starts_at))+'</small><small>'+esc(names.get(x.conversation_id)||"Conversation")+'</small><span class="event-card-meta"><span>'+c.going+' going</span><span>'+c.interested+' maybe</span></span></span><span class="event-card-side"><span class="event-rsvp-pill '+(c.mine||"")+'">'+esc(response)+'</span><span class="event-card-chevron">›</span></span></button>';
  }).join("");
  list.querySelectorAll("[data-event-detail]").forEach(b=>b.onclick=()=>showDetails(b.dataset.eventDetail));
 }
 async function reload(){
  if(!ids.length){eventRows=[];responseRows=[];list.innerHTML='<div class="events-empty"><span class="events-empty-icon">✦</span><strong>'+T.noChats+'</strong></div>';return;}
  list.innerHTML='<p class="events-loading">'+T.loading+'</p>';
  const {data,error}=await sb.from("chat_events").select("id,title,description,location,starts_at,ends_at,conversation_id,created_by,created_at").in("conversation_id",ids).order("starts_at",{ascending:true}).limit(200);
  if(error){list.textContent=T.failed+error.message;return;}
  eventRows=data||[];
  const eventIds=eventRows.map(x=>x.id);
  if(eventIds.length){const {data:responses,error:re}=await sb.from("chat_event_responses").select("event_id,user_id,response").in("event_id",eventIds);if(re){list.textContent=T.failed+re.message;return;}responseRows=responses||[];}else responseRows=[];
  render();
 }
 async function setResponse(eventId,response,button){
  if(button)button.disabled=true;
  const {error}=await sb.from("chat_event_responses").upsert({event_id:eventId,user_id:me,response},{onConflict:"event_id,user_id"});
  if(error){showMoreNotice(error.message);if(button)button.disabled=false;return;}
  await reload();showMoreNotice(T.rsvpSaved);
  if(root.classList.contains("hidden"))return;
  await showDetails(eventId);
 }
 function eventForm(existing){
  const isEdit=!!existing;
  const options=conversations.map(c=>'<option value="'+esc(c.id)+'" '+(existing?.conversation_id===c.id?"selected":"")+'>'+esc(names.get(c.id)||"Conversation")+'</option>').join("");
  const form=openMoreDialog(isEdit?T.edit:T.create,'<form id="event-form" class="event-create-form events-form"><label>'+T.title+'<input id="event-title" maxlength="100" required value="'+esc(existing?.title||"")+'"></label><label>'+T.start+'<input id="event-date" type="datetime-local" required value="'+esc(localInput(existing?.starts_at))+'"></label><label>'+T.end+'<input id="event-end" type="datetime-local" value="'+esc(localInput(existing?.ends_at))+'"></label><label>'+T.location+'<input id="event-location" maxlength="200" value="'+esc(existing?.location||"")+'"></label><label>'+T.description+'<textarea id="event-description" maxlength="1000">'+esc(existing?.description||"")+'</textarea></label><label>'+T.conversation+'<select id="event-conversation" required '+(isEdit?"disabled":"")+'>'+options+'</select></label><button class="primary-button" type="submit">'+(isEdit?T.update:T.save)+'</button><button class="events-secondary-button" type="button" id="event-form-cancel">'+T.cancel+'</button></form>');
  const formEl=form.querySelector("#event-form");
  form.querySelector("#event-form-cancel").onclick=()=>showChatEvents();
  formEl.onsubmit=async e=>{
   e.preventDefault();const startDate=new Date(form.querySelector("#event-date").value),endRaw=form.querySelector("#event-end").value,endDate=endRaw?new Date(endRaw):null;
   if(Number.isNaN(startDate.getTime())||startDate<=new Date()||(endDate&&(Number.isNaN(endDate.getTime())||endDate<=startDate))){showMoreNotice(T.invalidDate);return;}
   const payload={title:form.querySelector("#event-title").value.trim(),starts_at:startDate.toISOString(),ends_at:endDate?endDate.toISOString():null,location:form.querySelector("#event-location").value.trim(),description:form.querySelector("#event-description").value.trim()};
   const button=form.querySelector('[type="submit"]');button.disabled=true;
   const result=isEdit?await sb.from("chat_events").update(payload).eq("id",existing.id):await sb.from("chat_events").insert({...payload,conversation_id:form.querySelector("#event-conversation").value,created_by:me});
   button.disabled=false;
   if(result.error){showMoreNotice(result.error.message);return;}
   showMoreNotice(isEdit?T.updated:T.created);await reload();
   if(isEdit)await showDetails(existing.id);else await showChatEvents();
  };
 }
 async function showDetails(id){
  const x=eventById(id);if(!x)return;
  const c=counts(id),canManage=x.created_by===me;
  const attendees=responseRows.filter(r=>r.event_id===id);
  let attendeeNames=[];
  if(attendees.length){const userIds=[...new Set(attendees.map(a=>a.user_id))];const {data:profiles}=await sb.from("public_profiles").select("id,display_name,username,avatar_url").in("id",userIds);const byId=new Map((profiles||[]).map(p=>[p.id,p]));attendeeNames=attendees.map(a=>({response:a.response,profile:byId.get(a.user_id)}));}
  const body='<div class="event-detail"><button type="button" class="events-back-button" data-event-back>‹ Events</button><div class="event-detail-hero"><span class="event-detail-symbol">✦</span><div><p class="events-eyebrow">SMART CHAT EVENT</p><h3>'+esc(x.title)+'</h3><span>'+esc(names.get(x.conversation_id)||"Conversation")+'</span></div></div><div class="event-detail-facts"><div><span>◷</span><p><small>Starts</small><strong>'+esc(dateText(x.starts_at))+'</strong></p></div>'+(x.ends_at?'<div><span>⌁</span><p><small>Ends</small><strong>'+esc(dateText(x.ends_at))+'</strong></p></div>':"")+(x.location?'<div><span>⌖</span><p><small>Location</small><strong>'+esc(x.location)+'</strong></p></div>':"")+(x.description?'<div><span>≡</span><p><small>Description</small><strong>'+esc(x.description)+'</strong></p></div>':"")+'</div><div class="event-rsvp-section"><strong>Your response</strong><div class="event-rsvp-actions"><button type="button" data-response="going" class="'+(c.mine==="going"?"selected":"")+'">✓ Going</button><button type="button" data-response="interested" class="'+(c.mine==="interested"?"selected":"")+'">Maybe</button><button type="button" data-response="not_going" class="'+(c.mine==="not_going"?"selected":"")+'">Can’t go</button></div></div><div class="event-attendee-summary"><strong>Responses</strong><span>'+c.going+' going · '+c.interested+' maybe · '+c.not_going+' can’t go</span></div><div class="event-attendee-list">'+(attendeeNames.map(a=>'<div><span class="event-attendee-avatar">'+esc((a.profile?.display_name||a.profile?.username||"?").slice(0,1).toUpperCase())+'</span><span><strong>'+esc(a.profile?.display_name||a.profile?.username||"Smart Chat member")+'</strong><small>'+esc(a.response==="going"?"Going":a.response==="interested"?"Maybe":"Can’t go")+'</small></span></div>').join("")||'<p>'+T.noAttendees+'</p>')+'</div><div class="event-detail-actions"><button type="button" data-event-share>↗ '+T.share+'</button><button type="button" data-event-calendar>▣ '+T.calendar+'</button><button type="button" data-event-open>▤ '+T.openChat+'</button>'+(canManage?'<button type="button" data-event-edit>✎ '+T.edit+'</button><button type="button" class="danger" data-event-delete>⌫ '+T.delete+'</button>':"")+'</div></div>';
  const detail=openMoreDialog(T.details,body);
  detail.querySelector("[data-event-back]").onclick=()=>showChatEvents();
  detail.querySelectorAll("[data-response]").forEach(b=>b.onclick=()=>setResponse(id,b.dataset.response,b));
  detail.querySelector("[data-event-open]").onclick=()=>location.href="./chat.html?id="+encodeURIComponent(x.conversation_id);
  detail.querySelector("[data-event-edit]")?.addEventListener("click",()=>eventForm(x));
  detail.querySelector("[data-event-delete]")?.addEventListener("click",async()=>{if(!confirm(T.confirmDelete))return;const {error}=await sb.from("chat_events").delete().eq("id",id);if(error){showMoreNotice(error.message);return;}showMoreNotice(T.deleted);await showChatEvents();});
  detail.querySelector("[data-event-share]").onclick=async()=>{
   const shareText=x.title+"\n"+dateText(x.starts_at)+(x.location?"\n"+x.location:"")+"\n"+(x.description||"");
   try{if(navigator.share)await navigator.share({title:x.title,text:shareText,url:location.origin+"/chat.html?id="+encodeURIComponent(x.conversation_id)});else{await navigator.clipboard.writeText(shareText);showMoreNotice(T.shareFallback);}}catch(err){if(err?.name!=="AbortError")showMoreNotice(err.message||T.shareFallback);}
  };
  detail.querySelector("[data-event-calendar]").onclick=()=>{
   const stamp=v=>new Date(v).toISOString().replace(/[-:]/g,"").replace(/\\.\\d{3}/,"");
   const ics=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Smart Chat//Events//EN","BEGIN:VEVENT","UID:"+x.id+"@smart-chat","DTSTAMP:"+stamp(new Date()),"DTSTART:"+stamp(x.starts_at),...(x.ends_at?["DTEND:"+stamp(x.ends_at)]:[]),"SUMMARY:"+x.title.replace(/[\\,;\\\\]/g,"\\\\$&"),...(x.location?["LOCATION:"+x.location.replace(/[\\,;\\\\]/g,"\\\\$&")]:[]),...(x.description?["DESCRIPTION:"+x.description.replace(/[\\,;\\\\]/g,"\\\\$&")]:[]),"END:VEVENT","END:VCALENDAR"].join("\r\n");
   const url=URL.createObjectURL(new Blob([ics],{type:"text/calendar;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="smart-chat-event.ics";a.click();URL.revokeObjectURL(url);
  };
 }
 root.querySelectorAll("[data-event-filter]").forEach(b=>b.onclick=()=>{filter=b.dataset.eventFilter;root.querySelectorAll("[data-event-filter]").forEach(x=>x.classList.toggle("active",x===b));render();});
 root.querySelector("#event-new").onclick=()=>{if(!ids.length){showMoreNotice(T.noChats);return;}eventForm(null);};
 await reload();
}
async function showLinkedDevices(){ location.href="./linked-devices.html"; }
$("#home-more-menu").addEventListener("click",async e=>{
 const item=e.target.closest("[data-home-more]");const action=item?.dataset.homeMore;if(!action)return;
 $("#home-more-menu").classList.add("hidden");$("#home-more-button").setAttribute("aria-expanded","false");
 try{
  if(action==="read-all"){item.disabled=true;await markAllChatsRead();return;}
  if(action==="switch-account"){const {error}=await sb.auth.signOut();if(error)throw error;location.replace("./index.html");return;}
  if(action==="broadcast")return await showBroadcastLists();
  if(action==="starred")return await showStarredMessages();
  if(action==="events")return await showChatEvents();
  if(action==="devices")return await showLinkedDevices();
 }catch(error){showMoreNotice(homeText("failed")+" "+(error?.message||homeText("retry")));}
 finally{if(item)item.disabled=false;}
});

document.addEventListener("keydown",e=>{if(e.key==="Escape"){$("#home-action-menu").classList.add("hidden");$("#home-more-menu").classList.add("hidden");$("#home-more-button").setAttribute("aria-expanded","false");}});

$("#home-action-menu").addEventListener("click",e=>{const action=e.target.closest("[data-home-action]")?.dataset.homeAction;if(!action)return;$("#home-action-menu").classList.add("hidden");if(action==="chat")openPeople();if(action==="filter")openFilterModal();});
document.addEventListener("click",e=>{if(!e.target.closest("#new-chat")&&!e.target.closest("#home-action-menu"))$("#home-action-menu").classList.add("hidden");if(!e.target.closest("#home-more-button")&&!e.target.closest("#home-more-menu")){$("#home-more-menu").classList.add("hidden");$("#home-more-button").setAttribute("aria-expanded","false");}});
$("#close-filter-modal").addEventListener("click",()=>$("#filter-modal").classList.add("hidden"));$("#filter-modal").addEventListener("click",e=>{if(e.target.id==="filter-modal")$("#filter-modal").classList.add("hidden");});
$("#filter-chat-search").addEventListener("input",renderFilterChatList);$("#custom-filter-name").addEventListener("input",()=>{$("#save-custom-filter").disabled=!$("#custom-filter-name").value.trim()||selectedFilterChats.size===0;});
$("#save-custom-filter").addEventListener("click",()=>{const name=$("#custom-filter-name").value.trim();if(!name||!selectedFilterChats.size)return;const item={id:"custom-"+Date.now(),name,conversationIds:[...selectedFilterChats]};customFilters.push(item);saveCustomFilters();$("#filter-modal").classList.add("hidden");renderCustomFilterChips();const chip=[...document.querySelectorAll(".custom-filter-chip")].find(x=>x.dataset.customFilter===item.id);if(chip)selectFilterChip(chip);});

let inboxRefreshRunning=false,inboxRefreshPending=false;
async function refreshInbox(){
  inboxRefreshPending=true;
  if(inboxRefreshRunning)return;
  inboxRefreshRunning=true;
  try{
    while(inboxRefreshPending){
      inboxRefreshPending=false;
      try{await loadChats();}catch(error){showHomeStartupError(error);}
    }
  }finally{
    inboxRefreshRunning=false;
    if(inboxRefreshPending)refreshInbox();
  }
}
const channel=sb.channel("smartchat-home-"+me)
  .on("postgres_changes",{event:"*",schema:"public",table:"messages"},refreshInbox)
  .on("postgres_changes",{event:"*",schema:"public",table:"message_receipts",filter:"user_id=eq."+me},refreshInbox)
  .on("postgres_changes",{event:"*",schema:"public",table:"conversation_members",filter:"user_id=eq."+me},refreshInbox)
  .on("postgres_changes",{event:"*",schema:"public",table:"conversations"},refreshInbox)
  .subscribe();
// Paint the last saved inbox first; fetch the authoritative Supabase state in the background.
refreshInbox();
renderCustomFilterChips();
