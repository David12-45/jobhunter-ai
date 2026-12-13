import React, { useEffect, useRef, useState } from 'react';
import { X, Key, ExternalLink, Save, CheckCircle2, ShieldCheck, HelpCircle } from 'lucide-react';
import { getStoredGeminiKey, saveStoredGeminiKey, apiFetch } from '../apiClient.js';

export default function SettingsModal({ isOpen, onClose, config, onConfigSaved }) {
  const dialogRef = useRef(null);
  const [geminiKey, setGeminiKey] = useState(() => getStoredGeminiKey());
  const [hhToken, setHhToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Native <dialog> lifecycle
  useEffect(() => {
    if (isOpen) {
      setGeminiKey(getStoredGeminiKey());
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }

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
        onClose();
      }
    };

    const handleCancel = (e) => {
      e.preventDefault();
      onClose();
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    dialog.addEventListener('cancel', handleCancel);

    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
      dialog.removeEventListener('cancel', handleCancel);
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [isOpen, onClose]);

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    try {
      saveStoredGeminiKey(geminiKey);
      const res = await apiFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gemini_api_key: geminiKey || undefined,
          hh_access_token: hhToken || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Не удалось сохранить');
      setSavedSuccess(true);
      onConfigSaved();
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 1000);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      className="bg-slate-900 text-slate-100 rounded-3xl border border-slate-700 shadow-2xl p-0 max-w-lg w-full mx-auto my-auto backdrop:bg-slate-950/75 backdrop:backdrop-blur-md outline-none overflow-hidden"
    >
      <div className="p-6 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400">
            <Key className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base text-white">Настройки API ключей</h3>
            <p className="text-xs text-slate-400">Интеграция с Google Gemini и hh.kz</p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSave} className="p-6 space-y-5">
        
        {/* Gemini API Key */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <span>Google Gemini API Key</span>
              {config.has_gemini_key && (
                <span className="text-[10px] text-emerald-400 font-normal bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  Активен ({config.masked_gemini_key})
                </span>
              )}
            </label>

            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-purple-400 hover:text-purple-300 flex items-center gap-1 underline underline-offset-2"
            >
              Получить бесплатный ключ
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder={config.has_gemini_key ? "Оставьте пустым, чтобы не менять" : "Вставьте ключ AIzaSy..."}
            className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 font-mono"
          />

          <p className="text-[11px] text-slate-400 leading-normal">
            Используется для умного скоринга резюме, сравнения стека и генерации сопроводительных писем.
          </p>
        </div>

        {/* HeadHunter API Token (Optional) */}
        <div className="space-y-1.5 pt-2 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <span>HH API Access Token</span>
              <span className="text-[10px] text-slate-400 font-normal">(Опционально)</span>
              {config.has_hh_token && (
                <span className="text-[10px] text-emerald-400 font-normal bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  Активен
                </span>
              )}
            </label>

            <a
              href="https://dev.hh.ru/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-red-400 hover:text-red-300 flex items-center gap-1 underline underline-offset-2"
            >
              dev.hh.ru
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <input
            type="password"
            value={hhToken}
            onChange={(e) => setHhToken(e.target.value)}
            placeholder={config.has_hh_token ? "Оставьте пустым, чтобы не менять" : "Токен dev.hh.ru (Bearer token)"}
            className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500 font-mono"
          />

          <p className="text-[11px] text-slate-400 leading-normal">
            Если токен не указан, поиск работает в автоматическом режиме через прямой парсинг hh.kz.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/60 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        {savedSuccess && (
          <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            Ключи успешно сохранены в локальный .env!
          </div>
        )}

        <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition-colors"
          >
            Отмена
          </button>

          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 active:scale-95 text-white text-xs font-semibold shadow-md shadow-red-900/30 flex items-center gap-2 transition-all disabled:opacity-50"
          >
            {loading ? (
              <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>Сохранить настройки</span>
          </button>
        </div>

      </form>
    </dialog>
  );
}
