import React, { useEffect, useState } from 'react';
import { Compass, Sparkles, BookOpen, Search, Layers } from 'lucide-react';

const PIVOT_PRESETS = [
  {
    label: 'Склад ➔ Закупки и снабжение',
    role: 'Заведующий складом / Логист (1С, учет ТМЦ, поставщики)',
    wishes: 'Перейти в закупки, снабжение или управление поставками с графиком 5/2',
  },
  {
    label: 'Бухгалтер ➔ Финансовый анализ',
    role: 'Бухгалтер / Экономист (Excel, 1С, отчетность)',
    wishes: 'Перейти в финансовую аналитику или бюджетирование с ростом дохода',
  },
  {
    label: 'Продажи ➔ Управление проектами',
    role: 'Менеджер по продажам и работе с клиентами',
    wishes: 'Уйти от холодных звонков в ведение проектов или ключевых партнеров',
  },
];

export default function CareerPivotPanel({
  resumeProfile,
  onGetPivotAdvice,
  onSearchPivotTrack,
  pivotResult,
  loadingAdvice,
  loadingTrackSearch,
}) {
  const [currentRole, setCurrentRole] = useState('');
  const [wishes, setWishes] = useState('');
  const [activeTrackId, setActiveTrackId] = useState(null);

  useEffect(() => {
    if (resumeProfile?.target_role && !currentRole) {
      const exp = resumeProfile.years_of_experience ? ` (${resumeProfile.years_of_experience})` : '';
      setCurrentRole(`${resumeProfile.target_role}${exp}`);
    }
  }, [resumeProfile]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!currentRole.trim() && !resumeProfile) return;
    onGetPivotAdvice(currentRole, wishes);
  };

  const applyPreset = (p) => {
    setCurrentRole(p.role);
    setWishes(p.wishes);
    onGetPivotAdvice(p.role, p.wishes);
  };

  const handleSearchSingleTrack = (track) => {
    setActiveTrackId(track.id);
    const queries = [track.hh_query, ...(track.alternative_queries || []).slice(0, 1)];
    const context = `Переход из "${currentRole || resumeProfile?.target_role}" в "${track.role_title}". Сильные навыки: ${(track.transferable_skills || []).join(', ')}.`;
    onSearchPivotTrack(queries, context, track.role_title);
  };

  const handleSearchAllTracks = () => {
    if (!pivotResult?.tracks?.length) return;
    setActiveTrackId('all');
    const queries = pivotResult.tracks.slice(0, 3).map((t) => t.hh_query);
    const titles = pivotResult.tracks.map((t) => t.role_title).join(', ');
    const context = `Смена сферы из "${currentRole || resumeProfile?.target_role}" на: ${titles}.`;
    onSearchPivotTrack(queries, context, 'Все рекомендованные направления');
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg space-y-3.5">
      <div className="flex items-center gap-2.5">
        <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 shrink-0">
          <Compass className="w-4 h-4" />
        </div>
        <div>
          <h2 className="font-bold text-slate-100 text-sm sm:text-base">Смена сферы</h2>
          <p className="text-xs text-slate-400">Подбор смежных профессий по вашему текущему опыту</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Ваш текущий опыт:
          </label>
          <input
            type="text"
            value={currentRole}
            onChange={(e) => setCurrentRole(e.target.value)}
            placeholder="Например: Заведующий складом, Бухгалтер..."
            className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Пожелания к новой работе:
          </label>
          <textarea
            value={wishes}
            onChange={(e) => setWishes(e.target.value)}
            placeholder="Например: Спокойный график 5/2, работа с документами или закупками..."
            className="auto-fit-textarea bg-slate-950 border border-slate-700/80 rounded-xl p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 leading-relaxed font-sans"
          />
        </div>

        <button
          type="submit"
          disabled={loadingAdvice || (!currentRole.trim() && !resumeProfile)}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 active:scale-[0.99] text-slate-950 font-extrabold text-sm shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-50"
        >
          {loadingAdvice ? (
            <>
              <div className="w-4 h-4 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
              <span>Подбираем варианты...</span>
            </>
          ) : (
            <>
              <Compass className="w-4 h-4" />
              <span>Подобрать новые сферы</span>
            </>
          )}
        </button>
      </form>

      {!pivotResult && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {PIVOT_PRESETS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => applyPreset(p)}
              disabled={loadingAdvice}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-amber-950/30 border border-slate-800 hover:border-amber-500/40 text-xs text-slate-300 hover:text-amber-300 transition-all"
            >
              {p.label}
            </button>
          ))}
        </div>
      )}

      {pivotResult && (
        <div className="space-y-3 pt-2 border-t border-slate-800 animate-in fade-in duration-200">
          <div className="p-3 rounded-xl bg-slate-950 border border-amber-500/30 space-y-1.5">
            <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Ваши сильные стороны:
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">{pivotResult.analysis_summary}</p>
          </div>

          <button
            type="button"
            onClick={handleSearchAllTracks}
            disabled={loadingTrackSearch}
            className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            {loadingTrackSearch && activeTrackId === 'all' ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Layers className="w-4 h-4" />
            )}
            <span>Показать вакансии по всем вариантам</span>
          </button>

          <div className="space-y-2.5">
            {pivotResult.tracks?.map((track) => {
              const isSelected = activeTrackId === track.id;
              return (
                <div
                  key={track.id}
                  className={`p-3.5 rounded-xl border transition-all space-y-2 ${
                    isSelected
                      ? 'bg-amber-950/20 border-amber-500/60'
                      : 'bg-slate-950/90 border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-sm text-white leading-snug">{track.role_title}</h4>
                      <span className="text-xs text-emerald-400 font-semibold block mt-0.5">
                        {track.salary_range_kz}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] font-bold shrink-0">
                      {track.match_potential}%
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{track.why_it_fits}</p>

                  {track.skills_to_learn?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-400">
                      <BookOpen className="w-3 h-3 text-amber-400 shrink-0" />
                      <span>Изучить: {track.skills_to_learn.slice(0, 3).join(', ')}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleSearchSingleTrack(track)}
                    disabled={loadingTrackSearch}
                    className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                  >
                    {loadingTrackSearch && isSelected ? (
                      <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    <span>Вакансии «{track.hh_query}»</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
