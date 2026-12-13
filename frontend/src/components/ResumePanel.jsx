import React, { useState } from 'react';
import {
  Sparkles, Upload, User, Briefcase, Award,
  ChevronDown, ChevronUp, FileCheck, Wand2, Compass, Copy, CheckCheck, AlertCircle, CheckCircle2
} from 'lucide-react';

const PRESETS = [
  {
    name: 'Зав. склада / Логист',
    text: `Имя: Бауржан Омаров
Должность: Заведующий складом / Начальник склада
Опыт: 7 лет

Ключевые навыки:
- 1С:Предприятие 8.3, 1С:Управление торговлей, 1С:Склад
- Системы управления складом, адресное хранение
- Организация и проведение полных инвентаризаций без остановки склада
- Приемка, комплектация, отгрузка ТМЦ, списание, работа с накладными
- Руководство коллективом склада (кладовщики, комплектовщики, грузчики, водители погрузчиков) до 25 человек
- Контроль соблюдения норм охраны труда и пожарной безопасности

О себе:
Опытный руководитель складской логистики. На последнем месте сократил время комплектации заказов на 30% и снизил пересортицу до 0.1%. Ищу стабильную компанию в Казахстане.`,
  },
  {
    name: 'Менеджер по продажам',
    text: `Имя: Асель Ибраева
Должность: Менеджер по продажам / Специалист по работе с клиентами
Опыт: 4 года

Ключевые навыки:
- Корпоративные продажи, ведение переговоров с руководителями компаний
- Работа в Bitrix24 и amoCRM, ведение клиентской базы и отчетности
- Заключение договоров, сопровождение сделок и контроль оплат
- Выполнение плана продаж на 120-140% ежеквартально

О себе:
Активный специалист по работе с корпоративными клиентами. Умею выявлять потребности, выстраивать долгосрочные отношения и доводить сделки до результата.`,
  },
  {
    name: 'Бухгалтер',
    text: `Имя: Гульнара Серикова
Должность: Бухгалтер / Ведущий бухгалтер
Опыт: 6 лет

Ключевые навыки:
- 1С:Бухгалтерия 8.3 для Казахстана, Кабинет налогоплательщика, СОНО, ЭСФ
- Первичная документация, акты сверок, банк-клиент, расчет заработной платы, больничных, отпускных
- Сдача налоговой и статистической отчетности (формы 200, 300, 100)
- Учет импорта и экспорта со странами ЕАЭС

О себе:
Внимательный и ответственный специалист. Успешный опыт прохождения налоговых проверок и наведения порядка в документообороте.`,
  },
  {
    name: 'Управляющий / Руководитель',
    text: `Имя: Арман Сабитов
Должность: Операционный управляющий / Руководитель филиала
Опыт: 5 лет

Ключевые навыки:
- Управление операционной деятельностью филиала и командой до 40 сотрудников
- Планирование бюджета, контроль выполнения плановых показателей и рентабельности
- Оптимизация бизнес-процессов, работа с поставщиками и подрядчиками
- Подбор, обучение и мотивация персонала

О себе:
Ориентирован на системную работу и рост показателей компании. Ищу интересные задачи в Алматы, Астане или с возможностью релокации.`,
  }
];

export default function ResumePanel({
  resumeText,
  setResumeText,
  resumeProfile,
  resumeAudit,
  onAnalyzeResume,
  onAuditResume,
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
  const [isOpen, setIsOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('input'); // 'input' | 'profile'
  const [resumeActionTab, setResumeActionTab] = useState('smart'); // 'smart' | 'pivot' | 'standard' | 'audit'
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [showManualText, setShowManualText] = useState(false);
  const [copiedAbout, setCopiedAbout] = useState(false);

  const [customQuery, setCustomQuery] = useState('');
  const [pivotWishes, setPivotWishes] = useState('');

  const handleApplyPreset = (presetText) => {
    setResumeText(presetText);
    setUploadedFileName('');
    onAnalyzeResume(presetText);
    setActiveTab('profile');
  };

  const handleFile = async (file) => {
    if (!file) return;
    setUploadedFileName(file.name);
    try {
      if (onUploadFile) {
        await onUploadFile(file);
      } else {
        const reader = new FileReader();
        reader.onload = (event) => {
          const text = event.target?.result;
          if (typeof text === 'string') {
            setResumeText(text);
            onAnalyzeResume(text);
          }
        };
        reader.readAsText(file);
      }
      setActiveTab('profile');
    } catch (e) {
      console.error(e);
    }
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleTriggerCustomSmartSearch = (e) => {
    e?.preventDefault();
    if (!customQuery.trim() || !onSmartSearch) return;
    onSmartSearch(customQuery);
  };

  const handleTriggerPivotAdvice = (e) => {
    e?.preventDefault();
    if (!onGetPivotAdvice) return;
    const role = resumeProfile?.target_role || 'Специалист';
    onGetPivotAdvice(role, pivotWishes);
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
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl transition-all">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-slate-100 text-sm sm:text-base flex items-center gap-2">
              Профиль и Резюме
              {resumeProfile && (
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                  Готово
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-400 truncate max-w-[210px]">
              {uploadedFileName ? `📄 ${uploadedFileName}` : (resumeProfile ? resumeProfile.target_role || 'Кандидат' : 'Загрузите файл резюме')}
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
        >
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {isOpen && (
        <div className="mt-4 space-y-4">
          {/* Main Tabs: Upload vs Profile */}
          <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800/80 text-xs">
            <button
              onClick={() => setActiveTab('input')}
              className={`flex-1 py-2 rounded-lg font-semibold transition-all ${
                activeTab === 'input'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Загрузка резюме
            </button>
            <button
              onClick={() => setActiveTab('profile')}
              disabled={!resumeProfile}
              className={`flex-1 py-2 rounded-lg font-semibold transition-all disabled:opacity-40 disabled:pointer-events-none ${
                activeTab === 'profile'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Мой профиль {resumeProfile && '✓'}
            </button>
          </div>

          {/* TAB 1: Input & PDF Upload */}
          {activeTab === 'input' && (
            <div className="space-y-3.5">
              <label
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                className={`relative flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-2xl cursor-pointer transition-all duration-200 ${
                  isDragging
                    ? 'border-purple-400 bg-purple-950/30 scale-[1.01]'
                    : 'border-slate-700/80 hover:border-purple-500/60 bg-slate-950/70 hover:bg-slate-950'
                }`}
              >
                <input
                  type="file"
                  accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg"
                  onChange={handleFileInputChange}
                  className="hidden"
                />

                {loadingResume ? (
                  <div className="flex flex-col items-center justify-center gap-2 py-2 text-center">
                    <div className="w-8 h-8 border-3 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
                    <span className="text-xs sm:text-sm font-semibold text-purple-300">
                      Читаем резюме и определяем вашу специальность...
                    </span>
                    <span className="text-[11px] text-slate-400">Подходит для любых профессий: склад, продажи, финансы, управление</span>
                  </div>
                ) : uploadedFileName ? (
                  <div className="flex flex-col items-center justify-center gap-1.5 text-center">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
                      <FileCheck className="w-5 h-5" />
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-emerald-300 truncate max-w-[220px]">
                      {uploadedFileName}
                    </span>
                    <span className="text-[11px] text-slate-400">Файл загружен. Нажмите для замены</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600/20 to-indigo-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400 shadow-inner">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-xs sm:text-sm font-bold text-white block">
                        Загрузите резюме в <span className="text-red-400 font-extrabold">PDF</span>, Word или фото
                      </span>
                      <span className="text-xs text-slate-400 block mt-0.5">
                        Склад, логистика, продажи, бухгалтерия, управление — подходит для любой сферы
                      </span>
                    </div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] bg-slate-800 text-slate-400 border border-slate-700">
                      Файлы PDF, DOCX, TXT и снимки резюме
                    </span>
                  </div>
                )}
              </label>

              <div>
                <button
                  type="button"
                  onClick={() => setShowManualText(!showManualText)}
                  className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1 font-medium transition-colors"
                >
                  <span>{showManualText ? '▼ Скрыть поле ввода текста' : '► Вставить текст резюме вручную'}</span>
                </button>

                {showManualText && (
                  <div className="mt-2 space-y-2 animate-in fade-in duration-150">
                    <textarea
                      value={resumeText}
                      onChange={(e) => setResumeText(e.target.value)}
                      placeholder="Скопируйте и вставьте сюда текст вашего резюме (опыт работы, навыки, должность)..."
                      rows={5}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl p-3 text-xs sm:text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 leading-relaxed resize-none font-sans"
                    />

                    <button
                      onClick={() => onAnalyzeResume(resumeText)}
                      disabled={loadingResume || !resumeText.trim()}
                      className="w-full py-2.5 px-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Распознать текст резюме</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Quick Preset Buttons */}
              <div className="pt-1 border-t border-slate-800">
                <span className="text-xs font-medium text-slate-400 block mb-1.5">
                  Или проверьте работу на готовом примере:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((p, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleApplyPreset(p.text)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800/70 hover:bg-purple-900/30 hover:border-purple-500/50 border border-slate-700/60 text-xs text-slate-300 hover:text-purple-300 transition-all text-left"
                    >
                      ⚡ {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Profile View with 4 Integrated Actions */}
          {activeTab === 'profile' && resumeProfile && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Profile Card Header */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-purple-500/30 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-100 text-sm sm:text-base">
                    {resumeProfile.candidate_name || 'Соискатель'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    {resumeProfile.level || 'Специалист'}
                  </span>
                </div>

                <div className="text-xs sm:text-sm text-slate-300 font-medium">
                  🎯 {resumeProfile.target_role || 'Специалист'}
                  {resumeProfile.years_of_experience && (
                    <span className="text-slate-400 font-normal"> • Опыт: {resumeProfile.years_of_experience}</span>
                  )}
                  {resumeProfile.detected_city && (
                    <span className="ml-2 inline-flex items-center text-red-400 font-normal">
                      📍 {resumeProfile.detected_city}
                    </span>
                  )}
                </div>

                {resumeProfile.summary && (
                  <p className="text-xs text-slate-400 leading-relaxed border-t border-slate-800/80 pt-2">
                    {resumeProfile.summary}
                  </p>
                )}
              </div>

              {/* ACTION MODE SELECTOR (2x2 Grid for Touch & Readability) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    Что сделать с вашим резюме:
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 bg-slate-950 p-1.5 rounded-xl border border-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setResumeActionTab('smart')}
                    className={`py-2 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      resumeActionTab === 'smart'
                        ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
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
                        ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 shadow-md font-bold'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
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
                        ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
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
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>Улучшить резюме</span>
                  </button>
                </div>
              </div>

              {/* SUB-ACTION 1: SMART SEARCH WITH CUSTOM REQUEST BASED ON RESUME */}
              {resumeActionTab === 'smart' && (
                <div className="p-3.5 rounded-xl bg-gradient-to-br from-indigo-950/40 to-purple-950/30 border border-indigo-500/30 space-y-3 animate-in fade-in duration-150">
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                      <Wand2 className="w-4 h-4 text-indigo-400" />
                      Умный поиск: Ваши пожелания + Опыт из резюме
                    </span>
                    <p className="text-xs text-slate-400 leading-snug">
                      Напишите, какие условия вам важны (график, зарплата, сфера, задачи). Система объединит ваш запрос со специальностью из резюме.
                    </p>
                  </div>

                  <form onSubmit={handleTriggerCustomSmartSearch} className="space-y-2.5">
                    <textarea
                      value={customQuery}
                      onChange={(e) => setCustomQuery(e.target.value)}
                      placeholder="Например: Ищу работу по своей специальности от 500 000 тенге, график 5/2, надежная компания..."
                      className="auto-fit-textarea bg-slate-950 border border-indigo-500/40 rounded-xl p-3 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 leading-relaxed font-sans"
                    />

                    <div className="flex flex-wrap gap-1.5">
                      {[
                        'Зарплата от 500 000 ₸, график 5/2',
                        'Руководящая должность в крупной компании',
                        'Удаленная работа или гибкий график',
                        'Без холодных звонков и переработок',
                      ].map((chip, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setCustomQuery(chip)}
                          className="px-2 py-1 rounded-md bg-indigo-950/60 hover:bg-indigo-900/60 border border-indigo-800/50 text-[11px] text-indigo-200 transition-colors"
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>

                    <button
                      type="submit"
                      disabled={loadingSmartSearch || !customQuery.trim()}
                      className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-indigo-900/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                    >
                      {loadingSmartSearch ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Подбираем вакансии по резюме и запросу...</span>
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-4 h-4" />
                          <span>Найти вакансии (Запрос + Резюме)</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* SUB-ACTION 2: CAREER PIVOT BASED ON RESUME */}
              {resumeActionTab === 'pivot' && (
                <div className="p-3.5 rounded-xl bg-gradient-to-br from-amber-950/40 to-orange-950/30 border border-amber-500/30 space-y-3 animate-in fade-in duration-150">
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Compass className="w-4 h-4 text-amber-400" />
                      Смена сферы на основе опыта из резюме
                    </span>
                    <p className="text-xs text-slate-400 leading-snug">
                      Система оценит сильные навыки из вашего резюме ({resumeProfile.target_role}) и предложит смежные направления с хорошим доходом.
                    </p>
                  </div>

                  <form onSubmit={handleTriggerPivotAdvice} className="space-y-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Куда бы вам хотелось перейти (пожелания):
                      </label>
                      <input
                        type="text"
                        value={pivotWishes}
                        onChange={(e) => setPivotWishes(e.target.value)}
                        placeholder="Например: В снабжение и закупки, в управление проектами, или оставьте пустым"
                        className="w-full bg-slate-950 border border-amber-500/40 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {[
                        'В управление и руководство отделом',
                        'В закупки, снабжение и логистику',
                        'В аналитику и работу с отчетами',
                        'В работу с корпоративными клиентами',
                      ].map((dir, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setPivotWishes(dir)}
                          className="px-2 py-1 rounded-md bg-amber-950/60 hover:bg-amber-900/60 border border-amber-800/50 text-[11px] text-amber-200 transition-colors"
                        >
                          ➔ {dir}
                        </button>
                      ))}
                    </div>

                    <button
                      type="submit"
                      disabled={loadingPivotAdvice}
                      className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs sm:text-sm shadow-md shadow-amber-900/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                    >
                      {loadingPivotAdvice ? (
                        <>
                          <div className="w-4 h-4 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
                          <span>Подбираем новые направления по резюме...</span>
                        </>
                      ) : (
                        <>
                          <Compass className="w-4 h-4" />
                          <span>Подобрать новые профессии по резюме</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* SUB-ACTION 3: STANDARD AUTO-SEARCH BY CURRENT ROLE */}
              {resumeActionTab === 'standard' && (
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3 animate-in fade-in duration-150">
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                      <Briefcase className="w-4 h-4 text-red-400" />
                      Поиск вакансий по вашей специальности
                    </span>
                    <p className="text-xs text-slate-400">
                      Подбирает актуальные вакансии на hh.kz по специальности: <strong className="text-red-400">{resumeProfile.primary_search_query || resumeProfile.target_role}</strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onAutoSearch}
                    disabled={loadingResume || loadingScore}
                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 active:scale-95 text-white font-bold text-xs sm:text-sm shadow-md shadow-red-900/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Найти и оценить вакансии под резюме</span>
                  </button>

                  {resumeProfile.recommended_search_queries && resumeProfile.recommended_search_queries.length > 0 && (
                    <div className="pt-2 border-t border-slate-850">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                        Подходящие запросы на hh.kz:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {resumeProfile.recommended_search_queries.map((q, i) => (
                          <button
                            key={i}
                            onClick={() => onSelectQuery(q)}
                            className="px-2.5 py-1 rounded-lg bg-red-950/40 hover:bg-red-900/50 text-red-300 border border-red-800/40 text-xs transition-colors"
                          >
                            🔍 {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SUB-ACTION 4: RESUME DOCTOR / AUDIT & UPGRADE */}
              {resumeActionTab === 'audit' && (
                <div className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-950/35 to-teal-950/25 border border-emerald-500/30 space-y-3 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-emerald-400" />
                      Аудит и прокачка резюме
                    </span>
                    <button
                      type="button"
                      onClick={onAuditResume}
                      disabled={loadingAudit}
                      className="text-[11px] font-bold text-emerald-300 hover:text-white underline"
                    >
                      {loadingAudit ? 'Проверяем...' : 'Обновить'}
                    </button>
                  </div>

                  {loadingAudit ? (
                    <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-400">
                      <div className="w-7 h-7 border-3 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
                      <span className="text-xs font-medium">Проверяем резюме на ошибки и готовим улучшения...</span>
                    </div>
                  ) : resumeAudit ? (
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                        <span className="text-2xl font-black text-emerald-400 shrink-0">
                          {resumeAudit.resume_score || 75}%
                        </span>
                        <p className="text-slate-300 leading-snug">{resumeAudit.verdict}</p>
                      </div>

                      {resumeAudit.mistakes?.length > 0 && (
                        <div className="space-y-1.5">
                          <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" /> Что мешает получать больше приглашений:
                          </span>
                          <ul className="space-y-1 text-slate-300">
                            {resumeAudit.mistakes.map((m, i) => (
                              <li key={i} className="bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-800/80">
                                • {m}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {resumeAudit.improved_about && (
                        <div className="space-y-1.5 p-2.5 rounded-xl bg-slate-950 border border-emerald-500/30">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Улучшенный текст «О себе»:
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
                        <div className="space-y-1.5">
                          <span className="text-[11px] font-bold text-slate-300">
                            Как лучше описать достижения в опыте:
                          </span>
                          <ul className="space-y-1 text-slate-300">
                            {resumeAudit.improved_achievements.map((a, i) => (
                              <li key={i} className="bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-800">
                                ✓ {a}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {resumeAudit.missing_keywords?.length > 0 && (
                        <div className="space-y-1">
                          <span className="text-[11px] font-bold text-indigo-300">
                            Ключевые навыки, которые стоит дописать на hh.kz:
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {resumeAudit.missing_keywords.map((kw, i) => (
                              <span key={i} className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-[11px]">
                                + {kw}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onAuditResume}
                      className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md"
                    >
                      Проверить и улучшить резюме
                    </button>
                  )}
                </div>
              )}

              {/* Skills Tags */}
              {resumeProfile.skills && resumeProfile.skills.length > 0 && (
                <div>
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                    Ваши ключевые навыки ({resumeProfile.skills.length}):
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                    {resumeProfile.skills.map((skill, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-200 border border-slate-700/60 text-xs"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Batch Score Trigger if vacancies already loaded */}
              {vacanciesCount > 0 && (
                <div className="pt-2 border-t border-slate-800">
                  <button
                    onClick={onBatchScore}
                    disabled={loadingScore}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-95 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-emerald-900/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {loadingScore ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>
                      Оценить {vacanciesCount} найденных вакансий под мое резюме
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
