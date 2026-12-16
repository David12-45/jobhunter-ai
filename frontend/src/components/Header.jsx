import React, { useEffect, useState } from 'react';
import {
  Search, MapPin, SlidersHorizontal, DollarSign, Bookmark, Download, X, ShieldCheck, Ban
} from 'lucide-react';

export default function Header({
  searchQuery,
  setSearchQuery,
  selectedArea,
  setSelectedArea,
  areas,
  minSalary,
  setMinSalary,
  remoteOnly,
  setRemoteOnly,
  onlyWithSalary,
  setOnlyWithSalary,
  excludeMassRoles,
  setExcludeMassRoles,
  hideSuspicious,
  setHideSuspicious,
  onSearch,
  loading,
  trackedCount = 0,
  showTracker,
  setShowTracker,
}) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [installOs, setInstallOs] = useState(() =>
    /iPad|iPhone|iPod/.test(navigator.userAgent) ? 'ios' : 'android'
  );

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true) {
      setIsInstalled(true);
    }

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') setIsInstalled(true);
      setDeferredPrompt(null);
    } else {
      setShowInstallModal(true);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setShowTracker(false);
    onSearch();
  };

  const activeFiltersCount = [
    excludeMassRoles,
    hideSuspicious,
    remoteOnly,
    onlyWithSalary,
    Boolean(minSalary),
  ].filter(Boolean).length;

  return (
    <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800/90 safe-header">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between py-2.5 gap-2 md:gap-4">
          {/* Row 1 on mobile: Brand + Actions */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowTracker(false)}
              className="flex items-center gap-2.5 text-left group min-w-0"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl overflow-hidden border border-indigo-500/30 bg-slate-950 shrink-0">
                <img src="/icon.svg" alt="JobHunter" className="w-full h-full object-cover" />
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-extrabold text-base sm:text-lg tracking-tight text-white truncate">
                  JobHunter
                </span>
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-red-500/15 text-red-400 border border-red-500/25 shrink-0">
                  hh.kz
                </span>
              </div>
            </button>

            <div className="flex md:hidden items-center gap-1.5 shrink-0">
              {!isInstalled && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600/25 text-indigo-200 border border-indigo-500/40 flex items-center gap-1 active:scale-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Установить</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowTracker(!showTracker)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all active:scale-95 ${
                  showTracker
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-800/90 text-slate-200 border-slate-700/70'
                }`}
                aria-label="Избранные вакансии"
              >
                <Bookmark className={`w-3.5 h-3.5 ${showTracker ? 'fill-slate-950' : 'text-amber-400'}`} />
                <span>{trackedCount}</span>
              </button>
            </div>
          </div>

          {/* Search Bar + Filter Trigger */}
          <form onSubmit={handleSubmit} className="flex-1 max-w-2xl flex items-center gap-1.5 sm:gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Должность или профессия..."
                className="w-full bg-slate-950/90 border border-slate-700/80 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500/40 focus:border-red-500 transition-all"
              />
            </div>

            <div className="relative w-28 sm:w-36 shrink-0">
              <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value)}
                aria-label="Город"
                className="w-full appearance-none bg-slate-950/90 border border-slate-700/80 rounded-xl pl-7 pr-5 py-2 text-xs sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-red-500/40 focus:border-red-500 cursor-pointer truncate"
              >
                {areas.map((a) => (
                  <option key={a.id} value={a.id} className="bg-slate-900 text-slate-100">
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              aria-label="Фильтры поиска"
              className={`relative px-2.5 sm:px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 shrink-0 ${
                showFilters
                  ? 'bg-slate-700 text-white border-slate-500'
                  : 'bg-slate-800/90 hover:bg-slate-800 text-slate-200 border-slate-700/80'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">Фильтры</span>
              {activeFiltersCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            <button
              type="submit"
              disabled={loading}
              aria-label="Найти вакансии"
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 text-white font-bold text-sm transition-all disabled:opacity-50 flex items-center gap-1.5 shrink-0"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">Найти</span>
            </button>
          </form>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-200 border border-indigo-500/40 flex items-center gap-1.5 transition-all active:scale-95"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Приложение</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowTracker(!showTracker)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all ${
                showTracker
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700/60'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${showTracker ? 'fill-slate-950' : 'text-amber-400'}`} />
              <span>Избранное</span>
              <span className={`px-1.5 py-0.2 rounded-md text-[10px] ${showTracker ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-950 text-amber-300'}`}>
                {trackedCount}
              </span>
            </button>
          </div>
        </div>

        {/* Collapsible Filters Panel (clean, never wastes vertical screen space when collapsed) */}
        {showFilters && (
          <div className="flex flex-wrap items-center gap-2 py-2.5 border-t border-slate-800/70 text-xs text-slate-300 animate-in fade-in duration-150">
            <label
              className={`flex items-center gap-1.5 cursor-pointer select-none px-2.5 py-1.5 rounded-lg border transition-colors ${
                excludeMassRoles
                  ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200 font-medium'
                  : 'bg-slate-800/60 border-slate-700/60 hover:bg-slate-800'
              }`}
            >
              <input
                type="checkbox"
                checked={excludeMassRoles}
                onChange={(e) => setExcludeMassRoles(e.target.checked)}
                className="rounded bg-slate-900 border-slate-700 text-emerald-500 focus:ring-0 cursor-pointer"
              />
              <Ban className="w-3.5 h-3.5 text-emerald-400" />
              <span>Без курьеров/официантов</span>
            </label>

            <label
              className={`flex items-center gap-1.5 cursor-pointer select-none px-2.5 py-1.5 rounded-lg border transition-colors ${
                hideSuspicious
                  ? 'bg-indigo-950/50 border-indigo-500/40 text-indigo-200 font-medium'
                  : 'bg-slate-800/60 border-slate-700/60 hover:bg-slate-800'
              }`}
            >
              <input
                type="checkbox"
                checked={hideSuspicious}
                onChange={(e) => setHideSuspicious(e.target.checked)}
                className="rounded bg-slate-900 border-slate-700 text-indigo-500 focus:ring-0 cursor-pointer"
              />
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
              <span>Скрыть сомнительные</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer select-none bg-slate-800/60 hover:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700/60">
              <input
                type="checkbox"
                checked={remoteOnly}
                onChange={(e) => setRemoteOnly(e.target.checked)}
                className="rounded bg-slate-900 border-slate-700 text-red-600 focus:ring-0 cursor-pointer"
              />
              <span>🏠 Удаленно</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer select-none bg-slate-800/60 hover:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700/60">
              <input
                type="checkbox"
                checked={onlyWithSalary}
                onChange={(e) => setOnlyWithSalary(e.target.checked)}
                className="rounded bg-slate-900 border-slate-700 text-red-600 focus:ring-0 cursor-pointer"
              />
              <span>💰 С зарплатой</span>
            </label>

            <div className="flex items-center gap-1.5 bg-slate-800/60 px-2.5 py-1.5 rounded-lg border border-slate-700/60">
              <DollarSign className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="number"
                value={minSalary || ''}
                onChange={(e) => setMinSalary(e.target.value ? Number(e.target.value) : null)}
                placeholder="От, ₸"
                className="w-24 bg-transparent text-slate-100 placeholder:text-slate-500 focus:outline-none text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* App Install Guide */}
      {showInstallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl overflow-hidden border border-indigo-500/30 bg-slate-950">
                  <img src="/icon.svg" alt="JobHunter" className="w-full h-full object-cover" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm">Установка на телефон</h3>
                  <p className="text-[11px] text-slate-400">Запуск в 1 касание с экрана</p>
                </div>
              </div>
              <button
                onClick={() => setShowInstallModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setInstallOs('ios')}
                className={`py-1.5 rounded-lg transition-all ${installOs === 'ios' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
              >
                iPhone
              </button>
              <button
                type="button"
                onClick={() => setInstallOs('android')}
                className={`py-1.5 rounded-lg transition-all ${installOs === 'android' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
              >
                Android
              </button>
            </div>

            {installOs === 'android' ? (
              <ol className="space-y-2.5 text-xs text-slate-300 bg-slate-950/60 p-4 rounded-2xl border border-slate-800 list-decimal list-inside">
                <li>Нажмите меню <strong>⋮</strong> в правом верхнем углу.</li>
                <li>Выберите <strong>«Установить приложение»</strong>.</li>
                <li>Подтвердите установку — значок появится на экране.</li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-slate-300 bg-slate-950/60 p-4 rounded-2xl border border-slate-800 list-decimal list-inside">
                <li>В Safari нажмите <strong>«Поделиться»</strong> внизу экрана.</li>
                <li>Выберите <strong>«На экран «Домой»»</strong>.</li>
                <li>Нажмите <strong>«Добавить»</strong> в правом верхнем углу.</li>
              </ol>
            )}

            <button
              onClick={() => setShowInstallModal(false)}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs"
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
