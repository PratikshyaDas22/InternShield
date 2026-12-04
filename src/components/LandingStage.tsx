import {
  ArrowRight,
  Clock,
  CreditCard,
  GlobeLock,
  Lock,
  Shield,
  ShieldCheck,
} from 'lucide-react';

interface LandingStageProps {
  onStartVerification: () => void;
}

export function LandingStage({ onStartVerification }: LandingStageProps) {
  return (
    <section
      id="stage1"
      className="w-full max-w-5xl mx-auto flex flex-col items-center justify-center relative z-20"
    >
      {/* Perspective Tilted Floating Chassis */}
      <div className="w-full animate-neo-laptop py-4">
        {/* Laptop Bezel Top Bar */}
        <div className="bg-[#120112] border-4 border-b-0 border-[#DDE3E8] px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-3.5 h-3.5 bg-[#E88800] border border-[#120112] shrink-0" />
            <span className="w-3.5 h-3.5 bg-[#DDE3E8] border border-[#120112] shrink-0" />
            <span className="w-3.5 h-3.5 bg-[#3A0F34] border border-[#120112] shrink-0" />
            <span className="ml-2 font-mono text-xs font-bold text-[#E88800] uppercase tracking-wider truncate">
              // INTERNSHIELD // OS_v4.2 PROTOTYPE HARNESS
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px] text-[#DDE3E8]/80 shrink-0">
            <span className="hidden sm:inline">NO PERMANENT STORAGE</span>
            <span className="px-1.5 py-0.5 bg-[#3A0F34] text-[#E88800] font-bold border border-[#E88800]">
              HYBRID_SCAN
            </span>
          </div>
        </div>

        {/* Main Screen Body: Deep Aubergine + Heavy Solid Border + Offset Shadow */}
        <div className="w-full bg-[#20041f] border-4 border-[#DDE3E8] p-6 sm:p-12 brutal-shadow-marigold-lg relative overflow-hidden text-center flex flex-col items-center">
          {/* Diagonal Accent Corner Tape */}
          <div
            aria-hidden="true"
            className="absolute -top-7 -right-7 w-24 h-24 bg-[#E88800] text-[#120112] font-black font-mono text-[10px] flex items-end justify-center pb-1 rotate-45 border-2 border-[#120112] pointer-events-none select-none"
          >
            THREAT V4
          </div>

          {/* Brutalist Top Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#3A0F34] border-2 border-[#E88800] text-[#E88800] font-mono text-xs font-black tracking-widest uppercase mb-6 brutal-shadow-deep">
            <Shield className="w-4 h-4 stroke-[2.2]" />
            <span>ANTI-PREDATORY TELEMETRY PROTOCOL</span>
          </div>

          {/* High-Impact Neo-Brutalist Headline */}
          <h1 className="font-display text-4xl sm:text-6xl md:text-7xl font-black uppercase tracking-tight leading-[1.02] mb-6 max-w-4xl">
            <span className="text-[#DDE3E8] block drop-shadow-[4px_4px_0px_#120112]">
              YOUR DREAM INTERNSHIP.
            </span>
            <span className="text-[#E88800] block mt-1 drop-shadow-[4px_4px_0px_#3A0F34]">
              NOT SOMEONE’S SCAM.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="font-sans text-sm sm:text-base md:text-lg text-[#DDE3E8] max-w-2xl mx-auto leading-relaxed mb-8 font-medium">
            Real-time AI linguistic forensics, decoy recruitment domain deconstruction, and upfront fee traps mapped instantly before you expose personal data.
          </p>

          {/* 3 Neo-Brutalist Feature Cards with Hard Borders */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 w-full max-w-3xl mb-10 text-left">
            <div className="bg-[#120112] border-2 border-[#DDE3E8] p-4 brutal-shadow-marigold transition-transform hover:-translate-y-1">
              <div className="flex items-center gap-2 mb-1.5 text-[#E88800]">
                <GlobeLock className="w-4 h-4 stroke-[2.2]" />
                <span className="font-mono text-xs font-extrabold uppercase">VECTOR 01</span>
              </div>
              <h2 className="font-display font-bold text-sm text-[#DDE3E8] uppercase tracking-wide">
                DECOY RECRUITMENT DOMAINS
              </h2>
              <p className="font-sans text-xs text-[#DDE3E8]/70 mt-1">
                Typosquatting, unverified TLDs (.work, .xyz) &amp; fake applicant subdomains.
              </p>
            </div>

            <div className="bg-[#120112] border-2 border-[#DDE3E8] p-4 brutal-shadow-marigold transition-transform hover:-translate-y-1">
              <div className="flex items-center gap-2 mb-1.5 text-[#E88800]">
                <CreditCard className="w-4 h-4 stroke-[2.2]" />
                <span className="font-mono text-xs font-extrabold uppercase">VECTOR 02</span>
              </div>
              <h2 className="font-display font-bold text-sm text-[#DDE3E8] uppercase tracking-wide">
                UNREGISTERED ESCROW / ZELLE
              </h2>
              <p className="font-sans text-xs text-[#DDE3E8]/70 mt-1">
                Advance fee equipment scams masquerading as refundable home-office gear deposits.
              </p>
            </div>

            <div className="bg-[#120112] border-2 border-[#DDE3E8] p-4 brutal-shadow-marigold transition-transform hover:-translate-y-1">
              <div className="flex items-center gap-2 mb-1.5 text-[#E88800]">
                <Clock className="w-4 h-4 stroke-[2.2]" />
                <span className="font-mono text-xs font-extrabold uppercase">VECTOR 03</span>
              </div>
              <h2 className="font-display font-bold text-sm text-[#DDE3E8] uppercase tracking-wide">
                24-HOUR PSYCHOLOGICAL URGENCY
              </h2>
              <p className="font-sans text-xs text-[#DDE3E8]/70 mt-1">
                High-pressure coercive deadlines engineered to bypass institutional university review.
              </p>
            </div>
          </div>

          {/* Single Prominent Primary Action Button */}
          <button
            type="button"
            id="startProtocolBtn"
            onClick={onStartVerification}
            className="brutal-btn relative z-30 pointer-events-auto group inline-flex items-center gap-3 px-8 sm:px-10 py-5 bg-[#E88800] hover:bg-[#f59e0b] text-[#120112] font-display text-lg sm:text-xl font-black uppercase tracking-wider border-4 border-[#120112] brutal-shadow-silver cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="w-6 h-6 stroke-[2.5] shrink-0" />
            <span>START PROTOCOL VERIFICATION</span>
            <ArrowRight className="w-6 h-6 stroke-[2.5] shrink-0 group-hover:translate-x-1.5 transition-transform" />
          </button>

          {/* Privacy Footnote */}
          <div className="mt-6 flex items-center justify-center gap-2 font-mono text-[11px] text-[#DDE3E8]/80 font-bold uppercase">
            <Lock className="w-3.5 h-3.5 text-[#E88800] shrink-0" />
            <span>EPHEMERAL ANALYSIS • PROCESSED VIA GOOGLE GEMINI</span>
          </div>
        </div>

        {/* Laptop Base / Lip */}
        <div className="w-11/12 mx-auto h-4 bg-[#120112] border-x-4 border-b-4 border-[#DDE3E8] flex justify-center">
          <div className="w-24 h-2 bg-[#E88800] mt-0.5" />
        </div>
      </div>
    </section>
  );
}
