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
  Info,
  Loader2,
  Search,
  Share2,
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
    return btoa(encodeURIComponent(JSON.stringify(guide)));
  } catch {
    return "";
  }
}

function decodeCustomGuide(encoded: string): OAuthAppGuide | null {
  try {
    return JSON.parse(decodeURIComponent(atob(encoded))) as OAuthAppGuide;
  } catch {
    return null;
  }
}

const QUICK_SAMPLE_APPS = ["Cal.com", "Figma", "Shopify"];

export default function OAuthReadinessAtlas() {
  const [apps, setApps] = useState<OAuthAppGuide[]>(CURATED_APPS);
  const [selectedId, setSelectedId] = useState<string>(CURATED_APPS[0].id);
  const [difficultyFilter, setDifficultyFilter] = useState<"All" | DifficultyLevel>("All");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [stepOwnerFilter, setStepOwnerFilter] = useState<"All" | "Agent" | "Human">("All");
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});

  const [investigateQuery, setInvestigateQuery] = useState("");
  const [isInvestigating, setIsInvestigating] = useState(false);
  const [investigateError, setInvestigateError] = useState<string | null>(null);
  const [liveTrace, setLiveTrace] = useState<TraceStep[]>([]);

  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedEndpoint, setCopiedEndpoint] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const customParam = params.get("custom");
    const appParam = params.get("app");

    if (customParam) {
      const decoded = decodeCustomGuide(customParam);
      if (decoded && decoded.id && decoded.name) {
        setApps((prev) =>
          prev.some((a) => a.id === decoded.id) ? prev : [decoded, ...prev]
        );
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
        if (encoded) {
          url.searchParams.set("custom", encoded);
        }
      }
      window.history.replaceState({}, "", url.toString());
    }
  }

  async function runInvestigation(targetQuery: string) {
    const trimmed = targetQuery.trim();
    if (!trimmed || isInvestigating) return;

    const existing = apps.find(
      (a) =>
        a.name.toLowerCase() === trimmed.toLowerCase() ||
        a.id === trimmed.toLowerCase()
    );
    if (existing) {
      handleSelectGuide(existing);
      setLiveTrace([
        {
          step: "Catalog",
          status: "success",
          detail: `Loaded benchmark guide for ${existing.name}.`,
        },
      ]);
      return;
    }

    setInvestigateQuery(trimmed);
    setIsInvestigating(true);
    setInvestigateError(null);
    setLiveTrace([
      {
        step: "Probing",
        status: "info",
        detail: `Checking /.well-known/oauth-authorization-server and docs for "${trimmed}"...`,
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
      setApps((prev) => [newGuide, ...prev.filter((item) => item.id !== newGuide.id)]);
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

  function handleInvestigateSubmit(e: React.FormEvent) {
    e.preventDefault();
    runInvestigation(investigateQuery);
  }

  async function handleCopyMarkdown() {
    await navigator.clipboard.writeText(guideToMarkdown(selectedGuide));
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2000);
  }

  function handleDownloadMarkdown() {
    const blob = new Blob([guideToMarkdown(selectedGuide)], {
      type: "text/markdown;charset=utf-8",
    });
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

  function getDifficultyColor(diff: DifficultyLevel) {
    switch (diff) {
      case "Easy":
        return "text-emerald-700 bg-emerald-50 border-emerald-200";
      case "Medium":
        return "text-amber-800 bg-amber-50 border-amber-200";
      case "Hard":
        return "text-rose-700 bg-rose-50 border-rose-200";
    }
  }

  const agentStepCount = selectedGuide.steps.filter((s) => s.owner === "Agent").length;
  const humanStepCount = selectedGuide.steps.filter((s) => s.owner === "Human").length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-base font-bold tracking-tight text-slate-900">
                  OAuth Readiness Atlas
                </h1>
                <span className="text-xs text-slate-400">/</span>
                <span className="text-xs text-slate-500">
                  Provider OAuth Setup &amp; Review Guide
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Compare setup effort, provider approval queues, and Agent vs. Human steps across apps.
              </p>
            </div>

            <div className="flex-1 max-w-xl">
              <form onSubmit={handleInvestigateSubmit} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={investigateQuery}
                    onChange={(e) => setInvestigateQuery(e.target.value)}
                    placeholder="Check an unfamiliar app or domain (e.g. airtable.com)..."
                    className="w-full pl-8 pr-3 py-1.5 text-sm bg-[#F8F8F7] border border-slate-300 rounded focus:outline-none focus:border-slate-900 focus:bg-white"
                    disabled={isInvestigating}
                  />
                </div>
                <button
                  type="submit"
                  disabled={isInvestigating || !investigateQuery.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium bg-slate-900 text-white rounded hover:bg-slate-800 disabled:opacity-40 transition-colors shrink-0"
                >
                  {isInvestigating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Checking...
                    </>
                  ) : (
                    <>
                      Inspect App
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>

              <div className="flex items-center gap-2.5 mt-1.5 text-[11px] text-slate-500">
                <span>Examples:</span>
                {QUICK_SAMPLE_APPS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    disabled={isInvestigating}
                    onClick={() => runInvestigation(sample)}
                    className="text-slate-700 hover:text-slate-900 underline underline-offset-2 disabled:opacity-50"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {(liveTrace.length > 0 || investigateError) && (
            <div className="mt-3 pt-3 border-t border-slate-100 text-xs">
              {investigateError ? (
                <div className="flex items-center gap-2 text-rose-700 bg-rose-50 px-3 py-1.5 rounded">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{investigateError}</span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {liveTrace.map((t, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 text-slate-700"
                    >
                      {t.status === "success" ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                      ) : t.status === "warning" ? (
                        <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                      ) : (
                        <Info className="w-3 h-3 text-slate-500 shrink-0" />
                      )}
                      <strong className="font-medium">{t.step}:</strong> {t.detail}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main Split Workbench */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Index */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="p-3 border-b border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                App Catalog ({apps.length})
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Filter apps..."
                className="w-full pl-8 pr-2.5 py-1 text-xs bg-[#F8F8F7] border border-slate-200 rounded focus:outline-none focus:border-slate-400"
              />
            </div>

            <div className="grid grid-cols-4 gap-1">
              {(["All", "Easy", "Medium", "Hard"] as const).map((level) => (
                <button
                  key={level}
                  onClick={() => setDifficultyFilter(level)}
                  className={`py-1 text-[11px] font-medium rounded transition-colors ${
                    difficultyFilter === level
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredApps.map((app) => {
              const isSelected = app.id === selectedGuide.id;
              const isLive =
                app.verificationStatus === "Live Agent Discovered (Verify in Portal)";
              return (
                <button
                  key={app.id}
                  onClick={() => handleSelectGuide(app)}
                  className={`w-full text-left px-3.5 py-2.5 transition-colors flex flex-col gap-1 ${
                    isSelected
                      ? "bg-slate-900 text-white"
                      : "hover:bg-slate-50 text-slate-900"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs truncate">{app.name}</span>
                    <span
                      className={`text-[10px] font-medium px-1.5 py-0.5 rounded border shrink-0 ${
                        isSelected
                          ? "bg-slate-800 text-slate-200 border-slate-700"
                          : getDifficultyColor(app.difficulty)
                      }`}
                    >
                      {app.difficulty}
                    </span>
                  </div>
                  <div
                    className={`flex items-center justify-between text-[11px] ${
                      isSelected ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    <span className="truncate">{app.category}</span>
                    {isLive && (
                      <span className="text-[10px] font-medium text-sky-400">Live</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Guide Sheet */}
        <article className="lg:col-span-8 xl:col-span-9 bg-white border border-slate-200 rounded-md divide-y divide-slate-200/80">
          {/* Section 1: Title, Triage Strip & Actions */}
          <div className="p-6">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    {selectedGuide.name}
                  </h2>
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded border ${getDifficultyColor(
                      selectedGuide.difficulty
                    )}`}
                  >
                    {selectedGuide.difficulty}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    {selectedGuide.verificationStatus}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-500">
                  <span>{selectedGuide.category}</span>
                  <span>·</span>
                  <a
                    href={selectedGuide.developerPortalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-slate-900 font-medium hover:underline"
                  >
                    Developer Portal
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded hover:bg-slate-50 text-slate-700"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      Share
                    </>
                  )}
                </button>
                <button
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded hover:bg-slate-50 text-slate-700"
                >
                  {copiedMarkdown ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied MD
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Markdown
                    </>
                  )}
                </button>
                <button
                  onClick={handleDownloadMarkdown}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  .md
                </button>
              </div>
            </div>

            {/* Clean 4-Column Triage Strip */}
            <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mt-6 pt-5 border-t border-slate-100 text-xs">
              <div>
                <dt className="text-[11px] font-medium text-slate-500">
                  Setup Effort
                </dt>
                <dd className="font-semibold text-slate-900 mt-0.5 text-sm">
                  {selectedGuide.setupEffort}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-slate-500">
                  Approval Wait
                </dt>
                <dd className="font-semibold text-slate-900 mt-0.5 text-sm leading-snug">
                  {selectedGuide.approvalWait}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-slate-500">
                  Execution Split
                </dt>
                <dd className="font-semibold text-slate-900 mt-0.5 text-sm">
                  {agentStepCount} Agent · {humanStepCount} Human
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-slate-500">
                  Managed OAuth
                </dt>
                <dd className="font-semibold text-slate-900 mt-0.5 text-sm">
                  {selectedGuide.composioManagedNote.available
                    ? "Available for Dev"
                    : "Custom App Required"}
                </dd>
              </div>
            </dl>

            {/* Single Consolidated Connection Model & Managed vs Custom Callout */}
            <div className="mt-5 pl-3.5 border-l-2 border-slate-900 text-xs text-slate-600 leading-relaxed space-y-1">
              <p>
                <strong className="text-slate-900">Connection Model &amp; Managed vs. Custom: </strong>
                A provider OAuth app binds your{" "}
                <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">
                  Client ID
                </code>{" "}
                to every end-user connection token (migrating from managed OAuth to a custom app later requires existing users to re-authenticate).
              </p>
              <p>{selectedGuide.composioManagedNote.whenToUseCustom}</p>
            </div>
          </div>

          {/* Section 2: Technical Specs & Blockers */}
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h3 className="text-xs font-semibold text-slate-900">
                Endpoints &amp; Callback Rules
              </h3>

              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="text-[11px] text-slate-500 mb-1">Authorization URL</div>
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#F8F8F7] border border-slate-200 font-mono text-[11px] break-all">
                    <span>{selectedGuide.authorizationUrl}</span>
                    <button
                      onClick={() =>
                        handleCopyText("auth", selectedGuide.authorizationUrl)
                      }
                      className="text-slate-400 hover:text-slate-900 shrink-0"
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
                  <div className="text-[11px] text-slate-500 mb-1">Token Exchange URL</div>
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#F8F8F7] border border-slate-200 font-mono text-[11px] break-all">
                    <span>{selectedGuide.tokenUrl}</span>
                    <button
                      onClick={() =>
                        handleCopyText("token", selectedGuide.tokenUrl)
                      }
                      className="text-slate-400 hover:text-slate-900 shrink-0"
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
                  Redirect URI Rules
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                  {selectedGuide.callbackUrlRules.map((rule, i) => (
                    <li key={i}>{rule}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-semibold text-slate-900">
                Prerequisites &amp; Approval Blockers
              </h3>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-1.5">
                  Required Before Starting
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                  {selectedGuide.requiredArtifacts.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-2">
                <div className="text-xs font-medium text-rose-800 mb-1.5">
                  Common Blockers
                </div>
                <ul className="space-y-2 text-xs text-slate-700">
                  {selectedGuide.commonBlockers.map((blocker, i) => (
                    <li
                      key={i}
                      className="pl-3 border-l-2 border-rose-400 py-0.5 leading-relaxed"
                    >
                      {blocker}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Section 3: Actionable Checklist */}
          <div className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Execution Checklist (Agent vs. Human Handoff)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Track setup progress and isolate steps an AI agent can automate.
                </p>
              </div>

              <div className="inline-flex rounded border border-slate-200 p-0.5 bg-[#F8F8F7] self-start">
                {(["All", "Agent", "Human"] as const).map((owner) => (
                  <button
                    key={owner}
                    onClick={() => setStepOwnerFilter(owner)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                      stepOwnerFilter === owner
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {owner === "All" ? "All" : `${owner} Only`}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-100 border-t border-b border-slate-100">
              {filteredSteps.map((step, index) => {
                const isDone = !!completedSteps[step.id];
                const isAgent = step.owner === "Agent";
                return (
                  <div
                    key={step.id}
                    onClick={() =>
                      setCompletedSteps((prev) => ({
                        ...prev,
                        [step.id]: !prev[step.id],
                      }))
                    }
                    className={`py-3.5 transition-opacity cursor-pointer ${
                      isDone ? "opacity-50" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isDone}
                        onChange={() => {}}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              isDone ? "line-through text-slate-500" : "text-slate-900"
                            }`}
                          >
                            {index + 1}. {step.title}
                          </span>
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded ${
                                isAgent
                                  ? "bg-slate-900 text-white"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {isAgent ? (
                                <Bot className="w-3 h-3" />
                              ) : (
                                <User className="w-3 h-3" />
                              )}
                              {step.owner}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {step.estimatedMinutes}m
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {step.instructions}
                        </p>
                        {step.gotcha && (
                          <p className="mt-2 pl-2.5 border-l-2 border-amber-400 text-xs text-amber-900">
                            <strong>Gotcha:</strong> {step.gotcha}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 4: Evidence & Sources */}
          <div className="p-6 space-y-4">
            <h3 className="text-xs font-semibold text-slate-900">
              Evidence &amp; Verification Status
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="pl-3 border-l-2 border-emerald-500 space-y-1">
                <div className="font-semibold text-slate-900">Verified Findings</div>
                <p className="text-slate-600 leading-relaxed">
                  {selectedGuide.testedNotes}
                </p>
              </div>

              <div className="pl-3 border-l-2 border-amber-500 space-y-1">
                <div className="font-semibold text-slate-900">
                  Uncertain / Unverified
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  {selectedGuide.uncertainties.map((u, i) => (
                    <li key={i}>{u}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-2">
              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {selectedGuide.sources.map((src, idx) => (
                  <div
                    key={idx}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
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
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0 self-start sm:self-center">
                      {src.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </article>
      </main>
    </div>
  );
}
