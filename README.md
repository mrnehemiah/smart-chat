# Smart Chat

Smart Chat ni programu huru ya mawasiliano, tofauti na ZUNE Marketplace. Web app imetengenezwa kwa HTML, CSS na JavaScript ya kawaida; Supabase project yake ni tofauti.

## Vilivyopo kwenye web app
- Usajili/kuingia kwa email na password kupitia Supabase Auth.
- Wasifu, username na kutafuta watu.
- Mazungumzo binafsi na group chats.
- Ujumbe wa maandishi, reply, edit, soft-delete na forward ya maandishi.
- Message receipts: sent, delivered na read.
- Reactions, typing indicator na online presence.
- Picha, video, voice notes na faili kwenye private Supabase Storage.
- Status updates za saa 24 na views.
- WebRTC voice/video calling kwa mazungumzo binafsi; hutumia STUN servers za umma. Baadhi ya mitandao itahitaji TURN server.
- PWA inayoweza kusakinishwa kwenye vifaa vinavyotumia browser install prompt, pamoja na app-shell caching.
- Arifa za browser wakati app iko wazi na realtime connection inafanya kazi.

## Hosting
GitHub Pages: https://mrnehemiah.github.io/smart-chat/

GitHub Actions huendesha ukaguzi wa JavaScript na kusambaza static site.

## Native builds
Expo project configuration ipo pamoja na eas.json build profiles:
- Preview Android APK: eas build --platform android --profile preview
- Production Android App Bundle: eas build --platform android --profile production
- iOS production: eas build --platform ios --profile production

Build halisi bado inahitaji kuunganishwa na akaunti ya Expo/EAS, EXPO_TOKEN kwa CI, na credentials za Android/iOS. Native app bado haijalingana na feature set yote ya web.

## Vitu vinavyohitaji setup ya nje au kazi ya ziada
- **Push notifications app ikiwa imefungwa:** Web Push VAPID keys na server-side sender hazijawekwa; arifa zilizopo ni za browser wakati web app iko wazi. Expo push kwa native app pia inahitaji credentials za FCM/APNs.
- **TURN server:** STUN pekee haiwezi kuhakikisha voice/video call inafika kwenye kila aina ya NAT/firewall.
- **End-to-end encryption (E2EE):** bado haijatekelezwa. Ujumbe haupaswi kuchukuliwa kuwa umesimbwa kutoka kifaa hadi kifaa.
- **Native feature parity:** Android/iOS build na majaribio ya vifaa halisi bado yanahitajika.
- **Security settings:** Washa leaked-password protection kwenye Supabase Auth dashboard.

## Usalama
- Frontend hutumia publishable key pekee; usiweke service-role/secret key kwenye browser.
- RLS imewashwa kwenye data ya watumiaji; realtime call/typing broadcast inaruhusiwa kwa wanachama wa mazungumzo husika pekee.
- Media huhifadhiwa kwenye private bucket na kutolewa signed URLs za muda mfupi.
- public.rls_auto_enable() haiwezi tena kuitwa na roles za anon au authenticated.

Smart Chat bado ni MVP inayohitaji majaribio ya watumiaji wengi na ukaguzi wa usalama kabla ya kuitumia kama huduma ya uzalishaji.
