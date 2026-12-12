import {Award, BarChart2, CheckCircle2, HelpCircle, Trophy, X} from 'lucide-react';
import React from 'react';
import {BarQuizExtension} from '../../types/miziki';

interface ClientQuizCardProps {
  quiz: BarQuizExtension;
  myVote: number | null;
  voting: boolean;
  nowMs: number;
  onVote: (optionIndex: number) => Promise<void> | void;
  onDismissFinished: () => void;
}

export const ClientQuizCard: React.FC<ClientQuizCardProps> = ({
  quiz,
  myVote,
  voting,
  nowMs,
  onVote,
  onDismissFinished,
}) => {
  const totalVotes = quiz.options.reduce((sum, opt) => sum + (opt.votes || 0), 0);
  const remainingSec = Math.max(0, Math.ceil((quiz.endsAtMs - nowMs) / 1000));
  const showResults = myVote !== null || quiz.revealed || !quiz.active || remainingSec === 0;
  const votingOpen = quiz.active && remainingSec > 0 && myVote === null;

  return (
    <section className="mb-4 rounded-2xl border border-sky-500/35 bg-[#0A0A0C] p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200">
            {quiz.mode === 'quiz' ? (
              <HelpCircle className="h-3.5 w-3.5" />
            ) : (
              <BarChart2 className="h-3.5 w-3.5" />
            )}
            <span>{quiz.mode === 'quiz' ? 'Blind Test / Quiz TV' : 'Sondage en direct'}</span>
          </span>
          {quiz.rewardLabel && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
              <Award className="h-3.5 w-3.5 text-amber-300" />
              <span>{quiz.rewardLabel}</span>
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
            {quiz.active && remainingSec > 0 ? `${remainingSec}s` : 'Terminé'} · {totalVotes}
          </span>
          {!quiz.active && (
            <button
              type="button"
              onClick={onDismissFinished}
              aria-label="Masquer le jeu terminé"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <p className="mt-2.5 font-display text-sm font-bold text-white sm:text-base">
        {quiz.question}
      </p>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {quiz.options.map((opt, idx) => {
          const votes = opt.votes || 0;
          const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
          const isMyPick = myVote === idx;
          const isCorrect =
            quiz.revealed && quiz.mode === 'quiz' && quiz.correctIndex === idx;
          const isWrongPick =
            quiz.revealed && quiz.mode === 'quiz' && isMyPick && quiz.correctIndex !== idx;

          return (
            <button
              key={opt.id}
              type="button"
              disabled={!votingOpen || voting}
              onClick={() => void onVote(idx)}
              className={`min-h-[52px] w-full rounded-xl border p-3 text-left transition-all active:scale-[0.98] ${
                isCorrect
                  ? 'border-emerald-500 bg-emerald-950/35'
                  : isWrongPick
                  ? 'border-red-500/60 bg-red-950/25'
                  : isMyPick
                  ? 'border-sky-400 bg-sky-950/35'
                  : 'border-white/10 bg-black hover:border-sky-500/45'
              } ${votingOpen ? 'cursor-pointer' : 'cursor-default disabled:active:scale-100'}`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-1.5 font-semibold text-white">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/10 font-mono text-[11px]">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="truncate">{opt.label}</span>
                  {isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
                </span>
                {showResults && (
                  <span className="shrink-0 font-mono font-bold text-sky-300 tabular-nums">
                    {pct}%
                  </span>
                )}
              </div>
              {showResults && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all duration-300 ${
                      isCorrect ? 'bg-emerald-400' : isMyPick ? 'bg-sky-400' : 'bg-zinc-500'
                    }`}
                    style={{width: `${pct}%`}}
                  />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {quiz.revealed && quiz.winnerTable && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200">
          <Trophy className="h-4 w-4 shrink-0 text-amber-300" />
          <span>Table gagnante : {quiz.winnerTable}</span>
        </div>
      )}
    </section>
  );
};
