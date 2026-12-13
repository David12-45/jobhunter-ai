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
  Sparkles, Briefcase, ArrowUpDown, Wand2, Compass, FileText, TrendingUp, ShieldAlert
} from 'lucide-react';

const TRACKER_STORAGE_KEY = 'jobhunter_tracked_jobs_v1';

// Parse KZT salary figures from hh.kz salary strings to compute market benchmark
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
    if (nums.length >= 2) {
      midpoints.push(Math.round((nums[0] + nums[1]) / 2));
    } else if (nums.length === 1) {
      midpoints.push(nums[0]);
    }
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
    count: midpoints.length,
    min,
    median,
    max,
    summaryText: `от ${min.toLocaleString('ru-RU')} ₸, медиана ~${median.toLocaleString('ru-RU')} ₸, до ${max.toLocaleString('ru-RU')} ₸ (по ${midpoints.length} вакансиям)`,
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

  // Discovery mode: 'smart' | 'pivot' | 'resume'
  const [discoveryMode, setDiscoveryMode] = useState('smart');
  const [showTracker, setShowTracker] = useState(false);

  const [vacancies, setVacancies] = useState([]);
  const [foundCount, setFoundCount] = useState(0);
  const [filteredOutCount, setFilteredOutCount] = useState(0);
  const [loadingVacancies, setLoadingVacancies] = useState(false);
  const [autoSearchNotice, setAutoSearchNotice] = useState(null);

  // Context of current search
  const [searchContext, setSearchContext] = useState('');

  // Smart Search state
  const [loadingSmartSearch, setLoadingSmartSearch] = useState(false);
  const [lastSmartIntent, setLastSmartIntent] = useState(null);

  // Career Pivot state
  const [pivotResult, setPivotResult] = useState(null);
  const [loadingPivotAdvice, setLoadingPivotAdvice] = useState(false);
  const [loadingPivotSearch, setLoadingPivotSearch] = useState(false);

  // Resume state
  const [resumeText, setResumeText] = useState('');
  const [resumeProfile, setResumeProfile] = useState(null);
  const [resumeAudit, setResumeAudit] = useState(null);
  const [loadingResume, setLoadingResume] = useState(false);
  const [loadingResumeAudit, setLoadingResumeAudit] = useState(false);

  // Evaluation state
  const [loadingScore, setLoadingScore] = useState(false);
  const [loadingSingleAudit, setLoadingSingleAudit] = useState(false);
  const [loadingCoverLetter, setLoadingCoverLetter] = useState(false);
  const [sortBy, setSortBy] = useState('score');

  // Saved Tracked Jobs
  const [trackedJobs, setTrackedJobs] = useState(() => {
    try {
      const raw = localStorage.getItem(TRACKER_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(TRACKER_STORAGE_KEY, JSON.stringify(trackedJobs));
    } catch (e) {
      console.error(e);
    }
  }, [trackedJobs]);

  const [selectedVacancy, setSelectedVacancy] = useState(null);

  useEffect(() => {
    apiFetch('/api/areas')
      .then((res) => res.json())
      .then((data) => setAreas(data))
      .catch((err) => console.error(err));

    handleSearch('Менеджер', '40');
  }, []);

  // Tracker handlers
  const handleToggleSaveJob = (vacancy) => {
    setTrackedJobs((prev) => {
      const next = { ...prev };
      if (next[vacancy.id]) {
        delete next[vacancy.id];
      } else {
        next[vacancy.id] = {
          ...vacancy,
          trackerStatus: 'saved',
          note: '',
          savedAt: new Date().toISOString(),
        };
      }
      return next;
    });
  };

  const handleUpdateTrackerStatus = (id, newStatus) => {
    setTrackedJobs((prev) => {
      if (!prev[id]) return prev;
      return {
        ...prev,
        [id]: { ...prev[id], trackerStatus: newStatus },
      };
    });
  };

  const handleUpdateTrackerNote = (id, note) => {
    setTrackedJobs((prev) => {
      if (!prev[id]) return prev;
      return {
        ...prev,
        [id]: { ...prev[id], note },
      };
    });
  };

  const handleRemoveTrackedJob = (id) => {
    setTrackedJobs((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  // Standard Search
  const handleSearch = async (query = searchQuery, area = selectedArea, overrides = {}) => {
    setShowTracker(false);
    setLoadingVacancies(true);
    const useRemote = overrides.remote !== undefined ? overrides.remote : remoteOnly;
    const useOnlyWithSalary = overrides.onlyWithSalary !== undefined ? overrides.onlyWithSalary : onlyWithSalary;
    const useExcludeMass = overrides.excludeMass !== undefined ? overrides.excludeMass : excludeMassRoles;

    try {
      const res = await apiFetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: query || 'Менеджер',
          area: area,
          salary: minSalary,
          remote: useRemote,
          only_with_salary: useOnlyWithSalary,
          exclude_mass: useExcludeMass,
        }),
      });
      const data = await res.json();
      const items = data.items || [];
      setVacancies(items);
      setFoundCount(data.found || items.length);
      setFilteredOutCount(data.filtered_out_count || 0);

      if (resumeProfile && items.length > 0) {
        handleBatchScore(items, resumeProfile);
      }
    } catch (e) {
      console.error('Search failed:', e);
    } finally {
      setLoadingVacancies(false);
    }
  };

  // 1. Smart Natural Language Search
  const handleSmartSearch = async (userPrompt) => {
    setShowTracker(false);
    setLoadingSmartSearch(true);
    setLoadingVacancies(true);
    setSearchContext(`Пожелания кандидата: ${userPrompt}`);
    setAutoSearchNotice('🪄 Подбираем лучшие вакансии под ваши пожелания и проверяем их надежность...');

    try {
      const res = await apiFetch('/api/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_query: userPrompt,
          default_area: selectedArea,
          resume_profile: resumeProfile,
          exclude_mass: excludeMassRoles,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Не удалось выполнить умный поиск');
      }

      setLastSmartIntent(data.intent);
      if (data.intent?.search_queries?.[0]) {
        setSearchQuery(data.intent.search_queries.join(' / '));
      }
      if (data.intent?.applied_area) {
        setSelectedArea(data.intent.applied_area);
      }
      if (typeof data.intent?.applied_remote === 'boolean') {
        setRemoteOnly(data.intent.applied_remote);
      }
      if (data.intent?.applied_salary) {
        setMinSalary(data.intent.applied_salary);
      }

      const items = data.items || [];
      setVacancies(items);
      setFoundCount(data.found || items.length);
      setFilteredOutCount(data.filtered_out_count || 0);
      setSortBy('score');
      setAutoSearchNotice(`✨ Умный поиск завершен: отобрано и проверено ${items.length} лучших вакансий под ваш запрос!`);
    } catch (e) {
      alert(e.message);
      setAutoSearchNotice(null);
    } finally {
      setLoadingSmartSearch(false);
      setLoadingVacancies(false);
    }
  };

  // 2. Career Pivot Advisor
  const handleGetPivotAdvice = async (currentRole, wishes) => {
    setLoadingPivotAdvice(true);
    setDiscoveryMode('pivot');
    try {
      const res = await apiFetch('/api/career-pivot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_role: currentRole,
          wishes: wishes,
          resume_profile: resumeProfile,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Не удалось подобрать направления');
      }
      setPivotResult(data);

      if (data.tracks?.length > 0) {
        const topQueries = data.tracks.slice(0, 3).map((t) => t.hh_query);
        const titles = data.tracks.map((t) => t.role_title).join(', ');
        const ctx = `Смена профессии из "${currentRole}" на: ${titles}. Сильные навыки: ${(data.core_transferable_skills || []).join(', ')}.`;
        await handleSearchPivotTrack(topQueries, ctx, 'Рекомендованные профессии для перехода');
      }
    } catch (e) {
      alert(e.message);
    } finally {
      setLoadingPivotAdvice(false);
    }
  };

  const handleSearchPivotTrack = async (queries, pivotContextStr, labelTitle) => {
    setShowTracker(false);
    setLoadingPivotSearch(true);
    setLoadingVacancies(true);
    setSearchContext(pivotContextStr);
    setSearchQuery(queries.join(' / '));
    setAutoSearchNotice(`🧭 Ищем и оцениваем вакансии для перехода: ${labelTitle}...`);

    try {
      const res = await apiFetch('/api/career-pivot/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queries: queries,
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
      setAutoSearchNotice(`🧭 Найдено и оценено ${items.length} вакансий для перехода (${labelTitle}) с учетом вашего опыта!`);
    } catch (e) {
      alert(e.message);
      setAutoSearchNotice(null);
    } finally {
      setLoadingPivotSearch(false);
      setLoadingVacancies(false);
    }
  };

  // 3. Resume Auto-Search & Audit Pipeline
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

    setAutoSearchNotice(`Подбор вакансий по резюме: «${bestQuery}»...`);
    setLoadingVacancies(true);

    try {
      const res = await apiFetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: bestQuery,
          area: targetArea,
          salary: minSalary,
          remote: remoteOnly,
          only_with_salary: onlyWithSalary,
          exclude_mass: excludeMassRoles,
        }),
      });
      const data = await res.json();
      const items = data.items || [];
      setVacancies(items);
      setFoundCount(data.found || items.length);
      setFilteredOutCount(data.filtered_out_count || 0);

      if (items.length > 0) {
        setAutoSearchNotice(`Найдено ${data.found || items.length} вакансий. Оцениваем совместимость с вашим резюме...`);
        await handleBatchScore(items, profile);
        setAutoSearchNotice(`✅ Вакансии подобраны и отсортированы под ваше резюме («${bestQuery}»)!`);
      } else {
        setAutoSearchNotice(`По запросу «${bestQuery}» вакансий не найдено. Попробуйте изменить фильтры.`);
      }
    } catch (e) {
      console.error('Auto search failed:', e);
      setAutoSearchNotice(null);
    } finally {
      setLoadingVacancies(false);
    }
  };

  const handleAnalyzeResume = async (textToAnalyze = resumeText) => {
    if (!textToAnalyze.trim()) return;
    setLoadingResume(true);
    setResumeAudit(null);
    try {
      const res = await apiFetch('/api/resume/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume_text: textToAnalyze }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Не удалось проанализировать резюме');
      }
      setResumeProfile(data);
      await autoSearchAndScoreForResume(data);
    } catch (e) {
      alert(e.message);
    } finally {
      setLoadingResume(false);
    }
  };

  const handleUploadResumeFile = async (file) => {
    if (!file) return;
    setLoadingResume(true);
    setResumeAudit(null);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await apiFetch('/api/resume/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Не удалось прочитать файл резюме');
      }

      setResumeText(data.extracted_text || '');
      setResumeProfile(data.profile);
      await autoSearchAndScoreForResume(data.profile);
      return data;
    } catch (e) {
      alert(e.message);
      throw e;
    } finally {
      setLoadingResume(false);
    }
  };

  const handleAuditResume = async () => {
    if (!resumeProfile && !resumeText) return;
    setLoadingResumeAudit(true);
    try {
      const res = await apiFetch('/api/resume/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume_profile: resumeProfile,
          resume_text: resumeText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Не удалось проверить резюме');
      setResumeAudit(data);
    } catch (e) {
      alert(e.message);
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume_profile: profile,
          vacancies: vacsToScore,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Не удалось оценить вакансии');
      }
      setVacancies(data.items || data.scored_vacancies || vacsToScore);
    } catch (e) {
      console.error(e);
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
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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

  const suspiciousCount = useMemo(
    () => vacancies.filter((v) => v.risk_level === 'suspicious').length,
    [vacancies]
  );

  const displayedVacancies = useMemo(() => {
    const filtered = hideSuspicious
      ? vacancies.filter((v) => v.risk_level !== 'suspicious')
      : vacancies;

    return [...filtered].sort((a, b) => {
      if (sortBy === 'score') {
        return (b.ai_score || 0) - (a.ai_score || 0);
      }
      return 0;
    });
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
        {showTracker ? (
          <JobTrackerView
            trackedJobs={trackedJobs}
            onUpdateStatus={handleUpdateTrackerStatus}
            onUpdateNote={handleUpdateTrackerNote}
            onRemoveJob={handleRemoveTrackedJob}
            onSelectVacancy={(v) => setSelectedVacancy(v)}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            {/* Left Column: 3 Discovery Modes */}
            <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-28 space-y-4">
              <div className="grid grid-cols-3 gap-1.5 bg-slate-900 p-1.5 rounded-2xl border border-slate-800 shadow-lg">
                <button
                  type="button"
                  onClick={() => setDiscoveryMode('smart')}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                    discoveryMode === 'smart'
                      ? 'bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <Wand2 className="w-4 h-4" />
                  <span>Умный поиск</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDiscoveryMode('pivot')}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                    discoveryMode === 'pivot'
                      ? 'bg-gradient-to-br from-amber-500 to-orange-600 text-slate-950 shadow-md'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <Compass className="w-4 h-4" />
                  <span>Смена сферы</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDiscoveryMode('resume')}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all relative ${
                    discoveryMode === 'resume'
                      ? 'bg-gradient-to-br from-red-600 to-rose-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  <span>По резюме</span>
                  {resumeProfile && (
                    <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-emerald-400" />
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
            <section className="lg:col-span-7 xl:col-span-8 space-y-4">
              {autoSearchNotice && (
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-purple-950/60 via-indigo-950/40 to-slate-900 border border-purple-500/40 flex items-center justify-between gap-3 text-xs sm:text-sm text-purple-200 shadow-md shadow-purple-950/30 animate-in fade-in duration-200">
                  <div className="flex items-center gap-2.5">
                    <span className="p-1.5 rounded-lg bg-purple-500/20 text-purple-400 shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </span>
                    <span className="font-semibold text-white">{autoSearchNotice}</span>
                  </div>
                  <button
                    onClick={() => setAutoSearchNotice(null)}
                    className="text-purple-400 hover:text-white transition-colors p-1"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Market Salary Benchmark Bar */}
              {salaryStats && !loadingVacancies && (
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-slate-900 to-teal-950/30 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
                  <div className="flex items-center gap-2 text-emerald-300 font-bold">
                    <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Рынок зарплат по текущему поиску:</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-slate-300">
                      Мин: <b className="text-white">{salaryStats.min.toLocaleString('ru-RU')} ₸</b>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                      Медиана: <b className="text-white">{salaryStats.median.toLocaleString('ru-RU')} ₸</b>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-slate-300">
                      Макс: <b className="text-white">{salaryStats.max.toLocaleString('ru-RU')} ₸</b>
                    </span>
                  </div>
                </div>
              )}

              {/* Feed Status & Sort Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/80 border border-slate-800/80 rounded-2xl px-4 sm:px-5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs sm:text-sm text-slate-400">Найдено на hh.kz:</span>
                  <span className="font-extrabold text-sm text-white px-2.5 py-0.5 rounded-lg bg-slate-800 border border-slate-700">
                    {foundCount}
                  </span>
                  {filteredOutCount > 0 && (
                    <span className="text-[11px] px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-medium">
                      Отсеяно масс-вакансий: {filteredOutCount}
                    </span>
                  )}
                  {suspiciousCount > 0 && (
                    <span className="text-[11px] px-2 py-0.5 rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/20 font-medium flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" />
                      Сомнительных: {suspiciousCount}
                    </span>
                  )}
                  {(loadingScore || loadingSmartSearch || loadingPivotSearch) && (
                    <span className="text-xs text-purple-400 flex items-center gap-1.5 ml-1 font-medium animate-pulse">
                      <Sparkles className="w-3.5 h-3.5" /> Проверяем вакансии...
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs sm:text-sm">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-slate-400">Сортировка:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 focus:outline-none focus:ring-1 focus:ring-red-500 cursor-pointer"
                  >
                    <option value="score">✨ По совместимости (лучшие)</option>
                    <option value="default">По дате и выдаче hh.kz</option>
                  </select>
                </div>
              </div>

              {loadingVacancies ? (
                <div className="h-72 rounded-2xl bg-slate-900/40 border border-slate-800 flex flex-col items-center justify-center gap-3 text-slate-400 px-4 text-center">
                  <div className="w-8 h-8 border-3 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
                  <span className="text-sm font-medium">Загружаем и проверяем актуальные вакансии с hh.kz...</span>
                </div>
              ) : displayedVacancies.length === 0 ? (
                <div className="p-10 sm:p-12 text-center rounded-2xl bg-slate-900/40 border border-slate-800 space-y-3">
                  <Briefcase className="w-10 h-10 text-slate-600 mx-auto" />
                  <h4 className="text-base font-bold text-slate-300">Подходящих вакансий не осталось</h4>
                  <p className="text-xs sm:text-sm text-slate-500 max-w-sm mx-auto">
                    Попробуйте изменить запрос, город или временно отключить строгие фильтры в шапке.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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

      <footer className="mt-auto border-t border-slate-800/80 pt-4 bg-slate-950/90 text-center text-xs text-slate-500 safe-footer-bottom">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>JobHunter — Умный помощник для поиска работы, смены сферы и подготовки к собеседованиям</span>
          <span className="text-[11px] text-slate-600">Актуальные вакансии hh.kz в реальном времени</span>
        </div>
      </footer>
    </div>
  );
}
