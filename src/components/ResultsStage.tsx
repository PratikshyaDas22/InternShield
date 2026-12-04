import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Info,
  MousePointerClick,
  RotateCcw,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  CategoryLevel,
  EvidenceItem,
  ForensicAnalysisResponse,
  OverallRiskClassification,
} from '../types/forensics';

interface ResultsStageProps {
  result: ForensicAnalysisResponse;
  onVerifyAnother: () => void;
}

interface TextSegment {
  type: 'text' | 'evidence';
  content: string;
  evidence?: EvidenceItem;
}

function getRiskTier(score: number, classification: OverallRiskClassification) {
  if (score >= 90) {
    return {
      emoji: '😱',
      border: '#E88800',
      aura: '0 0 16px rgba(232, 136, 0, 0.65), inset 0 0 8px rgba(255, 75, 43, 0.35)',
      accentColor: '#E88800',
      title: `${classification} (${score}/100)`,
    };
  }
  if (score >= 70) {
    return {
      emoji: '😟',
      border: '#ff9812',
      aura: '0 0 14px rgba(255, 152, 18, 0.6), inset 0 0 6px rgba(232, 136, 0, 0.3)',
      accentColor: '#ff9812',
      title: `${classification} (${score}/100)`,
    };
  }
  if (score >= 30) {
    return {
      emoji: '😐',
      border: '#E88800',
      aura: '0 0 12px rgba(232, 136, 0, 0.45)',
      accentColor: '#E88800',
      title: `${classification} (${score}/100)`,
    };
  }
  if (score >= 20) {
    return {
      emoji: '🙂',
      border: '#ffb872',
      aura: '0 0 10px rgba(255, 184, 114, 0.4)',
      accentColor: '#ffb872',
      title: `${classification} (${score}/100)`,
    };
  }
  return {
    emoji: '😎',
    border: '#34d399',
    aura: '0 0 12px rgba(52, 211, 153, 0.45), inset 0 0 6px rgba(110, 231, 183, 0.25)',
    accentColor: '#34d399',
    title: `${classification} (${score}/100)`,
  };
}

function getLevelStyle(level: CategoryLevel) {
  if (level === 'High') {
    return 'bg-[#E88800] text-[#250821] border-[#DDE3E8]';
  }
  if (level === 'Medium') {
    return 'bg-[#ffb872]/20 text-[#ffb872] border-[#E88800]';
  }
  return 'bg-emerald-400/15 text-emerald-300 border-emerald-400/60';
}

function buildHighlightedSegments(
  sourceText: string,
  evidenceItems: EvidenceItem[]
): TextSegment[] {
  if (!evidenceItems.length) {
    return [{ type: 'text', content: sourceText }];
  }

  interface Span {
    start: number;
    end: number;
    evidence: EvidenceItem;
  }

  const lowerSource = sourceText.toLowerCase();
  const spans: Span[] = [];

  for (const item of evidenceItems) {
    const target = item.phrase.trim();
    if (!target) continue;

    let idx = sourceText.indexOf(target);
    if (idx === -1) {
      idx = lowerSource.indexOf(target.toLowerCase());
    }
    if (idx === -1) continue;

    const end = idx + target.length;
    const overlaps = spans.some((s) => !(end <= s.start || idx >= s.end));
    if (!overlaps) {
      spans.push({ start: idx, end, evidence: item });
    }
  }

  spans.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({ type: 'text', content: sourceText.slice(cursor, span.start) });
    }
    segments.push({
      type: 'evidence',
      content: sourceText.slice(span.start, span.end),
      evidence: span.evidence,
    });
    cursor = span.end;
  }

  if (cursor < sourceText.length) {
    segments.push({ type: 'text', content: sourceText.slice(cursor) });
  }

  return segments;
}

export function ResultsStage({ result, onVerifyAnother }: ResultsStageProps) {
  const defaultSelectedId = useMemo(() => {
    if (!result.evidenceItems.length) return null;
    const sorted = [...result.evidenceItems].sort((a, b) => b.score - a.score);
    return sorted[0].id;
  }, [result.evidenceItems]);

  const [selectedId, setSelectedId] = useState<number | null>(defaultSelectedId);

  useEffect(() => {
    setSelectedId(defaultSelectedId);
  }, [defaultSelectedId]);

  const riskTier = getRiskTier(result.overallScore, result.overallClassification);
  const circumference = 238.76;
  const dashOffset = circumference * (1 - result.overallScore / 100);

  const segments = useMemo(
    () => buildHighlightedSegments(result.submittedMessage, result.evidenceItems),
    [result.submittedMessage, result.evidenceItems]
  );

  const categoryByKey = useMemo(
    () => new Map(result.categories.map((cat) => [cat.key, cat])),
    [result.categories]
  );

  const getSyncedEvidenceScore = (ev: EvidenceItem) =>
    categoryByKey.get(ev.categoryKey)?.score ?? ev.score;

  const getSyncedEvidenceLevel = (ev: EvidenceItem) =>
    categoryByKey.get(ev.categoryKey)?.classification ?? ev.classification;

  const activeEvidence =
    selectedId !== null
      ? (result.evidenceItems.find((e) => e.id === selectedId) ?? null)
      : null;

  const headerEntity =
    result.extractedDetails.companyNames[0] ||
    result.extractedDetails.emailAddresses[0] ||
    'SUBMITTED CORRESPONDENCE';

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8 relative z-20">
      {/* A. OVERALL RISK INDICATOR + D. RISK EMOJI */}
      <section className="flex flex-col md:flex-row items-center justify-between gap-6 p-6 sm:p-8 bg-[#3A0F34] border-2 border-[#DDE3E8] brutal-shadow">
        <div className="space-y-3 text-center md:text-left max-w-2xl">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[#250821] border border-[#E88800]/60 text-[#E88800] font-mono text-xs uppercase tracking-widest font-bold">
            <span className="w-2 h-2 rounded-full bg-[#E88800]" />
            <span>ANALYSIS COMPLETE</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-[#DDE3E8] uppercase leading-none">
            THREAT ANALYSIS
          </h1>
          <p className="font-mono text-xs sm:text-sm text-[#A5B0B9] uppercase tracking-wider tabular-nums">
            Preliminary Risk Indicator:{' '}
            <span className="font-bold" style={{ color: riskTier.accentColor }}>
              {result.overallClassification.toUpperCase()} ({result.overallScore} / 100)
            </span>
          </p>
          <p className="font-sans text-sm text-[#DDE3E8] leading-relaxed">
            {result.summary}
          </p>
          <p className="text-xs text-[#A5B0B9] font-sans border-l-2 border-[#E88800]/60 pl-2.5 py-0.5">
            {result.preliminaryNotice}
          </p>
        </div>

        {/* Donut Chart + Dynamic Risk Emoji */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-3 sm:gap-5 bg-[#250821] px-3.5 sm:px-6 py-4 border-2 border-[#DDE3E8] brutal-shadow-sm max-w-full sm:shrink-0">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center shrink-0">
            <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 100 100">
              <circle cx="50" cy="50" fill="none" r="38" stroke="#3A0F34" strokeWidth="14" />
              <circle cx="50" cy="50" fill="none" r="45" stroke="#10010e" strokeWidth="2" />
              <circle cx="50" cy="50" fill="none" r="31" stroke="#10010e" strokeWidth="2" />
              <circle
                cx="50"
                cy="50"
                fill="none"
                r="38"
                stroke={riskTier.accentColor}
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                strokeLinecap="square"
                strokeWidth="14"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-black text-[#DDE3E8] leading-none tabular-nums">
                {result.overallScore}
              </span>
              <span className="font-mono text-[10px] text-[#A5B0B9] mt-0.5">/ 100</span>
            </div>
          </div>

          <div className="relative flex items-center justify-center shrink-0">
            <div
              className="absolute inset-0 rounded-full aura-pulse -m-1 pointer-events-none transition-all duration-300"
              style={{ boxShadow: riskTier.aura }}
            />
            <div
              className="relative w-12 h-12 rounded-full bg-[#3A0F34] border-2 flex items-center justify-center brutal-shadow-sm emoji-float transition-all duration-300 cursor-default select-none"
              title={riskTier.title}
              style={{ borderColor: riskTier.border }}
            >
              <span className="text-2xl leading-none emoji-pop" role="img" aria-label={riskTier.title}>
                {riskTier.emoji}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#A5B0B9]">
              RISK LEVEL
            </span>
            <span
              className="px-2.5 py-1 text-[#250821] font-mono font-black text-xs uppercase tracking-wider border border-[#DDE3E8] brutal-shadow-sm inline-block text-center whitespace-nowrap"
              style={{ backgroundColor: riskTier.accentColor }}
            >
              {result.overallClassification}
            </span>
            <span className="font-mono text-[11px] text-[#A5B0B9] tabular-nums">
              {result.evidenceItems.length}{' '}
              {result.evidenceItems.length === 1 ? 'Flagged Phrase' : 'Flagged Phrases'}
            </span>
          </div>
        </div>
      </section>

      {/* C. LANDSCAPE EVIDENCE MONITOR (LEFT) + STATIC SELECTED PHRASE ANALYSIS (RIGHT) */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start w-full">
        {/* Left Column: Standalone Landscape Rectangular Evidence Monitor (No Stand/Base) */}
        <div className="md:col-span-7 min-w-0 w-full">
          <div className="w-full bg-[#3A0F34] border-[3px] border-[#DDE3E8] brutal-shadow-lg p-3.5 sm:p-5 flex flex-col h-[360px] sm:h-[420px] md:h-[380px] lg:h-[470px] xl:h-[510px]">
            {/* Monitor Top Bezel */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b-2 border-[#DDE3E8]/20 font-mono text-xs uppercase text-[#A5B0B9]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-3 h-3 bg-[#E88800] border border-[#DDE3E8] shrink-0" />
                <span className="text-[#DDE3E8] font-bold tracking-wider truncate">
                  EVIDENCE MONITOR // {headerEntity}
                </span>
              </div>
              <span className="text-[#E88800] font-bold tabular-nums shrink-0">
                {result.evidenceItems.length}{' '}
                {result.evidenceItems.length === 1 ? 'WARNING PHRASE' : 'WARNING PHRASES'}
              </span>
            </div>

            {/* Inner Recessed Scrollable Screen */}
            <div className="flex-1 min-h-0 flex flex-col bg-[#250821] border-2 border-[#DDE3E8]/45 p-4 sm:p-5">
              <div className="shrink-0 mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#DDE3E8]/15 pb-2 font-mono text-[11px] text-[#A5B0B9]">
                <span>ORIGINAL SUBMITTED TEXT</span>
                {result.evidenceItems.length > 0 ? (
                  <span className="text-[#E88800] flex items-center gap-1.5">
                    <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
                    <span>CLICK FRAMED PHRASES TO INSPECT</span>
                  </span>
                ) : (
                  <span className="text-emerald-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>NO SUSPICIOUS PHRASES FLAGGED</span>
                  </span>
                )}
              </div>

              {/* Scrollable Message Viewport */}
              <div className="flex-1 min-h-0 overflow-y-auto pr-2 font-sans text-[15px] sm:text-base text-[#DDE3E8] leading-[2.25rem] whitespace-pre-wrap break-words">
                {segments.map((seg, idx) => {
                  if (seg.type === 'text' || !seg.evidence) {
                    return <span key={idx}>{seg.content}</span>;
                  }

                  const ev = seg.evidence;
                  const isActive = activeEvidence?.id === ev.id;

                  return (
                    <span
                      key={`${ev.id}-${idx}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedId(ev.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedId(ev.id);
                        }
                      }}
                      aria-pressed={isActive}
                      title={`${ev.categoryName} (${getSyncedEvidenceScore(ev)}/100) — Click to inspect`}
                      className={`cv-inline-phrase align-baseline cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E88800] ${
                        isActive ? 'cv-inline-phrase-active' : ''
                      }`}
                    >
                      {seg.content}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Monitor Bottom Trim */}
            <div className="shrink-0 mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#A5B0B9]">
              <span className="flex items-center gap-2 tabular-nums">
                <span className="w-2 h-2 bg-[#E88800]" />
                {result.submittedMessage.length.toLocaleString()} CHARS ·{' '}
                {result.evidenceItems.length}{' '}
                {result.evidenceItems.length === 1 ? 'INDICATOR' : 'INDICATORS'}
              </span>
              <span className="text-[#E88800] uppercase">
                {result.evidenceItems.length > 0
                  ? 'SCROLL SCREEN TO READ FULL MESSAGE'
                  : 'REVIEW CATEGORY SCORES BELOW ↓'}
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Static Selected Phrase Analysis Panel (Normal Document Flow, Aligned at Top) */}
        <div className="md:col-span-5 min-w-0 w-full">
          {result.evidenceItems.length === 0 ? (
            <div className="w-full bg-[#3A0F34] border-[3px] border-[#DDE3E8] brutal-shadow-lg p-5 sm:p-6 flex flex-col justify-between md:h-[380px] lg:h-[470px] xl:h-[510px]">
              <div className="space-y-3">
                <div className="flex items-center gap-2 font-mono text-xs text-emerald-400 font-bold uppercase tracking-wider pb-3 border-b-2 border-[#DDE3E8]/20">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>SELECTED PHRASE ANALYSIS</span>
                </div>
                <h2 className="font-display font-extrabold text-xl text-[#DDE3E8]">
                  No Warning Phrases Triggered
                </h2>
                <p className="font-sans text-sm text-[#DDE3E8]/90 leading-relaxed">
                  No specific suspicious trigger phrases were highlighted inside this message. Review the six category scores and extracted details below for full context.
                </p>
              </div>
              <div className="mt-6 bg-[#250821] border border-[#DDE3E8]/30 p-3.5 font-mono text-[11px] text-[#A5B0B9]">
                STATUS: FULL CORRESPONDENCE INSPECTED
              </div>
            </div>
          ) : activeEvidence ? (
            <div className="w-full bg-[#3A0F34] border-[3px] border-[#DDE3E8] brutal-shadow-lg p-4 sm:p-5 flex flex-col md:h-[380px] lg:h-[470px] xl:h-[510px]">
              {/* Top Header */}
              <div className="shrink-0 flex items-center justify-between gap-2 pb-3 mb-4 border-b-2 border-[#DDE3E8]/20">
                <div className="flex items-center gap-2 font-mono text-xs text-[#E88800] tracking-wider font-bold min-w-0">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span className="truncate">SELECTED PHRASE ANALYSIS</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono text-[11px] px-2 py-0.5 font-bold border uppercase ${getLevelStyle(
                      getSyncedEvidenceLevel(activeEvidence)
                    )}`}
                  >
                    {getSyncedEvidenceLevel(activeEvidence)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="font-mono text-[10px] px-2 py-0.5 border border-[#DDE3E8]/40 text-[#A5B0B9] hover:text-[#DDE3E8] hover:border-[#DDE3E8] transition-colors cursor-pointer uppercase"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* Scrollable Internal Body */}
              <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display font-extrabold text-lg sm:text-xl text-[#DDE3E8] leading-snug">
                    {activeEvidence.categoryName}
                  </h2>
                  <div className="bg-[#250821] px-3 py-1.5 border-2 border-[#DDE3E8] brutal-shadow-sm shrink-0 text-right font-mono">
                    <div className="text-[9px] text-[#A5B0B9] uppercase">RISK SCORE</div>
                    <div className="text-base sm:text-lg font-black text-[#E88800] tabular-nums leading-tight">
                      {getSyncedEvidenceScore(activeEvidence)} / 100
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="block font-mono text-[10px] text-[#A5B0B9] uppercase">
                    SELECTED PHRASE
                  </span>
                  <div className="font-mono text-xs text-[#DDE3E8] font-bold bg-[#250821] px-3 py-2 border border-[#E88800]/60 break-words">
                    &ldquo;{activeEvidence.phrase}&rdquo;
                  </div>
                </div>

                <div className="bg-[#250821] border-2 border-[#DDE3E8] p-3.5 brutal-shadow-sm space-y-1.5">
                  <div className="flex items-center gap-2 text-[#E88800] font-mono text-xs font-bold uppercase tracking-wider">
                    <SearchCheck className="w-4 h-4 shrink-0" />
                    <span>REASON FOR DETECTION</span>
                  </div>
                  <p className="font-sans text-sm text-[#DDE3E8] leading-relaxed">
                    {activeEvidence.explanation}
                  </p>
                </div>

                <div className="bg-[#250821] border-2 border-[#E88800] p-3.5 brutal-shadow-sm space-y-1.5">
                  <div className="flex items-center gap-2 text-[#DDE3E8] font-mono text-xs font-bold uppercase tracking-wider">
                    <ShieldCheck className="w-4 h-4 text-[#E88800] shrink-0" />
                    <span>PRACTICAL SAFETY RECOMMENDATION</span>
                  </div>
                  <p className="font-sans text-sm text-[#DDE3E8] leading-relaxed">
                    {activeEvidence.recommendation}
                  </p>
                </div>
              </div>

              {/* Numbered Finding Switcher */}
              {result.evidenceItems.length > 1 && (
                <div className="shrink-0 pt-3 mt-3 border-t border-[#DDE3E8]/15 space-y-2">
                  <span className="block font-mono text-[10px] text-[#A5B0B9] uppercase tracking-wider">
                    FLAGGED EVIDENCE MARKERS ({result.evidenceItems.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                    {result.evidenceItems.map((ev, idx) => {
                      const isSelected = activeEvidence.id === ev.id;
                      const shortPhrase =
                        ev.phrase.length > 18 ? `${ev.phrase.slice(0, 16)}…` : ev.phrase;
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedId(ev.id)}
                          className={`px-2 py-1 font-mono text-[11px] transition cursor-pointer tabular-nums text-left max-w-full truncate ${
                            isSelected
                              ? 'border-2 border-[#E88800] bg-[#E88800] text-[#250821] font-bold'
                              : 'border border-[#DDE3E8]/70 bg-[#250821] text-[#DDE3E8] hover:bg-[#E88800] hover:text-[#250821]'
                          }`}
                        >
                          {idx + 1}. {shortPhrase} ({getSyncedEvidenceScore(ev)})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="w-full bg-[#3A0F34] border-[3px] border-[#DDE3E8] brutal-shadow-lg p-5 sm:p-6 flex flex-col justify-between md:h-[380px] lg:h-[470px] xl:h-[510px]">
              <div className="space-y-4">
                <div className="flex items-center gap-2 font-mono text-xs text-[#E88800] font-bold uppercase tracking-wider pb-3 border-b-2 border-[#DDE3E8]/20">
                  <MousePointerClick className="w-4 h-4 shrink-0" />
                  <span>SELECTED PHRASE ANALYSIS</span>
                </div>
                <h2 className="font-display font-extrabold text-xl text-[#DDE3E8]">
                  Select a Highlighted Phrase
                </h2>
                <p className="font-sans text-sm text-[#DDE3E8]/90 leading-relaxed">
                  Click any framed phrase inside the Evidence Monitor—or choose a numbered marker below—to inspect its risk category, severity score, explanation, and safety advice.
                </p>
              </div>

              <div className="pt-4 border-t border-[#DDE3E8]/15 space-y-2">
                <span className="block font-mono text-[10px] text-[#A5B0B9] uppercase tracking-wider">
                  AVAILABLE FINDINGS ({result.evidenceItems.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {result.evidenceItems.map((ev, idx) => {
                    const shortPhrase =
                      ev.phrase.length > 20 ? `${ev.phrase.slice(0, 18)}…` : ev.phrase;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setSelectedId(ev.id)}
                        className="px-2.5 py-1 font-mono text-[11px] border border-[#DDE3E8]/70 bg-[#250821] text-[#DDE3E8] hover:bg-[#E88800] hover:text-[#250821] transition cursor-pointer tabular-nums"
                      >
                        {idx + 1}. {shortPhrase} ({getSyncedEvidenceScore(ev)})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* B. SIX RISK CATEGORIES */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#DDE3E8] uppercase">
            Six Risk Categories
          </h2>
          <span className="font-mono text-xs text-[#A5B0B9]">
            0–29 LOW · 30–69 MEDIUM · 70–100 HIGH
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {result.categories.map((cat) => (
            <div
              key={cat.key}
              className="bg-[#3A0F34] border-2 border-[#DDE3E8] p-5 brutal-shadow flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-lg font-bold text-[#DDE3E8]">
                    {cat.name}
                  </h3>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-base font-black text-[#E88800] tabular-nums">
                      {cat.score}/100
                    </span>
                    <span
                      className={`font-mono text-[11px] font-bold px-2 py-0.5 border uppercase ${getLevelStyle(
                        cat.classification
                      )}`}
                    >
                      {cat.classification}
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-2 bg-[#250821] border border-[#DDE3E8]/40">
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      width: `${cat.score}%`,
                      backgroundColor:
                        cat.classification === 'High'
                          ? '#E88800'
                          : cat.classification === 'Medium'
                            ? '#ffb872'
                            : '#34d399',
                    }}
                  />
                </div>

                <p className="font-sans text-sm text-[#DDE3E8]/90 leading-relaxed">
                  {cat.explanation}
                </p>

                {cat.evidence.length > 0 ? (
                  <div className="bg-[#250821] border border-[#E88800]/50 p-2.5 space-y-1">
                    <span className="block font-mono text-[10px] font-bold text-[#E88800] uppercase">
                      Supporting Evidence
                    </span>
                    <p className="font-mono text-xs text-[#DDE3E8] break-words">
                      {cat.evidence.map((phrase) => `"${phrase}"`).join(' · ')}
                    </p>
                  </div>
                ) : (
                  <p className="font-mono text-[11px] text-[#A5B0B9]">
                    No direct trigger phrases found for this category.
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#DDE3E8]/15">
                <span className="block font-mono text-[10px] font-bold text-[#E88800] uppercase mb-1">
                  Safety Recommendation
                </span>
                <p className="font-sans text-xs sm:text-sm text-[#DDE3E8]/85 leading-relaxed">
                  {cat.recommendation}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* E. SAFETY RECOMMENDATIONS + EXTRACTED DETAILS & VERIFICATION LIMITATIONS */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Safety Recommendations */}
        <div className="bg-[#3A0F34] border-2 border-[#E88800] p-6 brutal-shadow space-y-4">
          <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#E88800] uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>Recommended Next Steps</span>
          </div>
          <ul className="space-y-2.5 font-sans text-sm text-[#DDE3E8] leading-relaxed">
            {result.safetyRecommendations.map((rec, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-[#E88800] mt-1 shrink-0 tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Extracted Details & Verification Limitations */}
        <div className="bg-[#3A0F34] border-2 border-[#DDE3E8] p-6 brutal-shadow space-y-4">
          <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#DDE3E8] uppercase tracking-wider">
            <Building2 className="w-4 h-4 text-[#E88800]" />
            <span>Extracted Details &amp; Verification Scope</span>
          </div>

          <div className="space-y-2 font-mono text-xs text-[#DDE3E8]">
            <div>
              <span className="text-[#A5B0B9]">COMPANIES MENTIONED: </span>
              <span>
                {result.extractedDetails.companyNames.length > 0
                  ? result.extractedDetails.companyNames.join(', ')
                  : 'Company not clearly identified.'}
              </span>
            </div>
            <div>
              <span className="text-[#A5B0B9]">RECRUITER NAMES: </span>
              <span>
                {result.extractedDetails.recruiterNames.length > 0
                  ? result.extractedDetails.recruiterNames.join(', ')
                  : 'None provided'}
              </span>
            </div>
            <div>
              <span className="text-[#A5B0B9]">EMAILS / URLS / HANDLES: </span>
              <span className="break-all">
                {[
                  ...result.extractedDetails.emailAddresses,
                  ...result.extractedDetails.websiteUrls,
                  ...result.extractedDetails.messagingHandles,
                ].join(', ') || 'None provided'}
              </span>
            </div>
          </div>

          {result.extractedDetails.inconsistencies.length > 0 && (
            <div className="bg-[#250821] border border-[#E88800]/60 p-3 space-y-1">
              <span className="block font-mono text-[10px] font-bold text-[#E88800] uppercase">
                Observed Inconsistencies / Missing Details
              </span>
              <ul className="space-y-1 font-sans text-xs text-[#DDE3E8]/90">
                {result.extractedDetails.inconsistencies.map((inc, idx) => (
                  <li key={idx}>• {inc}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-start gap-2 pt-2 border-t border-[#DDE3E8]/15">
            <Info className="w-4 h-4 text-[#E88800] shrink-0 mt-0.5" />
            <p className="font-sans text-xs text-[#A5B0B9] leading-relaxed">
              {result.verificationLimitations}
            </p>
          </div>
        </div>
      </section>

      {/* F. OFFICIAL DISCLAIMER & RETURN ACTION */}
      <section className="bg-[#250821] border-2 border-[#DDE3E8] p-6 brutal-shadow flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="space-y-1 max-w-2xl">
          <span className="font-mono text-xs font-bold text-[#E88800] uppercase">
            Important Disclaimer
          </span>
          <p className="font-sans text-xs sm:text-sm text-[#DDE3E8]/90 leading-relaxed">
            {result.disclaimer}
          </p>
        </div>

        <button
          type="button"
          onClick={onVerifyAnother}
          className="brutal-btn inline-flex items-center gap-2 px-6 py-3 bg-[#E88800] hover:bg-[#ff9812] text-[#250821] font-display text-sm font-black uppercase tracking-wider border-2 border-[#DDE3E8] brutal-shadow-sm cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4 stroke-[2.5]" />
          <span>ANALYSE ANOTHER OFFER</span>
        </button>
      </section>
    </div>
  );
}
