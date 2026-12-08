import { useState } from 'react';
import { MessageSquareHeart } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { track } from '../services/analytics';

const RATINGS = ['😖', '😕', '😐', '🙂', '🤩'] as const;

const ISSUES = [
  { id: 'unclear_death', pt: 'Morri sem entender', en: "Died, didn't get why" },
  { id: 'confusing', pt: 'Não entendi o objetivo', en: 'Goal was unclear' },
  { id: 'too_hard', pt: 'Difícil demais', en: 'Too hard' },
  { id: 'too_easy', pt: 'Fácil demais', en: 'Too easy' },
  { id: 'slow', pt: 'Travou / lento', en: 'Laggy / slow' },
] as const;

const MAX_TEXT = 400;

/**
 * Closed-beta feedback: a 1–5 fun rating, a few quick issue tags and optional text,
 * sent as an anonymous PostHog event (no backend, no personal data requested).
 */
export function FeedbackPanel({
  lang,
  where,
  runSec,
  score,
}: {
  lang: Lang;
  where: 'gameover' | 'pause';
  runSec: number;
  score: number;
}) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [fun, setFun] = useState<number | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [text, setText] = useState('');
  const pt = lang === 'pt';

  if (sent) {
    return (
      <div className="rounded-2xl border-2 border-[#0d261e] bg-lime-200 px-3 py-2 text-center text-xs font-black text-[#0d261e]">
        {pt ? 'Valeu! Seu feedback ajuda a melhorar o jogo. 💚' : 'Thanks! Your feedback makes the game better. 💚'}
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="comic-btn-cream w-full inline-flex items-center justify-center gap-1.5 rounded-2xl font-display py-2 text-xs cursor-pointer"
      >
        <MessageSquareHeart className="w-4 h-4 text-rose-600" />
        {pt ? 'Dar feedback' : 'Give feedback'}
      </button>
    );
  }

  const toggleIssue = (id: string) =>
    setIssues((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const send = () => {
    track('feedback', {
      where,
      fun,
      issues: issues.join(','),
      text: text.trim().slice(0, MAX_TEXT) || null,
      t: Math.round(runSec),
      score: Math.round(score),
      lang,
    });
    setSent(true);
  };

  return (
    <div className="rounded-2xl border-2 border-[#0d261e] bg-[#fffdf7] p-3 space-y-2 text-[#0d261e]">
      <div className="text-xs font-black">{pt ? 'Quão divertido foi?' : 'How fun was it?'}</div>
      <div className="flex justify-between gap-1">
        {RATINGS.map((emoji, i) => (
          <button
            key={emoji}
            type="button"
            aria-label={`${i + 1}/5`}
            aria-pressed={fun === i + 1}
            onClick={() => setFun(i + 1)}
            className={`flex-1 rounded-xl border-2 border-[#0d261e] py-1 text-xl cursor-pointer ${
              fun === i + 1 ? 'bg-amber-300 shadow-[0_2px_0_#0d261e]' : 'bg-white opacity-70'
            }`}
          >
            {emoji}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {ISSUES.map((it) => (
          <button
            key={it.id}
            type="button"
            aria-pressed={issues.includes(it.id)}
            onClick={() => toggleIssue(it.id)}
            className={`rounded-lg border-[1.5px] border-[#0d261e] px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
              issues.includes(it.id) ? 'bg-sky-300' : 'bg-white'
            }`}
          >
            {pt ? it.pt : it.en}
          </button>
        ))}
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, MAX_TEXT))}
        rows={2}
        maxLength={MAX_TEXT}
        placeholder={pt ? 'Algo mais? (não escreva dados pessoais)' : 'Anything else? (no personal info, please)'}
        className="w-full rounded-xl border-2 border-[#0d261e] bg-white px-2 py-1 text-xs font-semibold resize-none"
      />
      <button
        type="button"
        disabled={fun === null}
        onClick={send}
        className="comic-btn-emerald w-full rounded-2xl font-display py-2 text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {pt ? 'Enviar' : 'Send'}
      </button>
    </div>
  );
}
