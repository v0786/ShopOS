# OAuth provider setup

ShopOS calls Supabase Auth for Google and Facebook sign-in. Provider credentials are configured in Supabase and are never stored in this repository.

## Supabase callback URL

For this project, configure each provider with the Supabase callback URL:

`https://twispldzctiqsgdgycik.supabase.co/auth/v1/callback`

Add the local Vite confirmation URLs (`http://localhost:5173/?email_verified=1` and `http://localhost:5174/?email_verified=1`) under Supabase Authentication → URL Configuration → Redirect URLs. Add the production URL (`https://your-domain.example/?email_verified=1`) and any preview URL used for signup. The app sends confirmation links to this URL so the user sees the dedicated “Email verified” page before continuing.

When email confirmation is enabled, ShopOS waits to create the workspace until the user has a session. After confirming the email, the user first sees the “Email verified” page. Continue restores the session and workspace onboarding, or opens sign-in if Supabase did not return a session. Do not disable email confirmation to work around signup failures.

## Google

Create a Google OAuth client, add the Supabase callback URL as an authorized redirect URI, then enter the client ID and secret under Supabase Authentication → Sign In / Providers → Google.

## Facebook / Meta

Create a Facebook Login app, enable the `email` permission, add the Supabase callback URL to Valid OAuth Redirect URIs, then enter the app ID and secret under Supabase Authentication → Sign In / Providers → Facebook. Facebook apps in Development mode only allow app roles to sign in; enable Live mode and complete any required app review before inviting general users.

Official guides: [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [Supabase Facebook sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-facebook).
