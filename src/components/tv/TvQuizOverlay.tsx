import {Award, BarChart2, CheckCircle2, HelpCircle, Trophy} from 'lucide-react';
import React from 'react';
import {BarQuizExtension} from '../../types/miziki';

interface TvQuizOverlayProps {
  quiz: BarQuizExtension;
  nowMs: number;
  lite: boolean;
}

export const TvQuizOverlay: React.FC<TvQuizOverlayProps> = ({quiz, nowMs, lite}) => {
  const totalVotes = quiz.options.reduce((sum, opt) => sum + (opt.votes || 0), 0);
  const remainingSec = Math.max(0, Math.ceil((quiz.endsAtMs - nowMs) / 1000));
  const isOpen = quiz.active && remainingSec > 0 && !quiz.revealed;

  const gridColsClass =
    quiz.options.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`relative z-20 mt-3 rounded-2xl border p-4 shadow-2xl xl:p-5 ${
        quiz.revealed
          ? 'border-emerald-400/55 bg-[#06110D]/95'
          : 'border-sky-400/50 bg-[#060A12]/95'
      } ${lite ? '' : 'transition-colors duration-300'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-sky-200">
            {quiz.mode === 'quiz' ? (
              <HelpCircle className="h-3.5 w-3.5 text-sky-300" />
            ) : (
              <BarChart2 className="h-3.5 w-3.5 text-sky-300" />
            )}
            <span>
              {quiz.mode === 'quiz' ? 'Blind Test / Quiz TV' : 'Sondage en direct'}
            </span>
          </span>

          {quiz.rewardLabel && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
              <Award className="h-3.5 w-3.5 text-amber-300" />
              <span>À gagner : {quiz.rewardLabel}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 font-mono text-xs tabular-nums md:text-sm">
          <span className={isOpen ? 'font-bold text-sky-300' : 'text-zinc-400'}>
            {isOpen
              ? `Votez sur votre téléphone · ${remainingSec}s`
              : quiz.revealed
              ? 'Réponse révélée'
              : 'Votes clôturés'}
          </span>
          <span className="rounded-lg bg-white/10 px-2.5 py-0.5 font-bold text-white">
            {totalVotes} vote{totalVotes > 1 ? 's' : ''}
          </span>
        </div>
      </div>

      <h3 className="mt-2.5 font-display text-lg font-extrabold leading-snug text-white md:text-xl lg:text-2xl xl:text-3xl">
        {quiz.question}
      </h3>

      <div className={`mt-3 grid gap-2.5 ${gridColsClass}`}>
        {quiz.options.map((opt, idx) => {
          const votes = opt.votes || 0;
          const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
          const isCorrect =
            quiz.revealed && quiz.mode === 'quiz' && quiz.correctIndex === idx;
          const dimmed =
            quiz.revealed &&
            quiz.mode === 'quiz' &&
            typeof quiz.correctIndex === 'number' &&
            quiz.correctIndex !== idx;

          return (
            <div
              key={opt.id}
              className={`rounded-xl border px-3.5 py-2.5 ${
                isCorrect
                  ? 'border-emerald-400 bg-emerald-950/55'
                  : dimmed
                  ? 'border-white/10 bg-black/55 opacity-60'
                  : 'border-white/15 bg-black/85'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs md:text-sm">
                <span className="flex min-w-0 items-center gap-2 font-semibold text-white">
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${
                      isCorrect
                        ? 'bg-emerald-500 text-black'
                        : 'bg-white/10 text-zinc-200'
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="truncate">{opt.label}</span>
                  {isCorrect && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
                  )}
                </span>
                <span
                  className={`shrink-0 font-mono font-bold tabular-nums ${
                    isCorrect ? 'text-emerald-300' : 'text-sky-300'
                  }`}
                >
                  {pct}%
                </span>
              </div>

              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full ${
                    lite ? '' : 'transition-all duration-500'
                  } ${
                    isCorrect
                      ? 'bg-emerald-400'
                      : idx === 0
                      ? 'bg-sky-400'
                      : idx === 1
                      ? 'bg-red-500'
                      : idx === 2
                      ? 'bg-amber-400'
                      : 'bg-purple-400'
                  }`}
                  style={{width: `${pct}%`}}
                />
              </div>
            </div>
          );
        })}
      </div>

      {quiz.revealed && quiz.winnerTable && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200 md:text-sm">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 shrink-0 text-amber-300" />
            <span>Table gagnante : {quiz.winnerTable}</span>
          </div>
          {quiz.rewardLabel && (
            <span className="text-amber-100">{quiz.rewardLabel}</span>
          )}
        </div>
      )}
    </div>
  );
};
