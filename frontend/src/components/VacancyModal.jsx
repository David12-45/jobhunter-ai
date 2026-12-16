import React, { useEffect, useRef, useState } from 'react';
import {
  X, Sparkles, Building2, MapPin, DollarSign, ExternalLink, Check, Copy, CheckCheck,
  FileText, Lightbulb, AlertTriangle, ShieldCheck, Flag, Target, Mic, MicOff, Send, Bookmark, Rocket
} from 'lucide-react';
import { apiFetch } from '../apiClient.js';

export default function VacancyModal({
  vacancy,
  resumeProfile,
  resumeText,
  searchContext,
  trackedEntry,
  onToggleSave,
  onClose,
  onGenerateCoverLetter,
  onScoreSingle,
  loadingCoverLetter,
  loadingAudit,
}) {
  const dialogRef = useRef(null);
  const recognitionRef = useRef(null);

  const [activeTab, setActiveTab] = useState('audit');
  const [modalError, setModalError] = useState(null);
  const [detailedAudit, setDetailedAudit] = useState(null);

  // Multi-format Cover Letter state
  const [letterFormat, setLetterFormat] = useState('hh');
  const [lettersByFormat, setLettersByFormat] = useState({});
  const [copied, setCopied] = useState(false);

  // Resume Tailoring state
  const [tailorData, setTailorData] = useState(null);
  const [loadingTailor, setLoadingTailor] = useState(false);
  const [copiedTailor, setCopiedTailor] = useState(false);

  // Interview Coach + Voice Input state
  const [interviewData, setInterviewData] = useState(null);
  const [loadingInterview, setLoadingInterview] = useState(false);
  const [practiceQuestionId, setPracticeQuestionId] = useState(null);
  const [practiceAnswer, setPracticeAnswer] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [speechSupported] = useState(() =>
    typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
  const [evaluations, setEvaluations] = useState({});
  const [loadingEval, setLoadingEval] = useState(false);

  // Full description
  const [fullDetail, setFullDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const stopVoiceRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_) {}
      recognitionRef.current = null;
    }
    setIsRecording(false);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) dialog.showModal();

    const handleClose = () => {
      stopVoiceRecording();
      onClose();
    };

    dialog.addEventListener('close', handleClose);

    let cleanupLightDismiss = null;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const handlePointerDown = (e) => { pressedOutside = isOutside(e); };
      const handlePointerUp = (e) => { if (pressedOutside && isOutside(e)) dialog.close(); };
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('pointerup', handlePointerUp);
      cleanupLightDismiss = () => {
        dialog.removeEventListener('pointerdown', handlePointerDown);
        dialog.removeEventListener('pointerup', handlePointerUp);
      };
    }

    return () => {
      stopVoiceRecording();
      dialog.removeEventListener('close', handleClose);
      if (cleanupLightDismiss) cleanupLightDismiss();
      if (dialog.open) dialog.close();
    };
  }, [onClose]);

  useEffect(() => {
    if (!vacancy?.id) return;
    setLoadingDetail(true);
    apiFetch(`/api/vacancy/${vacancy.id}`)
      .then((res) => res.json())
      .then((data) => setFullDetail(data))
      .catch((err) => console.error(err))
      .finally(() => setLoadingDetail(false));
  }, [vacancy?.id]);

  const toggleVoiceRecording = () => {
    if (isRecording) {
      stopVoiceRecording();
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.lang = 'ru-RU';
    recognition.interimResults = false;
    recognition.continuous = true;

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) transcript += event.results[i][0].transcript + ' ';
      }
      if (transcript.trim()) {
        setPracticeAnswer((prev) => (prev ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()));
      }
    };

    recognition.onerror = () => setIsRecording(false);
    recognition.onend = () => setIsRecording(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
  };

  const handleRunAudit = async () => {
    if (!vacancy) return;
    setModalError(null);
    try {
      const data = await onScoreSingle(vacancy.id);
      if (data?.audit) setDetailedAudit(data.audit);
    } catch (e) {
      setModalError(e.message || 'Не удалось выполнить разбор вакансии');
    }
  };

  const handleGenerateLetter = async (fmt = letterFormat) => {
    if (!vacancy) return;
    setModalError(null);
    try {
      const res = await onGenerateCoverLetter(vacancy.id, fmt);
      if (res?.cover_letter) {
        setLettersByFormat((prev) => ({ ...prev, [fmt]: res.cover_letter }));
        setActiveTab('letter');
      }
    } catch (e) {
      setModalError(e.message || 'Не удалось составить сообщение');
    }
  };

  const handleSelectFormat = (fmt) => {
    setLetterFormat(fmt);
    if (!lettersByFormat[fmt] && !loadingCoverLetter) {
      handleGenerateLetter(fmt);
    }
  };

  const handleTailorResume = async () => {
    if (!vacancy) return;
    setModalError(null);
    setLoadingTailor(true);
    try {
      const res = await apiFetch('/api/vacancy/tailor-resume', {
        method: 'POST',
        body: JSON.stringify({
          resume_profile: resumeProfile,
          resume_text: resumeText || '',
          vacancy_id: vacancy.id,
          search_context: searchContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Не удалось подготовить рекомендации для резюме');
      setTailorData(data);
    } catch (e) {
      setModalError(e.message);
    } finally {
      setLoadingTailor(false);
    }
  };

  const handleLoadInterviewPrep = async () => {
    if (!vacancy) return;
    setModalError(null);
    setLoadingInterview(true);
    try {
      const res = await apiFetch('/api/vacancy/interview-prep', {
        method: 'POST',
        body: JSON.stringify({
          resume_profile: resumeProfile,
          vacancy_id: vacancy.id,
          search_context: searchContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Не удалось загрузить вопросы к собеседованию');
      setInterviewData(data);
    } catch (e) {
      setModalError(e.message);
    } finally {
      setLoadingInterview(false);
    }
  };

  const handleEvaluateAnswer = async (questionObj) => {
    if (!practiceAnswer.trim()) return;
    stopVoiceRecording();
    setModalError(null);
    setLoadingEval(true);
    try {
      const res = await apiFetch('/api/vacancy/interview-evaluate', {
        method: 'POST',
        body: JSON.stringify({
          question: questionObj.question,
          user_answer: practiceAnswer,
          vacancy_title: vacancy.title,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Не удалось проверить ответ');
      setEvaluations((prev) => ({ ...prev, [questionObj.id]: data }));
    } catch (e) {
      setModalError(e.message);
    } finally {
      setLoadingEval(false);
    }
  };

  const handleCopyText = (text, setFlag) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setFlag(true);
    setTimeout(() => setFlag(false), 2000);
  };

  if (!vacancy) return null;

  const currentScore = detailedAudit?.score ?? vacancy.ai_score;
  const hasScore = typeof currentScore === 'number';
  const isSaved = Boolean(trackedEntry);
  const currentLetter = lettersByFormat[letterFormat] || '';

  const tailorBullets = tailorData?.rewritten_bullets || tailorData?.achievement_bullets || [];
  const tailorKeywords = tailorData?.ats_keywords_to_add || tailorData?.ats_keywords || [];
  const displaySalary = (fullDetail?.salary && !fullDetail.salary.toLowerCase().includes('не указана'))
    ? fullDetail.salary
    : vacancy.salary;

  return (
    <dialog
      ref={dialogRef}
      {...{ closedby: 'any' }}
      aria-labelledby="vacancy-modal-title"
      className="responsive-modal bg-slate-900 text-slate-100 sm:rounded-3xl border-0 sm:border sm:border-slate-700/80 shadow-2xl p-0 w-full sm:max-w-4xl sm:mx-auto sm:my-auto outline-none overflow-hidden h-[100dvh] sm:h-auto sm:max-h-[90dvh] open:flex open:flex-col"
    >
      {/* Top Header (Safe-Area aware for iPhone notch) */}
      <div className="px-4 pb-3 sm:p-5 bg-slate-950/95 backdrop-blur-md border-b border-slate-800 shrink-0 safe-modal-top">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span className="flex items-center gap-1 font-semibold text-white truncate max-w-[200px] sm:max-w-none">
                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{vacancy.company}</span>
              </span>
              <span className="text-slate-600">•</span>
              <span className="flex items-center gap-1 text-slate-400">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                {fullDetail?.area && fullDetail.area !== 'Казахстан' ? fullDetail.area : vacancy.area}
              </span>
              {displaySalary && (
                <span className="text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 flex items-center gap-1">
                  <DollarSign className="w-3 h-3 shrink-0" />
                  {displaySalary}
                </span>
              )}
            </div>

            <h2
              id="vacancy-modal-title"
              className="text-lg sm:text-xl font-black text-white tracking-tight leading-snug break-words"
            >
              {vacancy.title}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSave && onToggleSave(vacancy)}
              className={`p-2.5 rounded-xl border transition-all active:scale-95 ${
                isSaved
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-800 text-slate-300 hover:text-white border-slate-700'
              }`}
              aria-label={isSaved ? 'Убрать из избранного' : 'Сохранить вакансию'}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-amber-400 text-amber-400' : ''}`} />
            </button>

            <button
              type="button"
              aria-label="Закрыть"
              onClick={() => dialogRef.current ? dialogRef.current.close() : onClose()}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-300 hover:text-white transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tabs Row */}
      <div className="flex px-3 sm:px-5 py-2 bg-slate-950/70 border-b border-slate-800 gap-1.5 overflow-x-auto shrink-0">
        {[
          { id: 'audit', label: 'Разбор', icon: Sparkles, activeClass: 'bg-purple-600 text-white' },
          {
            id: 'tailor',
            label: 'Резюме',
            icon: Target,
            activeClass: 'bg-emerald-600 text-white',
            onSelect: () => { if (!tailorData && !loadingTailor) handleTailorResume(); },
          },
          { id: 'letter', label: 'Отклик / Чат', icon: FileText, activeClass: 'bg-indigo-600 text-white' },
          {
            id: 'interview',
            label: 'Интервью',
            icon: Mic,
            activeClass: 'bg-amber-500 text-slate-950',
            onSelect: () => { if (!interviewData && !loadingInterview) handleLoadInterviewPrep(); },
          },
          { id: 'description', label: 'Описание', icon: null, activeClass: 'bg-slate-700 text-white' },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setModalError(null);
                setActiveTab(tab.id);
                if (tab.onSelect) tab.onSelect();
              }}
              className={`py-2 px-3 sm:px-3.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-1.5 whitespace-nowrap active:scale-95 ${
                isActive ? `${tab.activeClass} shadow` : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              {Icon && <Icon className="w-3.5 h-3.5" />}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Scrollable Content */}
      <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
        {/* Inline accessible error banner (replaces native alert()) */}
        {modalError && (
          <div role="alert" className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs sm:text-sm flex items-center justify-between gap-2">
            <span>{modalError}</span>
            <button type="button" onClick={() => setModalError(null)} className="text-rose-300 hover:text-white p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* TAB 1: AUDIT */}
        {activeTab === 'audit' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            {(vacancy.risk_level === 'suspicious' || vacancy.risk_level === 'caution') && vacancy.warning_reason && (
              <div
                className={`p-3 rounded-xl border flex items-center gap-2 text-xs sm:text-sm font-semibold ${
                  vacancy.risk_level === 'suspicious'
                    ? 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                    : 'bg-amber-950/40 border-amber-500/40 text-amber-200'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Внимание: {vacancy.warning_reason}</span>
              </div>
            )}

            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 border border-purple-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl sm:text-4xl font-black text-white">
                  {hasScore ? `${currentScore}%` : '—'}
                </span>
                <span className="text-xs sm:text-sm font-semibold text-slate-200 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700">
                  {detailedAudit?.fit_level || vacancy.fit_level || 'Запустите разбор'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleRunAudit}
                disabled={loadingAudit}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 active:scale-95 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                {loadingAudit ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{detailedAudit ? 'Обновить разбор' : 'Подробный разбор'}</span>
              </button>
            </div>

            {(detailedAudit?.verdict || vacancy.verdict) && (
              <p className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-sm sm:text-base text-slate-200 leading-relaxed">
                {detailedAudit?.verdict || vacancy.verdict}
              </p>
            )}

            {detailedAudit && (detailedAudit.green_flags?.length > 0 || detailedAudit.red_flags?.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-2xl bg-teal-950/20 border border-teal-800/40 space-y-2">
                  <h4 className="text-xs font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> Плюсы работодателя
                  </h4>
                  <ul className="space-y-1.5 text-sm text-slate-200">
                    {detailedAudit.green_flags?.map((flag, idx) => (
                      <li key={idx}>🟢 {flag}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-800/40 space-y-2">
                  <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Flag className="w-4 h-4" /> Риски и нюансы
                  </h4>
                  {detailedAudit.red_flags?.length > 0 ? (
                    <ul className="space-y-1.5 text-sm text-rose-200">
                      {detailedAudit.red_flags.map((flag, idx) => (
                        <li key={idx}>🚩 {flag}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-emerald-400">Явных рисков в описании не найдено.</p>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-800/30 space-y-2">
                <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Check className="w-4 h-4" /> Совпадения
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(detailedAudit?.matched_skills || vacancy.matched_skills)?.length > 0 ? (
                    (detailedAudit?.matched_skills || vacancy.matched_skills).map((s, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-lg bg-emerald-900/30 text-emerald-300 border border-emerald-700/40 text-xs font-semibold">
                        ✓ {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">Нажмите «Подробный разбор»</span>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-800/30 space-y-2">
                <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" /> Что учесть
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(detailedAudit?.missing_skills || vacancy.missing_skills)?.length > 0 ? (
                    (detailedAudit?.missing_skills || vacancy.missing_skills).map((s, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-lg bg-rose-900/30 text-rose-300 border border-rose-700/40 text-xs font-semibold">
                        • {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-emerald-400">Критических пробелов нет</span>
                  )}
                </div>
              </div>
            </div>

            {detailedAudit?.prep_plan?.length > 0 && (
              <div className="p-4 rounded-2xl bg-indigo-950/25 border border-indigo-500/30 space-y-2">
                <h4 className="text-xs font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Rocket className="w-4 h-4 text-indigo-400" /> Что подготовить перед откликом
                </h4>
                <ol className="space-y-1 text-sm text-slate-200 list-decimal list-inside">
                  {detailedAudit.prep_plan.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            )}

            {(detailedAudit?.interview_prep_advice || vacancy.interview_tip) && (
              <div className="p-4 rounded-2xl bg-amber-950/20 border border-amber-800/30 flex items-start gap-3">
                <Lightbulb className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm">
                  <p className="text-amber-100/90 leading-relaxed">
                    {detailedAudit?.interview_prep_advice || vacancy.interview_tip}
                  </p>
                  {detailedAudit?.salary_negotiation_tip && (
                    <p className="text-emerald-300 font-semibold">
                      💰 {detailedAudit.salary_negotiation_tip}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: RESUME TAILOR */}
        {activeTab === 'tailor' && (
          <div className="space-y-3.5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm sm:text-base font-bold text-white flex items-center gap-1.5">
                <Target className="w-4 h-4 text-emerald-400" />
                Адаптация резюме под вакансию
              </h4>
              <button
                type="button"
                onClick={handleTailorResume}
                disabled={loadingTailor}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50"
              >
                {loadingTailor ? 'Подготовка...' : 'Обновить'}
              </button>
            </div>

            {loadingTailor ? (
              <div className="py-14 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center gap-3 text-slate-400">
                <div className="w-8 h-8 border-3 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
                <span className="text-sm">Подбираем сильные формулировки...</span>
              </div>
            ) : tailorData ? (
              <div className="space-y-3.5">
                <div className="p-4 rounded-2xl bg-slate-950 border border-emerald-500/30 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-emerald-400 uppercase">Заголовок резюме</span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(
                        `${tailorData.tailored_headline}\n\nО себе:\n${tailorData.tailored_summary}\n\nДостижения:\n- ${tailorBullets.join('\n- ')}`,
                        setCopiedTailor
                      )}
                      className="text-xs text-emerald-300 hover:text-white flex items-center gap-1 font-bold"
                    >
                      {copiedTailor ? <CheckCheck className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedTailor ? 'Скопировано' : 'Копировать всё'}</span>
                    </button>
                  </div>
                  <p className="text-base font-extrabold text-white">{tailorData.tailored_headline}</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-400 uppercase">Раздел «О себе»</span>
                  <p className="text-sm sm:text-base text-slate-200 leading-relaxed">{tailorData.tailored_summary}</p>
                </div>

                {tailorBullets.length > 0 && (
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Достижения для опыта</span>
                    <ul className="space-y-2">
                      {tailorBullets.map((b, i) => (
                        <li key={i} className="text-sm text-slate-200 bg-slate-900 p-3 rounded-xl border border-slate-800">
                          • {b}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {tailorKeywords.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {tailorKeywords.map((kw, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-xs font-semibold">
                        + {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}

        {/* TAB 3: MULTI-FORMAT LETTER & CHAT */}
        {activeTab === 'letter' && (
          <div className="space-y-3.5 animate-in fade-in duration-150">
            <div className="grid grid-cols-3 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => handleSelectFormat('hh')}
                className={`py-2 px-2 rounded-lg font-bold transition-all ${
                  letterFormat === 'hh' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Отклик hh.kz
              </button>
              <button
                type="button"
                onClick={() => handleSelectFormat('whatsapp')}
                className={`py-2 px-2 rounded-lg font-bold transition-all ${
                  letterFormat === 'whatsapp' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                WhatsApp / TG
              </button>
              <button
                type="button"
                onClick={() => handleSelectFormat('followup')}
                className={`py-2 px-2 rounded-lg font-bold transition-all ${
                  letterFormat === 'followup' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Напоминание
              </button>
            </div>

            {loadingCoverLetter ? (
              <div className="py-16 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center gap-3 text-slate-400">
                <div className="w-8 h-8 border-3 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
                <span className="text-sm">Пишем текст отклика...</span>
              </div>
            ) : currentLetter ? (
              <div className="space-y-2.5">
                <textarea
                  value={currentLetter}
                  onChange={(e) => setLettersByFormat((prev) => ({ ...prev, [letterFormat]: e.target.value }))}
                  rows={8}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-2xl p-4 text-sm sm:text-base text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-y font-sans"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleGenerateLetter(letterFormat)}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-bold text-slate-300"
                  >
                    Переписать
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyText(currentLetter, setCopied)}
                    className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5"
                  >
                    {copied ? <CheckCheck className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Скопировано!' : 'Копировать текст'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-12 rounded-2xl bg-slate-950 border border-dashed border-slate-800 flex flex-col items-center gap-3 text-center px-4">
                <p className="text-sm text-slate-400">Составим персональный текст под эту вакансию и ваш опыт</p>
                <button
                  type="button"
                  onClick={() => handleGenerateLetter(letterFormat)}
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold"
                >
                  Создать в 1 клик
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: VOICE & TEXT INTERVIEW */}
        {activeTab === 'interview' && (
          <div className="space-y-3.5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm sm:text-base font-bold text-white flex items-center gap-1.5">
                <Mic className="w-4 h-4 text-amber-400" />
                Вопросы к собеседованию
              </h4>
              <button
                type="button"
                onClick={handleLoadInterviewPrep}
                disabled={loadingInterview}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold disabled:opacity-50"
              >
                {loadingInterview ? 'Подготовка...' : 'Обновить'}
              </button>
            </div>

            {loadingInterview ? (
              <div className="py-16 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center gap-3 text-slate-400">
                <div className="w-8 h-8 border-3 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
                <span className="text-sm">Подбираем вопросы работодателя...</span>
              </div>
            ) : interviewData?.questions?.length > 0 ? (
              <div className="space-y-3.5">
                {interviewData.questions.map((q, idx) => {
                  const isPracticing = practiceQuestionId === q.id;
                  const evalResult = evaluations[q.id];
                  const strategyText = q.winning_strategy || q.hint;
                  return (
                    <div key={q.id || idx} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-300">Вопрос #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => {
                            stopVoiceRecording();
                            setPracticeQuestionId(isPracticing ? null : q.id);
                            setPracticeAnswer('');
                          }}
                          className="text-xs font-bold text-purple-400 hover:text-purple-300"
                        >
                          {isPracticing ? 'Скрыть' : 'Потренировать ответ'}
                        </button>
                      </div>

                      <p className="text-base font-bold text-white leading-snug">{q.question}</p>

                      {strategyText && (
                        <p className="text-xs sm:text-sm text-emerald-300/90 bg-emerald-950/20 border border-emerald-800/30 p-3 rounded-xl leading-relaxed">
                          <b>Как ответить:</b> {strategyText}
                        </p>
                      )}

                      {q.sample_answer && (
                        <details className="text-xs sm:text-sm text-slate-300">
                          <summary className="cursor-pointer text-slate-400 hover:text-slate-200 font-semibold py-1">
                            Пример удачного ответа
                          </summary>
                          <p className="mt-1.5 p-3 rounded-xl bg-slate-900 border border-slate-800 leading-relaxed italic">
                            «{q.sample_answer}»
                          </p>
                        </details>
                      )}

                      {isPracticing && (
                        <div className="pt-2.5 border-t border-slate-800 space-y-2.5">
                          <textarea
                            value={practiceAnswer}
                            onChange={(e) => setPracticeAnswer(e.target.value)}
                            placeholder="Напишите ответ или продиктуйте голосом..."
                            rows={3}
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            {speechSupported && (
                              <button
                                type="button"
                                onClick={toggleVoiceRecording}
                                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                                  isRecording
                                    ? 'bg-rose-600 text-white animate-pulse'
                                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                                }`}
                              >
                                {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-rose-400" />}
                                <span>{isRecording ? 'Стоп' : 'Голосом'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleEvaluateAnswer(q)}
                              disabled={loadingEval || !practiceAnswer.trim()}
                              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                            >
                              {loadingEval ? (
                                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                              <span>Проверить ответ</span>
                            </button>
                          </div>

                          {evalResult && (
                            <div className="p-3.5 rounded-xl bg-purple-950/30 border border-purple-500/40 space-y-2 text-sm">
                              <span className="font-extrabold text-purple-300 block">
                                Оценка: {evalResult.score}/10
                              </span>
                              <p className="text-slate-200 leading-relaxed">
                                {evalResult.verdict || evalResult.feedback}
                              </p>
                              {(evalResult.polished_answer || evalResult.star_rewrite) && (
                                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-emerald-300 leading-relaxed">
                                  <b>Улучшенный вариант:</b> «{evalResult.polished_answer || evalResult.star_rewrite}»
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        )}

        {/* TAB 5: FULL DESCRIPTION */}
        {activeTab === 'description' && (
          <div className="space-y-3.5 animate-in fade-in duration-150">
            {loadingDetail ? (
              <div className="py-16 flex flex-col items-center gap-3 text-slate-400">
                <div className="w-7 h-7 border-3 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
                <span className="text-sm">Загружаем описание с hh.kz...</span>
              </div>
            ) : (
              <>
                {fullDetail?.skills?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {fullDetail.skills.map((s, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 border border-slate-700 text-xs font-medium">
                        {s}
                      </span>
                    ))}
                  </div>
                )}

                <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-slate-800 whitespace-pre-wrap text-sm sm:text-base text-slate-200 leading-relaxed font-sans">
                  {fullDetail?.description || vacancy.requirement || 'Полное описание доступно на hh.kz'}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom Footer (Safe-area aware for iPhone home bar) */}
      <div className="px-4 pt-3 sm:p-4 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 flex items-center justify-between gap-2.5 shrink-0 safe-modal-bottom">
        <a
          href={vacancy.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 sm:flex-initial py-3 px-6 rounded-2xl bg-red-600 hover:bg-red-500 active:scale-95 text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition-all"
        >
          <span>Откликнуться на hh.kz</span>
          <ExternalLink className="w-4 h-4" />
        </a>

        <button
          type="button"
          onClick={() => dialogRef.current ? dialogRef.current.close() : onClose()}
          className="py-3 px-5 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 text-sm font-bold transition-colors"
        >
          Закрыть
        </button>
      </div>
    </dialog>
  );
}
