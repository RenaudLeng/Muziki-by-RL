import {Award, BarChart2, Check, HelpCircle, Plus, Trophy, X} from 'lucide-react';
import React, {useState} from 'react';
import {
  clearBarQuiz,
  launchBarQuiz,
  revealBarQuiz,
} from '../../services/venueExtensionsService';
import {BarQuizExtension, QuizMode} from '../../types/miziki';

interface RegieQuizCardProps {
  barId: string;
  ownerUid: string;
  quiz: BarQuizExtension | null;
  nowMs: number;
  onQuizUpdated: (quiz: BarQuizExtension | null) => void;
  onError: (msg: string) => void;
}

export const RegieQuizCard: React.FC<RegieQuizCardProps> = ({
  barId,
  ownerUid,
  quiz,
  nowMs,
  onQuizUpdated,
  onError,
}) => {
  const [mode, setMode] = useState<QuizMode>('quiz');
  const [question, setQuestion] = useState('Blind Test : qui chante ce morceau ?');
  const [options, setOptions] = useState<string[]>(['Didi B', 'Burna Boy', 'Fally Ipupa', 'Aya Nakamura']);
  const [correctIndex, setCorrectIndex] = useState<number>(0);
  const [rewardLabel, setRewardLabel] = useState('1 shooter offert à la table');
  const [durationSec, setDurationSec] = useState(75);
  const [winnerTableDraft, setWinnerTableDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const totalVotes = quiz ? quiz.options.reduce((sum, opt) => sum + (opt.votes || 0), 0) : 0;
  const remainingSec = quiz ? Math.max(0, Math.ceil((quiz.endsAtMs - nowMs) / 1000)) : 0;

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await launchBarQuiz({
        barId,
        ownerUid,
        mode,
        question,
        options,
        correctIndex: mode === 'quiz' ? correctIndex : null,
        rewardLabel,
        durationSec,
      });
      onQuizUpdated(res.quiz);
      setWinnerTableDraft('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Impossible de lancer le jeu sur TV.');
    } finally {
      setBusy(false);
    }
  };

  const handleReveal = async (closeVoting: boolean) => {
    if (!quiz) return;
    setBusy(true);
    try {
      const next = await revealBarQuiz({
        barId,
        quiz,
        winnerTable: winnerTableDraft,
        closeVoting,
      });
      onQuizUpdated(next);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Impossible de mettre à jour le jeu.');
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    try {
      await clearBarQuiz(barId);
      onQuizUpdated(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-sky-500/25 bg-[#0A0A0C] p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {mode === 'quiz' ? (
            <HelpCircle className="h-5 w-5 text-sky-400" />
          ) : (
            <BarChart2 className="h-5 w-5 text-sky-400" />
          )}
          <h3 className="font-display text-lg font-semibold text-white">
            Jeux d’ambiance TV (Blind Test / Sondage)
          </h3>
        </div>
        {quiz && (
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              quiz.active ? 'text-sky-300' : 'text-zinc-400'
            }`}
          >
            {quiz.active ? `${remainingSec}s · ${totalVotes} votes` : `Clôturé · ${totalVotes} votes`}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-zinc-400">
        Lancez un quiz ou sondage express affiché sur la TV avec vote direct depuis les tables.
      </p>

      {quiz ? (
        <div className="mt-4 space-y-3 rounded-xl border border-white/10 bg-black p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-md border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-200">
              {quiz.mode === 'quiz' ? 'Blind Test / Quiz' : 'Sondage express'}
            </span>
            {quiz.rewardLabel && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                <Award className="h-3.5 w-3.5" />
                {quiz.rewardLabel}
              </span>
            )}
          </div>

          <p className="text-sm font-semibold text-white">{quiz.question}</p>

          <div className="space-y-2">
            {quiz.options.map((opt, idx) => {
              const pct = totalVotes > 0 ? Math.round(((opt.votes || 0) / totalVotes) * 100) : 0;
              const isCorrect =
                quiz.revealed && quiz.mode === 'quiz' && quiz.correctIndex === idx;
              return (
                <div
                  key={opt.id}
                  className={`rounded-lg border p-2 text-xs ${
                    isCorrect
                      ? 'border-emerald-500/50 bg-emerald-950/30'
                      : 'border-white/10 bg-[#0A0A0C]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-white">
                      {String.fromCharCode(65 + idx)}. {opt.label}{' '}
                      {isCorrect && <strong className="text-emerald-300">(Bonne réponse)</strong>}
                    </span>
                    <span className="font-mono font-bold text-sky-300 tabular-nums">
                      {opt.votes || 0} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isCorrect ? 'bg-emerald-400' : 'bg-sky-500'
                      }`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2 border-t border-white/10 pt-3">
            <input
              type="text"
              maxLength={40}
              value={winnerTableDraft || quiz.winnerTable || ''}
              onChange={(e) => setWinnerTableDraft(e.target.value)}
              placeholder="Table gagnante à féliciter sur TV (ex: VIP 2 - Amine)"
              className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0A0A0C] px-3 text-xs text-white placeholder:text-zinc-500"
            />
            <div className="flex flex-wrap gap-2">
              {quiz.active && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReveal(false)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-sky-500 px-3 text-xs font-bold text-black hover:bg-sky-400 disabled:opacity-60 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{quiz.revealed ? 'Mettre à jour gagnant' : 'Révéler la réponse'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReveal(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    <span>Clôturer & afficher</span>
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleClear()}
                className="ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 px-3 text-xs text-zinc-300 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Retirer de la TV</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleLaunch(e)} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black p-1">
            <button
              type="button"
              onClick={() => {
                setMode('quiz');
                setQuestion('Blind Test : qui chante ce morceau ?');
              }}
              className={`min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer ${
                mode === 'quiz' ? 'bg-sky-500 text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Blind Test / Quiz
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('poll');
                setQuestion('Quel style voulez-vous pour les 20 prochaines minutes ?');
                setOptions(['Afrobeats', 'Amapiano', 'Coupé-Décalé', 'Rumba & Zouk']);
              }}
              className={`min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer ${
                mode === 'poll' ? 'bg-sky-500 text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sondage rapide
            </button>
          </div>

          <input
            type="text"
            maxLength={120}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Posez votre question..."
            className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white focus:border-sky-500 focus:outline-none"
          />

          <div className="space-y-2">
            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                {mode === 'quiz' && (
                  <button
                    type="button"
                    onClick={() => setCorrectIndex(idx)}
                    title="Marquer comme bonne réponse"
                    className={`h-9 w-9 shrink-0 rounded-lg border text-xs font-bold cursor-pointer ${
                      correctIndex === idx
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                        : 'border-white/15 bg-black text-zinc-500 hover:text-white'
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}
                  </button>
                )}
                <input
                  type="text"
                  maxLength={48}
                  value={opt}
                  onChange={(e) => {
                    const next = [...options];
                    next[idx] = e.target.value;
                    setOptions(next);
                  }}
                  placeholder={`Choix ${String.fromCharCode(65 + idx)}`}
                  className="min-h-[38px] flex-1 rounded-lg border border-white/15 bg-black px-2.5 text-xs text-white"
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = options.filter((_, i) => i !== idx);
                      setOptions(next);
                      if (correctIndex >= next.length) setCorrectIndex(0);
                    }}
                    className="h-9 w-9 shrink-0 rounded-lg border border-white/10 text-zinc-400 hover:text-red-400 cursor-pointer"
                  >
                    <X className="mx-auto h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
            {options.length < 4 && (
              <button
                type="button"
                onClick={() => setOptions([...options, ''])}
                className="inline-flex min-h-[34px] items-center gap-1 text-[11px] text-sky-300 hover:underline cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Ajouter un choix (max 4)</span>
              </button>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              maxLength={64}
              value={rewardLabel}
              onChange={(e) => setRewardLabel(e.target.value)}
              placeholder="Récompense (optionnel)"
              className="min-h-[38px] rounded-xl border border-white/15 bg-black px-3 text-xs text-white placeholder:text-zinc-500"
            />
            <select
              value={durationSec}
              onChange={(e) => setDurationSec(Number(e.target.value))}
              className="min-h-[38px] rounded-xl border border-white/15 bg-black px-3 text-xs text-zinc-200"
            >
              <option value={45}>Vote : 45 sec</option>
              <option value={75}>Vote : 1 min 15</option>
              <option value={120}>Vote : 2 min</option>
              <option value={180}>Vote : 3 min</option>
            </select>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-sky-500 px-4 text-xs font-bold text-black hover:bg-sky-400 disabled:opacity-60 cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>{busy ? 'Lancement...' : 'Lancer sur TV & Téléphones'}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
