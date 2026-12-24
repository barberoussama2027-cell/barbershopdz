import React, { useCallback, useState, useEffect } from 'react';
import { Storefront, Plus, PencilSimple, Trash, X, Scissors } from '@phosphor-icons/react';
import { useSalonData } from '../context/SalonDataContext';
import { useLanguage } from '../context/LanguageContext';
import type { Service } from '../types';
import { Toast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmProvider';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { formatActionError, useToast } from '../hooks/useToast';

export const SettingsPage: React.FC = () => {
  const { salonSettings, services, updateSalonName, saveService, deleteService } = useSalonData();
  const { language, t, formatDZD } = useLanguage();
  const confirm = useConfirm();
  const { toast, showToast, showError } = useToast();

  const [salonName, setSalonName] = useState(salonSettings.salon_name);
  const [saving, setSaving] = useState(false);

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

  const closeModal = useCallback(() => {
    if (!saving) setModalOpen(false);
  }, [saving]);
  useEscapeKey(modalOpen, closeModal);

  const handleSaveSalon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!salonName.trim()) return;
    const res = await updateSalonName(salonName);
    if (res.error) {
      showError(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
      return;
    }
    showToast(t('settings.salonNameSaved'));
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
    setSaving(true);
    const res = await saveService({
      id: editing?.id,
      name_fr: nameFr,
      name_ar: nameAr,
      price: Number(price),
      duration_min: Number(duration),
      category,
      is_active: isActive,
    });
    setSaving(false);
    if (res.error) {
      showError(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
      return;
    }
    setModalOpen(false);
    showToast(t('settings.serviceSaved'));
  };

  const handleDeleteService = async (service: Service) => {
    const accepted = await confirm({
      message: `${t('settings.deleteServiceConfirm')} (${language === 'ar' ? service.name_ar : service.name_fr})`,
      tone: 'danger',
      confirmLabel: t('app.delete'),
    });
    if (!accepted) return;
    const res = await deleteService(service.id);
    if (res.error) {
      showError(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
      return;
    }
    showToast(t('settings.serviceDeleted'));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
          {t('settings.title')}
        </h2>
        <p className="text-sm text-ink-3 mt-1">{t('settings.subtitle')}</p>
      </div>

      <Toast message={toast?.message ?? null} tone={toast?.tone} />

      {/* Salon Identity */}
      <form
        onSubmit={(e) => void handleSaveSalon(e)}
        className="rounded-2xl bg-surface-2 border border-line p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5 text-ink">
          <Storefront weight="regular" className="w-5 h-5 text-brass" />
          <h3 className="text-base font-semibold text-ink">{t('settings.salonInfo')}</h3>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <label htmlFor="salon-name" className="sr-only">
            {t('settings.salonName')}
          </label>
          <input
            id="salon-name"
            type="text"
            required
            value={salonName}
            onChange={(e) => setSalonName(e.target.value)}
            placeholder={t('settings.salonName')}
            className="flex-1 bg-surface border border-line focus:border-brass rounded-control px-4 py-2.5 text-base sm:text-sm text-ink outline-none"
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
          <div className="flex items-center gap-2.5 text-ink">
            <Scissors weight="regular" className="w-5 h-5 text-brass" />
            <h3 className="text-base font-semibold text-ink">{t('settings.servicesTitle')}</h3>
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
                <p className="text-xs text-ink-3 mt-0.5 flex flex-wrap items-center gap-x-1.5">
                  <span dir={language === 'ar' ? 'ltr' : 'rtl'}>
                    {language === 'ar' ? s.name_fr : s.name_ar}
                  </span>
                  <span aria-hidden="true">•</span>
                  <span dir="ltr" className="lux-nums">
                    {s.duration_min} min
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0 ms-3">
                <span className="font-bold text-brass text-sm">{formatDZD(s.price)}</span>
                <button
                  onClick={() => openEdit(s)}
                  className="lux-btn-secondary p-2 cursor-pointer"
                  title={t('app.edit')}
                  aria-label={`${t('app.edit')} — ${language === 'ar' ? s.name_ar : s.name_fr}`}
                >
                  <PencilSimple weight="regular" className="w-4 h-4" />
                </button>
                <button
                  onClick={() => void handleDeleteService(s)}
                  className="lux-btn-danger p-2 cursor-pointer"
                  title={t('app.delete')}
                  aria-label={`${t('app.delete')} — ${language === 'ar' ? s.name_ar : s.name_fr}`}
                >
                  <Trash weight="regular" className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {modalOpen && (
        <div
          className="lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4"
          onClick={closeModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="service-modal-title"
            className="lux-modal-panel w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-modal sm:rounded-modal bg-surface-2 border border-line p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-5">
              <h3 id="service-modal-title" className="font-bold text-lg text-ink">
                {editing ? t('settings.editService') : t('settings.addService')}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label={t('app.close')}
                className="p-1.5 rounded-lg text-ink-3 hover:text-ink hover:bg-surface cursor-pointer"
              >
                <X weight="bold" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveService(e)} className="space-y-4">
              <div>
                <label htmlFor="service-name-fr" className="block text-xs font-semibold text-ink-2 mb-1">
                  {t('settings.serviceNameFr')}
                </label>
                <input
                  id="service-name-fr"
                  type="text"
                  required
                  value={nameFr}
                  onChange={(e) => setNameFr(e.target.value)}
                  className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
                />
              </div>
              <div>
                <label htmlFor="service-name-ar" className="block text-xs font-semibold text-ink-2 mb-1">
                  {t('settings.serviceNameAr')}
                </label>
                <input
                  id="service-name-ar"
                  type="text"
                  required
                  dir="rtl"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="service-price" className="block text-xs font-semibold text-ink-2 mb-1">
                    {t('settings.price')}
                  </label>
                  <input
                    id="service-price"
                    type="number"
                    min={0}
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="service-duration" className="block text-xs font-semibold text-ink-2 mb-1">
                    {t('settings.duration')}
                  </label>
                  <input
                    id="service-duration"
                    type="number"
                    min={5}
                    required
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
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
                  onClick={closeModal}
                  disabled={saving}
                  className="lux-btn-secondary flex-1 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {t('app.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="lux-btn flex-1 py-2.5 bg-brass hover:bg-brass-hover text-brass-ink text-sm font-bold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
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
