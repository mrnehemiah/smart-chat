# Smart Chat

Smart Chat ni programu huru ya mawasiliano, tofauti na ZUNE Marketplace. Toleo la sasa ni web app ya HTML, CSS na JavaScript ya kawaida (hakuna React, JSX au bundler) inayotumia Supabase project yake.

## Vilivyotekelezwa
- Usajili na kuingia kwa email/password kupitia Supabase Auth, pamoja na uthibitisho wa email na kutuma tena uthibitisho.
- Wasifu wa mtumiaji na kutafuta watu kwa jina au username.
- Mazungumzo binafsi na group chats.
- Kutuma ujumbe wa maandishi kwa realtime.
- Reply, edit na soft-delete ya ujumbe wako; kusambaza ujumbe wa maandishi.
- Hali za ujumbe: imetumwa, imewasilishwa na imesomwa (ticks).
- Reactions za ujumbe.
- Kutuma picha, video, sauti zilizorekodiwa na faili kupitia private Supabase Storage bucket.
- Status updates na kuangalia status.
- Online presence na typing indicator.
- Kuhariri jina, username na maelezo ya wasifu.
- Responsive mobile-first interface ya Kiswahili.

## Hosting
GitHub Actions huangalia syntax ya JavaScript na kusambaza root ya repository kwenye GitHub Pages:
https://mrnehemiah.github.io/smart-chat/

## Supabase na usalama
- Tumia publishable key pekee kwenye browser.
- Usiweke service-role au secret key kwenye frontend.
- RLS inapaswa kubaki imewashwa kwenye jedwali zote za data binafsi.
- Media huhifadhiwa kwenye private bucket na hutazamwa kwa signed URLs za muda mfupi.
- Hakikisha email confirmation, redirect URL na SMTP vimesanidiwa kwenye Supabase Auth.

## Bado haijakamilika / inahitaji uthibitisho
- Push notifications za simu wakati app haijafunguliwa.
- Voice/video calls za WebRTC.
- End-to-end encryption (E2EE); ujumbe bado haujasimbwa mwisho hadi mwisho.
- App za native za Android/iOS na uchapishaji wa Play Store/App Store.
- Majaribio ya mwisho ya watumiaji wawili au zaidi, hasa group receipts, realtime typing na storage permissions.

Hii bado ni MVP inayoendelea kujengwa. Usichukulie kama huduma ya production salama kikamilifu kabla ya majaribio ya mwisho na ukaguzi wa usalama.
