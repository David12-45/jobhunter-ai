import React from 'react';
import { Building2, MapPin, DollarSign, ExternalLink, Sparkles, Check, X, ArrowRight, Bookmark, AlertTriangle } from 'lucide-react';

export default function VacancyCard({ vacancy, onSelectVacancy, trackedEntry, onToggleSave }) {
  const score = vacancy.ai_score;
  const hasScore = typeof score === 'number';

  let scoreBg = 'bg-slate-800 text-slate-400 border-slate-700';
  let badgeText = 'Не оценено';
  if (hasScore) {
    if (score >= 85) {
      scoreBg = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 shadow-emerald-500/10';
      badgeText = `${score}% • Отлично`;
    } else if (score >= 70) {
      scoreBg = 'bg-teal-500/10 text-teal-300 border-teal-500/30 shadow-teal-500/10';
      badgeText = `${score}% • Подходит`;
    } else if (score >= 50) {
      scoreBg = 'bg-amber-500/10 text-amber-300 border-amber-500/30 shadow-amber-500/10';
      badgeText = `${score}% • Среднее`;
    } else {
      scoreBg = 'bg-rose-500/10 text-rose-300 border-rose-500/30 shadow-rose-500/10';
      badgeText = `${score}% • Низкое`;
    }
  }

  const isSalarySpecified = vacancy.salary && !vacancy.salary.toLowerCase().includes('не указана');
  const isSaved = Boolean(trackedEntry);
  const riskLevel = vacancy.risk_level || 'safe';
  const isSuspicious = riskLevel === 'suspicious';
  const isCaution = riskLevel === 'caution';

  return (
    <div
      className={`group relative bg-slate-900/90 hover:bg-slate-900 border rounded-2xl p-4 sm:p-5 shadow-lg transition-all duration-200 flex flex-col justify-between hover:shadow-xl hover:-translate-y-0.5 ${
        isSuspicious
          ? 'border-rose-500/50 bg-rose-950/10'
          : isCaution
            ? 'border-amber-500/40'
            : 'border-slate-800/80 hover:border-slate-700'
      }`}
    >
      <div>
        {/* Warning banner from Bad Vacancy Detector */}
        {(isSuspicious || isCaution) && vacancy.warning_reason && (
          <div
            className={`mb-2.5 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
              isSuspicious
                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{vacancy.warning_reason}</span>
          </div>
        )}

        {/* Top line: Area / Company & Score Badge */}
        <div className="flex items-start justify-between gap-2 mb-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="flex items-center gap-1 font-medium text-slate-300">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              {vacancy.company}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {vacancy.area}
            </span>
            {vacancy.schedule && (
              <span className="text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-full text-[10px] border border-purple-500/20">
                {vacancy.schedule}
              </span>
            )}
            {vacancy.matched_query && (
              <span className="text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded-full text-[10px] border border-indigo-500/20">
                🔎 {vacancy.matched_query}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {hasScore && (
              <div className={`px-2.5 py-1 rounded-xl text-xs font-bold border shadow-sm flex items-center gap-1.5 ${scoreBg}`}>
                <Sparkles className="w-3 h-3" />
                <span>{badgeText}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => onToggleSave && onToggleSave(vacancy)}
              className={`p-1.5 rounded-xl border transition-all ${
                isSaved
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                  : 'bg-slate-800/60 text-slate-400 hover:text-amber-300 border-slate-700/60'
              }`}
              title={isSaved ? 'В избранном (нажмите, чтобы убрать)' : 'Сохранить в избранное'}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-amber-400' : ''}`} />
            </button>
          </div>
        </div>

        {/* Vacancy Title */}
        <h3
          onClick={() => onSelectVacancy(vacancy)}
          className="text-base sm:text-lg font-bold text-white hover:text-red-400 cursor-pointer transition-colors leading-snug mb-2.5"
        >
          {vacancy.title}
        </h3>

        {/* Salary */}
        <div className="mb-3">
          <span
            className={`inline-flex items-center gap-1 text-xs sm:text-sm font-bold px-3 py-1 rounded-lg ${
              isSalarySpecified
                ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/50'
                : 'bg-slate-800/60 text-slate-400 border border-slate-700/40'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            {vacancy.salary}
          </span>
        </div>

        {/* Verdict or Snippet */}
        {vacancy.verdict ? (
          <div className="mb-3 p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <div className="font-semibold text-purple-400 flex items-center gap-1.5 mb-1 text-[11px] uppercase tracking-wider">
              <Sparkles className="w-3 h-3" /> Почему вам подходит:
            </div>
            {vacancy.verdict}
          </div>
        ) : (
          (vacancy.requirement || vacancy.responsibility) && (
            <div className="mb-3 text-xs sm:text-sm text-slate-400 line-clamp-2 leading-relaxed">
              {vacancy.requirement || vacancy.responsibility}
            </div>
          )
        )}

        {/* Matched vs Missing Skills chips */}
        {hasScore && (vacancy.matched_skills?.length > 0 || vacancy.missing_skills?.length > 0) && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {vacancy.matched_skills?.slice(0, 4).map((skill, i) => (
              <span
                key={`m-${i}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 text-[11px]"
              >
                <Check className="w-2.5 h-2.5" /> {skill}
              </span>
            ))}
            {vacancy.missing_skills?.slice(0, 3).map((skill, i) => (
              <span
                key={`miss-${i}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-300 border border-rose-500/20 text-[11px] opacity-80"
              >
                <X className="w-2.5 h-2.5" /> {skill}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 gap-2">
        <button
          onClick={() => onSelectVacancy(vacancy)}
          className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700/80 active:scale-95 text-xs sm:text-sm font-bold text-slate-200 hover:text-white transition-all flex items-center justify-center gap-1.5"
        >
          <span>Разбор и подготовка к отклику</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <a
          href={vacancy.url}
          target="_blank"
          rel="noopener noreferrer"
          className="p-2.5 rounded-xl bg-slate-800/50 hover:bg-red-600/20 hover:text-red-400 text-slate-400 border border-slate-700/50 transition-colors"
          title="Открыть вакансию на hh.kz"
        >
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}
