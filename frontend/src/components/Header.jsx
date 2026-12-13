import React, { useEffect, useState } from 'react';
import { Search, MapPin, SlidersHorizontal, Sparkles, DollarSign, Bookmark, Download, X, ShieldCheck, Ban } from 'lucide-react';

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
  const [installOs, setInstallOs] = useState(() => {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ? 'ios' : 'android';
  });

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
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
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

  return (
    <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 safe-header">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        {/* Top Row: Logo + Action Buttons (and Desktop Search) */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between py-2.5 md:py-3 gap-2.5 md:gap-4">
          <div className="flex items-center justify-between gap-2">
            {/* Logo with App Icon */}
            <div
              onClick={() => setShowTracker(false)}
              className="flex items-center gap-2.5 cursor-pointer group min-w-0"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden shadow-lg shadow-indigo-950/50 border border-indigo-500/30 group-hover:scale-105 transition-transform flex items-center justify-center bg-slate-950 shrink-0">
                <img src="/icon.svg" alt="JobHunter Logo" className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-base sm:text-lg tracking-tight text-white truncate">
                    JobHunter
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-gradient-to-r from-red-500/20 to-purple-500/20 text-red-400 border border-red-500/30 flex items-center gap-1 shrink-0">
                    <Sparkles className="w-2.5 h-2.5" /> hh.kz
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 truncate">
                  Умный поиск работы и карьерный помощник
                </p>
              </div>
            </div>

            {/* Mobile Action Buttons (Install & Saved Jobs) */}
            <div className="flex md:hidden items-center gap-1.5 shrink-0">
              {!isInstalled && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="px-2.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600/30 via-purple-600/30 to-red-600/30 text-white border border-indigo-500/40 shadow-sm flex items-center gap-1 active:scale-95"
                  title="Установить приложение на телефон"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>Скачать</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowTracker(!showTracker)}
                className={`px-2.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all active:scale-95 ${
                  showTracker
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md'
                    : 'bg-slate-800/90 text-slate-200 border-slate-700/70'
                }`}
                title="Мои сохраненные вакансии"
              >
                <Bookmark className={`w-3.5 h-3.5 ${showTracker ? 'fill-slate-950' : 'text-amber-400'}`} />
                <span className={`px-1.5 py-0.2 rounded-md text-[11px] font-extrabold ${showTracker ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-950 text-amber-300'}`}>
                  {trackedCount}
                </span>
              </button>
            </div>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSubmit} className="flex-1 max-w-2xl flex items-center gap-1.5 sm:gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Профессия или должность..."
                className="w-full bg-slate-950/90 border border-slate-700/80 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500 transition-all"
              />
            </div>

            <div className="relative w-32 sm:w-40 shrink-0">
              <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value)}
                aria-label="Выбор города или региона"
                className="w-full appearance-none bg-slate-950/90 border border-slate-700/80 rounded-xl pl-8 pr-6 py-2 text-xs sm:text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500 cursor-pointer transition-all truncate"
              >
                {areas.map((a) => (
                  <option key={a.id} value={a.id} className="bg-slate-900 text-slate-100">
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 text-white font-bold text-sm transition-all shadow-md shadow-red-700/20 disabled:opacity-50 disabled:pointer-events-none flex items-center gap-1.5 shrink-0"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">Найти</span>
            </button>
          </form>

          {/* Desktop Action Buttons */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600/30 via-purple-600/30 to-red-600/30 hover:from-indigo-600/50 hover:to-red-600/50 text-white border border-indigo-500/40 shadow-sm flex items-center gap-1.5 transition-all active:scale-95 shrink-0"
                title="Установить приложение на устройство"
              >
                <Download className="w-3.5 h-3.5 text-indigo-400" />
                <span>Приложение</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowTracker(!showTracker)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all ${
                showTracker
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-900/30'
                  : 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700/60'
              }`}
              title="Мои сохраненные вакансии и заметки"
            >
              <Bookmark className={`w-3.5 h-3.5 ${showTracker ? 'fill-slate-950' : 'text-amber-400'}`} />
              <span>Избранное</span>
              <span className={`px-1.5 py-0.2 rounded-md text-[10px] ${showTracker ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-950 text-amber-300'}`}>
                {trackedCount}
              </span>
            </button>
          </div>
        </div>

        {/* Quick Filters Row */}
        <div className="flex items-center gap-2 sm:gap-3 py-2 border-t border-slate-800/60 text-xs text-slate-400 overflow-x-auto no-scrollbar">
          <span className="font-semibold text-slate-300 flex items-center gap-1 shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5" /> Фильтры:
          </span>

          <label
            className={`flex items-center gap-1.5 cursor-pointer select-none px-2.5 py-1.5 rounded-lg border transition-colors shrink-0 ${
              excludeMassRoles
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200 font-medium'
                : 'bg-slate-800/50 border-slate-700/50 hover:bg-slate-800'
            }`}
            title="Скрывать вакансии курьеров, официантов, таксистов, уборщиков, грузчиков и т.п."
          >
            <input
              type="checkbox"
              checked={excludeMassRoles}
              onChange={(e) => setExcludeMassRoles(e.target.checked)}
              className="rounded bg-slate-900 border-slate-700 text-emerald-500 focus:ring-0 cursor-pointer"
            />
            <Ban className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Без курьеров/официантов</span>
          </label>

          <label
            className={`flex items-center gap-1.5 cursor-pointer select-none px-2.5 py-1.5 rounded-lg border transition-colors shrink-0 ${
              hideSuspicious
                ? 'bg-indigo-950/50 border-indigo-500/40 text-indigo-200 font-medium'
                : 'bg-slate-800/50 border-slate-700/50 hover:bg-slate-800'
            }`}
            title="Скрывать вакансии с признаками сетевого маркетинга, скрытых продаж или оплаты только %"
          >
            <input
              type="checkbox"
              checked={hideSuspicious}
              onChange={(e) => setHideSuspicious(e.target.checked)}
              className="rounded bg-slate-900 border-slate-700 text-indigo-500 focus:ring-0 cursor-pointer"
            />
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span>Скрыть сомнительные</span>
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer select-none bg-slate-800/50 hover:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700/50 transition-colors shrink-0">
            <input
              type="checkbox"
              checked={remoteOnly}
              onChange={(e) => setRemoteOnly(e.target.checked)}
              className="rounded bg-slate-900 border-slate-700 text-red-600 focus:ring-0 cursor-pointer"
            />
            <span className={remoteOnly ? 'text-slate-100 font-medium' : ''}>🏠 Удаленно</span>
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer select-none bg-slate-800/50 hover:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700/50 transition-colors shrink-0">
            <input
              type="checkbox"
              checked={onlyWithSalary}
              onChange={(e) => setOnlyWithSalary(e.target.checked)}
              className="rounded bg-slate-900 border-slate-700 text-red-600 focus:ring-0 cursor-pointer"
            />
            <span className={onlyWithSalary ? 'text-slate-100 font-medium' : ''}>💰 С зарплатой</span>
          </label>

          <div className="flex items-center gap-1.5 bg-slate-800/50 px-2.5 py-1.5 rounded-lg border border-slate-700/50 shrink-0">
            <DollarSign className="w-3.5 h-3.5 text-slate-400" />
            <span>От:</span>
            <input
              type="number"
              value={minSalary || ''}
              onChange={(e) => setMinSalary(e.target.value ? Number(e.target.value) : null)}
              placeholder="в ₸"
              className="w-20 bg-transparent text-slate-100 placeholder:text-slate-500 focus:outline-none text-xs"
            />
          </div>
        </div>
      </div>

      {/* App Install Guide Dialog (iOS & Android) */}
      {showInstallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl overflow-hidden border border-indigo-500/30 flex items-center justify-center bg-slate-950">
                  <img src="/icon.svg" alt="App Icon" className="w-full h-full object-cover" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm">Установка на телефон</h3>
                  <p className="text-[11px] text-slate-400">Запуск в 1 касание с главного экрана</p>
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
                className={`py-1.5 rounded-lg transition-all ${installOs === 'ios' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
              >
                iPhone (iOS)
              </button>
              <button
                type="button"
                onClick={() => setInstallOs('android')}
                className={`py-1.5 rounded-lg transition-all ${installOs === 'android' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Android
              </button>
            </div>

            {installOs === 'android' ? (
              <div className="space-y-3 text-xs text-slate-300 bg-slate-950/60 p-4 rounded-2xl border border-slate-800">
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">
                    1
                  </span>
                  <p>Нажмите меню <strong>(три точки ⋮)</strong> в правом верхнем углу экрана.</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">
                    2
                  </span>
                  <p>Выберите <strong>«Установить приложение»</strong> (или «Добавить на главный экран»).</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">
                    3
                  </span>
                  <p>Подтвердите <strong>«Установить»</strong> — приложение появится на главном экране телефона!</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-slate-300 bg-slate-950/60 p-4 rounded-2xl border border-slate-800">
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">
                    1
                  </span>
                  <p>В Safari нажмите кнопку <strong>«Поделиться»</strong> (квадрат со стрелкой вверх внизу экрана).</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">
                    2
                  </span>
                  <p>Прокрутите список вниз и выберите <strong>«На экран «Домой»»</strong> (значок плюс ➕).</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">
                    3
                  </span>
                  <p>Нажмите <strong>«Добавить»</strong> в правом верхнем углу.</p>
                </div>
              </div>
            )}

            <button
              onClick={() => setShowInstallModal(false)}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition-colors shadow-lg shadow-indigo-950/50"
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
