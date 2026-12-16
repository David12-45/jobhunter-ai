import React, { useEffect, useMemo, useState } from 'react';
import Header from './components/Header.jsx';
import ResumePanel from './components/ResumePanel.jsx';
import SmartSearchPanel from './components/SmartSearchPanel.jsx';
import CareerPivotPanel from './components/CareerPivotPanel.jsx';
import JobTrackerView from './components/JobTrackerView.jsx';
import VacancyCard from './components/VacancyCard.jsx';
import VacancyModal from './components/VacancyModal.jsx';
import { apiFetch } from './apiClient.js';
import {
  Sparkles, Briefcase, ArrowUpDown, Wand2, Compass, FileText, TrendingUp, X
} from 'lucide-react';

const TRACKER_STORAGE_KEY = 'jobhunter_tracked_jobs_v1';
const RESUME_STORAGE_KEY = 'jobhunter_resume_v1';

function computeSalaryStats(vacancies) {
  const midpoints = [];
  for (const v of vacancies || []) {
    const s = (v.salary || '').replace(/\u00a0/g, ' ');
    if (!s || /не указана/i.test(s) || /\$|USD|EUR|€/i.test(s)) continue;
    const rawNums = s.match(/\d[\d\s]{3,}/g);
    if (!rawNums) continue;
    const nums = rawNums
      .map((n) => parseInt(n.replace(/\s+/g, ''), 10))
      .filter((n) => !isNaN(n) && n >= 80000 && n <= 15000000);
    if (nums.length >= 2) midpoints.push(Math.round((nums[0] + nums[1]) / 2));
    else if (nums.length === 1) midpoints.push(nums[0]);
  }
  if (midpoints.length < 3) return null;
  midpoints.sort((a, b) => a - b);
  const min = midpoints[0];
  const max = midpoints[midpoints.length - 1];
  const midIdx = Math.floor(midpoints.length / 2);
  const median = midpoints.length % 2 === 0
    ? Math.round((midpoints[midIdx - 1] + midpoints[midIdx]) / 2)
    : midpoints[midIdx];

  return {
    min,
    median,
    max,
    summaryText: `от ${min.toLocaleString('ru-RU')} ₸, медиана ~${median.toLocaleString('ru-RU')} ₸, до ${max.toLocaleString('ru-RU')} ₸`,
  };
}

export default function App() {
  const [searchQuery, setSearchQuery] = useState('Менеджер');
  const [selectedArea, setSelectedArea] = useState('40');
  const [minSalary, setMinSalary] = useState(null);
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [onlyWithSalary, setOnlyWithSalary] = useState(false);
  const [excludeMassRoles, setExcludeMassRoles] = useState(true);
  const [hideSuspicious, setHideSuspicious] = useState(false);
  const [areas, setAreas] = useState([]);

  const [discoveryMode, setDiscoveryMode] = useState('smart');
  const [showTracker, setShowTracker] = useState(false);

  const [vacancies, setVacancies] = useState([]);
  const [foundCount, setFoundCount] = useState(0);
  const [filteredOutCount, setFilteredOutCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [canLoadMore, setCanLoadMore] = useState(false);
  const [loadingVacancies, setLoadingVacancies] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [statusNotice, setStatusNotice] = useState(null);
  const [errorBanner, setErrorBanner] = useState(null);
  const [searchContext, setSearchContext] = useState('');

  // Smart Search & Pivot state
  const [loadingSmartSearch, setLoadingSmartSearch] = useState(false);
  const [lastSmartIntent, setLastSmartIntent] = useState(null);
  const [pivotResult, setPivotResult] = useState(null);
  const [loadingPivotAdvice, setLoadingPivotAdvice] = useState(false);
  const [loadingPivotSearch, setLoadingPivotSearch] = useState(false);

  // Persisted Resume state
  const [resumeText, setResumeText] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RESUME_STORAGE_KEY) || 'null');
      return saved?.text || '';
    } catch { return ''; }
  });
  const [resumeProfile, setResumeProfile] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RESUME_STORAGE_KEY) || 'null');
      return saved?.profile || null;
    } catch { return null; }
  });
  const [resumeAudit, setResumeAudit] = useState(null);
  const [loadingResume, setLoadingResume] = useState(false);
  const [loadingResumeAudit, setLoadingResumeAudit] = useState(false);

  const [loadingScore, setLoadingScore] = useState(false);
  const [loadingSingleAudit, setLoadingSingleAudit] = useState(false);
  const [loadingCoverLetter, setLoadingCoverLetter] = useState(false);
  const [sortBy, setSortBy] = useState('score');

  const [trackedJobs, setTrackedJobs] = useState(() => {
    try {
      const raw = localStorage.getItem(TRACKER_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  });

  const [selectedVacancy, setSelectedVacancy] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(TRACKER_STORAGE_KEY, JSON.stringify(trackedJobs));
    } catch (_) {}
  }, [trackedJobs]);

  useEffect(() => {
    try {
      if (resumeProfile) {
        localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ profile: resumeProfile, text: resumeText }));
      } else {
        localStorage.removeItem(RESUME_STORAGE_KEY);
      }
    } catch (_) {}
  }, [resumeProfile, resumeText]);

  useEffect(() => {
    apiFetch('/api/areas')
      .then((res) => res.json())
      .then((data) => setAreas(data))
      .catch((err) => console.error(err));

    const initialQuery = resumeProfile?.primary_search_query || resumeProfile?.target_role || 'Менеджер';
    setSearchQuery(initialQuery);
    handleSearch(initialQuery, '40');
  }, []);

  // Saved Jobs handlers
  const handleToggleSaveJob = (vacancy) => {
    setTrackedJobs((prev) => {
      const next = { ...prev };
      if (next[vacancy.id]) delete next[vacancy.id];
      else next[vacancy.id] = { ...vacancy, trackerStatus: 'saved', note: '', savedAt: new Date().toISOString() };
      return next;
    });
  };

  const handleUpdateTrackerStatus = (id, newStatus) => {
    setTrackedJobs((prev) => prev[id] ? { ...prev, [id]: { ...prev[id], trackerStatus: newStatus } } : prev);
  };

  const handleUpdateTrackerNote = (id, note) => {
    setTrackedJobs((prev) => prev[id] ? { ...prev, [id]: { ...prev[id], note } } : prev);
  };

  const handleRemoveTrackedJob = (id) => {
    setTrackedJobs((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  // Standard Search with Pagination support
  const handleSearch = async (query = searchQuery, area = selectedArea, overrides = {}) => {
    const page = overrides.page ?? 0;
    const append = Boolean(overrides.append);
    setShowTracker(false);
    setErrorBanner(null);

    if (append) setLoadingMore(true);
    else setLoadingVacancies(true);

    const useRemote = overrides.remote !== undefined ? overrides.remote : remoteOnly;
    const useOnlyWithSalary = overrides.onlyWithSalary !== undefined ? overrides.onlyWithSalary : onlyWithSalary;
    const useExcludeMass = overrides.excludeMass !== undefined ? overrides.excludeMass : excludeMassRoles;

    try {
      const res = await apiFetch('/api/search', {
        method: 'POST',
        body: JSON.stringify({
          query: query || 'Менеджер',
          area,
          salary: minSalary,
          remote: useRemote,
          only_with_salary: useOnlyWithSalary,
          exclude_mass: useExcludeMass,
          page,
        }),
      });
      const data = await res.json();
      const newItems = data.items || [];

      setCurrentPage(page);
      setCanLoadMore(page + 1 < (data.pages || 1) && newItems.length > 0);
      setFoundCount(data.found || newItems.length);

      if (append) {
        setFilteredOutCount((prev) => prev + (data.filtered_out_count || 0));
        setVacancies((prev) => {
          const seen = new Set(prev.map((v) => v.id));
          return [...prev, ...newItems.filter((v) => !seen.has(v.id))];
        });
      } else {
        setFilteredOutCount(data.filtered_out_count || 0);
        setVacancies(newItems);
        if (resumeProfile && newItems.length > 0) {
          handleBatchScore(newItems, resumeProfile);
        }
      }
    } catch (e) {
      setErrorBanner('Не удалось загрузить вакансии. Попробуйте еще раз.');
    } finally {
      setLoadingVacancies(false);
      setLoadingMore(false);
    }
  };

  // Smart Search
  const handleSmartSearch = async (userPrompt) => {
    setShowTracker(false);
    setErrorBanner(null);
    setLoadingSmartSearch(true);
    setLoadingVacancies(true);
    setCanLoadMore(false);
    setSearchContext(`Пожелания кандидата: ${userPrompt}`);
    setStatusNotice('Подбираем и проверяем лучшие вакансии...');

    try {
      const res = await apiFetch('/api/smart-search', {
        method: 'POST',
        body: JSON.stringify({
          user_query: userPrompt,
          default_area: selectedArea,
          resume_profile: resumeProfile,
          exclude_mass: excludeMassRoles,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Не удалось выполнить умный поиск');

      setLastSmartIntent(data.intent);
      if (data.intent?.search_queries?.[0]) setSearchQuery(data.intent.search_queries.join(' / '));
      if (data.intent?.applied_area) setSelectedArea(data.intent.applied_area);
      if (typeof data.intent?.applied_remote === 'boolean') setRemoteOnly(data.intent.applied_remote);
      if (data.intent?.applied_salary) setMinSalary(data.intent.applied_salary);

      const items = data.items || [];
      setVacancies(items);
      setFoundCount(data.found || items.length);
      setFilteredOutCount(data.filtered_out_count || 0);
      setSortBy('score');
      setStatusNotice(`Подобрано и проверено ${items.length} вакансий под ваш запрос`);
    } catch (e) {
      setErrorBanner(e.message);
      setStatusNotice(null);
    } finally {
      setLoadingSmartSearch(false);
      setLoadingVacancies(false);
    }
  };

  // Career Pivot
  const handleGetPivotAdvice = async (currentRole, wishes) => {
    setErrorBanner(null);
    setLoadingPivotAdvice(true);
    setDiscoveryMode('pivot');
    try {
      const res = await apiFetch('/api/career-pivot', {
        method: 'POST',
        body: JSON.stringify({
          current_role: currentRole,
          wishes,
          resume_profile: resumeProfile,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Не удалось подобрать направления');
      setPivotResult(data);

      if (data.tracks?.length > 0) {
        const topQueries = data.tracks.slice(0, 3).map((t) => t.hh_query);
        const titles = data.tracks.map((t) => t.role_title).join(', ');
        const ctx = `Смена сферы из "${currentRole}" на: ${titles}.`;
        await handleSearchPivotTrack(topQueries, ctx, 'Рекомендованные направления');
      }
    } catch (e) {
      setErrorBanner(e.message);
    } finally {
      setLoadingPivotAdvice(false);
    }
  };

  const handleSearchPivotTrack = async (queries, pivotContextStr, labelTitle) => {
    setShowTracker(false);
    setErrorBanner(null);
    setLoadingPivotSearch(true);
    setLoadingVacancies(true);
    setCanLoadMore(false);
    setSearchContext(pivotContextStr);
    setSearchQuery(queries.join(' / '));
    setStatusNotice(`Ищем вакансии: ${labelTitle}...`);

    try {
      const res = await apiFetch('/api/career-pivot/search', {
        method: 'POST',
        body: JSON.stringify({
          queries,
          pivot_context: pivotContextStr,
          area: selectedArea,
          remote: remoteOnly,
          salary: minSalary,
          resume_profile: resumeProfile,
          exclude_mass: excludeMassRoles,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Не удалось найти вакансии для перехода');

      const items = data.items || [];
      setVacancies(items);
      setFoundCount(data.found || items.length);
      setFilteredOutCount(data.filtered_out_count || 0);
      setSortBy('score');
      setStatusNotice(`Найдено ${items.length} вакансий (${labelTitle})`);
    } catch (e) {
      setErrorBanner(e.message);
      setStatusNotice(null);
    } finally {
      setLoadingPivotSearch(false);
      setLoadingVacancies(false);
    }
  };

  // Resume Pipeline
  const autoSearchAndScoreForResume = async (profile) => {
    if (!profile) return;
    setShowTracker(false);
    const bestQuery = profile.primary_search_query || profile.target_role || profile.recommended_search_queries?.[0] || searchQuery;
    setSearchQuery(bestQuery);
    setSearchContext(`Профиль по резюме: ${profile.target_role} (${profile.level})`);

    let targetArea = selectedArea;
    if (profile.detected_city && areas.length > 0) {
      const cityName = profile.detected_city.toLowerCase();
      const matched = areas.find(
        (a) => a.name.toLowerCase().includes(cityName) || cityName.includes(a.name.toLowerCase())
      );
      if (matched && matched.id !== '40') {
        targetArea = matched.id;
        setSelectedArea(matched.id);
      }
    }

    setStatusNotice(`Подбираем вакансии по резюме «${bestQuery}»...`);
    setLoadingVacancies(true);

    try {
      const res = await apiFetch('/api/search', {
        method: 'POST',
        body: JSON.stringify({
          query: bestQuery,
          area: targetArea,
          salary: minSalary,
          remote: remoteOnly,
          only_with_salary: onlyWithSalary,
          exclude_mass: excludeMassRoles,
          page: 0,
        }),
      });
      const data = await res.json();
      const items = data.items || [];
      setVacancies(items);
      setFoundCount(data.found || items.length);
      setFilteredOutCount(data.filtered_out_count || 0);
      setCurrentPage(0);
      setCanLoadMore((data.pages || 1) > 1 && items.length > 0);

      if (items.length > 0) {
        await handleBatchScore(items, profile);
        setStatusNotice(`Подобрано и оценено под резюме «${bestQuery}»`);
      } else {
        setStatusNotice(`По запросу «${bestQuery}» вакансий не найдено`);
      }
    } catch (e) {
      setStatusNotice(null);
    } finally {
      setLoadingVacancies(false);
    }
  };

  const handleAnalyzeResume = async (textToAnalyze = resumeText) => {
    if (!textToAnalyze.trim()) return;
    setErrorBanner(null);
    setLoadingResume(true);
    setResumeAudit(null);
    try {
      const res = await apiFetch('/api/resume/analyze', {
        method: 'POST',
        body: JSON.stringify({ resume_text: textToAnalyze }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Не удалось проанализировать резюме');
      setResumeProfile(data);
      await autoSearchAndScoreForResume(data);
    } catch (e) {
      setErrorBanner(e.message);
    } finally {
      setLoadingResume(false);
    }
  };

  const handleUploadResumeFile = async (file) => {
    if (!file) return;
    setErrorBanner(null);
    setLoadingResume(true);
    setResumeAudit(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch('/api/resume/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Не удалось прочитать файл резюме');

      setResumeText(data.extracted_text || '');
      setResumeProfile(data.profile);
      await autoSearchAndScoreForResume(data.profile);
      return data;
    } catch (e) {
      setErrorBanner(e.message);
      throw e;
    } finally {
      setLoadingResume(false);
    }
  };

  const handleClearResume = () => {
    setResumeProfile(null);
    setResumeText('');
    setResumeAudit(null);
  };

  const handleAuditResume = async () => {
    if (!resumeProfile && !resumeText) return;
    setErrorBanner(null);
    setLoadingResumeAudit(true);
    try {
      const res = await apiFetch('/api/resume/audit', {
        method: 'POST',
        body: JSON.stringify({ resume_profile: resumeProfile, resume_text: resumeText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Не удалось проверить резюме');
      setResumeAudit(data);
    } catch (e) {
      setErrorBanner(e.message);
    } finally {
      setLoadingResumeAudit(false);
    }
  };

  const handleBatchScore = async (vacsToScore = vacancies, profile = resumeProfile) => {
    if (!profile || vacsToScore.length === 0) return;
    setLoadingScore(true);
    try {
      const res = await apiFetch('/api/score/batch', {
        method: 'POST',
        body: JSON.stringify({ resume_profile: profile, vacancies: vacsToScore }),
      });
      const data = await res.json();
      if (res.ok) {
        setVacancies(data.items || data.scored_vacancies || vacsToScore);
      }
    } catch (_) {
    } finally {
      setLoadingScore(false);
    }
  };

  const salaryStats = useMemo(() => computeSalaryStats(vacancies), [vacancies]);

  const handleScoreSingle = async (vacancyId) => {
    setLoadingSingleAudit(true);
    try {
      const res = await apiFetch('/api/score/single', {
        method: 'POST',
        body: JSON.stringify({
          resume_profile: resumeProfile,
          vacancy_id: vacancyId,
          search_context: searchContext,
          market_salary_summary: salaryStats?.summaryText || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      return data;
    } finally {
      setLoadingSingleAudit(false);
    }
  };

  const handleGenerateCoverLetter = async (vacancyId, format = 'hh') => {
    setLoadingCoverLetter(true);
    try {
      const res = await apiFetch('/api/cover-letter', {
        method: 'POST',
        body: JSON.stringify({
          resume_profile: resumeProfile,
          vacancy_id: vacancyId,
          search_context: searchContext,
          format,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      return data;
    } finally {
      setLoadingCoverLetter(false);
    }
  };

  const displayedVacancies = useMemo(() => {
    const filtered = hideSuspicious
      ? vacancies.filter((v) => v.risk_level !== 'suspicious')
      : vacancies;

    return [...filtered].sort((a, b) => (sortBy === 'score' ? (b.ai_score || 0) - (a.ai_score || 0) : 0));
  }, [vacancies, hideSuspicious, sortBy]);

  const trackedCount = Object.keys(trackedJobs).length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100 selection:bg-red-500 selection:text-white">
      <Header
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedArea={selectedArea}
        setSelectedArea={(area) => {
          setSelectedArea(area);
          handleSearch(searchQuery, area);
        }}
        areas={areas}
        minSalary={minSalary}
        setMinSalary={setMinSalary}
        remoteOnly={remoteOnly}
        setRemoteOnly={(remote) => {
          setRemoteOnly(remote);
          handleSearch(searchQuery, selectedArea, { remote });
        }}
        onlyWithSalary={onlyWithSalary}
        setOnlyWithSalary={(withSal) => {
          setOnlyWithSalary(withSal);
          handleSearch(searchQuery, selectedArea, { onlyWithSalary: withSal });
        }}
        excludeMassRoles={excludeMassRoles}
        setExcludeMassRoles={(val) => {
          setExcludeMassRoles(val);
          handleSearch(searchQuery, selectedArea, { excludeMass: val });
        }}
        hideSuspicious={hideSuspicious}
        setHideSuspicious={setHideSuspicious}
        onSearch={() => handleSearch()}
        loading={loadingVacancies}
        trackedCount={trackedCount}
        showTracker={showTracker}
        setShowTracker={setShowTracker}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6">
        {errorBanner && (
          <div
            role="alert"
            className="mb-4 p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs sm:text-sm flex items-center justify-between gap-3"
          >
            <span>{errorBanner}</span>
            <button type="button" onClick={() => setErrorBanner(null)} className="text-rose-300 hover:text-white p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {showTracker ? (
          <JobTrackerView
            trackedJobs={trackedJobs}
            onUpdateStatus={handleUpdateTrackerStatus}
            onUpdateNote={handleUpdateTrackerNote}
            onRemoveJob={handleRemoveTrackedJob}
            onSelectVacancy={(v) => setSelectedVacancy(v)}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: 3 Modes */}
            <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 space-y-3.5">
              <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-2xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setDiscoveryMode('smart')}
                  className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    discoveryMode === 'smart'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Поиск</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDiscoveryMode('pivot')}
                  className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    discoveryMode === 'pivot'
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Смена</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDiscoveryMode('resume')}
                  className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all relative ${
                    discoveryMode === 'resume'
                      ? 'bg-red-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Резюме</span>
                  {resumeProfile && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  )}
                </button>
              </div>

              {discoveryMode === 'smart' && (
                <SmartSearchPanel
                  onSmartSearch={handleSmartSearch}
                  loading={loadingSmartSearch}
                  lastIntent={lastSmartIntent}
                  resumeProfile={resumeProfile}
                />
              )}

              {discoveryMode === 'pivot' && (
                <CareerPivotPanel
                  resumeProfile={resumeProfile}
                  onGetPivotAdvice={handleGetPivotAdvice}
                  onSearchPivotTrack={handleSearchPivotTrack}
                  pivotResult={pivotResult}
                  loadingAdvice={loadingPivotAdvice}
                  loadingTrackSearch={loadingPivotSearch}
                />
              )}

              {discoveryMode === 'resume' && (
                <ResumePanel
                  resumeText={resumeText}
                  setResumeText={setResumeText}
                  resumeProfile={resumeProfile}
                  resumeAudit={resumeAudit}
                  onAnalyzeResume={handleAnalyzeResume}
                  onAuditResume={handleAuditResume}
                  onClearResume={handleClearResume}
                  onUploadFile={handleUploadResumeFile}
                  onAutoSearch={() => autoSearchAndScoreForResume(resumeProfile)}
                  onBatchScore={() => handleBatchScore()}
                  onSelectQuery={(q) => {
                    setSearchQuery(q);
                    handleSearch(q, selectedArea);
                  }}
                  onSmartSearch={handleSmartSearch}
                  onGetPivotAdvice={handleGetPivotAdvice}
                  loadingResume={loadingResume}
                  loadingAudit={loadingResumeAudit}
                  loadingScore={loadingScore}
                  loadingSmartSearch={loadingSmartSearch}
                  loadingPivotAdvice={loadingPivotAdvice}
                  vacanciesCount={vacancies.length}
                />
              )}
            </aside>

            {/* Right Column: Vacancies Feed */}
            <section className="lg:col-span-7 xl:col-span-8 space-y-3.5">
              {/* Unified compact status & market bar */}
              <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl px-4 py-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                    <span className="text-slate-400">Вакансий:</span>
                    <span className="font-extrabold text-white px-2 py-0.5 rounded-lg bg-slate-800">
                      {foundCount}
                    </span>
                    {filteredOutCount > 0 && (
                      <span className="text-[11px] px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                        Скрыто масс-вакансий: {filteredOutCount}
                      </span>
                    )}
                    {(loadingScore || loadingSmartSearch || loadingPivotSearch) && (
                      <span className="text-xs text-purple-400 flex items-center gap-1 animate-pulse">
                        <Sparkles className="w-3.5 h-3.5" /> Оцениваем...
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-xs">
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      aria-label="Сортировка вакансий"
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-slate-200 focus:outline-none cursor-pointer"
                    >
                      <option value="score">Лучшие сначала</option>
                      <option value="default">Как на hh.kz</option>
                    </select>
                  </div>
                </div>

                {/* Compact Market Salary Line */}
                {salaryStats && !loadingVacancies && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/70 text-xs text-slate-300">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="text-slate-400">Зарплаты:</span>
                    <span>от <b className="text-white">{salaryStats.min.toLocaleString('ru-RU')} ₸</b></span>
                    <span className="text-slate-600">•</span>
                    <span className="text-emerald-300">медиана <b>{salaryStats.median.toLocaleString('ru-RU')} ₸</b></span>
                    <span className="text-slate-600">•</span>
                    <span>до <b className="text-white">{salaryStats.max.toLocaleString('ru-RU')} ₸</b></span>
                  </div>
                )}

                {statusNotice && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/70 text-xs text-purple-300">
                    <span className="truncate">{statusNotice}</span>
                    <button type="button" onClick={() => setStatusNotice(null)} className="text-slate-500 hover:text-white shrink-0">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {loadingVacancies ? (
                <div className="h-64 rounded-2xl bg-slate-900/40 border border-slate-800 flex flex-col items-center justify-center gap-3 text-slate-400">
                  <div className="w-8 h-8 border-3 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
                  <span className="text-sm">Загружаем вакансии с hh.kz...</span>
                </div>
              ) : displayedVacancies.length === 0 ? (
                <div className="p-10 text-center rounded-2xl bg-slate-900/40 border border-slate-800 space-y-2">
                  <Briefcase className="w-9 h-9 text-slate-600 mx-auto" />
                  <h4 className="text-base font-bold text-slate-300">Вакансий не найдено</h4>
                  <p className="text-xs text-slate-500">Измените запрос или ослабьте фильтры в шапке.</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {displayedVacancies.map((vacancy) => (
                      <VacancyCard
                        key={vacancy.id}
                        vacancy={vacancy}
                        trackedEntry={trackedJobs[vacancy.id]}
                        onToggleSave={handleToggleSaveJob}
                        onSelectVacancy={(v) => setSelectedVacancy(v)}
                      />
                    ))}
                  </div>

                  {canLoadMore && (
                    <div className="pt-2 flex justify-center">
                      <button
                        type="button"
                        onClick={() => handleSearch(searchQuery, selectedArea, { page: currentPage + 1, append: true })}
                        disabled={loadingMore}
                        className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold text-sm border border-slate-700 flex items-center gap-2 transition-all disabled:opacity-50"
                      >
                        {loadingMore && (
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        )}
                        <span>{loadingMore ? 'Загружаем...' : 'Показать еще вакансии'}</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </main>

      {selectedVacancy && (
        <VacancyModal
          vacancy={selectedVacancy}
          resumeProfile={resumeProfile}
          resumeText={resumeText}
          searchContext={searchContext}
          trackedEntry={trackedJobs[selectedVacancy.id]}
          onToggleSave={handleToggleSaveJob}
          onClose={() => setSelectedVacancy(null)}
          onScoreSingle={handleScoreSingle}
          onGenerateCoverLetter={handleGenerateCoverLetter}
          loadingCoverLetter={loadingCoverLetter}
          loadingAudit={loadingSingleAudit}
        />
      )}

      <footer className="mt-auto border-t border-slate-800/60 pt-3 bg-slate-950/90 text-center text-[11px] text-slate-500 safe-footer-bottom">
        <span>JobHunter • Актуальные вакансии hh.kz</span>
      </footer>
    </div>
  );
}
