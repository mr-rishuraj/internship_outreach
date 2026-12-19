# Google OAuth Setup (sign-in)

Purpose: lets you sign in to the app with your Google account. Only the account listed in `ALLOWED_EMAILS` can get in. This sets up **sign-in only**. Gmail access (sending mail) is requested later, in Stage 3.1.

Keep these values private. The client secret is like a password: never paste it in chat, never commit it, and if it leaks, reset it in Google Cloud.

Menu names in Google Cloud change from time to time. If a name differs, look for the closest match.

---

## 1. Create a Google Cloud project

1. Open https://console.cloud.google.com and sign in with your Google account.
2. In the top bar, open the project picker, then **New project**.
3. Name it `Command Centre (dev)` and create it. Make sure it is selected in the top bar.

## 2. Configure the consent screen

Google calls this the OAuth consent screen. It is what people see when they sign in.

Open **Google Auth Platform** (older name: **APIs & Services → OAuth consent screen**).

1. **Branding**
   - App name: `Command Centre`
   - User support email: your email
   - Developer contact email: your email
2. **Audience**
   - User type: **External** (Internal requires a Google Workspace organisation, which you do not have).
   - Publishing status stays **Testing**.
   - **Test users**: add your own Google account email. In Testing mode, only listed test users can sign in. That is what we want for a personal app.
3. **Data access** (scopes)
   - Add these three, which are identity-only and need no verification:
     - `openid`
     - `.../auth/userinfo.email`
     - `.../auth/userinfo.profile`
   - Do **not** add Gmail scopes yet. They come in Stage 3.

## 3. Create the OAuth client

1. Open **Clients** (older name: **APIs & Services → Credentials**) and click **Create client**.
2. Application type: **Web application**. Name: `Command Centre (local)`.
3. **Authorized JavaScript origins**: add
   ```
   http://localhost:5173
   ```
4. **Authorized redirect URIs**: add
   ```
   http://localhost:5173/api/v1/auth/google/callback
   ```
   The redirect goes through the frontend address (port 5173). Vite forwards `/api` to the server, so the browser stays on one address and the session cookie works. In production, the Vercel address is added as a second redirect URI (Stage 5).
5. Click **Create**. A dialog shows the **Client ID** and **Client secret**. Copy both, or download the JSON and keep it outside the project.

## 4. Put the values in `server/.env`

Open `server/.env` (it is git-ignored) and set:

```
GOOGLE_CLIENT_ID=paste-the-client-id-here
GOOGLE_CLIENT_SECRET=paste-the-client-secret-here
GOOGLE_REDIRECT_URI=http://localhost:5173/api/v1/auth/google/callback
ALLOWED_EMAILS=your.gmail.address@gmail.com
```

`ALLOWED_EMAILS` must be the exact Google account you added as a test user. Comma-separated if you ever need more than one.

Then **restart the server**. It reads `.env` only at startup. (Dev-server reloads pick up code changes, not `.env` changes.)

## 5. Test the sign-in

1. Open http://localhost:5173/login and click **Continue with Google**.
2. Choose your account and approve the basic profile request.
3. You should land on the dashboard.

If something goes wrong, the login page shows a short message. The server log shows the detail.

## Common problems

| What you see | Likely cause | Fix |
|---|---|---|
| "Error 400: redirect_uri_mismatch" from Google | The redirect URI in Google Cloud differs from `GOOGLE_REDIRECT_URI` by one character | Make both exactly `http://localhost:5173/api/v1/auth/google/callback` |
| "Access blocked: app has not completed verification" or "This app is not verified" | Your account is not in the Test users list, or you are on a different Google account | Add the account under **Audience → Test users** |
| Login page says "not allowed to use the app" | The email in `ALLOWED_EMAILS` does not match the account you used | Make them equal (lower case is fine) |
| Login page answers "not configured" (503) | One of the three `GOOGLE_*` values is empty, or the server was not restarted | Fill them in and restart |
| Login page says "link has expired" | The sign-in took more than 10 minutes, or the cookie was blocked | Start again from the login page |

## Later: Gmail (Stage 3)

When Stage 3.1 starts, we add the Gmail send permission. Two things to know now:

- Gmail send is a *sensitive* scope. Reading mail (needed for reply tracking) is a *restricted* scope, which Google reviews before it can be used beyond test users. That is why reply tracking has a manual fallback in the plan.
- In Testing mode, Google may expire refresh tokens for sensitive scopes after about seven days, so you may need to reconnect Gmail weekly. We will check the current rule when we get there.
