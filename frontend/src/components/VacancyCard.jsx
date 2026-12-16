import React from 'react';
import {
  Building2, MapPin, ExternalLink, Sparkles, Check, Bookmark, AlertTriangle, ChevronRight
} from 'lucide-react';

export default function VacancyCard({ vacancy, onSelectVacancy, trackedEntry, onToggleSave }) {
  const score = vacancy.ai_score;
  const hasScore = typeof score === 'number';

  let scoreBg = 'bg-slate-800 text-slate-400 border-slate-700';
  if (hasScore) {
    if (score >= 85) scoreBg = 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    else if (score >= 70) scoreBg = 'bg-teal-500/15 text-teal-300 border-teal-500/30';
    else if (score >= 50) scoreBg = 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    else scoreBg = 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  }

  const isSalarySpecified = vacancy.salary && !vacancy.salary.toLowerCase().includes('не указана');
  const isSaved = Boolean(trackedEntry);
  const riskLevel = vacancy.risk_level || 'safe';
  const isSuspicious = riskLevel === 'suspicious';
  const isCaution = riskLevel === 'caution';

  return (
    <article
      onClick={() => onSelectVacancy(vacancy)}
      className={`group cursor-pointer bg-slate-900/90 hover:bg-slate-900 border rounded-2xl p-4 sm:p-5 transition-all duration-150 flex flex-col justify-between gap-3 hover:shadow-lg ${
        isSuspicious
          ? 'border-rose-500/50 bg-rose-950/10'
          : isCaution
            ? 'border-amber-500/40'
            : 'border-slate-800/90 hover:border-slate-700'
      }`}
    >
      <div className="space-y-2.5">
        {/* Warning from Bad Vacancy Detector */}
        {(isSuspicious || isCaution) && vacancy.warning_reason && (
          <div
            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
              isSuspicious
                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{vacancy.warning_reason}</span>
          </div>
        )}

        {/* Top Row: Company + City + Bookmark */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400 min-w-0">
            <span className="flex items-center gap-1 font-medium text-slate-300 truncate max-w-[200px]">
              <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="truncate">{vacancy.company}</span>
            </span>
            <span className="flex items-center gap-1 shrink-0">
              <MapPin className="w-3 h-3 text-slate-500" />
              {vacancy.area}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave && onToggleSave(vacancy);
            }}
            className={`p-1.5 rounded-xl border transition-all shrink-0 ${
              isSaved
                ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                : 'bg-slate-800/60 text-slate-400 hover:text-amber-300 border-slate-700/60'
            }`}
            aria-label={isSaved ? 'Убрать из избранного' : 'Сохранить в избранное'}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-amber-400' : ''}`} />
          </button>
        </div>

        {/* Title */}
        <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-red-400 transition-colors leading-snug">
          {vacancy.title}
        </h3>

        {/* Salary + Match Badge in one clean line */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`text-xs sm:text-sm font-bold px-2.5 py-1 rounded-lg ${
              isSalarySpecified
                ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/50'
                : 'bg-slate-800/60 text-slate-400 border border-slate-700/40'
            }`}
          >
            {vacancy.salary}
          </span>

          {hasScore && (
            <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border flex items-center gap-1 ${scoreBg}`}>
              <Sparkles className="w-3 h-3" />
              {score}%
            </span>
          )}

          {vacancy.schedule && (
            <span className="text-[11px] text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded-lg border border-purple-500/20">
              {vacancy.schedule}
            </span>
          )}
        </div>

        {/* Concise Verdict or Snippet */}
        {vacancy.verdict ? (
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed line-clamp-2 border-l-2 border-purple-500/60 pl-2.5">
            {vacancy.verdict}
          </p>
        ) : (
          (vacancy.requirement || vacancy.responsibility) && (
            <p className="text-xs sm:text-sm text-slate-400 line-clamp-2 leading-relaxed">
              {vacancy.requirement || vacancy.responsibility}
            </p>
          )
        )}

        {/* Top matched skills (up to 3) */}
        {hasScore && vacancy.matched_skills?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {vacancy.matched_skills.slice(0, 3).map((skill, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 text-[11px]"
              >
                <Check className="w-2.5 h-2.5" /> {skill}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Subtle Footer Row */}
      <div className="flex items-center justify-between pt-2.5 border-t border-slate-800/70 text-xs font-semibold">
        <span className="text-slate-300 group-hover:text-white flex items-center gap-1">
          Подробнее и отклик
          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:translate-x-0.5 transition-transform" />
        </span>

        <a
          href={vacancy.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="px-2.5 py-1 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 flex items-center gap-1 transition-colors"
        >
          <span>hh.kz</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </article>
  );
}
