import { OAuthAppGuide } from "@/types/oauth";

export function guideToMarkdown(guide: OAuthAppGuide): string {
  const stepsMd = guide.steps
    .map(
      (s, i) =>
        `${i + 1}. **[${s.owner.toUpperCase()}] ${s.title}** (~${s.estimatedMinutes} min)\n   - ${s.instructions}${
          s.gotcha ? `\n   - ⚠️ **Gotcha:** ${s.gotcha}` : ""
        }`
    )
    .join("\n\n");

  const blockersMd = guide.commonBlockers.map((b) => `- ${b}`).join("\n");
  const artifactsMd = guide.requiredArtifacts.map((a) => `- [ ] ${a}`).join("\n");
  const callbackMd = guide.callbackUrlRules.map((r) => `- ${r}`).join("\n");
  const uncertaintiesMd = guide.uncertainties.map((u) => `- ${u}`).join("\n");
  const sourcesMd = guide.sources
    .map((src) => `- [${src.label}](${src.url}) — **${src.status}**: ${src.note}`)
    .join("\n");

  return `# OAuth App Readiness & Setup Guide: ${guide.name}

- **Difficulty:** ${guide.difficulty}
- **Setup Effort:** ${guide.setupEffort}
- **Approval Wait:** ${guide.approvalWait}
- **Evidence Status:** ${guide.verificationStatus}
- **Developer Portal:** ${guide.developerPortalUrl}

## 1. Managed OAuth vs. Custom OAuth App
- **Composio Managed Available:** ${guide.composioManagedNote.available ? "Yes" : "No"}
- **When to Build Custom:** ${guide.composioManagedNote.whenToUseCustom}

## 2. Core Endpoints & Callback Rules
- **Authorization URL:** \`${guide.authorizationUrl}\`
- **Token URL:** \`${guide.tokenUrl}\`

**Callback URL Rules:**
${callbackMd}

## 3. Prerequisites Checklist
${artifactsMd}

## 4. Step-by-Step Execution Plan (Agent vs. Human)
${stepsMd}

## 5. Common Blockers & Approval Risks
${blockersMd}

## 6. Verification Log & Uncertainties
**What Was Tested:** ${guide.testedNotes}

**What Remains Uncertain:**
${uncertaintiesMd}

**Sources:**
${sourcesMd}
`;
}
