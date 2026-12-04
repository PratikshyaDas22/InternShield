import { ArrowLeft, RotateCcw, Shield } from 'lucide-react';
import type { AppStage } from '../types/forensics';

interface HeaderProps {
  stage: AppStage;
  onNavigate: (stage: AppStage) => void;
  onReset: () => void;
  onCancelScan?: () => void;
}

export function Header({ stage, onNavigate, onReset, onCancelScan }: HeaderProps) {
  if (stage === 'landing') {
    return (
      <header className="sticky top-0 left-0 right-0 z-40 px-4 sm:px-8 py-3 bg-[#120112] border-b-4 border-[#DDE3E8] flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="flex items-center gap-3 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-[#E88800]"
        >
          <div className="w-9 h-9 bg-[#E88800] border-2 border-[#DDE3E8] flex items-center justify-center brutal-shadow-deep shrink-0">
            <Shield className="w-5 h-5 text-[#120112] stroke-[2.5]" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-display font-black tracking-widest text-lg sm:text-xl text-[#DDE3E8] uppercase whitespace-nowrap">
              INTERNSHIELD
            </span>
            <span className="px-2 py-0.5 bg-[#3A0F34] border-2 border-[#E88800] text-[#E88800] text-[10px] font-mono font-extrabold tracking-wider whitespace-nowrap">
              OS_v4.2
            </span>
          </div>
        </button>

        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-[#1a0418] border-2 border-[#E88800] font-mono text-[11px] text-[#E88800] whitespace-nowrap">
            <span className="w-2.5 h-2.5 bg-[#E88800] animate-ping" />
            <span>DEFENSE HARNESS READY</span>
          </div>
          <button
            type="button"
            onClick={onReset}
            title="Reset Session"
            aria-label="Reset Session"
            className="brutal-btn p-1.5 bg-[#E88800] hover:bg-[#DDE3E8] border-2 border-[#120112] text-[#120112] brutal-shadow-deep flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>
      </header>
    );
  }

  if (stage === 'verify') {
    return (
      <header className="w-full px-6 sm:px-12 py-5 flex items-center justify-between border-b-[3px] border-[#3A0F34] bg-[#22051F]/90 relative z-40">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          title="Return to Landing"
          className="flex items-center gap-3 cursor-pointer group"
        >
          <div className="w-8 h-8 bg-[#E88800] border-2 border-[#160214] flex items-center justify-center shadow-[3px_3px_0px_#160214] group-hover:translate-x-0.5 group-hover:translate-y-0.5 transition-transform">
            <Shield className="w-4 h-4 text-[#160214] stroke-[2.5]" />
          </div>
          <span className="font-display font-extrabold tracking-wider text-lg text-[#DDE3E8] uppercase group-hover:text-[#E88800] transition-colors whitespace-nowrap">
            INTERNSHIELD
          </span>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-mono text-xs font-bold text-[#DDE3E8] hover:text-[#E88800] border border-[#3A0F34] hover:border-[#E88800] bg-[#1e031b] px-2.5 py-1 uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>RETURN</span>
          </button>
          <span className="font-mono text-xs font-bold text-[#E88800] tracking-widest uppercase hidden sm:block whitespace-nowrap">
            OFFER VERIFICATION
          </span>
        </div>
      </header>
    );
  }

  if (stage === 'scanning') {
    return (
      <header className="w-full px-6 sm:px-12 py-5 flex items-center justify-between border-b-2 border-[#DDE3E8]/20 bg-[#120112]/95 relative z-40">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-[#E88800] border-2 border-[#DDE3E8] flex items-center justify-center brutal-shadow-sm">
            <Shield className="w-5 h-5 text-[#120112] stroke-[2.5]" />
          </div>
          <span className="font-display font-extrabold tracking-wider text-xl text-[#DDE3E8] uppercase whitespace-nowrap">
            INTERNSHIELD
          </span>
        </div>

        <div className="flex items-center gap-3">
          {onCancelScan && (
            <button
              type="button"
              onClick={onCancelScan}
              className="font-mono text-xs font-bold text-[#DDE3E8] hover:text-[#E88800] border border-[#DDE3E8]/40 hover:border-[#E88800] bg-[#3A0F34] px-3 py-1.5 uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>BACK TO INPUT</span>
            </button>
          )}
          <span className="hidden sm:inline-flex items-center font-mono text-xs font-bold text-[#E88800] tracking-widest uppercase px-3 py-1 bg-[#3A0F34] border border-[#E88800]/40 whitespace-nowrap">
            SCANNING PROTOCOL
          </span>
        </div>
      </header>
    );
  }

  return (
    <header className="w-full px-3 sm:px-6 md:px-12 py-4 sm:py-5 flex items-center justify-between gap-2 border-b-2 border-[#DDE3E8]/20 bg-[#250821]/95 relative z-40">
      <button
        type="button"
        onClick={() => onNavigate('landing')}
        className="flex items-center gap-2 sm:gap-3 group transition-transform hover:translate-x-0.5 cursor-pointer min-w-0"
      >
        <div className="w-8 h-8 sm:w-9 sm:h-9 bg-[#E88800] border-2 border-[#DDE3E8] flex items-center justify-center brutal-shadow-sm group-hover:bg-[#ff9812] transition-colors shrink-0">
          <Shield className="w-4 h-4 sm:w-5 sm:h-5 text-[#250821] stroke-[2.5]" />
        </div>
        <span className="font-display font-extrabold tracking-wider text-base sm:text-xl text-[#DDE3E8] uppercase group-hover:text-[#E88800] transition-colors whitespace-nowrap">
          INTERNSHIELD
        </span>
      </button>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="hidden md:inline-flex items-center font-mono text-xs font-bold text-[#E88800] tracking-widest uppercase px-3 py-1.5 bg-[#3A0F34] border border-[#E88800]/40 whitespace-nowrap">
          Recruitment Risk Analysis
        </div>
      </div>
    </header>
  );
}
