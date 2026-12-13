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

  const [activeTab, setActiveTab] = useState('audit'); // 'audit' | 'tailor' | 'letter' | 'interview' | 'description'
  const [detailedAudit, setDetailedAudit] = useState(null);

  // Multi-format Cover Letter state
  const [letterFormat, setLetterFormat] = useState('hh'); // 'hh' | 'whatsapp' | 'followup'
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
  const [speechSupported] = useState(() => {
    return typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  });
  const [evaluations, setEvaluations] = useState({});
  const [loadingEval, setLoadingEval] = useState(false);

  // Full description
  const [fullDetail, setFullDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Native <dialog> lifecycle & click-outside handling
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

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
      const handlePointerDown = (e) => {
        pressedOutside = isOutside(e);
      };
      const handlePointerUp = (e) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
      };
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
      if (dialog.open) {
        dialog.close();
      }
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

  const stopVoiceRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_) {}
      recognitionRef.current = null;
    }
    setIsRecording(false);
  };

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
        if (event.results[i].isFinal) {
          transcript += event.results[i][0].transcript + ' ';
        }
      }
      if (transcript.trim()) {
        setPracticeAnswer((prev) => (prev ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()));
      }
    };

    recognition.onerror = () => {
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
  };

  const handleRunAudit = async () => {
    if (!vacancy) return;
    try {
      const data = await onScoreSingle(vacancy.id);
      if (data?.audit) {
        setDetailedAudit(data.audit);
      }
    } catch (e) {
      alert(e.message || 'Не удалось выполнить разбор вакансии');
    }
  };

  const handleGenerateLetter = async (fmt = letterFormat) => {
    if (!vacancy) return;
    try {
      const res = await onGenerateCoverLetter(vacancy.id, fmt);
      if (res?.cover_letter) {
        setLettersByFormat((prev) => ({ ...prev, [fmt]: res.cover_letter }));
        setActiveTab('letter');
      }
    } catch (e) {
      alert(e.message || 'Не удалось составить сообщение');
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
    setLoadingTailor(true);
    try {
      const res = await apiFetch('/api/vacancy/tailor-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      alert(e.message);
    } finally {
      setLoadingTailor(false);
    }
  };

  const handleLoadInterviewPrep = async () => {
    if (!vacancy) return;
    setLoadingInterview(true);
    try {
      const res = await apiFetch('/api/vacancy/interview-prep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      alert(e.message);
    } finally {
      setLoadingInterview(false);
    }
  };

  const handleEvaluateAnswer = async (questionObj) => {
    if (!practiceAnswer.trim()) return;
    stopVoiceRecording();
    setLoadingEval(true);
    try {
      const res = await apiFetch('/api/vacancy/interview-evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      alert(e.message);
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
      {/* Sticky Top Header (Safe-Area aware for iPhone 11 notch) */}
      <div className="px-4 pb-3.5 sm:p-6 bg-slate-950/95 backdrop-blur-md border-b border-slate-800 shrink-0 safe-modal-top">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-300">
              <span className="flex items-center gap-1.5 font-bold text-white bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/50 truncate max-w-[200px] sm:max-w-none">
                <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate">{vacancy.company}</span>
              </span>

              <span className="flex items-center gap-1 font-medium text-slate-400">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                {fullDetail?.area && fullDetail.area !== 'Казахстан' ? fullDetail.area : vacancy.area}
              </span>

              {displaySalary && (
                <span className="text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20 flex items-center gap-1 text-xs sm:text-sm">
                  <DollarSign className="w-3.5 h-3.5 shrink-0" />
                  {displaySalary}
                </span>
              )}
            </div>

            <h2
              id="vacancy-modal-title"
              className="text-lg sm:text-2xl font-black text-white tracking-tight leading-snug break-words"
            >
              {vacancy.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSave && onToggleSave(vacancy)}
              className={`p-2.5 sm:px-3 sm:py-2 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
                isSaved
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:text-white border-slate-700'
              }`}
              title={isSaved ? 'Сохранено в избранном' : 'Сохранить вакансию'}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-amber-400 text-amber-400' : ''}`} />
              <span className="hidden sm:inline">{isSaved ? 'Сохранено' : 'В избранное'}</span>
            </button>

            <button
              type="button"
              aria-label="Закрыть окно вакансии"
              onClick={() => dialogRef.current ? dialogRef.current.close() : onClose()}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-300 hover:text-white transition-all shadow-sm shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tabs Row */}
      <div className="flex px-3 sm:px-6 py-2 bg-slate-950/70 border-b border-slate-800 gap-2 overflow-x-auto shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`py-2.5 px-3.5 sm:px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 whitespace-nowrap active:scale-95 ${
            activeTab === 'audit'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Разбор вакансии</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('tailor');
            if (!tailorData && !loadingTailor) handleTailorResume();
          }}
          className={`py-2.5 px-3.5 sm:px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 whitespace-nowrap active:scale-95 ${
            activeTab === 'tailor'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
          }`}
        >
          <Target className="w-4 h-4" />
          <span>Улучшить резюме</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('letter')}
          className={`py-2.5 px-3.5 sm:px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 whitespace-nowrap active:scale-95 ${
            activeTab === 'letter'
              ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Письмо / Чат HR</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('interview');
            if (!interviewData && !loadingInterview) handleLoadInterviewPrep();
          }}
          className={`py-2.5 px-3.5 sm:px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 whitespace-nowrap active:scale-95 ${
            activeTab === 'interview'
              ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 shadow-md font-extrabold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
          }`}
        >
          <Mic className="w-4 h-4" />
          <span>Собеседование</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('description')}
          className={`py-2.5 px-3.5 sm:px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 whitespace-nowrap active:scale-95 ${
            activeTab === 'description'
              ? 'bg-slate-700 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
          }`}
        >
          <span>Описание hh.kz</span>
        </button>
      </div>

      {/* Main Scrollable Content Body */}
      <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
        {/* TAB 1: AUDIT & FLAGS */}
        {activeTab === 'audit' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            {/* Warning banner if bad vacancy detector flagged anything */}
            {(vacancy.risk_level === 'suspicious' || vacancy.risk_level === 'caution') && vacancy.warning_reason && (
              <div
                className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-xs sm:text-sm font-bold ${
                  vacancy.risk_level === 'suspicious'
                    ? 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                    : 'bg-amber-950/40 border-amber-500/40 text-amber-200'
                }`}
              >
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>Обратите внимание: {vacancy.warning_reason}. Рекомендуем запустить подробный разбор ниже.</span>
              </div>
            )}

            {/* Score Banner */}
            <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 border border-purple-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs sm:text-sm uppercase font-extrabold tracking-wider text-purple-400 flex items-center gap-1.5 mb-1.5">
                  <Sparkles className="w-4 h-4" /> Оценка совместимости
                </span>
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-4xl sm:text-5xl font-black text-white">
                    {hasScore ? `${currentScore}%` : '—'}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-slate-200 px-3 py-1 rounded-full bg-slate-800/90 border border-slate-700">
                    {detailedAudit?.fit_level || vacancy.fit_level || 'Нажмите «Разобрать вакансию»'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRunAudit}
                disabled={loadingAudit}
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 active:scale-95 text-white font-bold text-sm shadow-lg shadow-purple-900/40 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                {loadingAudit ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{detailedAudit ? 'Обновить разбор' : 'Разобрать вакансию подробно'}</span>
              </button>
            </div>

            {/* Verdict */}
            {(detailedAudit?.verdict || vacancy.verdict) && (
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <h4 className="text-sm font-bold text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-400" /> Экспертное заключение:
                </h4>
                <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                  {detailedAudit?.verdict || vacancy.verdict}
                </p>
              </div>
            )}

            {/* Green Flags & Red Flags Radar */}
            {detailedAudit && (detailedAudit.green_flags?.length > 0 || detailedAudit.red_flags?.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-teal-950/20 border border-teal-800/40 space-y-3">
                  <h4 className="text-sm font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-5 h-5" /> Плюсы работодателя:
                  </h4>
                  <ul className="space-y-2 text-sm sm:text-base text-slate-200">
                    {detailedAudit.green_flags?.map((flag, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="text-teal-400 mt-1 shrink-0">🟢</span>
                        <span className="leading-relaxed">{flag}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-rose-950/20 border border-rose-800/40 space-y-3">
                  <h4 className="text-sm font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Flag className="w-5 h-5" /> На что обратить внимание:
                  </h4>
                  {detailedAudit.red_flags?.length > 0 ? (
                    <ul className="space-y-2 text-sm sm:text-base text-rose-200">
                      {detailedAudit.red_flags.map((flag, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="mt-1 shrink-0">🚩</span>
                          <span className="leading-relaxed">{flag}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-emerald-400">Скрытых рисков или завышенных требований в описании не обнаружено!</p>
                  )}
                </div>
              </div>
            )}

            {/* Skills Match Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-emerald-950/20 border border-emerald-800/30 space-y-3">
                <h4 className="text-sm font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Check className="w-5 h-5" /> Ваши сильные совпадения:
                </h4>
                <div className="flex flex-wrap gap-2 pt-1">
                  {(detailedAudit?.matched_skills || vacancy.matched_skills)?.length > 0 ? (
                    (detailedAudit?.matched_skills || vacancy.matched_skills).map((s, i) => (
                      <span key={i} className="px-3 py-1.5 rounded-xl bg-emerald-900/30 text-emerald-300 border border-emerald-700/40 text-xs sm:text-sm font-semibold">
                        ✓ {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-slate-400">Нажмите «Разобрать вакансию подробно» для полного сравнения</span>
                  )}
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-rose-950/20 border border-rose-800/30 space-y-3">
                <h4 className="text-sm font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle className="w-5 h-5" /> Что стоит учесть или освежить:
                </h4>
                <div className="flex flex-wrap gap-2 pt-1">
                  {(detailedAudit?.missing_skills || vacancy.missing_skills)?.length > 0 ? (
                    (detailedAudit?.missing_skills || vacancy.missing_skills).map((s, i) => (
                      <span key={i} className="px-3 py-1.5 rounded-xl bg-rose-900/30 text-rose-300 border border-rose-700/40 text-xs sm:text-sm font-semibold">
                        • {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-emerald-400">Вашего опыта достаточно для уверенного отклика</span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Prep Plan */}
            {detailedAudit?.prep_plan?.length > 0 && (
              <div className="p-4 sm:p-5 rounded-2xl bg-indigo-950/25 border border-indigo-500/30 space-y-2.5">
                <h4 className="text-sm font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Rocket className="w-4 h-4 text-indigo-400" /> Что подготовить перед откликом (за 1–3 дня):
                </h4>
                <ul className="space-y-1.5 text-sm sm:text-base text-slate-200">
                  {detailedAudit.prep_plan.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-indigo-400 font-bold shrink-0">{i + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Advice & Negotiation tip */}
            {(detailedAudit?.interview_prep_advice || vacancy.interview_tip) && (
              <div className="p-4 sm:p-5 rounded-2xl bg-amber-950/20 border border-amber-800/30 flex items-start gap-3.5">
                <Lightbulb className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <span className="text-sm font-bold text-amber-300 uppercase tracking-wider block">
                    Совет для успешного отклика и торга:
                  </span>
                  <p className="text-sm sm:text-base text-amber-100/90 leading-relaxed">
                    {detailedAudit?.interview_prep_advice || vacancy.interview_tip}
                  </p>
                  {detailedAudit?.salary_negotiation_tip && (
                    <p className="text-sm sm:text-base text-emerald-300 pt-1 font-semibold">
                      💰 По зарплате: {detailedAudit.salary_negotiation_tip}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: RESUME TAILOR */}
        {activeTab === 'tailor' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <Target className="w-5 h-5 text-emerald-400" />
                  Как усилить резюме под эту вакансию
                </h4>
                <p className="text-xs sm:text-sm text-slate-400">
                  Готовые формулировки и ключевые навыки, чтобы работодатель выделил вас среди кандидатов
                </p>
              </div>
              <button
                type="button"
                onClick={handleTailorResume}
                disabled={loadingTailor}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold transition-all disabled:opacity-50 shadow-md"
              >
                {loadingTailor ? 'Подготовка...' : 'Обновить рекомендации'}
              </button>
            </div>

            {loadingTailor ? (
              <div className="py-16 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center gap-3 text-slate-400">
                <div className="w-10 h-10 border-3 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
                <span className="text-sm font-semibold">Подбираем сильные формулировки под требования работодателя...</span>
              </div>
            ) : tailorData ? (
              <div className="space-y-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-emerald-500/30 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wide">
                      Рекомендуемая желаемая должность в резюме:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(
                        `${tailorData.tailored_headline}\n\nО себе:\n${tailorData.tailored_summary}\n\nДостижения:\n- ${tailorBullets.join('\n- ')}`,
                        setCopiedTailor
                      )}
                      className="text-xs sm:text-sm text-emerald-300 hover:text-white flex items-center gap-1 font-bold"
                    >
                      {copiedTailor ? <CheckCheck className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedTailor ? 'Скопировано!' : 'Скопировать всё'}</span>
                    </button>
                  </div>
                  <p className="text-base sm:text-lg font-extrabold text-white">{tailorData.tailored_headline}</p>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">
                    Текст для раздела «О себе»:
                  </span>
                  <p className="text-sm sm:text-base text-slate-200 leading-relaxed font-sans">
                    {tailorData.tailored_summary}
                  </p>
                </div>

                {tailorBullets.length > 0 && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">
                      Примеры сильных достижений для опыта работы:
                    </span>
                    <ul className="space-y-2.5">
                      {tailorBullets.map((b, i) => (
                        <li key={i} className="text-sm sm:text-base text-slate-200 bg-slate-900/90 p-3 sm:p-4 rounded-xl border border-slate-800 leading-relaxed">
                          • {b}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {tailorKeywords.length > 0 && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <span className="text-xs font-bold text-indigo-400 uppercase tracking-wide block">
                      Ключевые навыки, которые стоит добавить в резюме на hh.kz:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {tailorKeywords.map((kw, i) => (
                        <span key={i} className="px-3 py-1.5 rounded-xl bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-xs sm:text-sm font-semibold">
                          + {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {tailorData.pivot_framing_tip && (
                  <div className="p-4 rounded-2xl bg-amber-950/20 border border-amber-800/40 text-sm sm:text-base text-amber-200 leading-relaxed">
                    💡 <b>Совет по подаче опыта:</b> {tailorData.pivot_framing_tip}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}

        {/* TAB 3: MULTI-FORMAT COVER LETTER & HR CHAT */}
        {activeTab === 'letter' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-400" />
                  Текст отклика и сообщение рекрутеру
                </h4>
                <p className="text-xs sm:text-sm text-slate-400">
                  Выберите формат: отклик на hh.kz, короткое сообщение в WhatsApp/Telegram или напоминание
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleGenerateLetter(letterFormat)}
                  disabled={loadingCoverLetter}
                  className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-bold text-slate-300 hover:text-white transition-colors"
                >
                  {currentLetter ? 'Написать заново' : 'Составить'}
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyText(currentLetter, setCopied)}
                  disabled={!currentLetter}
                  className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all shadow-md disabled:opacity-40"
                >
                  {copied ? <CheckCheck className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Скопировано!' : 'Копировать'}</span>
                </button>
              </div>
            </div>

            {/* Format selector pills */}
            <div className="grid grid-cols-3 gap-1.5 bg-slate-950 p-1.5 rounded-xl border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => handleSelectFormat('hh')}
                className={`py-2 px-2 rounded-lg font-bold transition-all ${
                  letterFormat === 'hh' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                📝 Отклик hh.kz
              </button>
              <button
                type="button"
                onClick={() => handleSelectFormat('whatsapp')}
                className={`py-2 px-2 rounded-lg font-bold transition-all ${
                  letterFormat === 'whatsapp' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                💬 WhatsApp / TG
              </button>
              <button
                type="button"
                onClick={() => handleSelectFormat('followup')}
                className={`py-2 px-2 rounded-lg font-bold transition-all ${
                  letterFormat === 'followup' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🔔 Напоминание
              </button>
            </div>

            {loadingCoverLetter ? (
              <div className="py-20 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center gap-3 text-slate-400">
                <div className="w-10 h-10 border-3 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
                <span className="text-sm font-semibold">Составляем убедительный текст отклика...</span>
              </div>
            ) : currentLetter ? (
              <textarea
                value={currentLetter}
                onChange={(e) => setLettersByFormat((prev) => ({ ...prev, [letterFormat]: e.target.value }))}
                rows={9}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-2xl p-4 sm:p-5 text-sm sm:text-base text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/50 resize-y font-sans shadow-inner"
              />
            ) : (
              <div className="py-14 rounded-2xl bg-slate-950 border border-dashed border-slate-800 flex flex-col items-center justify-center gap-3 text-slate-400 text-center px-4">
                <p className="text-sm sm:text-base">Нажмите кнопку ниже, чтобы составить персональный текст для выбранного формата</p>
                <button
                  type="button"
                  onClick={() => handleGenerateLetter(letterFormat)}
                  className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg"
                >
                  Создать в 1 клик
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: VOICE & TEXT INTERVIEW SIMULATOR */}
        {activeTab === 'interview' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <Mic className="w-5 h-5 text-amber-400" />
                  Подготовка к собеседованию
                </h4>
                <p className="text-xs sm:text-sm text-slate-400">
                  5 вероятных вопросов от работодателя + тренировка ответа текстом или голосом
                </p>
              </div>
              <button
                type="button"
                onClick={handleLoadInterviewPrep}
                disabled={loadingInterview}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-extrabold transition-all disabled:opacity-50 shadow-md"
              >
                {loadingInterview ? 'Подготовка...' : 'Обновить вопросы'}
              </button>
            </div>

            {loadingInterview ? (
              <div className="py-20 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center gap-3 text-slate-400">
                <div className="w-10 h-10 border-3 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
                <span className="text-sm font-semibold">Подбираем вероятные вопросы для собеседования...</span>
              </div>
            ) : interviewData?.questions?.length > 0 ? (
              <div className="space-y-4">
                {interviewData.questions.map((q, idx) => {
                  const isPracticing = practiceQuestionId === q.id;
                  const evalResult = evaluations[q.id];
                  const categoryLabel = q.category || q.type || 'Вопрос по опыту';
                  const strategyText = q.winning_strategy || q.hint;
                  return (
                    <div key={q.id || idx} className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-lg bg-amber-500/15 text-amber-300 text-xs font-bold">
                          Вопрос #{idx + 1} • {categoryLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            stopVoiceRecording();
                            setPracticeQuestionId(isPracticing ? null : q.id);
                            setPracticeAnswer('');
                          }}
                          className="text-xs sm:text-sm font-bold text-purple-400 hover:text-purple-300"
                        >
                          {isPracticing ? 'Скрыть тренажер' : '🎤 Потренировать свой ответ'}
                        </button>
                      </div>

                      <p className="text-base sm:text-lg font-bold text-white leading-snug">{q.question}</p>
                      {q.why_asked && (
                        <p className="text-xs sm:text-sm text-slate-400">
                          <b>Что проверяют:</b> {q.why_asked}
                        </p>
                      )}
                      {strategyText && (
                        <p className="text-xs sm:text-sm text-emerald-300/90 bg-emerald-950/20 border border-emerald-800/30 p-3 rounded-xl leading-relaxed">
                          <b>Как лучше ответить:</b> {strategyText}
                        </p>
                      )}

                      {q.sample_answer && (
                        <details className="text-xs sm:text-sm text-slate-300">
                          <summary className="cursor-pointer text-slate-400 hover:text-slate-200 font-bold py-1">
                            Показать пример удачного ответа
                          </summary>
                          <p className="mt-2 p-3.5 rounded-xl bg-slate-900 border border-slate-800 leading-relaxed italic text-slate-200">
                            «{q.sample_answer}»
                          </p>
                        </details>
                      )}

                      {isPracticing && (
                        <div className="pt-3 border-t border-slate-800 space-y-3">
                          <textarea
                            value={practiceAnswer}
                            onChange={(e) => setPracticeAnswer(e.target.value)}
                            placeholder="Напишите свой ответ или нажмите «Ответить голосом» и продиктуйте его..."
                            rows={4}
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3.5 text-sm sm:text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            {speechSupported && (
                              <button
                                type="button"
                                onClick={toggleVoiceRecording}
                                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
                                  isRecording
                                    ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                                }`}
                              >
                                {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-rose-400" />}
                                <span>{isRecording ? 'Остановить запись' : 'Ответить голосом'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleEvaluateAnswer(q)}
                              disabled={loadingEval || !practiceAnswer.trim()}
                              className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs sm:text-sm font-bold flex items-center gap-2 disabled:opacity-50"
                            >
                              {loadingEval ? (
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              ) : (
                                <Send className="w-4 h-4" />
                              )}
                              <span>Проверить мой ответ</span>
                            </button>
                          </div>

                          {evalResult && (
                            <div className="p-4 rounded-xl bg-purple-950/30 border border-purple-500/40 space-y-2.5 text-sm">
                              <span className="font-extrabold text-purple-300 block">
                                Оценка ответа: {evalResult.score}/10
                              </span>
                              <p className="text-slate-200 leading-relaxed">
                                {evalResult.verdict || evalResult.feedback}
                              </p>
                              {(evalResult.polished_answer || evalResult.star_rewrite) && (
                                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-emerald-300 leading-relaxed">
                                  <b>Улучшенный вариант ответа:</b> «{evalResult.polished_answer || evalResult.star_rewrite}»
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
          <div className="space-y-4 animate-in fade-in duration-200">
            {loadingDetail ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
                <div className="w-8 h-8 border-3 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
                <span className="text-sm">Загрузка полного описания с hh.kz...</span>
              </div>
            ) : (
              <>
                {fullDetail?.skills && fullDetail.skills.length > 0 && (
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Ключевые навыки работодателя:
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {fullDetail.skills.map((s, i) => (
                        <span key={i} className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-200 border border-slate-700 text-xs sm:text-sm font-medium">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="p-4 sm:p-6 rounded-2xl bg-slate-950 border border-slate-800 whitespace-pre-wrap text-sm sm:text-base text-slate-200 leading-relaxed font-sans shadow-inner">
                  {fullDetail?.description || vacancy.requirement || 'Полное описание доступно на сайте hh.kz'}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Sticky Bottom Footer (Safe-area aware for iPhone 11 home bar) */}
      <div className="px-4 pt-3.5 sm:p-5 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 flex items-center justify-between gap-3 shrink-0 safe-modal-bottom">
        <a
          href={vacancy.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 sm:flex-initial py-3.5 px-6 rounded-2xl bg-red-600 hover:bg-red-500 active:scale-95 text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition-all shadow-lg shadow-red-950/50"
        >
          <span>Откликнуться на hh.kz</span>
          <ExternalLink className="w-4 h-4" />
        </a>

        <button
          type="button"
          onClick={() => dialogRef.current ? dialogRef.current.close() : onClose()}
          className="py-3.5 px-6 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 text-sm sm:text-base font-bold transition-colors"
        >
          Закрыть
        </button>
      </div>
    </dialog>
  );
}
