# Smart Chat

Smart Chat is a free-to-use messaging app, independent from ZUNE Marketplace. The web version is built with plain HTML, CSS and JavaScript (no React, JSX, Expo build step or bundler) and connects to its own Supabase project.

## Current web MVP
- Email/password registration and sign-in through Supabase Auth.
- Profile lookup and user search by display name or username.
- Create or reuse a direct conversation.
- Load chat history and send text messages.
- Realtime incoming message updates.
- Responsive mobile-first interface in Swahili.

## Hosting
The GitHub Actions workflow deploys the repository root as a static GitHub Pages site. The web app is served from `index.html`.

## Supabase
The app uses the Smart Chat Supabase project. The browser key is a publishable key; never place a service-role or secret key in frontend code. Configure email confirmation and database policies in Supabase Auth and Database settings.

## Current limitations
This is an MVP, not a production-complete messenger. Group chat management, media uploads, push notifications, voice/video calls, profile editing, message receipts/reactions, and end-to-end encryption are not yet implemented. Test with two separate accounts before relying on it for real conversations.
