import { OAuthAppGuide } from "@/types/oauth";

export const CURATED_APPS: OAuthAppGuide[] = [
  {
    id: "github",
    name: "GitHub",
    website: "https://github.com",
    category: "Developer Tools",
    difficulty: "Easy",
    setupEffort: "5–10 mins",
    approvalWait: "None (Instant)",
    requiresApproval: false,
    composioManagedNote: {
      available: true,
      whenToUseCustom:
        "Use your own OAuth App when launching to external users so your own brand appears on the GitHub consent screen and you avoid shared rate-limit pools.",
    },
    developerPortalUrl: "https://github.com/settings/developers",
    authorizationUrl: "https://github.com/login/oauth/authorize",
    tokenUrl: "https://github.com/login/oauth/access_token",
    callbackUrlRules: [
      "Only one Authorization callback URL is allowed per OAuth App (create separate apps for dev and prod).",
      "HTTP localhost URLs (e.g., http://localhost:3000/callback) are allowed without HTTPS.",
    ],
    requiredArtifacts: [
      "Application name",
      "Homepage URL",
      "Authorization callback URL",
    ],
    steps: [
      {
        id: "gh-1",
        title: "Determine minimal OAuth scopes",
        owner: "Agent",
        estimatedMinutes: 2,
        instructions:
          "Map required agent actions to narrow scopes (e.g., read:user, repo) instead of requesting full admin scopes.",
      },
      {
        id: "gh-2",
        title: "Register OAuth App in GitHub Developer Settings",
        owner: "Human",
        estimatedMinutes: 3,
        instructions:
          "Open Settings > Developer settings > OAuth Apps > New OAuth App. Enter your app name, homepage URL, and exact callback URL.",
        gotcha:
          "GitHub only lets you enter a single callback URL per OAuth App—do not try to comma-separate multiple URLs.",
      },
      {
        id: "gh-3",
        title: "Generate Client Secret & wire into Auth Config",
        owner: "Human",
        estimatedMinutes: 2,
        instructions:
          "Copy the Client ID, click 'Generate a new client secret', and paste both into your integration auth config immediately (secret is shown once).",
      },
      {
        id: "gh-4",
        title: "Validate OAuth handshake and token exchange",
        owner: "Agent",
        estimatedMinutes: 2,
        instructions:
          "Run a test authorization redirect and verify the authorization code exchanges cleanly for an access token.",
      },
    ],
    commonBlockers: [
      "Single callback URL restriction breaks local testing if you overwrite your production callback URL.",
      "Organization-owned repositories may block unapproved third-party OAuth apps until an org admin clicks 'Grant' in org settings.",
    ],
    verificationStatus: "Verified in Portal & Docs",
    testedNotes:
      "Verified directly in GitHub Developer Settings UI: app creation is immediate with zero review queue, and single-URI validation is enforced on save.",
    uncertainties: [
      "Enterprise Cloud organizations with IP allow-lists or strict OAuth app restrictions still require per-org admin approval.",
    ],
    sources: [
      {
        label: "GitHub OAuth Apps Documentation",
        url: "https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app",
        status: "Verified",
        note: "Confirmed required fields and single callback URL behavior.",
      },
    ],
  },
  {
    id: "linear",
    name: "Linear",
    website: "https://linear.app",
    category: "Project Management",
    difficulty: "Easy",
    setupEffort: "10–15 mins",
    approvalWait: "None (Instant)",
    requiresApproval: false,
    composioManagedNote: {
      available: true,
      whenToUseCustom:
        "Create a custom Linear OAuth app if you need actor=application (bot user) mentions/assignments or custom webhook signing secrets.",
    },
    developerPortalUrl: "https://linear.app/settings/api",
    authorizationUrl: "https://linear.app/oauth/authorize",
    tokenUrl: "https://api.linear.app/oauth/token",
    callbackUrlRules: [
      "Supports multiple newline-separated redirect URIs in one OAuth application.",
      "Supports PKCE (S256) for public or CLI agent flows.",
    ],
    requiredArtifacts: [
      "Application name & icon",
      "Developer/company name",
      "Callback URL(s)",
    ],
    steps: [
      {
        id: "lin-1",
        title: "Select minimal GraphQL scopes (read, write, issues:create)",
        owner: "Agent",
        estimatedMinutes: 2,
        instructions:
          "Identify whether the agent only creates issues (issues:create) or needs full workspace mutation access (write).",
      },
      {
        id: "lin-2",
        title: "Create OAuth2 Application in Linear API Settings",
        owner: "Human",
        estimatedMinutes: 4,
        instructions:
          "Navigate to Workspace Settings > API > OAuth Applications > New OAuth Application and paste your callback URL(s).",
        gotcha:
          "Enable 'Public' toggle if users outside your own Linear workspace will connect; otherwise external users get an authorization error.",
      },
      {
        id: "lin-3",
        title: "Configure actor parameter and test token exchange",
        owner: "Agent",
        estimatedMinutes: 4,
        instructions:
          "Set actor=user (act as connected user) or actor=application (act as agent bot) in the authorize URL and verify token refresh.",
      },
    ],
    commonBlockers: [
      "Forgetting to toggle 'Public' on the OAuth app blocks any user outside your own workspace from authorizing.",
      "Passing comma-separated callback URLs instead of one URL per line causes redirect_uri mismatch errors.",
    ],
    verificationStatus: "Verified via Official Docs",
    testedNotes:
      "Checked Linear OAuth2 documentation and settings schema; confirmed multi-line callback URLs and Public toggle requirement.",
    uncertainties: [
      "Listing in Linear's public Integration Directory requires a separate review even though the OAuth app itself works publicly immediately.",
    ],
    sources: [
      {
        label: "Linear OAuth 2.0 Authentication Docs",
        url: "https://developers.linear.app/docs/oauth/authentication",
        status: "Verified",
        note: "Verified endpoints, PKCE support, and actor=application mode.",
      },
    ],
  },
  {
    id: "slack",
    name: "Slack",
    website: "https://slack.com",
    category: "Team Communication",
    difficulty: "Medium",
    setupEffort: "20–30 mins (Internal) / 1–2 hrs (Public)",
    approvalWait: "0 mins (Single Workspace) / 1–3 weeks (App Directory)",
    requiresApproval: true,
    composioManagedNote: {
      available: true,
      whenToUseCustom:
        "Slack has strict per-minute API tier rate limits and separates Bot tokens (xoxb-) from User tokens (xoxp-). Build a custom Slack app for production branding, custom slash commands, or guaranteed rate-limit isolation.",
    },
    developerPortalUrl: "https://api.slack.com/apps",
    authorizationUrl: "https://slack.com/oauth/v2/authorize",
    tokenUrl: "https://slack.com/api/oauth.v2.access",
    callbackUrlRules: [
      "Strict HTTPS required for all Redirect URLs (http://localhost is rejected unless tunneled via HTTPS like ngrok/Cloudflare Tunnel).",
      "Exact URL match required including trailing slashes.",
    ],
    requiredArtifacts: [
      "Slack App Manifest (JSON/YAML)",
      "HTTPS Redirect URL",
      "Privacy Policy URL & Support URL (for public distribution)",
    ],
    steps: [
      {
        id: "slk-1",
        title: "Generate Slack App Manifest with exact Bot vs. User scopes",
        owner: "Agent",
        estimatedMinutes: 3,
        instructions:
          "Generate a valid Slack JSON manifest separating bot_scopes (e.g., chat:write, channels:history) from user_scopes so you don't over-request permissions.",
      },
      {
        id: "slk-2",
        title: "Create App from Manifest in Slack API Portal",
        owner: "Human",
        estimatedMinutes: 5,
        instructions:
          "Go to api.slack.com/apps > Create New App > From an app manifest, select a dev workspace, and paste the JSON manifest.",
        gotcha:
          "Slack rejects http://localhost redirect URLs. Use an HTTPS tunnel during local testing or your production HTTPS callback URL.",
      },
      {
        id: "slk-3",
        title: "Enable Public Distribution (if connecting external workspaces)",
        owner: "Human",
        estimatedMinutes: 10,
        instructions:
          "Open 'Manage Distribution' in the left sidebar, verify hard-coded credentials are removed, and click 'Activate Public Distribution'.",
      },
      {
        id: "slk-4",
        title: "Submit for Slack App Directory Review (Optional for unlisted installs)",
        owner: "Human",
        estimatedMinutes: 45,
        instructions:
          "External workspaces can install via direct OAuth link once Public Distribution is active, but listing in the Slack Marketplace requires security/UX review.",
      },
    ],
    commonBlockers: [
      "Confusing Bot Token Scopes (scope=...) with User Token Scopes (user_scope=...) causes missing_scope errors at runtime.",
      "Workspace admins often restrict 'Approved Apps'—end users may have to click 'Request to Install' from their Slack admin.",
      "Migrating existing users from a managed Slack app to your custom Slack app requires users to re-authenticate because tokens are bound to the Client ID.",
    ],
    verificationStatus: "Verified in Portal & Docs",
    testedNotes:
      "Tested app creation in api.slack.com/apps: manifest import is fast, HTTPS redirect URL enforcement is immediate, and Public Distribution can be activated without waiting for Marketplace listing.",
    uncertainties: [
      "Exact App Directory review turnaround varies from 5 business days to 3 weeks depending on requested scopes and reviewer feedback rounds.",
    ],
    sources: [
      {
        label: "Slack OAuth v2 Installation Flow",
        url: "https://api.slack.com/authentication/oauth-v2",
        status: "Verified",
        note: "Confirmed v2 endpoints, HTTPS rule, and bot vs user token split.",
      },
    ],
  },
  {
    id: "notion",
    name: "Notion",
    website: "https://www.notion.so",
    category: "Knowledge & Docs",
    difficulty: "Medium",
    setupEffort: "15–25 mins",
    approvalWait: "0 mins (Internal) / 3–7 business days (Public Review)",
    requiresApproval: true,
    composioManagedNote: {
      available: true,
      whenToUseCustom:
        "Use a custom Notion Public Integration when you want your product's name/logo on the Notion page-picker modal and dedicated rate limits (3 requests/sec per integration).",
    },
    developerPortalUrl: "https://www.notion.so/my-integrations",
    authorizationUrl: "https://api.notion.com/v1/oauth/authorize",
    tokenUrl: "https://api.notion.com/v1/oauth/token",
    callbackUrlRules: [
      "HTTPS required for production Redirect URIs; http://localhost is accepted for local testing.",
      "Token exchange uses HTTP Basic Auth (base64(client_id:client_secret)) rather than body params.",
    ],
    requiredArtifacts: [
      "Integration name & logo",
      "Company website, Privacy Policy URL, Terms of Use URL",
      "Support email & Redirect URI",
    ],
    steps: [
      {
        id: "not-1",
        title: "Audit required Notion capabilities (Read/Update/Insert content)",
        owner: "Agent",
        estimatedMinutes: 2,
        instructions:
          "Select only the minimal capability checkboxes needed; requesting 'Read user information including email' triggers stricter review scrutiny.",
      },
      {
        id: "not-2",
        title: "Create Integration and switch type from Internal to Public",
        owner: "Human",
        estimatedMinutes: 8,
        instructions:
          "Visit notion.so/my-integrations > New integration. By default it creates an 'Internal' integration—open Distribution settings and switch to 'Public'.",
        gotcha:
          "Notion will not generate a Client ID or Client Secret until you fill out Privacy Policy URL, Terms URL, and switch the integration to Public.",
      },
      {
        id: "not-3",
        title: "Verify HTTP Basic Auth token exchange",
        owner: "Agent",
        estimatedMinutes: 3,
        instructions:
          "Ensure the OAuth callback handler sends Authorization: Basic <base64(client_id:client_secret)> with Content-Type: application/json.",
      },
    ],
    commonBlockers: [
      "Users must explicitly select which Notion pages/databases to share during the OAuth consent screen—unselected pages return 404 Not Found even with a valid token.",
      "Passing client_id and client_secret in the POST form body instead of the Basic Auth header fails with invalid_client.",
    ],
    verificationStatus: "Verified in Portal & Docs",
    testedNotes:
      "Verified in notion.so/my-integrations: new integrations default to Internal (no OAuth Client ID/Secret) until switched to Public with valid Privacy Policy and Terms URLs.",
    uncertainties: [
      "Public integrations can be tested immediately by workspace owners, while directory publishing review typically takes 3–7 business days.",
    ],
    sources: [
      {
        label: "Notion Authorization Guide",
        url: "https://developers.notion.com/docs/authorization",
        status: "Verified",
        note: "Confirmed Basic Auth token exchange and Public integration prerequisites.",
      },
    ],
  },
  {
    id: "hubspot",
    name: "HubSpot",
    website: "https://www.hubspot.com",
    category: "CRM & Sales",
    difficulty: "Medium",
    setupEffort: "25–40 mins",
    approvalWait: "0 mins (Direct Install) / 2–4 weeks (App Marketplace)",
    requiresApproval: false,
    composioManagedNote: {
      available: true,
      whenToUseCustom:
        "Use a custom HubSpot Public App when you need custom CRM timeline events, webhook subscriptions, or granular object scopes beyond Composio's default bundle.",
    },
    developerPortalUrl: "https://app.hubspot.com/developer",
    authorizationUrl: "https://app.hubspot.com/oauth/authorize",
    tokenUrl: "https://api.hubapi.com/oauth/v1/token",
    callbackUrlRules: [
      "Supports multiple redirect URLs; localhost is supported for developer test accounts.",
      "Every scope listed in your authorization URL MUST also be checked in your app's Auth tab.",
    ],
    requiredArtifacts: [
      "HubSpot App Developer Account (separate from standard CRM account)",
      "Redirect URL(s)",
      "Exact required & optional CRM scopes",
    ],
    steps: [
      {
        id: "hs-1",
        title: "Map CRM endpoints to exact HubSpot scopes",
        owner: "Agent",
        estimatedMinutes: 3,
        instructions:
          "List exact scopes (e.g., crm.objects.contacts.read, crm.objects.deals.write) and distinguish required scopes from optional_scope.",
      },
      {
        id: "hs-2",
        title: "Create App Developer Account & App in HubSpot",
        owner: "Human",
        estimatedMinutes: 10,
        instructions:
          "Sign up for a free HubSpot App Developer account, click 'Create app', open the 'Auth' tab, add Redirect URLs, and check matching scopes.",
        gotcha:
          "You cannot install a HubSpot app into the same App Developer portal—create a separate Developer Test Account inside the portal to test OAuth.",
      },
      {
        id: "hs-3",
        title: "Test refresh token rotation (30-minute access token TTL)",
        owner: "Agent",
        estimatedMinutes: 5,
        instructions:
          "HubSpot access tokens expire in 30 minutes; verify your token manager persists and refreshes via grant_type=refresh_token.",
      },
    ],
    commonBlockers: [
      "Mismatched scopes between the authorize URL and the HubSpot App Auth settings page trigger an immediate 'Couldn't complete the connection' error.",
      "Attempting to authorize with a Developer portal login instead of a standard CRM or Developer Test portal fails.",
    ],
    verificationStatus: "Verified via Official Docs",
    testedNotes:
      "Verified against HubSpot OAuth Quickstart docs: confirmed separate App Developer account requirement, 30-min access token expiry, and optional_scope behavior.",
    uncertainties: [
      "Listing on the public HubSpot App Marketplace requires a paid HubSpot tier or partner review and 2–4 weeks of QA.",
    ],
    sources: [
      {
        label: "HubSpot OAuth 2.0 Quickstart",
        url: "https://developers.hubspot.com/docs/api/working-with-oauth",
        status: "Verified",
        note: "Confirmed token URL, 30-minute TTL, and scope matching rule.",
      },
    ],
  },
  {
    id: "google-workspace",
    name: "Google Workspace (Gmail / Drive / Calendar)",
    website: "https://console.cloud.google.com",
    category: "Productivity & Email",
    difficulty: "Hard",
    setupEffort: "1–3 hours (Setup + Demo Video)",
    approvalWait: "3–5 days (Sensitive Scopes) / 2–6 weeks + $500–$4,500+ CASA Audit (Restricted Scopes)",
    requiresApproval: true,
    composioManagedNote: {
      available: true,
      whenToUseCustom:
        "Strongly prefer Composio-managed Google OAuth during MVP/early launch. Only create your own Google OAuth app when ready to invest weeks in Google OAuth verification and potential CASA Tier 2/3 security assessment for restricted Gmail/Drive scopes.",
    },
    developerPortalUrl: "https://console.cloud.google.com/apis/credentials",
    authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    callbackUrlRules: [
      "Authorized redirect URIs must be exact matches (no wildcards).",
      "Publishing status 'Testing' caps total authorized users at 100 manually allow-listed emails and expires refresh tokens after 7 days.",
    ],
    requiredArtifacts: [
      "Google Cloud Project with APIs enabled (Gmail API, Calendar API, etc.)",
      "Verified domain ownership in Google Search Console",
      "Public Privacy Policy & Homepage hosted on the verified domain",
      "Unlisted YouTube demo video showing the OAuth consent screen and scope usage",
    ],
    steps: [
      {
        id: "goog-1",
        title: "Classify requested scopes (Non-sensitive vs. Sensitive vs. Restricted)",
        owner: "Agent",
        estimatedMinutes: 4,
        instructions:
          "Audit every scope. Scopes like gmail.readonly or drive are 'Restricted' and trigger CASA security audit requirements; calendar.events is 'Sensitive' (brand + scope review without CASA).",
      },
      {
        id: "goog-2",
        title: "Configure OAuth Consent Screen & enable APIs in Google Cloud",
        owner: "Human",
        estimatedMinutes: 15,
        instructions:
          "In Google Cloud Console, enable target APIs, configure OAuth Consent Screen (External), add Privacy Policy/Homepage links, and add test user emails.",
        gotcha:
          "While in 'Testing' mode, refresh tokens expire every 7 days—do not mistake this for a code bug.",
      },
      {
        id: "goog-3",
        title: "Create OAuth 2.0 Client ID (Web Application)",
        owner: "Human",
        estimatedMinutes: 5,
        instructions:
          "Go to Credentials > Create Credentials > OAuth client ID > Web application, add Authorized redirect URIs, and download the JSON credentials.",
      },
      {
        id: "goog-4",
        title: "Record YouTube scope-justification video & submit for Verification",
        owner: "Human",
        estimatedMinutes: 60,
        instructions:
          "Record an English screen capture clearly showing the URL bar, Client ID in the consent popup, and how your app uses each requested scope, then submit in OAuth Consent Screen.",
      },
    ],
    commonBlockers: [
      "Unverified apps show an intimidating 'Google hasn't verified this app' warning screen and hard-block signups after 100 users.",
      "Requesting restricted Gmail/Drive scopes triggers a mandatory annual CASA security assessment by a Google-authorized lab.",
      "Refresh tokens are only returned on the first consent unless access_type=offline and prompt=consent are included in the auth URL.",
    ],
    verificationStatus: "Verified in Portal & Docs",
    testedNotes:
      "Verified directly in Google Cloud Console OAuth Consent Screen & Credentials UI: confirmed 100 test-user cap, 7-day Testing refresh token expiry, and Search Console domain verification gate.",
    uncertainties: [
      "CASA assessment fees and turnaround times depend on third-party lab selection and whether your app stores user data on backend servers.",
    ],
    sources: [
      {
        label: "Google OAuth 2.0 API Verification FAQ",
        url: "https://support.google.com/cloud/answer/13463073",
        status: "Verified",
        note: "Confirmed Sensitive vs. Restricted scope tiers and CASA requirements.",
      },
      {
        label: "Google OAuth 2.0 Web Server Flow",
        url: "https://developers.google.com/identity/protocols/oauth2/web-server",
        status: "Verified",
        note: "Confirmed access_type=offline and token endpoints.",
      },
    ],
  },
];
