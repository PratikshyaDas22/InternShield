import { useRef, useState } from 'react';
import { AlertTriangle, Eraser } from 'lucide-react';

interface VerifyStageProps {
  message: string;
  onChangeMessage: (next: string) => void;
  onStartScan: (messageToAnalyze: string) => void;
  isSubmitting?: boolean;
}

const MAX_LENGTH = 7000;

export function VerifyStage({
  message,
  onChangeMessage,
  onStartScan,
  isSubmitting = false,
}: VerifyStageProps) {
  const [validationError, setValidationError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isOverLimit = message.length > MAX_LENGTH;

  const handleVerify = () => {
    if (isSubmitting) return;
    const trimmed = message.trim();
    if (!trimmed) {
      setValidationError('Please enter an internship or recruitment message before verifying.');
      textareaRef.current?.focus();
      return;
    }

    if (message.length > MAX_LENGTH) {
      setValidationError(
        `Your message is ${message.length.toLocaleString()} characters long. Please shorten it to ${MAX_LENGTH.toLocaleString()} characters or fewer.`
      );
      textareaRef.current?.focus();
      return;
    }

    setValidationError(null);
    onStartScan(message);
  };

  const handleClear = () => {
    onChangeMessage('');
    setValidationError(null);
    textareaRef.current?.focus();
  };

  return (
    <section className="w-full max-w-4xl mx-auto flex flex-col items-center px-4 relative z-20">
      {/* Headline */}
      <div className="text-center mb-8 sm:mb-10">
        <h1 className="font-display text-3xl sm:text-5xl md:text-6xl font-black tracking-tight text-[#DDE3E8] uppercase leading-[1.08]">
          GOT AN INTERNSHIP OFFER?
          <br />
          <span className="text-[#E88800]">LET&apos;S PUT IT TO THE TEST.</span>
        </h1>
      </div>

      {/* Laptop-Inspired Ice Silver Outer Frame + Neck + Base */}
      <div className="w-full flex flex-col items-center">
        <div
          className="w-full relative"
          style={{
            backgroundColor: '#DDE3E8',
            border: '4px solid #DDE3E8',
            boxShadow: '6px 6px 0px #160214',
          }}
        >
          {/* Outer Screen Top Chrome */}
          <div
            className="h-9 px-4 flex items-center justify-between"
            style={{
              backgroundColor: '#c1c7cc',
              borderBottom: '3px solid #160214',
            }}
          >
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E88800]/50 border border-[#E88800] inline-block" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#3A0F34] border border-[#544434] inline-block" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#3A0F34] border border-[#544434] inline-block" />
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#E88800]" />
              <span className="font-mono text-[11px] font-bold tracking-widest uppercase text-[#160214]">
                SECURE_INSPECT // 7,000 CHAR MAX
              </span>
            </div>
            <div className="w-4" />
          </div>

          {/* Inner Typing Display */}
          <div className="p-5 sm:p-7 bg-[#7d4405] relative flex flex-col min-h-[360px] sm:min-h-[410px]">
            <label htmlFor="messageInput" className="sr-only">
              Paste your internship offer, job offer, or recruiter message here
            </label>
            <textarea
              ref={textareaRef}
              id="messageInput"
              value={message}
              aria-invalid={Boolean(validationError) || isOverLimit}
              aria-describedby={validationError ? 'verifyValidationError' : undefined}
              onChange={(e) => {
                const next = e.target.value;
                if (validationError && next.trim().length > 0 && next.length <= MAX_LENGTH) {
                  setValidationError(null);
                }
                onChangeMessage(next);
              }}
              placeholder="Paste your internship offer, email, or recruiter message here..."
              className="w-full flex-1 bg-transparent border-0 p-0 text-[#DDE3E8] placeholder:text-[#DDE3E8]/60 font-mono text-sm sm:text-base leading-relaxed resize-none focus:ring-0 focus:outline-none min-h-[290px]"
            />
            <div className="flex justify-between items-center pt-3 border-t border-[#DDE3E8]/15 mt-2">
              <span className="font-mono text-[11px] text-[#DDE3E8]/70 uppercase tracking-wider select-none">
                {isOverLimit
                  ? 'CHARACTER LIMIT EXCEEDED'
                  : message.trim().length > 0
                    ? 'MESSAGE READY FOR VERIFICATION'
                    : 'READY FOR INPUT'}
              </span>
              <span
                id="charCount"
                className={`font-mono text-xs font-bold select-none tabular-nums ${
                  isOverLimit ? 'text-[#ffb872] underline' : 'text-[#DDE3E8]'
                }`}
              >
                {message.length.toLocaleString()} / 7,000
              </span>
            </div>
          </div>
        </div>

        {/* Central Hinge / Neck */}
        <div
          className="w-36 h-4 border-x-[3px] border-b-[3px]"
          style={{
            backgroundColor: '#DDE3E8',
            borderColor: '#160214',
          }}
        />
        {/* Bottom Laptop Base */}
        <div
          className="w-56 h-3 border-[3px] shadow-[4px_4px_0px_#160214]"
          style={{
            backgroundColor: '#DDE3E8',
            borderColor: '#160214',
          }}
        />
      </div>

      {/* Privacy Warning & Gemini Processing Notice */}
      <div className="mt-6 space-y-1.5 text-center px-2 max-w-2xl">
        <p className="font-mono text-xs sm:text-sm text-[#DDE3E8]/85">
          Do not paste passwords, OTPs, Aadhaar numbers, bank details, or other sensitive personal information.
        </p>
        <p className="font-sans text-xs text-[#A5B0B9]">
          Submitted text is processed through Google&apos;s Gemini service for analysis and is not permanently stored.
        </p>
      </div>

      {/* Validation Message */}
      {validationError && (
        <div
          id="verifyValidationError"
          role="alert"
          aria-live="polite"
          className="mt-4 max-w-xl w-full bg-[#3A0F34] border-2 border-[#E88800] px-4 py-3 shadow-[4px_4px_0px_#160214] flex items-center justify-center gap-2.5 text-center"
        >
          <AlertTriangle className="w-4 h-4 text-[#E88800] shrink-0" />
          <span className="font-mono text-xs sm:text-sm font-bold text-[#DDE3E8]">
            {validationError}
          </span>
        </div>
      )}

      {/* Verify & Clear Buttons */}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-4 w-full">
        <button
          id="clearBtn"
          type="button"
          disabled={isSubmitting}
          onClick={handleClear}
          className="brutal-btn px-7 py-3.5 bg-[#3A0F34] hover:bg-[#4d1545] disabled:opacity-60 disabled:cursor-not-allowed border-[3px] border-[#DDE3E8] text-[#DDE3E8] font-display font-bold text-base uppercase tracking-wider cursor-pointer shadow-[4px_4px_0px_#160214] inline-flex items-center gap-2 whitespace-nowrap"
        >
          <Eraser className="w-4 h-4 text-[#E88800]" />
          <span>CLEAR</span>
        </button>

        <button
          id="verifyBtn"
          type="button"
          disabled={isSubmitting}
          onClick={handleVerify}
          className="brutal-btn px-10 py-3.5 bg-[#E88800] hover:bg-[#ff960a] disabled:opacity-60 disabled:cursor-not-allowed border-[3px] border-[#3A0F34] text-[#160214] font-display font-extrabold text-base uppercase tracking-wider cursor-pointer shadow-[4px_4px_0px_#160214] whitespace-nowrap"
        >
          {isSubmitting ? 'VERIFYING...' : 'VERIFY'}
        </button>
      </div>
    </section>
  );
}
