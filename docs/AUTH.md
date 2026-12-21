# Lumina Authentication Architecture (Clerk + Expo + FastAPI)

This document explains how authentication, session persistence, role provisioning, and backend JWT verification work across the **Lumina Mobile App** (`@clerk/expo`), the **FastAPI Backend**, and the **Lumina Admin Web Portal**.

---

## 1. Environment Variables

Create a `.env` file at the project root (`.env` is gitignored via `.gitignore`; never commit `.env` or secret keys). See `.env.example`:

```env
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
EXPO_PUBLIC_API_URL=http://localhost:8000/v1
```

- `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`: Required at startup. [`src/app/_layout.tsx`](../src/app/_layout.tsx) throws an explicit error if missing.
- `EXPO_PUBLIC_API_URL`: Base URL for the FastAPI backend. Non-auth endpoints retain offline `AsyncStorage` fallback when the backend is unavailable.
- **Never** place `CLERK_SECRET_KEY` or `GEMINI_API_KEY` in the Expo mobile app or any `EXPO_PUBLIC_*` variable.

---

## 2. Clerk Dashboard Configuration

All three applications (Mobile App, Admin Web Portal, and FastAPI JWT verification) connect to the **same Clerk instance**.

### A. Sign-in / Sign-up Options
1. **Email address**: Enabled, **Require verification at sign-up** with **Email verification code (`email_code`)**.
2. **Password**: Enabled (minimum 8 characters recommended), with **Reset password via email verification code (`reset_password_email_code`)**.
3. **Personal information**: Enable **First and last name** so `signup.tsx` and `settings/account.tsx` (`user.update({ firstName, lastName })`) work properly.
4. **User account deletion**: Keep **Delete account** enabled in User & Authentication settings so `user.delete()` works from `settings/account.tsx`.

### B. Social Connections & Redirect URLs (Google SSO)
1. Enable **Google** under **SSO Connections** in the Clerk Dashboard.
2. Add your native redirect URLs under **Native Applications / Redirect URLs**:
   - Production / Dev Build scheme: `lumina://sso-callback` (matches `"scheme": "lumina"` in `app.json`)
   - Expo Go local development URL (varies by LAN IP, e.g. `exp://192.168.x.x:8081/--/sso-callback` or `exp://localhost:8081/--/sso-callback`)

### C. Expo Go Limitations
- **Browser-based SSO (`useSSO` + `expo-web-browser`)** is used for Google login so it works inside **Expo Go** without custom native builds.
- Native Google Sign-In (`useSignInWithGoogle` / Google One Tap) and native Apple Sign-In modules require a custom **Expo Development Build** (`npx expo prebuild` / EAS Build) and will not run inside standard Expo Go.

---

## 3. Role Metadata Convention & Provisioning Rules

Roles are stored on the Clerk user's **`publicMetadata.role`**:

| Role | Meaning | Mobile App Access |
|---|---|---|
| `STUDENT` (default if unset) | Self-registered student or Google SSO sign-up | Allowed (`/(student)/*`) |
| `TEACHER` | Externally interviewed & admin-provisioned educator | Allowed (`/(teacher)/*`) |
| `ADMIN` | Platform administrator | **Blocked on mobile** (signs out with notice; uses Admin Web Portal) |

### Strict Teacher Provisioning Rule
- Mobile signup **only** creates `STUDENT` accounts.
- Teachers **never** self-register in the mobile app. Submitting the form in `src/app/(student)/teacher-application/index.tsx` only records an application (`PENDING` admin review) and **never** alters the user's role.
- In production, the **Admin Web Portal / FastAPI Backend** creates or promotes teachers via the **Clerk Backend API**:
  ```python
  # Example (FastAPI + clerk-backend-api)
  clerk_client.users.update_user_metadata(
      user_id=teacher_clerk_user_id,
      public_metadata={"role": "TEACHER"},
  )
  ```

### Development-Only Note: Creating a Test Teacher
For local testing before the Admin Portal is connected:
1. Create a user in your Clerk instance (or sign up in the app).
2. Open **Clerk Dashboard -> Users -> `<select user>` -> Metadata -> Public metadata**.
3. Set:
   ```json
   {
     "role": "TEACHER"
   }
   ```
4. Sign in with that account in the mobile app; `AuthContext` reads `user.publicMetadata.role === 'TEACHER'` and routes to `/(teacher)/onboarding` or `/(teacher)/dashboard`.

---

## 4. Mobile Session & Token Lifecycle

1. **Token Persistence**: `ClerkProvider` uses `tokenCache` from `@clerk/expo/token-cache` backed by `expo-secure-store` (iOS Keychain / Android Keystore) so sessions persist across app restarts.
2. **API Authorization (`src/lib/apiClient.ts`)**:
   - Every outgoing request calls Clerk `getToken()` and attaches `Authorization: Bearer <jwt>`.
   - On HTTP `401`, `apiClient` calls `getToken({ skipCache: true })` once and retries the request. If it still fails with `401`, it invokes `signOut()`.
3. **Per-User Local Storage Isolation**:
   - Learning records (`XP_TRANSACTIONS`, `COMPLETED_LESSONS`, `UNLOCKED_LESSONS`, `RECENT_LESSONS`, `ONBOARDING_ASSESSMENT`, `ACHIEVEMENTS`, `LEARNING_SESSIONS`, `NOTIFICATIONS`, `STUDENT_PROFILE`, `TEACHER_PROFILE`, `ACCESSIBILITY`, etc.) are keyed/scoped per Clerk `user.id` in `AsyncStorage` so multiple accounts on one device never mix data.
   - Logging out (`signOut()`) clears only the active auth state (`AUTH_SESSION`) and preserves local learning data.
   - Deleting an account (`user.delete()`) clears that user's local namespaced data (`authService.clearUserLocalData(userId)`) and signs out.

---

## 5. FastAPI Backend JWT Verification

Every protected FastAPI endpoint must verify the `Authorization: Bearer <token>` header issued by Clerk:

1. **JWKS Verification**:
   - Fetch and cache Clerk's public keys from your Clerk Frontend API JWKS endpoint:
     `https://<your-clerk-frontend-api>/.well-known/jwks.json`
   - Verify the RS256 signature using `PyJWT` (`jwt.PyJWKClient`) or `python-jose` (never decode without signature verification).
2. **Required JWT Claims**:
   - `iss`: Must match your Clerk Frontend API issuer URL (`https://<your-clerk-frontend-api>`).
   - `exp` / `nbf`: Must not be expired / not used before valid time.
   - `sub`: The authenticated **Clerk User ID** (e.g., `user_2...`). Use `sub` as the authoritative user identifier in PostgreSQL/Supabase—never trust a `userId` query/body parameter when it disagrees with `sub`.
   - `azp` (optional/recommended): Verify against allowed client origins/app identifiers when applicable.
3. **Resolving `role` in FastAPI**:
   - **Recommended:** In **Clerk Dashboard -> Sessions -> Customize session token**, include public metadata in the default session claims:
     ```json
     {
       "role": "{{user.public_metadata.role}}"
     }
     ```
     (Or use a dedicated Clerk JWT template and pass `getToken({ template: '...' })` from the client.)
   - Your FastAPI dependency can then read `payload.get("role", "STUDENT")` directly from the verified JWT without an extra network call per request, falling back to the Clerk Backend API `users.get(user_id)` if needed for sensitive Admin/Teacher mutations.
4. **Role Enforcement (RBAC)**:
   - Student endpoints: allow `STUDENT` (enforce `token.sub == student_id`).
   - Teacher endpoints: require `role == "TEACHER"`.
   - Admin endpoints (teacher provisioning/approval, assignment verification, curriculum CMS): require `role == "ADMIN"`.

---

## 6. Sharing Clerk with the Admin Web Portal

The separate Admin Web Portal (e.g. Next.js / React) must:
1. Use the **exact same `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` / `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`** (same Clerk instance) so all Student, Teacher, and Admin identities share one user directory and one JWKS issuer.
2. Restrict Admin Web Portal routes to users whose `publicMetadata.role === "ADMIN"` (both in web middleware/UI and in every FastAPI `/admin/*` endpoint).
3. Use the FastAPI backend + Clerk Backend API Secret Key (`CLERK_SECRET_KEY`, stored strictly server-side) to provision Teacher accounts or update `publicMetadata.role = "TEACHER"` upon reviewing applications.
