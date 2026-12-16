import React, { useEffect, useState } from 'react';
import {
  Sparkles, Upload, User, Briefcase, Award,
  FileCheck, Wand2, Compass, Copy, CheckCheck, AlertCircle, CheckCircle2, RotateCcw
} from 'lucide-react';

const PRESETS = [
  {
    name: 'Зав. склада',
    text: `Имя: Бауржан Омаров
Должность: Заведующий складом / Начальник склада
Опыт: 7 лет
Навыки: 1С:Склад 8.3, WMS, адресное хранение, инвентаризация, приемка и отгрузка ТМЦ, руководство персоналом склада (25 человек).
О себе: Опытный руководитель складской логистики. Сократил время комплектации заказов на 30% и снизил пересортицу до 0.1%.`,
  },
  {
    name: 'Менеджер продаж',
    text: `Имя: Асель Ибраева
Должность: Менеджер по продажам / Работа с корпоративными клиентами
Опыт: 4 года
Навыки: B2B переговоры, Bitrix24, amoCRM, заключение договоров, контроль оплат, выполнение плана продаж на 120-140%.`,
  },
  {
    name: 'Бухгалтер',
    text: `Имя: Гульнара Серикова
Должность: Бухгалтер / Ведущий бухгалтер
Опыт: 6 лет
Навыки: 1С:Бухгалтерия 8.3 (Казахстан), СОНО, ЭСФ, первичная документация, зарплата, налоговые формы 100, 200, 300, ВЭД ЕАЭС.`,
  },
];

export default function ResumePanel({
  resumeText,
  setResumeText,
  resumeProfile,
  resumeAudit,
  onAnalyzeResume,
  onAuditResume,
  onClearResume,
  onUploadFile,
  onAutoSearch,
  onBatchScore,
  onSelectQuery,
  onSmartSearch,
  onGetPivotAdvice,
  loadingResume,
  loadingAudit,
  loadingScore,
  loadingSmartSearch,
  loadingPivotAdvice,
  vacanciesCount,
}) {
  const [activeTab, setActiveTab] = useState(resumeProfile ? 'profile' : 'input');
  const [resumeActionTab, setResumeActionTab] = useState('smart'); // 'smart' | 'pivot' | 'standard' | 'audit'
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [showManualText, setShowManualText] = useState(false);
  const [copiedAbout, setCopiedAbout] = useState(false);

  const [customQuery, setCustomQuery] = useState('');
  const [pivotWishes, setPivotWishes] = useState('');

  useEffect(() => {
    if (resumeProfile) setActiveTab('profile');
  }, [resumeProfile]);

  const handleApplyPreset = (presetText) => {
    setResumeText(presetText);
    setUploadedFileName('');
    onAnalyzeResume(presetText);
  };

  const handleFile = async (file) => {
    if (!file) return;
    setUploadedFileName(file.name);
    try {
      if (onUploadFile) {
        await onUploadFile(file);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleTriggerCustomSmartSearch = (e) => {
    e?.preventDefault();
    if (!customQuery.trim() || !onSmartSearch) return;
    onSmartSearch(customQuery);
  };

  const handleTriggerPivotAdvice = (e) => {
    e?.preventDefault();
    if (!onGetPivotAdvice) return;
    onGetPivotAdvice(resumeProfile?.target_role || 'Специалист', pivotWishes);
  };

  const handleSelectAuditTab = () => {
    setResumeActionTab('audit');
    if (!resumeAudit && !loadingAudit && onAuditResume) {
      onAuditResume();
    }
  };

  const handleCopy = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedAbout(true);
    setTimeout(() => setCopiedAbout(false), 2000);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg space-y-3.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-400 shrink-0">
            <User className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-slate-100 text-sm sm:text-base truncate">
              {resumeProfile ? resumeProfile.target_role || 'Мой профиль' : 'Поиск по резюме'}
            </h2>
            <p className="text-xs text-slate-400 truncate">
              {uploadedFileName || (resumeProfile ? `${resumeProfile.candidate_name || 'Соискатель'} • ${resumeProfile.level || 'Специалист'}` : 'Загрузите PDF, Word или фото')}
            </p>
          </div>
        </div>

        {resumeProfile && (
          <button
            type="button"
            onClick={() => {
              setActiveTab('input');
              if (onClearResume) onClearResume();
              setUploadedFileName('');
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 flex items-center gap-1 shrink-0"
            title="Загрузить другое резюме"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Заменить</span>
          </button>
        )}
      </div>

      {/* TAB 1: Upload */}
      {activeTab === 'input' && (
        <div className="space-y-3">
          <label
            onDrop={handleDrop}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
            className={`flex flex-col items-center justify-center p-5 border-2 border-dashed rounded-2xl cursor-pointer transition-all ${
              isDragging
                ? 'border-purple-400 bg-purple-950/30'
                : 'border-slate-700/80 hover:border-purple-500/60 bg-slate-950/70'
            }`}
          >
            <input
              type="file"
              accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg"
              onChange={handleFileInputChange}
              className="hidden"
            />

            {loadingResume ? (
              <div className="flex flex-col items-center gap-2 py-2 text-center">
                <div className="w-8 h-8 border-3 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
                <span className="text-xs sm:text-sm font-semibold text-purple-300">
                  Читаем резюме и подбираем вакансии...
                </span>
              </div>
            ) : uploadedFileName ? (
              <div className="flex flex-col items-center gap-1.5 text-center">
                <FileCheck className="w-7 h-7 text-emerald-400" />
                <span className="text-xs font-bold text-emerald-300 truncate max-w-[220px]">{uploadedFileName}</span>
                <span className="text-[11px] text-slate-400">Нажмите, чтобы выбрать другой файл</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-center">
                <Upload className="w-7 h-7 text-purple-400" />
                <span className="text-sm font-bold text-white">
                  Загрузить <span className="text-red-400">PDF</span>, DOCX или фото
                </span>
                <span className="text-xs text-slate-400">Для любых профессий и сфер</span>
              </div>
            )}
          </label>

          <div>
            <button
              type="button"
              onClick={() => setShowManualText(!showManualText)}
              className="text-xs text-purple-400 hover:text-purple-300 font-medium"
            >
              {showManualText ? '▼ Скрыть текстовое поле' : '► Вставить текст резюме вручную'}
            </button>

            {showManualText && (
              <div className="mt-2 space-y-2">
                <textarea
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Вставьте текст вашего резюме (должность, опыт, навыки)..."
                  rows={5}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl p-3 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500/40 resize-none font-sans"
                />
                <button
                  type="button"
                  onClick={() => onAnalyzeResume(resumeText)}
                  disabled={loadingResume || !resumeText.trim()}
                  className="w-full py-2.5 px-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Распознать резюме</span>
                </button>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-800">
            <span className="text-[11px] text-slate-500 block mb-1.5">Примеры резюме:</span>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleApplyPreset(p.text)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800/70 hover:bg-purple-900/30 border border-slate-700/60 text-xs text-slate-300 hover:text-purple-200 transition-all"
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Profile & Actions */}
      {activeTab === 'profile' && resumeProfile && (
        <div className="space-y-3.5 animate-in fade-in duration-200">
          {resumeProfile.summary && (
            <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-3 rounded-xl border border-slate-800">
              {resumeProfile.summary}
            </p>
          )}

          {/* 2x2 Action Switcher */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-950 p-1.5 rounded-xl border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setResumeActionTab('smart')}
              className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                resumeActionTab === 'smart'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5 shrink-0" />
              <span>Свой запрос</span>
            </button>

            <button
              type="button"
              onClick={() => setResumeActionTab('pivot')}
              className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                resumeActionTab === 'pivot'
                  ? 'bg-amber-500 text-slate-950 font-bold shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span>Смена сферы</span>
            </button>

            <button
              type="button"
              onClick={() => setResumeActionTab('standard')}
              className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                resumeActionTab === 'standard'
                  ? 'bg-red-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5 shrink-0" />
              <span>По профессии</span>
            </button>

            <button
              type="button"
              onClick={handleSelectAuditTab}
              className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                resumeActionTab === 'audit'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>Улучшить резюме</span>
            </button>
          </div>

          {resumeActionTab === 'smart' && (
            <form onSubmit={handleTriggerCustomSmartSearch} className="space-y-2.5 p-3 rounded-xl bg-slate-950 border border-indigo-500/30">
              <textarea
                value={customQuery}
                onChange={(e) => setCustomQuery(e.target.value)}
                placeholder="Уточните условия: зарплата, график, город..."
                className="auto-fit-textarea bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 font-sans"
              />
              <button
                type="submit"
                disabled={loadingSmartSearch || !customQuery.trim()}
                className="w-full py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loadingSmartSearch ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Wand2 className="w-4 h-4" />
                )}
                <span>Найти (Запрос + Резюме)</span>
              </button>
            </form>
          )}

          {resumeActionTab === 'pivot' && (
            <form onSubmit={handleTriggerPivotAdvice} className="space-y-2.5 p-3 rounded-xl bg-slate-950 border border-amber-500/30">
              <input
                type="text"
                value={pivotWishes}
                onChange={(e) => setPivotWishes(e.target.value)}
                placeholder="Куда хотите перейти (или оставьте пустым)"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                disabled={loadingPivotAdvice}
                className="w-full py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loadingPivotAdvice ? (
                  <div className="w-4 h-4 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
                ) : (
                  <Compass className="w-4 h-4" />
                )}
                <span>Подобрать новые профессии</span>
              </button>
            </form>
          )}

          {resumeActionTab === 'standard' && (
            <div className="space-y-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={onAutoSearch}
                disabled={loadingResume || loadingScore}
                className="w-full py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>Найти по «{resumeProfile.primary_search_query || resumeProfile.target_role}»</span>
              </button>

              {resumeProfile.recommended_search_queries?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {resumeProfile.recommended_search_queries.map((q, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => onSelectQuery(q)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-red-950/50 text-slate-300 hover:text-red-300 border border-slate-800 text-xs transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {resumeActionTab === 'audit' && (
            <div className="p-3 rounded-xl bg-slate-950 border border-emerald-500/30 space-y-3">
              {loadingAudit ? (
                <div className="py-6 flex flex-col items-center gap-2 text-slate-400">
                  <div className="w-7 h-7 border-3 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
                  <span className="text-xs">Проверяем резюме...</span>
                </div>
              ) : resumeAudit ? (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-2xl font-black text-emerald-400 shrink-0">
                      {resumeAudit.resume_score || 75}%
                    </span>
                    <p className="text-slate-300 leading-snug">{resumeAudit.verdict}</p>
                  </div>

                  {resumeAudit.mistakes?.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> Что исправить:
                      </span>
                      {resumeAudit.mistakes.map((m, i) => (
                        <p key={i} className="text-slate-300 bg-slate-900/70 px-2.5 py-1.5 rounded-lg">• {m}</p>
                      ))}
                    </div>
                  )}

                  {resumeAudit.improved_about && (
                    <div className="space-y-1.5 p-2.5 rounded-xl bg-slate-900 border border-emerald-500/30">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Улучшенное «О себе»:
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(resumeAudit.improved_about)}
                          className="text-[11px] font-bold text-emerald-300 hover:text-white flex items-center gap-1"
                        >
                          {copiedAbout ? <CheckCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedAbout ? 'Скопировано' : 'Копировать'}</span>
                        </button>
                      </div>
                      <p className="text-slate-200 leading-relaxed">{resumeAudit.improved_about}</p>
                    </div>
                  )}

                  {resumeAudit.improved_achievements?.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-slate-300">Сильные формулировки достижений:</span>
                      {resumeAudit.improved_achievements.map((a, i) => (
                        <p key={i} className="text-slate-300 bg-slate-900/70 px-2.5 py-1.5 rounded-lg">✓ {a}</p>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onAuditResume}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                >
                  Проверить и улучшить резюме
                </button>
              )}
            </div>
          )}

          {vacanciesCount > 0 && (
            <button
              type="button"
              onClick={onBatchScore}
              disabled={loadingScore}
              className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
            >
              {loadingScore ? (
                <div className="w-3.5 h-3.5 border-2 border-emerald-300/30 border-t-emerald-300 rounded-full animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>Оценить найденные вакансии ({vacanciesCount})</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
