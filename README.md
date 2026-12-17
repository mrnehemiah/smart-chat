# Smart Chat

A free-to-use messaging app for Android, iOS, and web. Smart Chat is independent from ZUNE Marketplace and uses its own Supabase project.

## MVP foundation
- Expo + React Native app shell for Android, iOS and web.
- Email/password registration and sign-in with Supabase Auth.
- Chat list, message thread, and Supabase Realtime message subscription.
- Basic account settings and sign out.
- Swahili-first emerald interface.

## Configure locally
1. Install Node.js LTS.
2. Copy `.env.example` to `.env`.
3. Set `EXPO_PUBLIC_SUPABASE_URL` to `https://sbgppsuvajxvphuuzgbh.supabase.co`.
4. Replace the example key with the project's publishable/anon key from Supabase API settings. Never put a service-role or secret key in the app.
5. Run `npm install` then `npx expo start`.

Email confirmation is controlled in Supabase Auth settings. This is an initial MVP foundation, not yet production-ready: user discovery/new-chat creation, group management, media storage, push notifications, calls, and end-to-end encryption remain future work.
