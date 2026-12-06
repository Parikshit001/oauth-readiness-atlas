"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Search,
  Share2,
  ShieldAlert,
  Sparkles,
  User,
} from "lucide-react";
import { CURATED_APPS } from "@/data/apps";
import { OAuthAppGuide, DifficultyLevel } from "@/types/oauth";
import { guideToMarkdown } from "@/lib/exportMarkdown";

interface TraceStep {
  step: string;
  status: "success" | "warning" | "info";
  detail: string;
}

function encodeCustomGuide(guide: OAuthAppGuide): string {
  try {
    const json = JSON.stringify(guide);
    return btoa(encodeURIComponent(json));
  } catch {
    return "";
  }
}

function decodeCustomGuide(encoded: string): OAuthAppGuide | null {
  try {
    const json = decodeURIComponent(atob(encoded));
    return JSON.parse(json) as OAuthAppGuide;
  } catch {
    return null;
  }
}

export default function OAuthReadinessAtlas() {
  const [apps, setApps] = useState<OAuthAppGuide[]>(CURATED_APPS);
  const [selectedId, setSelectedId] = useState<string>(CURATED_APPS[0].id);
  const [difficultyFilter, setDifficultyFilter] = useState<"All" | DifficultyLevel>("All");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [stepOwnerFilter, setStepOwnerFilter] = useState<"All" | "Agent" | "Human">("All");
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});

  // Live agent discovery state
  const [investigateQuery, setInvestigateQuery] = useState("");
  const [isInvestigating, setIsInvestigating] = useState(false);
  const [investigateError, setInvestigateError] = useState<string | null>(null);
  const [liveTrace, setLiveTrace] = useState<TraceStep[]>([]);

  // Feedback states for copy buttons
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedEndpoint, setCopiedEndpoint] = useState<string | null>(null);

  // Hydrate from URL query params (?app=slack or ?custom=...) on load
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const customParam = params.get("custom");
    const appParam = params.get("app");

    if (customParam) {
      const decoded = decodeCustomGuide(customParam);
      if (decoded && decoded.id && decoded.name) {
        setApps((prev) => {
          const exists = prev.some((a) => a.id === decoded.id);
          return exists ? prev : [decoded, ...prev];
        });
        setSelectedId(decoded.id);
        return;
      }
    }

    if (appParam) {
      const found = CURATED_APPS.find((a) => a.id === appParam);
      if (found) setSelectedId(found.id);
    }
  }, []);

  const selectedGuide = useMemo(
    () => apps.find((a) => a.id === selectedId) || apps[0],
    [apps, selectedId]
  );

  const filteredApps = useMemo(() => {
    return apps.filter((app) => {
      const matchesDifficulty =
        difficultyFilter === "All" || app.difficulty === difficultyFilter;
      const q = catalogSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        app.name.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q);
      return matchesDifficulty && matchesSearch;
    });
  }, [apps, difficultyFilter, catalogSearch]);

  const filteredSteps = useMemo(() => {
    if (!selectedGuide) return [];
    if (stepOwnerFilter === "All") return selectedGuide.steps;
    return selectedGuide.steps.filter((s) => s.owner === stepOwnerFilter);
  }, [selectedGuide, stepOwnerFilter]);

  function handleSelectGuide(guide: OAuthAppGuide) {
    setSelectedId(guide.id);
    setStepOwnerFilter("All");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      const isCurated = CURATED_APPS.some((c) => c.id === guide.id);
      if (isCurated) {
        url.searchParams.set("app", guide.id);
        url.searchParams.delete("custom");
      } else {
        url.searchParams.set("app", guide.id);
        const encoded = encodeCustomGuide(guide);
        if (encoded && encoded.length < 6000) {
          url.searchParams.set("custom", encoded);
        }
      }
      window.history.replaceState({}, "", url.toString());
    }
  }

  async function handleInvestigate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = investigateQuery.trim();
    if (!trimmed || isInvestigating) return;

    // If user typed an app already in our list, jump straight to it
    const existing = apps.find(
      (a) =>
        a.name.toLowerCase() === trimmed.toLowerCase() ||
        a.id === trimmed.toLowerCase()
    );
    if (existing) {
      handleSelectGuide(existing);
      setLiveTrace([
        {
          step: "Catalog Match",
          status: "success",
          detail: `Loaded existing guide for ${existing.name} (${existing.verificationStatus}).`,
        },
      ]);
      return;
    }

    setIsInvestigating(true);
    setInvestigateError(null);
    setLiveTrace([
      {
        step: "Initializing Agent",
        status: "info",
        detail: `Probing OAuth metadata and searching official developer documentation for "${trimmed}"...`,
      },
    ]);

    try {
      const res = await fetch("/api/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Investigation failed.");
      }

      const newGuide: OAuthAppGuide = data.guide;
      setLiveTrace(data.trace || []);
      setApps((prev) => {
        const filtered = prev.filter((item) => item.id !== newGuide.id);
        return [newGuide, ...filtered];
      });
      handleSelectGuide(newGuide);
      setInvestigateQuery("");
    } catch (err) {
      setInvestigateError(
        err instanceof Error ? err.message : "Could not investigate app."
      );
    } finally {
      setIsInvestigating(false);
    }
  }

  async function handleCopyMarkdown() {
    const md = guideToMarkdown(selectedGuide);
    await navigator.clipboard.writeText(md);
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2000);
  }

  function handleDownloadMarkdown() {
    const md = guideToMarkdown(selectedGuide);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedGuide.id}-oauth-guide.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopyShareLink() {
    if (typeof window === "undefined") return;
    await navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  async function handleCopyText(label: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedEndpoint(label);
    setTimeout(() => setCopiedEndpoint(null), 1500);
  }

  function toggleStep(stepId: string) {
    setCompletedSteps((prev) => ({ ...prev, [stepId]: !prev[stepId] }));
  }

  function getDifficultyBadge(diff: DifficultyLevel) {
    switch (diff) {
      case "Easy":
        return "bg-emerald-50 text-emerald-800 border-emerald-200";
      case "Medium":
        return "bg-amber-50 text-amber-800 border-amber-200";
      case "Hard":
        return "bg-rose-50 text-rose-800 border-rose-200";
    }
  }

  const agentStepCount = selectedGuide.steps.filter((s) => s.owner === "Agent").length;
  const humanStepCount = selectedGuide.steps.filter((s) => s.owner === "Human").length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Header & Live Agent Investigator */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center px-2 py-0.5 text-xs font-mono font-semibold bg-slate-900 text-white rounded">
                  OAUTH ATLAS
                </span>
                <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                  Integration Setup &amp; Approval Readiness
                </h1>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                6 verified benchmark guides (100-app catalog model) + live agent discovery for any unfamiliar app.
              </p>
            </div>

            {/* Live Unfamiliar App Search Form */}
            <form onSubmit={handleInvestigate} className="flex-1 max-w-xl">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Sparkles className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={investigateQuery}
                    onChange={(e) => setInvestigateQuery(e.target.value)}
                    placeholder="Investigate any app live (e.g. Airtable, Cal.com, Figma)..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-stone-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
                    disabled={isInvestigating}
                  />
                </div>
                <button
                  type="submit"
                  disabled={isInvestigating || !investigateQuery.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
                >
                  {isInvestigating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Investigating...
                    </>
                  ) : (
                    <>
                      Generate Guide
                      <ArrowUpRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Live Agent Trace Banner */}
          {(liveTrace.length > 0 || investigateError) && (
            <div className="mt-3 pt-3 border-t border-slate-100">
              {investigateError ? (
                <div className="flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{investigateError}</span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="font-mono font-semibold text-slate-500 uppercase">
                    Agent Trace:
                  </span>
                  {liveTrace.map((t, idx) => (
                    <div
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 text-slate-700"
                    >
                      {t.status === "success" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : t.status === "warning" ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      ) : (
                        <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      )}
                      <span className="font-medium">{t.step}:</span>
                      <span className="text-slate-600">{t.detail}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main Content Grid */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Sidebar: App Library */}
        <aside className="lg:col-span-4 xl:col-span-3 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-500">
                OAuth App Library ({apps.length})
              </h2>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Filter library..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-stone-50 border border-slate-200 rounded focus:outline-none focus:border-slate-400"
              />
            </div>

            <div className="flex gap-1">
              {(["All", "Easy", "Medium", "Hard"] as const).map((level) => (
                <button
                  key={level}
                  onClick={() => setDifficultyFilter(level)}
                  className={`flex-1 py-1 text-xs font-medium rounded border transition-colors ${
                    difficultyFilter === level
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>

            <div className="divide-y divide-slate-100 border-t border-slate-100 -mx-3.5">
              {filteredApps.map((app) => {
                const isSelected = app.id === selectedGuide.id;
                const isLiveGenerated =
                  app.verificationStatus === "Live Agent Discovered (Verify in Portal)";
                return (
                  <button
                    key={app.id}
                    onClick={() => handleSelectGuide(app)}
                    className={`w-full text-left px-3.5 py-3 transition-colors flex flex-col gap-1.5 ${
                      isSelected
                        ? "bg-slate-900 text-white"
                        : "hover:bg-stone-50 text-slate-900"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-sm truncate">
                        {app.name}
                      </span>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded border shrink-0 ${
                          isSelected
                            ? "bg-slate-800 text-slate-100 border-slate-700"
                            : getDifficultyBadge(app.difficulty)
                        }`}
                      >
                        {app.difficulty}
                      </span>
                    </div>
                    <div
                      className={`flex items-center justify-between text-xs ${
                        isSelected ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      <span className="truncate">{app.category}</span>
                      {isLiveGenerated && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                          Live
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-[11px] flex items-center gap-1 ${
                        isSelected ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      <Clock className="w-3 h-3 shrink-0" />
                      <span className="truncate">Wait: {app.approvalWait}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Legend Box */}
          <div className="bg-white border border-slate-200 rounded-lg p-3.5 text-xs text-slate-600 space-y-2">
            <div className="font-semibold text-slate-900">How to read these guides</div>
            <p className="leading-relaxed">
              Every guide separates <strong>setup effort</strong> (developer work) from{" "}
              <strong>approval wait</strong> (provider review queue), and splits tasks between{" "}
              <span className="font-mono text-slate-900">Agent</span> and{" "}
              <span className="font-mono text-slate-900">Human</span>.
            </p>
          </div>
        </aside>

        {/* Right Detail Panel */}
        <section className="lg:col-span-8 xl:col-span-9 space-y-6">
          {/* Guide Header Card */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    {selectedGuide.name}
                  </h2>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${getDifficultyBadge(
                      selectedGuide.difficulty
                    )}`}
                  >
                    {selectedGuide.difficulty} Setup
                  </span>
                  <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                    {selectedGuide.verificationStatus}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-slate-500">
                  <span>Category: {selectedGuide.category}</span>
                  <a
                    href={selectedGuide.developerPortalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-slate-900 font-medium underline underline-offset-2 hover:text-slate-600"
                  >
                    Open Developer Portal
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Share & Export Controls */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-50 text-slate-700"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Link Copied
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      Share Link
                    </>
                  )}
                </button>
                <button
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-50 text-slate-700"
                >
                  {copiedMarkdown ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied MD
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Markdown
                    </>
                  )}
                </button>
                <button
                  onClick={handleDownloadMarkdown}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  .md
                </button>
              </div>
            </div>

            {/* 4 Key Triage Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100">
              <div className="p-3 rounded-md bg-stone-50 border border-slate-200/80">
                <div className="text-[11px] font-mono uppercase text-slate-500">
                  Developer Setup Effort
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-1">
                  {selectedGuide.setupEffort}
                </div>
              </div>
              <div className="p-3 rounded-md bg-stone-50 border border-slate-200/80">
                <div className="text-[11px] font-mono uppercase text-slate-500">
                  Provider Approval Wait
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-1">
                  {selectedGuide.approvalWait}
                </div>
              </div>
              <div className="p-3 rounded-md bg-stone-50 border border-slate-200/80">
                <div className="text-[11px] font-mono uppercase text-slate-500">
                  Execution Split
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-1">
                  {agentStepCount} Agent / {humanStepCount} Human steps
                </div>
              </div>
              <div className="p-3 rounded-md bg-stone-50 border border-slate-200/80">
                <div className="text-[11px] font-mono uppercase text-slate-500">
                  Managed OAuth Alternative
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-1">
                  {selectedGuide.composioManagedNote.available
                    ? "Available (Instant Dev)"
                    : "Custom App Required"}
                </div>
              </div>
            </div>

            {/* Managed vs Custom Context Callout */}
            <div className="mt-4 p-3.5 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
              <span className="font-semibold text-slate-900">
                Managed OAuth vs. Custom OAuth App:{" "}
              </span>
              {selectedGuide.composioManagedNote.whenToUseCustom}
            </div>
          </div>

          {/* Technical Reference: Endpoints, Callback Rules, Artifacts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-500" />
                OAuth Endpoints &amp; Callback Rules
              </h3>

              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="text-slate-500 mb-1">Authorization URL</div>
                  <div className="flex items-center justify-between gap-2 p-2 rounded bg-stone-50 border border-slate-200 font-mono text-[11px] break-all">
                    <span>{selectedGuide.authorizationUrl}</span>
                    <button
                      onClick={() =>
                        handleCopyText("auth", selectedGuide.authorizationUrl)
                      }
                      className="text-slate-500 hover:text-slate-900 shrink-0"
                      title="Copy URL"
                    >
                      {copiedEndpoint === "auth" ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-slate-500 mb-1">Token Exchange URL</div>
                  <div className="flex items-center justify-between gap-2 p-2 rounded bg-stone-50 border border-slate-200 font-mono text-[11px] break-all">
                    <span>{selectedGuide.tokenUrl}</span>
                    <button
                      onClick={() =>
                        handleCopyText("token", selectedGuide.tokenUrl)
                      }
                      className="text-slate-500 hover:text-slate-900 shrink-0"
                      title="Copy URL"
                    >
                      {copiedEndpoint === "token" ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-1.5">
                  Redirect / Callback URI Rules
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                  {selectedGuide.callbackUrlRules.map((rule, i) => (
                    <li key={i}>{rule}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                Required Artifacts &amp; Common Blockers
              </h3>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-1.5">
                  Prepare Before Starting
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                  {selectedGuide.requiredArtifacts.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <div className="text-xs font-medium text-rose-800 mb-1.5">
                  What Usually Blocks Approval or Launch
                </div>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {selectedGuide.commonBlockers.map((blocker, i) => (
                    <li
                      key={i}
                      className="p-2 rounded bg-rose-50/70 border border-rose-100 leading-relaxed"
                    >
                      {blocker}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Step-by-Step Execution Plan (Agent vs Human) */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Actionable Setup Checklist (Agent vs. Human Handoff)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any step to mark progress. Filter by owner to see what an AI agent can automate vs. where you must take over.
                </p>
              </div>

              <div className="inline-flex rounded-md border border-slate-200 p-0.5 bg-stone-50 self-start">
                {(["All", "Agent", "Human"] as const).map((owner) => (
                  <button
                    key={owner}
                    onClick={() => setStepOwnerFilter(owner)}
                    className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                      stepOwnerFilter === owner
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {owner === "All" ? "All Steps" : `${owner} Only`}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {filteredSteps.map((step, index) => {
                const isDone = !!completedSteps[step.id];
                const isAgent = step.owner === "Agent";
                return (
                  <div
                    key={step.id}
                    onClick={() => toggleStep(step.id)}
                    className={`p-4 rounded-lg border transition-all cursor-pointer ${
                      isDone
                        ? "bg-stone-50 border-slate-200 opacity-75"
                        : "bg-white border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isDone}
                        onChange={() => {}}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div
                            className={`text-sm font-semibold ${
                              isDone ? "line-through text-slate-500" : "text-slate-900"
                            }`}
                          >
                            {index + 1}. {step.title}
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded border ${
                                isAgent
                                  ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                                  : "bg-slate-100 text-slate-800 border-slate-200"
                              }`}
                            >
                              {isAgent ? (
                                <Bot className="w-3 h-3" />
                              ) : (
                                <User className="w-3 h-3" />
                              )}
                              {step.owner}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500">
                              ~{step.estimatedMinutes}m
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                          {step.instructions}
                        </p>
                        {step.gotcha && (
                          <div className="mt-2 p-2.5 rounded bg-amber-50 border border-amber-200/80 text-xs text-amber-900 flex items-start gap-2">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                            <span>
                              <strong>Portal Gotcha:</strong> {step.gotcha}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Evidence, Testing Log & Uncertainties */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Evidence Judgment: What Was Tested vs. What Remains Uncertain
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-md bg-emerald-50/50 border border-emerald-200/80 space-y-1.5">
                <div className="font-semibold text-emerald-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Verified Findings
                </div>
                <p className="text-slate-700 leading-relaxed">
                  {selectedGuide.testedNotes}
                </p>
              </div>

              <div className="p-3.5 rounded-md bg-amber-50/50 border border-amber-200/80 space-y-1.5">
                <div className="font-semibold text-amber-900 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Uncertain / Requires Live Portal Account
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {selectedGuide.uncertainties.map((u, i) => (
                    <li key={i}>{u}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-700 mb-2">
                Primary Sources &amp; Grounding Citations
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {selectedGuide.sources.map((src, idx) => (
                  <div
                    key={idx}
                    className="p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                  >
                    <div>
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-slate-900 hover:underline inline-flex items-center gap-1"
                      >
                        {src.label}
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </a>
                      <p className="text-slate-500 mt-0.5">{src.note}</p>
                    </div>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 self-start sm:self-center shrink-0">
                      {src.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
