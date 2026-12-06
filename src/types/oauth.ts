export type DifficultyLevel = "Easy" | "Medium" | "Hard";

export type VerificationStatus =
  | "Verified in Portal & Docs"
  | "Verified via Official Docs"
  | "Live Agent Discovered (Verify in Portal)";

export interface GuideStep {
  id: string;
  title: string;
  owner: "Agent" | "Human";
  estimatedMinutes: number;
  instructions: string;
  gotcha?: string;
}

export interface EvidenceSource {
  label: string;
  url: string;
  status: "Verified" | "Inferred" | "Unverified";
  note: string;
}

export interface OAuthAppGuide {
  id: string;
  name: string;
  website: string;
  category: string;
  difficulty: DifficultyLevel;
  setupEffort: string;
  approvalWait: string;
  requiresApproval: boolean;
  composioManagedNote: {
    available: boolean;
    whenToUseCustom: string;
  };
  developerPortalUrl: string;
  authorizationUrl: string;
  tokenUrl: string;
  callbackUrlRules: string[];
  requiredArtifacts: string[];
  steps: GuideStep[];
  commonBlockers: string[];
  verificationStatus: VerificationStatus;
  testedNotes: string;
  uncertainties: string[];
  sources: EvidenceSource[];
}
