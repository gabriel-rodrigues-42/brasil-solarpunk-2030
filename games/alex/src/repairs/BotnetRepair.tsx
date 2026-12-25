import { useEffect, useState, type MouseEvent } from 'react';
import { Bot, CheckCircle2, RotateCcw, Undo2, Wifi, WifiOff, Zap } from 'lucide-react';
import { HintBanner, HintButton } from './HintControls';
import { scheduleFocusRecovery } from './focus';
import {
  BOTNET_EDGES,
  BOTNET_NODES,
  createBotnetState,
  getBotNeighbors,
  getBotnetHint,
  isBotnetSolved,
  toggleBotNode,
  undoBotNode,
  type HintLevel,
} from './logic';
import type { ChapterRepairProps } from './types';

export function BotnetRepair({ solved, onComplete }: ChapterRepairProps) {
  const [state, setState] = useState(createBotnetState);
  const [previewNode, setPreviewNode] = useState<number | null>(null);
  const [hintLevel, setHintLevel] = useState<HintLevel>(0);

  const onlineCount = state.active.filter(Boolean).length;
  const complete = isBotnetSolved(state.active);
  const affectedList = previewNode !== null ? getBotNeighbors(previewNode) : [];
  const affectedSet = new Set(affectedList);
  const canUndo = (state.history?.length ?? 0) > 0;
  const hint = !solved && hintLevel !== 0 ? getBotnetHint(state, hintLevel) : null;
  const hintedNodeId = hint?.level === 2 ? (hint.target?.nodeId ?? null) : null;

  useEffect(() => {
    if (complete && !solved) {
      setHintLevel(0);
      onComplete();
    }
  }, [complete, solved, onComplete]);

  const handleToggle = (id: number) => {
    if (solved) return;
    setState((prev) => toggleBotNode(prev, id));
    setHintLevel(0);
  };

  const handleUndo = (e: MouseEvent<HTMLButtonElement>) => {
    if (solved || !canUndo) return;
    const root = e.currentTarget.closest('.ar-root') as HTMLElement | null;
    const next = undoBotNode(state);
    setState(next);
    setHintLevel(0);
    if ((next.history?.length ?? 0) === 0) {
      scheduleFocusRecovery(root);
    }
  };

  const handleReset = (e: MouseEvent<HTMLButtonElement>) => {
    if (solved) return;
    const root = e.currentTarget.closest('.ar-root') as HTMLElement | null;
    setState(createBotnetState());
    setPreviewNode(null);
    setHintLevel(0);
    scheduleFocusRecovery(root);
  };

  const handleCycleHint = () => {
    if (solved) return;
    setHintLevel((prev) => ((prev + 1) % 3) as HintLevel);
  };

  let previewSummary = '';
  if (previewNode !== null) {
    let willTurnOff = 0;
    let willTurnOn = 0;
    for (const idx of affectedList) {
      if (state.active[idx]) willTurnOff++;
      else willTurnOn++;
    }
    const node = BOTNET_NODES[previewNode]!;
    previewSummary = `#${previewNode + 1} ${node.handle} inverte ${affectedList.length} nós (desliga ${willTurnOff}, liga ${willTurnOn}).`;
  }

  const feedbackText = solved
    ? 'Fazenda de bots desligada! O algoritmo voltou a mostrar receita de bolo e solarpunk.'
    : previewNode !== null
      ? previewSummary
      : `${onlineCount} servidor${onlineCount > 1 ? 'es' : ''}-bot ainda ativo${onlineCount > 1 ? 's' : ''}. Zere todos os 7 nós!`;

  return (
    <>
      <div className="ar-felt ar-felt-dark ar-bot-stage">
        <div className="ar-status-row">
          <span className={`ar-pill ${onlineCount === 0 ? 'ar-pill-ok' : 'ar-pill-warn'}`}>
            {onlineCount === 0 ? (
              <CheckCircle2 size={14} aria-hidden="true" />
            ) : (
              <Bot size={14} aria-hidden="true" />
            )}
            Bots ativos: {onlineCount}/{BOTNET_NODES.length}
          </span>
          <span className="ar-pill">
            <Zap size={14} aria-hidden="true" />
            Pulsos: {state.moves}
          </span>
        </div>

        <svg
          className="ar-bot-svg"
          viewBox="0 0 360 242"
          role="img"
          aria-label={`Mapa da rede de bots com ${onlineCount} servidores ativos de ${BOTNET_NODES.length}`}
        >
          {/* Signal cables */}
          {BOTNET_EDGES.map(([a, b]) => {
            const na = BOTNET_NODES[a]!;
            const nb = BOTNET_NODES[b]!;
            const highlighted =
              (previewNode !== null && (a === previewNode || b === previewNode)) ||
              (hintedNodeId !== null && (a === hintedNodeId || b === hintedNodeId));
            const bothHot = state.active[a] && state.active[b];
            return (
              <line
                key={`${a}-${b}`}
                x1={na.x}
                y1={na.y + 4}
                x2={nb.x}
                y2={nb.y + 4}
                stroke={highlighted ? '#ffd166' : bothHot ? '#ff7f66' : 'rgba(255,245,220,0.36)'}
                strokeWidth={highlighted ? 4.4 : bothHot ? 3 : 2.2}
                strokeDasharray={highlighted ? 'none' : '5 4'}
              />
            );
          })}

          {/* Felt node badges */}
          {BOTNET_NODES.map((node) => {
            const cy = node.y + 4;
            const isOnline = state.active[node.id] ?? false;
            const isPreview = affectedSet.has(node.id);
            const isHinted = hintedNodeId === node.id;
            const isCenter = node.id === 6;
            const labelY = node.y > 180 ? cy + 28 : node.y < 50 ? cy - 26 : cy + 28;
            return (
              <g key={node.id}>
                {(isPreview || isHinted) && (
                  <circle
                    cx={node.x}
                    cy={cy}
                    r={isCenter ? 26 : 23}
                    fill="none"
                    stroke="#ffd166"
                    strokeWidth={isHinted ? '3.8' : '3'}
                    strokeDasharray={isHinted ? 'none' : '4 3'}
                  />
                )}
                <circle
                  cx={node.x}
                  cy={cy}
                  r={isCenter ? 20 : 18}
                  fill={isOnline ? '#d95338' : '#2c8a6b'}
                  stroke="#fff5dc"
                  strokeWidth="2.5"
                />
                <text
                  x={node.x}
                  y={cy - 1}
                  textAnchor="middle"
                  fill="#fff5dc"
                  fontSize="12"
                  fontWeight="900"
                  fontFamily="Fredoka, Nunito, sans-serif"
                >
                  #{node.id + 1}
                </text>
                <text
                  x={node.x}
                  y={cy + 11}
                  textAnchor="middle"
                  fill="#fff5dc"
                  fontSize="9"
                  fontWeight="800"
                >
                  {isOnline ? 'ON' : 'OK'}
                </text>
                <rect
                  x={node.x - 44}
                  y={labelY - 11}
                  width="88"
                  height="15"
                  rx="7"
                  fill="rgba(13, 33, 48, 0.84)"
                />
                <text
                  x={node.x}
                  y={labelY}
                  textAnchor="middle"
                  fill={isHinted ? '#ffd166' : '#fff5dc'}
                  fontSize="10.5"
                  fontWeight="800"
                >
                  {node.handle}
                </text>
              </g>
            );
          })}
        </svg>

        <p className="ar-subtip">
          Vermelho = Bot ON • Verde = Limpo. Foque um botão para ver os cabos ligados.
        </p>
      </div>

      {/* 7 node toggle buttons */}
      <div className="ar-bot-grid" role="group" aria-label="Servidores da rede de bots">
        {BOTNET_NODES.map((node) => {
          const isOnline = state.active[node.id] ?? false;
          const isPreview = affectedSet.has(node.id);
          const isHinted = hintedNodeId === node.id;
          return (
            <button
              key={node.id}
              type="button"
              disabled={solved}
              aria-pressed={isOnline}
              aria-label={`Acionar servidor ${node.id + 1} ${node.handle} (${isOnline ? 'bot ativo' : 'sinal limpo'}) e vizinhos conectados${isHinted ? ', sugerido pela dica' : ''}`}
              className={`ar-btn ar-bot-btn ${isOnline ? 'is-online' : 'is-clean'} ${
                isPreview ? 'is-preview' : ''
              } ${isHinted ? 'is-hint' : ''}`}
              onClick={() => handleToggle(node.id)}
              onMouseEnter={() => setPreviewNode(node.id)}
              onMouseLeave={() => setPreviewNode((cur) => (cur === node.id ? null : cur))}
              onFocus={() => setPreviewNode(node.id)}
              onBlur={() => setPreviewNode((cur) => (cur === node.id ? null : cur))}
            >
              <span className="ar-bot-top">
                <span className="ar-bot-num">{node.id + 1}</span>
                {isOnline ? (
                  <Wifi size={13} aria-hidden="true" />
                ) : (
                  <WifiOff size={13} aria-hidden="true" />
                )}
                <span>{isOnline ? 'ON' : 'OK'}</span>
              </span>
              <span className="ar-bot-handle">{node.handle}</span>
            </button>
          );
        })}
      </div>

      <div
        className={`ar-feedback ${solved ? 'ar-feedback-ok' : ''}`}
        role="status"
        aria-live="polite"
      >
        <Bot size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
        <span>{feedbackText}</span>
      </div>

      <HintBanner hint={hint} />

      <div className="ar-footer">
        <span className="ar-pill">Ordem não importa</span>
        <div className="ar-footer-actions">
          <HintButton
            hintLevel={hintLevel}
            solved={solved}
            suggested={state.moves >= 4}
            onCycle={handleCycleHint}
          />
          <button
            type="button"
            className="ar-btn ar-btn-secondary"
            onClick={handleUndo}
            disabled={solved || !canUndo}
          >
            <Undo2 size={14} aria-hidden="true" />
            Desfazer
          </button>
          <button
            type="button"
            className="ar-btn ar-btn-secondary"
            onClick={handleReset}
            disabled={solved || state.moves === 0}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Recomeçar
          </button>
        </div>
      </div>
    </>
  );
}
