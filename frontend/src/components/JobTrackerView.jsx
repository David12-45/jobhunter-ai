import React, { useState } from 'react';
import { Bookmark, ExternalLink, Trash2, Building2, MapPin, Sparkles, ArrowRight, StickyNote } from 'lucide-react';

export const TRACKER_STATUSES = [
  { id: 'saved', label: '⭐ Избранное', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  { id: 'applied', label: '📨 Откликнулся', badge: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
  { id: 'interview', label: '🎤 Собеседование', badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
  { id: 'offer', label: '🎉 Приглашение', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  { id: 'rejected', label: '❌ Отказ', badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
];

export default function JobTrackerView({
  trackedJobs,
  onUpdateStatus,
  onUpdateNote,
  onRemoveJob,
  onSelectVacancy,
}) {
  const [filterStatus, setFilterStatus] = useState('all');

  const jobsArray = Object.values(trackedJobs);
  const filteredJobs = filterStatus === 'all'
    ? jobsArray
    : jobsArray.filter((j) => j.trackerStatus === filterStatus);

  return (
    <div className="space-y-4">
      {/* Tracker Header & Status Filter Pills */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-amber-400 fill-amber-400" />
              Мои сохраненные вакансии и отклики
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Сохраняйте интересные предложения, отмечайте этапы отклика и ведите личные заметки
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-xl bg-slate-800 text-slate-200 border border-slate-700">
            Всего сохранено: {jobsArray.length}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilterStatus('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              filterStatus === 'all'
                ? 'bg-white text-slate-950 border-white'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            Все ({jobsArray.length})
          </button>
          {TRACKER_STATUSES.map((st) => {
            const count = jobsArray.filter((j) => j.trackerStatus === st.id).length;
            return (
              <button
                key={st.id}
                onClick={() => setFilterStatus(st.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                  filterStatus === st.id
                    ? st.badge
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {st.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {filteredJobs.length === 0 ? (
        <div className="p-10 sm:p-12 text-center rounded-2xl bg-slate-900/40 border border-slate-800 space-y-3">
          <Bookmark className="w-10 h-10 text-slate-600 mx-auto" />
          <h4 className="text-base font-bold text-slate-300">В этой категории пока нет вакансий</h4>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
            Нажмите на значок закладки на любой карточке вакансии в поиске, чтобы сохранить её и подготовиться к собеседованию.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredJobs.map((job) => {
            const statusObj = TRACKER_STATUSES.find((s) => s.id === job.trackerStatus) || TRACKER_STATUSES[0];
            return (
              <div
                key={job.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-lg"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={job.trackerStatus}
                      onChange={(e) => onUpdateStatus(job.id, e.target.value)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold border cursor-pointer focus:outline-none ${statusObj.badge} bg-slate-950`}
                    >
                      {TRACKER_STATUSES.map((st) => (
                        <option key={st.id} value={st.id} className="bg-slate-900 text-slate-100">
                          {st.label}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1.5">
                      {typeof job.ai_score === 'number' && (
                        <span className="px-2 py-0.5 rounded-lg bg-purple-500/15 text-purple-300 border border-purple-500/30 text-[11px] font-bold flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> {job.ai_score}%
                        </span>
                      )}
                      <button
                        onClick={() => onRemoveJob(job.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 transition-colors"
                        title="Удалить из избранного"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <h3
                    onClick={() => onSelectVacancy(job)}
                    className="font-bold text-base text-white hover:text-red-400 cursor-pointer transition-colors"
                  >
                    {job.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="flex items-center gap-1 text-slate-300 font-medium">
                      <Building2 className="w-3.5 h-3.5" /> {job.company}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {job.area}
                    </span>
                    <span>•</span>
                    <span className="text-emerald-400 font-semibold">{job.salary}</span>
                  </div>

                  {/* Personal Note */}
                  <div className="pt-1">
                    <label className="text-[11px] font-semibold text-slate-400 flex items-center gap-1 mb-1">
                      <StickyNote className="w-3 h-3" /> Заметка (контакты, дата собеседования, условия):
                    </label>
                    <input
                      type="text"
                      value={job.note || ''}
                      onChange={(e) => onUpdateNote(job.id, e.target.value)}
                      placeholder="Добавить личную заметку..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/50"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 gap-2">
                  <button
                    onClick={() => onSelectVacancy(job)}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-semibold text-slate-200 hover:text-white transition-all flex items-center justify-center gap-1.5"
                  >
                    <span>Разбор и подготовка к собеседованию</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 rounded-xl bg-slate-800/50 hover:bg-red-600/20 hover:text-red-400 text-slate-400 border border-slate-700/50 transition-colors"
                    title="Открыть на hh.kz"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
