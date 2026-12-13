import React, { useEffect, useState } from 'react';
import { Compass, Sparkles, BookOpen, Search, Layers } from 'lucide-react';

const PIVOT_PRESETS = [
  {
    label: 'Склад / Логистика ➔ Закупки и Снабжение',
    role: 'Заведующий складом / Логист (опыт 5 лет, 1С, учет ТМЦ, работа с поставщиками)',
    wishes: 'Хочу перейти в отдел закупок, снабжения или управления цепочками поставок с более высоким доходом и графиком 5/2',
  },
  {
    label: 'Бухгалтер ➔ Финансовый анализ',
    role: 'Бухгалтер / Экономист (опыт 4 года, Excel, 1С, отчетность)',
    wishes: 'Хочу меньше рутинной первички, перейти в финансовую аналитику, бюджетирование или планирование с ростом зарплаты',
  },
  {
    label: 'Продажи ➔ Управление проектами',
    role: 'Менеджер по продажам и работе с клиентами (переговоры, ведение сделок)',
    wishes: 'Хочу уйти от холодных звонков, развивать проекты, руководить отделом или сопровождать ключевых партнеров',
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
    const context = `Смена деятельности из "${currentRole || resumeProfile?.target_role}" на направления: ${titles}. Сильные стороны: ${(pivotResult.core_transferable_skills || []).join(', ')}.`;
    onSearchPivotTrack(queries, context, 'Все рекомендованные направления');
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
      <div className="flex items-start gap-3 pb-3 border-b border-slate-800">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/30 text-amber-400 shrink-0">
          <Compass className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-bold text-slate-100 text-sm sm:text-base flex items-center gap-2">
            Смена профессии и подбор сферы
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
            Укажите текущую должность и пожелания — помощник подскажет, куда лучше перейти с вашим опытом, и сразу найдет подходящие вакансии на hh.kz.
          </p>
        </div>
      </div>

      {resumeProfile && (
        <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-950/40 via-orange-950/20 to-slate-950 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
          <div className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> На основе вашего резюме:
            </span>
            <p className="text-xs font-bold text-white">
              {resumeProfile.target_role} ({resumeProfile.level || 'Специалист'})
            </p>
            {resumeProfile.skills?.length > 0 && (
              <p className="text-[11px] text-slate-400 line-clamp-1">
                Навыки: {resumeProfile.skills.slice(0, 6).join(', ')}...
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              const exp = resumeProfile.years_of_experience ? ` (${resumeProfile.years_of_experience})` : '';
              const role = `${resumeProfile.target_role}${exp}`;
              setCurrentRole(role);
              onGetPivotAdvice(role, wishes);
            }}
            disabled={loadingAdvice}
            className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold text-xs shadow-md transition-all shrink-0 active:scale-95 flex items-center justify-center gap-1.5"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Подобрать по резюме</span>
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Кем вы работаете сейчас (или ваш прошлый опыт):
          </label>
          <input
            type="text"
            value={currentRole}
            onChange={(e) => setCurrentRole(e.target.value)}
            placeholder="Например: Заведующий складом, Бухгалтер, Менеджер по продажам..."
            className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Чего хочется в новой сфере (интересы, условия):
          </label>
          <textarea
            value={wishes}
            onChange={(e) => setWishes(e.target.value)}
            placeholder="Например: Хочу более спокойный график 5/2, работать с документами, закупками или управлять людьми..."
            className="auto-fit-textarea bg-slate-950 border border-slate-700/80 rounded-xl p-3 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 leading-relaxed font-sans"
          />
        </div>

        <button
          type="submit"
          disabled={loadingAdvice || (!currentRole.trim() && !resumeProfile)}
          className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 active:scale-[0.99] text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg shadow-amber-900/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
        >
          {loadingAdvice ? (
            <>
              <div className="w-4 h-4 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
              <span>Подбираем подходящие сферы для перехода...</span>
            </>
          ) : (
            <>
              <Compass className="w-4 h-4" />
              <span>Подобрать варианты смены сферы</span>
            </>
          )}
        </button>
      </form>

      {/* Presets */}
      {!pivotResult && (
        <div className="pt-2 border-t border-slate-800/80">
          <span className="text-xs font-medium text-slate-400 block mb-1.5">
            Популярные примеры смены сферы:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {PIVOT_PRESETS.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => applyPreset(p)}
                disabled={loadingAdvice}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-amber-950/30 border border-slate-800 hover:border-amber-500/40 text-xs text-slate-300 hover:text-amber-300 transition-all text-left"
              >
                🧭 {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Career Pivot Results */}
      {pivotResult && (
        <div className="space-y-3.5 pt-2 border-t border-slate-800 animate-in fade-in duration-200">
          <div className="p-3.5 rounded-xl bg-slate-950 border border-amber-500/30 space-y-2">
            <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Ваши сильные стороны для перехода:
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">
              {pivotResult.analysis_summary}
            </p>
            {pivotResult.core_transferable_skills?.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {pivotResult.core_transferable_skills.map((s, i) => (
                  <span key={i} className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[10px]">
                    ★ {s}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSearchAllTracks}
            disabled={loadingTrackSearch}
            className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            {loadingTrackSearch && activeTrackId === 'all' ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Layers className="w-4 h-4" />
            )}
            <span>Показать вакансии по всем вариантам</span>
          </button>

          {/* Suggested Tracks */}
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {pivotResult.tracks?.map((track) => {
              const isSelected = activeTrackId === track.id;
              return (
                <div
                  key={track.id}
                  className={`p-3.5 rounded-xl border transition-all space-y-2.5 ${
                    isSelected
                      ? 'bg-amber-950/20 border-amber-500/60 shadow-md'
                      : 'bg-slate-950/90 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-xs sm:text-sm text-white leading-snug">
                        {track.role_title}
                      </h4>
                      <span className="text-[11px] text-emerald-400 font-semibold block mt-0.5">
                        💰 {track.salary_range_kz}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold shrink-0">
                      {track.match_potential}% подходит
                    </span>
                  </div>

                  <div className="text-[10px] inline-block px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    ⏱ {track.difficulty}
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {track.why_it_fits}
                  </p>

                  {track.transferable_skills?.length > 0 && (
                    <div>
                      <span className="text-[10px] text-emerald-400 font-semibold block mb-1">
                        ✓ Уже есть у вас:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {track.transferable_skills.map((s, i) => (
                          <span key={i} className="px-1.5 py-0.5 rounded bg-emerald-950/50 text-emerald-300 border border-emerald-800/40 text-[10px]">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {track.skills_to_learn?.length > 0 && (
                    <div>
                      <span className="text-[10px] text-amber-400 font-semibold flex items-center gap-1 mb-1">
                        <BookOpen className="w-3 h-3" /> Полезно изучить:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {track.skills_to_learn.map((s, i) => (
                          <span key={i} className="px-1.5 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700 text-[10px]">
                            + {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {track.first_step_tip && (
                    <div className="text-[11px] text-slate-400 italic bg-slate-900/70 p-2 rounded-lg border border-slate-800/80">
                      💡 Первый шаг: {track.first_step_tip}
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
                    <span>Найти вакансии «{track.hh_query}»</span>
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
