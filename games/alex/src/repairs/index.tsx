import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Wrench } from 'lucide-react';
import './repairs.css';
import { BotnetRepair } from './BotnetRepair';
import { BrasiliaRepair } from './BrasiliaRepair';
import { BridgeRepair } from './BridgeRepair';
import { FactoryRepair } from './FactoryRepair';
import { FloodRepair } from './FloodRepair';
import { NotaryRepair } from './NotaryRepair';
import { scheduleFocusRecovery } from './focus';
import type { RepairProps } from './types';
import { sound, unlock, vibrate, type SoundKind } from '../audio';

const REPAIR_SFX: Record<number, SoundKind> = {
  1: 'gear',
  2: 'stamp',
  3: 'splash',
  4: 'beep',
  5: 'beep',
  6: 'gear',
};

interface ChapterMeta {
  eyebrow: string;
  title: string;
  instruction: string;
  solvedMessage: string;
}

const CHAPTER_META: Record<number, ChapterMeta> = {
  1: {
    eyebrow: 'Reparo 01 • Obra da Ponte',
    title: 'A Ponte de Papelão',
    instruction:
      'Toque em dois vãos móveis para trocar as vigas. Zere o balanço (força = peso × posição) sem passar de 2t na ponta D3.',
    solvedMessage: 'Reparo concluído! A ponte agora aguenta até desfile de trio elétrico.',
  },
  2: {
    eyebrow: 'Reparo 02 • Cartório Central',
    title: 'Cartório 2ª Via Infinita',
    instruction:
      'Aplique os 5 carimbos na única ordem que cumpre todas as 4 normas do mural ao mesmo tempo.',
    solvedMessage: 'Carimbado e deferido! Nem o tabelião encontrou falha na burocracia.',
  },
  3: {
    eyebrow: 'Reparo 03 • Galeria Pluvial',
    title: 'Comportas da Enchente',
    instruction:
      'Toque nos canos azuis para girar e levar a água do Bueiro até o Jardim e o Piscinão sem nenhum vazamento.',
    solvedMessage: 'Drenagem restaurada! A chuva virou reserva hídrica sem alagar o bairro.',
  },
  4: {
    eyebrow: 'Reparo 04 • Torre de Sinal',
    title: 'Rede dos Bots-Meia',
    instruction:
      'Desligue todos os 7 servidores-bot. Cada pulso inverte o servidor escolhido e todos ligados a ele por cabo.',
    solvedMessage: 'Bots silenciados! A rede comunitária voltou a respirar fatos.',
  },
  5: {
    eyebrow: 'Reparo 05 • Chão de Fábrica',
    title: 'Fábrica na Escala 6×1',
    instruction:
      'Toque nas células para alternar Turno e Folga: bata as metas de cada pessoa e de cada dia sem 3 dias seguidos.',
    solvedMessage: 'Escala humana implantada! Produção em dia e todo mundo inteiro.',
  },
  6: {
    eyebrow: 'Reparo 06 • Eixo Monumental',
    title: 'Relógio do Loop de Brasília',
    instruction:
      'Acione as alavancas para alinhar Planalto, Congresso e Supremo em 2030 ★. Cada engrenagem dá a volta em 5 passos.',
    solvedMessage: 'Loop político rompido! O relógio voltou a andar rumo a 2030.',
  },
};

function normalizeChapter(chapter: number): number {
  const n = Math.trunc(chapter);
  return n >= 1 && n <= 6 ? n : 1;
}

export function Repair({ chapter, onSolved }: RepairProps) {
  const resolved = normalizeChapter(chapter);
  const meta = CHAPTER_META[resolved]!;

  const [solved, setSolved] = useState(false);
  const [notified, setNotified] = useState(false);
  const firedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSolvedRef = useRef(onSolved);
  const rootRef = useRef<HTMLElement | null>(null);
  const concluirRef = useRef<HTMLButtonElement | null>(null);
  onSolvedRef.current = onSolved;

  useEffect(() => {
    setSolved(false);
    setNotified(false);
    firedRef.current = false;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [resolved]);

  useEffect(() => {
    if (solved && !notified) {
      scheduleFocusRecovery(rootRef.current, concluirRef.current);
    }
  }, [solved, notified]);

  const fireSolvedOnce = useCallback(() => {
    if (firedRef.current) return;
    firedRef.current = true;
    setNotified(true);
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onSolvedRef.current();
  }, []);

  const handleComplete = useCallback(() => {
    setSolved(true);
    sound('win');
    vibrate([16, 30, 20]);
    if (firedRef.current) return;
    if (timerRef.current === null) {
      timerRef.current = setTimeout(() => {
        fireSolvedOnce();
      }, 700);
    }
  }, [fireSolvedOnce]);

  const onInteract = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      const btn = (e.target as HTMLElement | null)?.closest('button');
      if (!btn || btn.hasAttribute('disabled')) return;
      unlock();
      sound(REPAIR_SFX[resolved] ?? 'pick');
      vibrate(8);
    },
    [resolved],
  );

  return (
    <section
      ref={rootRef}
      className="ar-root"
      aria-label={`Reparo do capítulo ${resolved}: ${meta.title}`}
      onClick={onInteract}
    >
      <header className="ar-header">
        <span className="ar-eyebrow">
          <Wrench size={12} aria-hidden="true" />
          {meta.eyebrow}
        </span>
        <h2 className="ar-title">{meta.title}</h2>
        <p className="ar-instruction">{meta.instruction}</p>
      </header>

      {resolved === 1 && <BridgeRepair key={1} solved={solved} onComplete={handleComplete} />}
      {resolved === 2 && <NotaryRepair key={2} solved={solved} onComplete={handleComplete} />}
      {resolved === 3 && <FloodRepair key={3} solved={solved} onComplete={handleComplete} />}
      {resolved === 4 && <BotnetRepair key={4} solved={solved} onComplete={handleComplete} />}
      {resolved === 5 && <FactoryRepair key={5} solved={solved} onComplete={handleComplete} />}
      {resolved === 6 && <BrasiliaRepair key={6} solved={solved} onComplete={handleComplete} />}

      {solved && (
        <div className="ar-solved-banner" role="alert">
          <div className="ar-solved-copy">
            <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>{meta.solvedMessage}</span>
          </div>
          {!notified && (
            <button
              ref={concluirRef}
              type="button"
              className="ar-btn ar-solved-cta"
              onClick={fireSolvedOnce}
            >
              Concluir
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export type { RepairProps } from './types';
