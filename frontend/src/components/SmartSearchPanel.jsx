import React, { useState } from 'react';
import { Sparkles, Wand2, Check, Ban, Search, DollarSign } from 'lucide-react';

const SMART_EXAMPLES = [
  'Ищу работу заведующим складом или в логистике в Алматы от 450 000 тг, официальное оформление, график 5/2',
  'Менеджер по работе с клиентами или продажам от 500 000 тг, без холодных звонков, теплая база',
  'Бухгалтер или экономист в стабильную компанию (Алматы, Астана или удаленно) от 550 000 тг',
  'Удаленная работа для специалиста со знанием Excel и аналитики, без ночных смен от 600 000 тг',
];

export default function SmartSearchPanel({
  onSmartSearch,
  loading,
  lastIntent,
  resumeProfile,
}) {
  const [prompt, setPrompt] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    onSmartSearch(prompt);
  };

  const applyExample = (ex) => {
    setPrompt(ex);
    onSmartSearch(ex);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
      <div className="flex items-start gap-3 pb-3 border-b border-slate-800">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 text-indigo-400 shrink-0">
          <Wand2 className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-bold text-slate-100 text-sm sm:text-base flex items-center gap-2">
            Умный поиск по пожеланиям
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
            Опишите своими словами, какую работу ищете, какой график и доход важны и чего хотите избежать — помощник сам подберет подходящие вакансии.
          </p>
        </div>
      </div>

      {resumeProfile && (
        <div className="p-3 rounded-xl bg-gradient-to-r from-indigo-950/40 via-purple-950/20 to-slate-950 border border-indigo-500/30 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Загружено резюме:
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/30">
              Учитывается при поиске
            </span>
          </div>
          <p className="text-xs font-semibold text-white">
            {resumeProfile.target_role} • {resumeProfile.skills?.slice(0, 5).join(', ')}
          </p>
          <p className="text-[11px] text-slate-400">
            Напишите ниже ваши пожелания, и система объединит их с вашим опытом из резюме.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Например: Ищу работу в Алматы с графиком 5/2 от 500 000 тенге, опыт управления складом и 1С, без ночных смен..."
            className="auto-fit-textarea bg-slate-950 border border-slate-700/80 rounded-xl p-3.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 leading-relaxed font-sans"
          />
        </div>

        {resumeProfile && (
          <div className="flex items-center gap-2 text-xs text-emerald-400/90 bg-emerald-950/30 border border-emerald-800/40 rounded-lg px-3 py-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Учитывается ваша специальность: {resumeProfile.target_role}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !prompt.trim()}
          className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:via-purple-500 hover:to-pink-500 active:scale-[0.99] text-white font-bold text-xs sm:text-sm shadow-lg shadow-indigo-900/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:pointer-events-none"
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Подбираем подходящие вакансии на hh.kz...</span>
            </>
          ) : (
            <>
              <Wand2 className="w-4 h-4" />
              <span>Подобрать подходящие вакансии</span>
            </>
          )}
        </button>
      </form>

      {/* Quick Examples */}
      <div className="pt-2 border-t border-slate-800/80">
        <span className="text-xs font-medium text-slate-400 block mb-2">
          Примеры запросов:
        </span>
        <div className="space-y-1.5">
          {SMART_EXAMPLES.map((ex, i) => (
            <button
              key={i}
              type="button"
              onClick={() => applyExample(ex)}
              disabled={loading}
              className="w-full text-left px-3 py-2 rounded-xl bg-slate-950/70 hover:bg-indigo-950/30 border border-slate-800 hover:border-indigo-500/40 text-xs text-slate-300 hover:text-indigo-200 transition-all leading-snug"
            >
              ✨ «{ex}»
            </button>
          ))}
        </div>
      </div>

      {/* Parsed Intent Visualization */}
      {lastIntent && (
        <div className="p-3.5 rounded-xl bg-slate-950 border border-indigo-500/30 space-y-2.5 animate-in fade-in duration-200">
          <div className="text-[11px] font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Параметры вашего подбора:
          </div>
          {lastIntent.intent_summary && (
            <p className="text-xs text-slate-200 leading-relaxed">
              {lastIntent.intent_summary}
            </p>
          )}

          {lastIntent.search_queries?.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-slate-400">Поисковые запросы:</span>
              {lastIntent.search_queries.map((q, i) => (
                <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-[10px] font-medium">
                  <Search className="w-2.5 h-2.5" /> {q}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {lastIntent.applied_remote && (
              <span className="px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-300 border border-purple-500/30 text-[10px]">
                🏠 Удаленно
              </span>
            )}
            {lastIntent.applied_salary && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] flex items-center gap-0.5">
                <DollarSign className="w-2.5 h-2.5" /> от {lastIntent.applied_salary.toLocaleString('ru-RU')} ₸
              </span>
            )}
          </div>

          {lastIntent.must_haves?.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {lastIntent.must_haves.map((m, i) => (
                <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/60 text-emerald-300 border border-emerald-800/50 text-[10px]">
                  <Check className="w-2.5 h-2.5" /> {m}
                </span>
              ))}
            </div>
          )}

          {lastIntent.dealbreakers?.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {lastIntent.dealbreakers.map((d, i) => (
                <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-950/60 text-rose-300 border border-rose-800/50 text-[10px]">
                  <Ban className="w-2.5 h-2.5" /> Без: {d}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
