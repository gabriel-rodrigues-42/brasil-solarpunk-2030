import { useMemo, useState } from 'react';
import { Check, Copy, Smartphone, X } from 'lucide-react';
import { ComicModal } from './ComicModal';
import { KeyCap } from './KeyCap';
import { encodeQrCode } from '../services/qrCode';
import { useGamepadActive } from '../services/gamepadUi';
import type { Lang } from '../i18n/translations';

export interface ProposalQrInfo {
  title: string;
  summary: string;
  url: string;
}

interface ProposalQrModalProps {
  proposal: ProposalQrInfo;
  lang: Lang;
  onClose: () => void;
}

/**
 * In-game Proposal Reader + scannable QR Code modal for SteamOS / Desktop AppImage.
 * Lets handheld players read the civic proposal summary and open the full link on their
 * phone without spawning an external browser window inside SteamOS Gamescope.
 */
export function ProposalQrModal({ proposal, lang, onClose }: ProposalQrModalProps) {
  const gamepadActive = useGamepadActive();
  const [copied, setCopied] = useState(false);

  const qr = useMemo(() => {
    try {
      return encodeQrCode(proposal.url);
    } catch {
      return null;
    }
  }, [proposal.url]);

  const handleCopy = () => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(proposal.url).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  return (
    <ComicModal
      overlayClassName="p-3 sm:p-5 z-[60]"
      panelClassName="max-w-lg flex flex-col"
      onClose={onClose}
      ariaLabel={proposal.title}
    >
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="comic-ribbon-emerald inline-block rounded-xl px-3 py-0.5 text-xs font-display uppercase tracking-wider">
              {lang === 'pt' ? 'Proposta Pública Real' : 'Real Public Proposal'}
            </div>
            <h3 className="font-display text-lg sm:text-xl text-[#0d261e] leading-snug mt-1.5">{proposal.title}</h3>
          </div>
          <button
            type="button"
            data-gp-back="true"
            onClick={onClose}
            aria-label={lang === 'pt' ? 'Fechar' : 'Close'}
            className="w-10 h-10 shrink-0 rounded-xl comic-btn-cream flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5 text-[#0d261e]" />
          </button>
        </div>

        <p className="text-xs sm:text-sm font-semibold text-[#1d4234] leading-relaxed bg-[#fffdf7] rounded-2xl border-2 border-[#0d261e]/20 p-3">
          {proposal.summary}
        </p>

        {qr && (
          <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border-2 border-[#0d261e] bg-white p-3.5 shadow-[0_3px_0_#0d261e]">
            <svg
              viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`}
              className="w-36 h-36 sm:w-40 sm:h-40 shrink-0 rounded-lg bg-white"
              role="img"
              aria-label={lang === 'pt' ? 'QR Code da proposta' : 'Proposal QR Code'}
            >
              <rect x={-2} y={-2} width={qr.size + 4} height={qr.size + 4} fill="#ffffff" />
              {qr.modules.map((row, r) =>
                row.map((dark, c) =>
                  dark ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0d261e" /> : null,
                ),
              )}
            </svg>
            <div className="min-w-0 text-center sm:text-left space-y-2">
              <div className="inline-flex items-center gap-1.5 font-display text-sm text-[#0d261e]">
                <Smartphone className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{lang === 'pt' ? 'Escaneie com o celular' : 'Scan with your phone'}</span>
              </div>
              <p className="text-[11px] font-bold text-[#2b5244] leading-snug">
                {lang === 'pt'
                  ? 'Leia a proposta completa sem sair do jogo.'
                  : 'Read the full proposal without leaving the game.'}
              </p>
              <div className="text-[10px] font-mono font-bold text-sky-900 bg-sky-50 border border-sky-200 rounded-lg px-2 py-1 break-all">
                {proposal.url}
              </div>
              <button
                type="button"
                data-gp-x="true"
                onClick={handleCopy}
                className="comic-btn-cream inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-display text-[#0d261e] cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copied
                    ? lang === 'pt'
                      ? 'Link copiado!'
                      : 'Link copied!'
                    : lang === 'pt'
                      ? 'Copiar link'
                      : 'Copy link'}
                </span>
                {gamepadActive && <KeyCap gamepad>X</KeyCap>}
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          data-gp-default="true"
          onClick={onClose}
          className="comic-btn-gold w-full inline-flex items-center justify-center gap-2 rounded-2xl py-2.5 font-display text-base text-[#0d261e] cursor-pointer"
        >
          <span>{lang === 'pt' ? 'Voltar ao Jogo' : 'Back to Game'}</span>
          <KeyCap gamepad={gamepadActive}>{gamepadActive ? 'B' : 'Esc'}</KeyCap>
        </button>
      </div>
    </ComicModal>
  );
}
