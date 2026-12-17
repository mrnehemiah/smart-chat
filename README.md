# Smart Chat

A free-to-use messaging app for Android, iOS, and web.

## Principles
- No signup fee or monthly subscription for users.
- No forced advertising.
- Internet is required for remote messaging and calls.
- Smart Chat is independent from ZUNE Marketplace and its backend.

## MVP
1. Email registration and sign-in.
2. One-to-one conversations.
3. Realtime text messages.
4. Conversation list and unread indicators.
5. Profile and privacy settings.

Later phases: groups, 24-hour status, media and file sharing, voice notes, message reactions/edit/delete/forward, presence, push notifications, and voice/video calls.

## Stack
- Expo + React Native for Android, iOS, and web.
- Supabase for authentication, PostgreSQL, realtime messaging, and storage.
- Platform-supported push notifications.

## Run locally
Install Node.js LTS, then run `npm install` and `npx expo start`.

Copy `.env.example` to `.env` and add the Supabase project URL and anon/publishable key when the backend is configured. Never commit secret keys.

## Free-to-use commitment
The product is intended to remain free for end users. Hosting, storage, bandwidth, and notification providers may have usage limits and operating costs. Monitor those costs as the app grows; do not introduce paid user plans without an explicit product decision.
