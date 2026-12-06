cat << 'EOF' > README.md
# OAuth Readiness Atlas

- **Live Experience:** https://oauth-readiness-atlas-red.vercel.app/
- **Source Repository:** https://github.com/Parikshit001/oauth-readiness-atlas

An interactive developer workbench that helps AI agent builders evaluate the real effort, approval bottlenecks, and agent-vs-human handoff required to register and ship a custom OAuth 2.0 app—combining 6 benchmark guides with live agent discovery for unfamiliar apps.

---

## 1. Local Setup Instructions

1. **Clone & install dependencies:**
   ```bash
   git clone https://github.com/Parikshit001/oauth-readiness-atlas.git
   cd oauth-readiness-atlas
   npm install

### Live Agent Verification Update (Cal.com)
- **What Was Tested:** Ran live discovery on `Cal.com` (`https://oauth-readiness-atlas-red.vercel.app/?app=cal-com`), verifying `https://Cal.com/.well-known/oauth-authorization-server` and v2 authorize/token endpoints (`https://app.cal.com/auth/oauth2/authorize`, `https://api.cal.com/v2/auth/oauth2/token`).
- **What Was Corrected:** During portal link testing, the LLM initially inferred a deep path (`app.cal.com/settings/developer/oauth-clients`) that returned `404`. Added deterministic server-side HTTP verification (`verifyUrl()`) in `src/app/api/investigate/route.ts` so unverified deep paths automatically fall back to the verified root domain.
