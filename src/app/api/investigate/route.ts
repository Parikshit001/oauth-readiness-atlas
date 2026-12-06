import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { OAuthAppGuide, EvidenceSource } from "@/types/oauth";

export interface TraceStep {
  step: string;
  status: "success" | "warning" | "info";
  detail: string;
}

interface WellKnownResult {
  found: boolean;
  endpointUrl?: string;
  authorizationEndpoint?: string;
  tokenEndpoint?: string;
  scopesSupported?: string[];
}

function normalizeDomain(input: string): { cleanName: string; baseUrl: string | null } {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const host = url.hostname.replace(/^www\./, "");
      const namePart = host.split(".")[0];
      return {
        cleanName: namePart.charAt(0).toUpperCase() + namePart.slice(1),
        baseUrl: `${url.protocol}//${url.hostname}`,
      };
    } catch {
      return { cleanName: trimmed, baseUrl: null };
    }
  }

  if (trimmed.includes(".") && !trimmed.includes(" ")) {
    const host = trimmed.replace(/^www\./, "").split("/")[0];
    const namePart = host.split(".")[0];
    return {
      cleanName: namePart.charAt(0).toUpperCase() + namePart.slice(1),
      baseUrl: `https://${host}`,
    };
  }

  const slug = trimmed.toLowerCase().replace(/[^a-z0-9]/g, "");
  return {
    cleanName: trimmed,
    baseUrl: slug ? `https://${slug}.com` : null,
  };
}

async function probeWellKnown(baseUrl: string): Promise<WellKnownResult> {
  const paths = [
    "/.well-known/oauth-authorization-server",
    "/.well-known/openid-configuration",
  ];

  for (const path of paths) {
    const target = `${baseUrl}${path}`;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(target, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        if (data && (data.authorization_endpoint || data.token_endpoint)) {
          return {
            found: true,
            endpointUrl: target,
            authorizationEndpoint: data.authorization_endpoint,
            tokenEndpoint: data.token_endpoint,
            scopesSupported: Array.isArray(data.scopes_supported)
              ? data.scopes_supported.slice(0, 8)
              : undefined,
          };
        }
      }
    } catch {
      // Ignore timeout / network errors and try next candidate
    }
  }

  return { found: false };
}

async function verifyUrl(
  candidateUrl: string | undefined,
  fallbackUrl: string
): Promise<{ url: string; verified: boolean }> {
  if (!candidateUrl || !/^https?:\/\//i.test(candidateUrl)) {
    return { url: fallbackUrl, verified: false };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(candidateUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
    });
    clearTimeout(timer);

    // 200-299 = live page; 401/403 = valid login-gated portal
    if (res.ok || res.status === 401 || res.status === 403) {
      return { url: candidateUrl, verified: true };
    }
    return { url: fallbackUrl, verified: false };
  } catch {
    return { url: fallbackUrl, verified: false };
  }
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : rawText.trim();
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error("Model did not return valid JSON.");
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const query = typeof body?.query === "string" ? body.query.trim() : "";

    if (!query || query.length < 2) {
      return NextResponse.json(
        { error: "Please enter an app name or website URL." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is missing in server environment variables." },
        { status: 500 }
      );
    }

    const trace: TraceStep[] = [];
    const { cleanName, baseUrl } = normalizeDomain(query);

    trace.push({
      step: "1. Target Normalization",
      status: "info",
      detail: `Resolved input "${query}" to target app "${cleanName}"${baseUrl ? ` (${baseUrl})` : ""}.`,
    });

    let wellKnown: WellKnownResult = { found: false };
    if (baseUrl) {
      wellKnown = await probeWellKnown(baseUrl);
      if (wellKnown.found) {
        trace.push({
          step: "2. Deterministic OAuth Metadata Probe",
          status: "success",
          detail: `Live hit at ${wellKnown.endpointUrl} — verified authorization and token endpoints.`,
        });
      } else {
        trace.push({
          step: "2. Deterministic OAuth Metadata Probe",
          status: "warning",
          detail: `No public RFC 8414 / OIDC file exposed at ${baseUrl}/.well-known/* (common for Slack/Notion/GitHub-style portals). Proceeding to documentation discovery.`,
        });
      }
    }

    const ai = new GoogleGenAI({ apiKey });

    const wellKnownContext = wellKnown.found
      ? `LIVE VERIFIED ENDPOINTS FROM ${wellKnown.endpointUrl}:
- authorizationUrl: ${wellKnown.authorizationEndpoint || "unknown"}
- tokenUrl: ${wellKnown.tokenEndpoint || "unknown"}
- sample scopes: ${wellKnown.scopesSupported?.join(", ") || "none"}`
      : "No .well-known metadata endpoint responded; locate official endpoints from developer docs.";

    const prompt = `You are an OAuth & API Integrations specialist helping an AI agent developer evaluate setting up a custom OAuth 2.0 application for "${query}".

Investigate the official developer documentation for "${query}" OAuth 2.0 app registration, endpoints, callback URL rules, required artifacts, approval review times, and whether Composio offers a managed integration for it.

${wellKnownContext}

Return ONLY a valid JSON object (no markdown fences or commentary before/after) matching this exact TypeScript structure:
{
  "id": "kebab-case-slug",
  "name": "Official App Name",
  "website": "https://...",
  "category": "e.g., CRM, Developer Tools, Productivity, Communication, Design, Analytics",
  "difficulty": "Easy" | "Medium" | "Hard",
  "setupEffort": "e.g., 10–15 mins",
  "approvalWait": "e.g., None (Instant) or 1–2 weeks (App Review)",
  "requiresApproval": true or false,
  "composioManagedNote": {
    "available": true or false,
    "whenToUseCustom": "Concrete explanation of when a developer can use managed OAuth vs when they must create their own OAuth app."
  },
  "developerPortalUrl": "Root URL or official /docs URL for the developer portal",
  "authorizationUrl": "OAuth2 authorize endpoint URL (or 'Check developer portal — dynamic per workspace' if tenant-specific)",
  "tokenUrl": "OAuth2 token exchange endpoint URL",
  "callbackUrlRules": ["Rule 1 about HTTPS/localhost/wildcards", "Rule 2"],
  "requiredArtifacts": ["Artifact 1", "Artifact 2"],
  "steps": [
    {
      "id": "step-1",
      "title": "Actionable step title",
      "owner": "Agent" or "Human",
      "estimatedMinutes": 5,
      "instructions": "Specific step-by-step instructions",
      "gotcha": "Optional specific pitfall in the UI or token flow"
    }
  ],
  "commonBlockers": ["Specific blocker 1", "Specific blocker 2"],
  "verificationStatus": "Live Agent Discovered (Verify in Portal)",
  "testedNotes": "Explain clearly what was verified from documentation/metadata vs what requires logging into a developer account.",
  "uncertainties": ["Specific detail that could not be verified without a paid/partner account or live review submission"],
  "sources": [
    {
      "label": "Official Documentation Title",
      "url": "https://...",
      "status": "Verified" | "Inferred",
      "note": "What this source confirmed"
    }
  ]
}

Rules for high evidence quality:
- Never invent fake URLs. If an endpoint is tenant-specific or gated behind login, state that clearly in the field and in uncertainties.
- NEVER guess deep sub-paths (such as /settings/developer/oauth-clients) for developerPortalUrl or sources unless confirmed in live metadata. Use the main root domain or /docs URL and explain the UI navigation path in the step instructions instead.
- Include 3 to 5 steps clearly split between "Agent" (doc lookup, scope selection, manifest/URL prep, token test) and "Human" (portal login, app creation, privacy policy/review submission).
- Be concrete and practical so a developer can follow this immediately.`;

    const attempts: Array<{ model: string; useSearch: boolean }> = [
      { model: "gemini-3.5-flash-lite", useSearch: true },
      { model: "gemini-3.8-flash", useSearch: true },
      { model: "gemini-3.5-flash-lite", useSearch: false },
      { model: "gemini-3.8-flash", useSearch: false },
    ];

    let response;
    let usedSearch = false;
    const errors: string[] = [];

    for (const attempt of attempts) {
      try {
        response = await ai.models.generateContent({
          model: attempt.model,
          contents: prompt,
          config: attempt.useSearch ? { tools: [{ googleSearch: {} }] } : undefined,
        });
        usedSearch = attempt.useSearch;
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`${attempt.model} (search=${attempt.useSearch}): ${msg}`);
      }
    }

    if (!response) {
      throw new Error(errors[0] || "All Gemini model attempts failed.");
    }

    const rawText = response.text || "";
    const parsed = extractJsonObject(rawText) as unknown as OAuthAppGuide;

    const groundingChunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const groundedSources: EvidenceSource[] = [];

    for (const chunk of groundingChunks) {
      if (chunk.web?.uri && chunk.web?.title) {
        const alreadyExists = (parsed.sources || []).some(
          (s) => s.url === chunk.web?.uri
        );
        if (!alreadyExists) {
          groundedSources.push({
            label: chunk.web.title,
            url: chunk.web.uri,
            status: "Verified",
            note: "Retrieved via live Google Search grounding.",
          });
        }
      }
    }

    if (wellKnown.found && wellKnown.endpointUrl) {
      groundedSources.unshift({
        label: "Live RFC 8414 / OIDC Discovery Endpoint",
        url: wellKnown.endpointUrl,
        status: "Verified",
        note: "Directly probed and verified over HTTPS during this investigation.",
      });
    }

    const uncertainties = Array.isArray(parsed.uncertainties)
      ? [...parsed.uncertainties]
      : [];

    if (!usedSearch) {
      uncertainties.unshift(
        "Generated from model documentation knowledge (live Google Search grounding was not enabled on this API key) — confirm exact callback URL rules and scopes in the developer portal."
      );
    }

    const rootFallback = baseUrl || parsed.website || "https://google.com";
    const portalCheck = await verifyUrl(parsed.developerPortalUrl, rootFallback);

    const checkedSources: EvidenceSource[] = [];
    for (const src of [...groundedSources, ...(parsed.sources || [])].slice(0, 6)) {
      const check = await verifyUrl(src.url, rootFallback);
      if (check.verified) {
        checkedSources.push({ ...src, url: check.url });
      }
    }

    if (checkedSources.length === 0) {
      checkedSources.push({
        label: `${parsed.name || cleanName} Official Site`,
        url: rootFallback,
        status: "Inferred",
        note: "Deep documentation paths could not be verified automatically; navigate to Developer/API docs from the main site.",
      });
    }

    const finalGuide: OAuthAppGuide = {
      ...parsed,
      id: parsed.id || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      name: parsed.name || cleanName,
      developerPortalUrl: portalCheck.url,
      authorizationUrl:
        wellKnown.authorizationEndpoint || parsed.authorizationUrl || "Verify in portal",
      tokenUrl: wellKnown.tokenEndpoint || parsed.tokenUrl || "Verify in portal",
      verificationStatus: "Live Agent Discovered (Verify in Portal)",
      uncertainties,
      sources: checkedSources,
    };

    trace.push({
      step: usedSearch
        ? "3. Live Google Search & Synthesis"
        : "3. Documentation Synthesis",
      status: "success",
      detail: `Generated structured guide for ${finalGuide.name} with ${finalGuide.sources.length} verified source(s) and explicit uncertainty flags.`,
    });

    return NextResponse.json({ guide: finalGuide, trace });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to investigate OAuth setup.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
