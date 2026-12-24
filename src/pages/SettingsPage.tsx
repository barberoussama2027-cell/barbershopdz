import React, { useState, useEffect } from 'react';
import { Storefront, Plus, PencilSimple, Trash, X, CheckCircle, Scissors } from '@phosphor-icons/react';
import { useSalonData } from '../context/SalonDataContext';
import { useLanguage } from '../context/LanguageContext';
import type { Service } from '../types';

export const SettingsPage: React.FC = () => {
  const { salonSettings, services, updateSalonName, saveService, deleteService } = useSalonData();
  const { language, t, formatDZD } = useLanguage();

  const [salonName, setSalonName] = useState(salonSettings.salon_name);
  const [toast, setToast] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [nameFr, setNameFr] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [price, setPrice] = useState('500');
  const [duration, setDuration] = useState('30');
  const [category, setCategory] = useState('coupe');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    setSalonName(salonSettings.salon_name);
  }, [salonSettings.salon_name]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleSaveSalon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!salonName.trim()) return;
    const res = await updateSalonName(salonName);
    if (!res.error) showToast(t('settings.salonNameSaved'));
  };

  const openCreate = () => {
    setEditing(null);
    setNameFr('');
    setNameAr('');
    setPrice('500');
    setDuration('30');
    setCategory('coupe');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (s: Service) => {
    setEditing(s);
    setNameFr(s.name_fr);
    setNameAr(s.name_ar);
    setPrice(String(s.price));
    setDuration(String(s.duration_min));
    setCategory(s.category);
    setIsActive(s.is_active);
    setModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await saveService({
      id: editing?.id,
      name_fr: nameFr,
      name_ar: nameAr,
      price: Number(price),
      duration_min: Number(duration),
      category,
      is_active: isActive,
    });
    if (!res.error) {
      setModalOpen(false);
      showToast(t('settings.serviceSaved'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
          {t('settings.title')}
        </h2>
        <p className="text-sm text-ink-3 mt-1">{t('settings.subtitle')}</p>
      </div>

      {toast && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-success-soft border border-success-line text-success text-sm">
          <CheckCircle weight="fill" className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* Salon Identity */}
      <form
        onSubmit={(e) => void handleSaveSalon(e)}
        className="rounded-2xl bg-surface-2 border border-line p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5 text-ink font-semibold">
          <Storefront weight="regular" className="w-5 h-5 text-brass" />
          <h3>{t('settings.salonInfo')}</h3>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            required
            value={salonName}
            onChange={(e) => setSalonName(e.target.value)}
            placeholder={t('settings.salonName')}
            className="flex-1 bg-surface border border-line focus:border-brass rounded-xl px-4 py-2.5 text-sm text-ink outline-none"
          />
          <button
            type="submit"
            className="lux-btn px-6 py-2.5 bg-brass hover:bg-brass-hover text-brass-ink font-bold text-sm cursor-pointer"
          >
            {t('app.save')}
          </button>
        </div>
      </form>

      {/* Services Catalog */}
      <div className="rounded-2xl bg-surface-2 border border-line p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5 text-ink font-semibold">
            <Scissors weight="regular" className="w-5 h-5 text-brass" />
            <h3>{t('settings.servicesTitle')}</h3>
          </div>
          <button
            onClick={openCreate}
            className="lux-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brass hover:bg-brass-hover text-brass-ink font-bold text-xs sm:text-sm transition cursor-pointer self-start"
          >
            <Plus weight="bold" className="w-4 h-4" />
            <span>{t('settings.addService')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {services.map((s) => (
            <div
              key={s.id}
              className={`flex items-center justify-between p-4 rounded-xl bg-surface border ${
                s.is_active ? 'border-line' : 'border-danger-line opacity-65'
              }`}
            >
              <div className="min-w-0">
                <p className="font-semibold text-ink truncate">
                  {language === 'ar' ? s.name_ar : s.name_fr}
                </p>
                <p className="text-xs text-ink-3 mt-0.5">
                  {language === 'ar' ? s.name_fr : s.name_ar} • {s.duration_min} min
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0 ms-3">
                <span className="font-bold text-brass text-sm">{formatDZD(s.price)}</span>
                <button
                  onClick={() => openEdit(s)}
                  className="lux-btn-secondary p-2 cursor-pointer"
                >
                  <PencilSimple weight="regular" className="w-4 h-4" />
                </button>
                <button
                  onClick={() => void deleteService(s.id)}
                  className="lux-btn-danger p-2 cursor-pointer"
                >
                  <Trash weight="regular" className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {modalOpen && (
        <div className="lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="lux-modal-panel w-full max-w-md max-h-[90vh] overflow-y-auto rounded-modal bg-surface-2 border border-line p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg text-ink">
                {editing ? t('settings.editService') : t('settings.addService')}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-ink-3 hover:text-ink hover:bg-surface cursor-pointer"
              >
                <X weight="bold" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveService(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-2 mb-1">
                  {t('settings.serviceNameFr')}
                </label>
                <input
                  type="text"
                  required
                  value={nameFr}
                  onChange={(e) => setNameFr(e.target.value)}
                  className="w-full bg-surface border border-line focus:border-brass rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-2 mb-1">
                  {t('settings.serviceNameAr')}
                </label>
                <input
                  type="text"
                  required
                  dir="rtl"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  className="w-full bg-surface border border-line focus:border-brass rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-2 mb-1">
                    {t('settings.price')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full bg-surface border border-line focus:border-brass rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-2 mb-1">
                    {t('settings.duration')}
                  </label>
                  <input
                    type="number"
                    min={5}
                    required
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full bg-surface border border-line focus:border-brass rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-ink-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded accent-brass w-4 h-4"
                />
                <span>{t('app.active')}</span>
              </label>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="lux-btn-secondary flex-1 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  {t('app.cancel')}
                </button>
                <button
                  type="submit"
                  className="lux-btn flex-1 py-2.5 bg-brass hover:bg-brass-hover text-brass-ink text-sm font-bold cursor-pointer"
                >
                  {t('app.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
