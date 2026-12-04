import { AlertTriangle, RotateCcw, ShieldAlert } from 'lucide-react';
import { SCANNING_STAGES } from '../types/forensics';

interface ScanningStageProps {
  currentStep: number;
  progress: number;
  error: string | null;
  isScanning?: boolean;
  onRetry: () => void;
  onBackToVerify: () => void;
}

export function ScanningStage({
  currentStep,
  progress,
  error,
  isScanning = false,
  onRetry,
  onBackToVerify,
}: ScanningStageProps) {
  const hasError = Boolean(error);
  const clampedStep = Math.min(7, Math.max(1, currentStep));
  const clampedProgress = Math.min(100, Math.max(4, progress));
  const activeStage = SCANNING_STAGES.find((s) => s.step === clampedStep) ?? SCANNING_STAGES[0];

  return (
    <section
      aria-live="polite"
      aria-busy={isScanning && !hasError}
      className="w-full max-w-4xl mx-auto px-3 sm:px-4 py-4 sm:py-6 relative z-20 flex flex-col items-center"
    >
      {hasError ? (
        <div
          className="w-full bg-[#20041f] border-4 border-[#DDE3E8] brutal-shadow-silver-lg relative overflow-hidden"
          style={{ transform: 'perspective(1200px) rotateX(1.5deg)' }}
        >
          {/* Top Bezel Header */}
          <div className="bg-[#120112] border-b-4 border-[#DDE3E8] px-5 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="w-3 h-3 bg-[#E88800] border border-[#DDE3E8]" />
              <span className="font-mono text-xs sm:text-sm font-bold text-[#DDE3E8] uppercase tracking-wider">
                SCANNING PROTOCOL INTERRUPTED
              </span>
            </div>
            <span className="font-mono text-xs font-bold text-[#E88800] tabular-nums">
              HALTED
            </span>
          </div>

          <div className="p-6 sm:p-10">
            <div className="max-w-2xl mx-auto text-center py-4 space-y-6">
              <div className="inline-flex p-4 bg-[#3A0F34] border-2 border-[#E88800] brutal-shadow-sm">
                <ShieldAlert className="w-9 h-9 text-[#E88800]" />
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-2xl sm:text-3xl font-black text-[#DDE3E8] uppercase">
                  Analysis Could Not Be Completed
                </h1>
                <p className="font-sans text-sm sm:text-base text-[#DDE3E8]/90 leading-relaxed">
                  {error}
                </p>
              </div>

              <div className="p-4 bg-[#120112] border-2 border-[#DDE3E8]/40 text-left flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-[#E88800] shrink-0 mt-0.5" />
                <p className="font-sans text-xs text-[#A5B0B9] leading-relaxed">
                  InternShield does not display estimated or placeholder results when live verification fails. Please retry the scan or edit your message.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={onRetry}
                  className="brutal-btn px-7 py-3 bg-[#E88800] hover:bg-[#ff9812] disabled:opacity-60 disabled:cursor-not-allowed text-[#120112] border-2 border-[#DDE3E8] font-display text-sm font-extrabold uppercase tracking-wider brutal-shadow-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className={`w-4 h-4 stroke-[2.5] ${isScanning ? 'animate-spin' : ''}`} />
                  <span>{isScanning ? 'RETRYING...' : 'RETRY ANALYSIS'}</span>
                </button>
                <button
                  type="button"
                  onClick={onBackToVerify}
                  className="brutal-btn px-6 py-3 bg-[#3A0F34] hover:bg-[#4d1545] text-[#DDE3E8] border-2 border-[#DDE3E8] font-mono text-xs font-bold uppercase tracking-wider brutal-shadow-sm cursor-pointer"
                >
                  EDIT MESSAGE
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="w-full flex flex-col items-center">
          {/* Central 3D Forensic Monitor Assembly */}
          <div className="w-full flex flex-col items-center">
            <div
              className="w-full bg-[#3A0F34] border-4 border-[#DDE3E8] brutal-shadow-silver-lg p-3 sm:p-5 relative"
              style={{ transform: 'perspective(1200px) rotateX(2deg)' }}
            >
              {/* Monitor Bezel Top Chrome */}
              <div className="bg-[#120112] border-2 border-[#DDE3E8]/70 px-3 sm:px-4 py-2.5 mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 bg-[#E88800] border border-[#DDE3E8] shrink-0" />
                  <span className="w-2.5 h-2.5 bg-[#DDE3E8]/80 border border-[#120112] shrink-0 hidden sm:inline-block" />
                  <span className="font-mono text-[11px] sm:text-xs font-bold text-[#DDE3E8] uppercase tracking-wider truncate">
                    INTERNSHIELD // FORENSIC INSPECTION UNIT
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="w-2 h-2 bg-[#E88800] animate-ping" />
                  <span className="font-mono text-[10px] sm:text-[11px] font-bold text-[#E88800] uppercase tracking-widest">
                    SCANNING LIVE
                  </span>
                </div>
              </div>

              {/* Recessed Deep Aubergine CRT / Inspection Viewport */}
              <div className="relative bg-[#120112] border-2 border-[#DDE3E8]/45 h-[290px] sm:h-[360px] overflow-hidden shadow-[inset_0_0_40px_rgba(18,1,18,0.95)]">
                {/* Layer 1: Faint Coordinate Grid + CRT Scanlines */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none opacity-25"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(221, 227, 232, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(221, 227, 232, 0.12) 1px, transparent 1px)',
                    backgroundSize: '36px 36px',
                  }}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 forensic-crt-lines pointer-events-none z-10"
                />

                {/* Layer 2: Stylized Correspondence Under Forensic Examination */}
                <div
                  aria-hidden="true"
                  className="relative z-0 h-full w-full p-5 sm:p-8 flex flex-col justify-between select-none pointer-events-none"
                >
                  {/* Document Header Block + Highlight Region A */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2.5 flex-1 max-w-md">
                      <div className="h-2.5 w-32 bg-[#DDE3E8]/25 border border-[#DDE3E8]/20" />
                      <div className="scan-region-a relative border-2 border-dashed px-3 py-2.5 space-y-2">
                        <span className="absolute -top-1 -left-1 w-2 h-2 border-t-2 border-l-2 border-[#E88800]" />
                        <span className="absolute -top-1 -right-1 w-2 h-2 border-t-2 border-r-2 border-[#E88800]" />
                        <span className="absolute -bottom-1 -left-1 w-2 h-2 border-b-2 border-l-2 border-[#E88800]" />
                        <span className="absolute -bottom-1 -right-1 w-2 h-2 border-b-2 border-r-2 border-[#E88800]" />
                        <div className="h-2.5 w-4/5 bg-[#DDE3E8]/30" />
                        <div className="h-2.5 w-3/5 bg-[#E88800]/35" />
                      </div>
                    </div>

                    <div className="hidden sm:flex flex-col items-end gap-1.5 pt-1">
                      <div className="h-2 w-20 bg-[#DDE3E8]/20" />
                      <div className="h-2 w-14 bg-[#E88800]/30" />
                    </div>
                  </div>

                  {/* Middle Body Block + Highlight Region B */}
                  <div className="space-y-2.5 my-auto py-3">
                    <div className="h-2.5 w-full bg-[#DDE3E8]/15" />
                    <div className="h-2.5 w-11/12 bg-[#DDE3E8]/15" />
                    <div className="scan-region-b relative border-2 border-dashed px-3 py-3 max-w-xl">
                      <span className="absolute -top-1 -left-1 w-2 h-2 border-t-2 border-l-2 border-[#E88800]" />
                      <span className="absolute -top-1 -right-1 w-2 h-2 border-t-2 border-r-2 border-[#E88800]" />
                      <span className="absolute -bottom-1 -left-1 w-2 h-2 border-b-2 border-l-2 border-[#E88800]" />
                      <span className="absolute -bottom-1 -right-1 w-2 h-2 border-b-2 border-r-2 border-[#E88800]" />
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="h-3 w-36 bg-[#E88800]/45" />
                        <div className="h-3 w-28 bg-[#DDE3E8]/25" />
                        <div className="h-3 w-20 bg-[#E88800]/35" />
                      </div>
                    </div>
                    <div className="h-2.5 w-4/5 bg-[#DDE3E8]/15" />
                  </div>

                  {/* Lower Signature / Channel Block + Highlight Region C */}
                  <div className="flex items-end justify-between gap-4">
                    <div className="scan-region-c relative border-2 border-dashed px-3 py-2 w-56 sm:w-72 space-y-1.5">
                      <span className="absolute -top-1 -left-1 w-2 h-2 border-t-2 border-l-2 border-[#E88800]" />
                      <span className="absolute -top-1 -right-1 w-2 h-2 border-t-2 border-r-2 border-[#E88800]" />
                      <span className="absolute -bottom-1 -left-1 w-2 h-2 border-b-2 border-l-2 border-[#E88800]" />
                      <span className="absolute -bottom-1 -right-1 w-2 h-2 border-b-2 border-r-2 border-[#E88800]" />
                      <div className="h-2.5 w-3/4 bg-[#DDE3E8]/25" />
                      <div className="h-2 w-1/2 bg-[#E88800]/35" />
                    </div>
                    <div className="h-8 w-8 border border-[#DDE3E8]/20 bg-[#3A0F34]/50 shrink-0" />
                  </div>
                </div>

                {/* Layer 3: Moving Computer-Vision Detection Reticles */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-7 right-6 sm:right-12 w-28 sm:w-36 h-16 sm:h-20 border border-[#E88800]/70 bg-[#E88800]/5 animate-reticle z-20"
                >
                  <span className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-[#E88800]" />
                  <span className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-[#E88800]" />
                  <span className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-[#E88800]" />
                  <span className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-[#E88800]" />
                  <span className="block px-2 py-0.5 font-mono text-[9px] font-bold text-[#E88800] tracking-widest uppercase">
                    PATTERN LOCK
                  </span>
                </div>

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-10 left-8 sm:left-24 w-32 sm:w-44 h-14 sm:h-16 border border-[#DDE3E8]/45 bg-[#3A0F34]/30 animate-reticle-secondary z-20"
                >
                  <span className="absolute -top-1 -left-1 w-2.5 h-2.5 border-t-2 border-l-2 border-[#DDE3E8]" />
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 border-t-2 border-r-2 border-[#DDE3E8]" />
                  <span className="absolute -bottom-1 -left-1 w-2.5 h-2.5 border-b-2 border-l-2 border-[#DDE3E8]" />
                  <span className="absolute -bottom-1 -right-1 w-2.5 h-2.5 border-b-2 border-r-2 border-[#DDE3E8]" />
                  <span className="block px-2 py-0.5 font-mono text-[9px] font-bold text-[#DDE3E8]/80 tracking-widest uppercase">
                    CONTEXT TRACE
                  </span>
                </div>

                {/* Layer 4: Smooth Vertical Scanning Laser + Subtle Horizontal Sweep */}
                <div aria-hidden="true" className="scanner-sweep-x pointer-events-none z-20" />
                <div aria-hidden="true" className="scanner-laser pointer-events-none z-30" />

                {/* Corner Viewport Crosshairs */}
                <span className="absolute top-2.5 left-2.5 w-3.5 h-3.5 border-t-2 border-l-2 border-[#DDE3E8]/60 pointer-events-none z-20" />
                <span className="absolute top-2.5 right-2.5 w-3.5 h-3.5 border-t-2 border-r-2 border-[#DDE3E8]/60 pointer-events-none z-20" />
                <span className="absolute bottom-3 left-2.5 w-3.5 h-3.5 border-b-2 border-l-2 border-[#DDE3E8]/60 pointer-events-none z-20" />
                <span className="absolute bottom-3 right-2.5 w-3.5 h-3.5 border-b-2 border-r-2 border-[#DDE3E8]/60 pointer-events-none z-20" />

                {/* Subtle Real Progress Hairline Along Bottom Edge */}
                <div
                  role="progressbar"
                  aria-valuenow={clampedProgress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Analysis progress"
                  className="absolute bottom-0 left-0 right-0 h-1 bg-[#250821] z-30"
                >
                  <div
                    className="h-full bg-[#E88800] transition-all duration-500 ease-out"
                    style={{ width: `${clampedProgress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Integrated Monitor Stand & Neck */}
            <div className="flex flex-col items-center">
              <div className="w-28 sm:w-36 h-4 bg-[#120112] border-x-4 border-[#DDE3E8]" />
              <div className="w-56 sm:w-72 h-3.5 bg-[#3A0F34] border-2 border-[#DDE3E8] brutal-shadow flex items-center justify-center">
                <div className="w-20 h-1 bg-[#E88800]" />
              </div>
            </div>
          </div>

          {/* Exact Prominent Waiting Message Beneath Monitor */}
          <div className="mt-7 sm:mt-8 max-w-2xl w-full text-center px-4 py-4 bg-[#3A0F34]/85 border-2 border-[#DDE3E8] brutal-shadow-sm">
            <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#DDE3E8] tracking-tight leading-snug">
              Good investigations take time 😉. We’re checking every detail. Please wait.
            </h1>
          </div>

          {/* Discreet Secondary Technical Indicator Beneath Waiting Message */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-mono text-[10px] sm:text-[11px] text-[#A5B0B9]/80 tracking-widest uppercase">
            <span className="inline-block w-1.5 h-1.5 bg-[#E88800]" />
            <span>
              STAGE {clampedStep}/7 · {activeStage.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#E88800] font-bold tabular-nums">{clampedProgress}%</span>
          </div>
        </div>
      )}
    </section>
  );
}
