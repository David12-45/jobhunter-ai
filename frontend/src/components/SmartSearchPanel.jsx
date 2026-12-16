import React, { useState } from 'react';
import { Sparkles, Wand2, Check, Ban, Search } from 'lucide-react';

const SMART_EXAMPLES = [
  'Заведующий складом в Алматы от 450 000 тг, график 5/2',
  'Менеджер по работе с клиентами от 500 000 тг, без холодных звонков',
  'Бухгалтер в стабильную компанию (Алматы или удаленно) от 550 000 тг',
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
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg space-y-3.5">
      <div className="flex items-center gap-2.5">
        <div className="p-2 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 shrink-0">
          <Wand2 className="w-4 h-4" />
        </div>
        <div>
          <h2 className="font-bold text-slate-100 text-sm sm:text-base">Умный поиск</h2>
          <p className="text-xs text-slate-400">Опишите желаемую работу, график и доход своими словами</p>
        </div>
      </div>

      {resumeProfile && (
        <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-950/35 border border-emerald-700/40 rounded-xl px-3 py-2">
          <Sparkles className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
          <span className="truncate">
            Учитывается резюме: <strong className="text-white">{resumeProfile.target_role}</strong>
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Например: Работа в Алматы, график 5/2, от 500 000 ₸, без ночных смен и холодных звонков..."
          className="auto-fit-textarea bg-slate-950 border border-slate-700/80 rounded-xl p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 leading-relaxed font-sans"
        />

        <button
          type="submit"
          disabled={loading || !prompt.trim()}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 active:scale-[0.99] text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-50"
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Подбираем вакансии...</span>
            </>
          ) : (
            <>
              <Wand2 className="w-4 h-4" />
              <span>Подобрать вакансии</span>
            </>
          )}
        </button>
      </form>

      {/* Compact Examples */}
      {!lastIntent && (
        <div className="space-y-1.5 pt-1">
          <span className="text-[11px] font-medium text-slate-500 block">Быстрые примеры:</span>
          {SMART_EXAMPLES.map((ex, i) => (
            <button
              key={i}
              type="button"
              onClick={() => applyExample(ex)}
              disabled={loading}
              className="w-full text-left px-3 py-2 rounded-xl bg-slate-950/70 hover:bg-indigo-950/30 border border-slate-800 hover:border-indigo-500/40 text-xs text-slate-300 hover:text-indigo-200 transition-all"
            >
              {ex}
            </button>
          ))}
        </div>
      )}

      {/* Parsed Intent Summary */}
      {lastIntent && (
        <div className="p-3 rounded-xl bg-slate-950 border border-indigo-500/30 space-y-2 animate-in fade-in duration-200">
          {lastIntent.intent_summary && (
            <p className="text-xs text-slate-200 leading-relaxed">{lastIntent.intent_summary}</p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {lastIntent.search_queries?.map((q, i) => (
              <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-[11px]">
                <Search className="w-2.5 h-2.5" /> {q}
              </span>
            ))}
            {lastIntent.must_haves?.slice(0, 3).map((m, i) => (
              <span key={`m-${i}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/60 text-emerald-300 border border-emerald-800/50 text-[11px]">
                <Check className="w-2.5 h-2.5" /> {m}
              </span>
            ))}
            {lastIntent.dealbreakers?.slice(0, 2).map((d, i) => (
              <span key={`d-${i}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-950/60 text-rose-300 border border-rose-800/50 text-[11px]">
                <Ban className="w-2.5 h-2.5" /> Без: {d}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
