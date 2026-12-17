# Smart Chat — Supabase email templates

These branded HTML templates are committed to the repository. To activate them, copy each file's complete HTML into the matching template in the Supabase Dashboard:

1. Open **Authentication → Email Templates** in the Smart Chat Supabase project.
2. Set the **Confirm signup** template to `confirm-signup.html`.
3. Set **Invite user** to `invite-user.html`.
4. Set **Magic Link** to `magic-link.html`.
5. Set **Reset Password** to `reset-password.html`.
6. Set **Change Email Address** to `change-email.html`.
7. Save each template.

Suggested subjects:
- Confirm signup: Thibitisha email yako — Smart Chat
- Invite user: Umealikwa kujiunga na Smart Chat
- Magic Link: Kiungo cha kuingia Smart Chat
- Reset Password: Badilisha password yako ya Smart Chat
- Change Email Address: Thibitisha email yako mpya — Smart Chat

Each template uses Supabase's `{{ .ConfirmationURL }}` variable. Keep this variable unchanged.

## Required URL configuration

In **Authentication → URL Configuration**:
- Site URL: `https://mrnehemiah.github.io/smart-chat/`
- Redirect URL allow-list: `https://mrnehemiah.github.io/smart-chat/` and `https://mrnehemiah.github.io/smart-chat/**`

The web app now passes that same URL as `emailRedirectTo` during signup and when resending a confirmation email.

**Important:** The repository files are prepared, but Supabase does not expose email-template editing through the connected database tools. You must paste/save the HTML in the Dashboard; committing these files alone does not activate templates in Supabase.
