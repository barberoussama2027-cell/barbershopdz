import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BellRinging, Phone, CheckCircle, X } from '@phosphor-icons/react';
import { useSalonData } from '../context/SalonDataContext';
import { useLanguage } from '../context/LanguageContext';

export const AppointmentReminderBanner: React.FC = () => {
  const { appointments, updateAppointmentStatus } = useSalonData();
  const { language, t } = useLanguage();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const activeReminders = useMemo(() => {
    return appointments
      .filter((apt) => {
        if (apt.status !== 'scheduled' || apt.reminder_minutes <= 0) return false;
        if (dismissedIds.includes(apt.id)) return false;
        const aptTime = new Date(apt.appointment_at).getTime();
        const triggerTime = aptTime - apt.reminder_minutes * 60000;
        // Actif depuis l'heure du rappel jusqu'à 60 min après l'heure du RDV
        return nowMs >= triggerTime && nowMs <= aptTime + 60 * 60000;
      })
      .sort(
        (a, b) => new Date(a.appointment_at).getTime() - new Date(b.appointment_at).getTime()
      );
  }, [appointments, dismissedIds, nowMs]);

  useEffect(() => {
    for (const apt of activeReminders) {
      if (notifiedIdsRef.current.has(apt.id)) continue;
      notifiedIdsRef.current.add(apt.id);

      const timeStr = new Date(apt.appointment_at).toLocaleTimeString(
        language === 'ar' ? 'ar-DZ' : 'fr-FR',
        { hour: '2-digit', minute: '2-digit' }
      );
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification(t('appointments.reminderBannerTitle'), {
            body: `${apt.client_first_name} ${apt.client_last_name} — ${timeStr} (${apt.phone})`,
          });
        } catch {
          // Ignorer si les notifications système sont bloquées sur ce contexte
        }
      }
    }
  }, [activeReminders, language, t]);

  if (activeReminders.length === 0) return null;

  return (
    <div
      className="space-y-2 mb-5"
      role="region"
      aria-label={t('appointments.reminderBannerTitle')}
    >
      {activeReminders.map((apt) => {
        const timeStr = new Date(apt.appointment_at).toLocaleTimeString(
          language === 'ar' ? 'ar-DZ' : 'fr-FR',
          { hour: '2-digit', minute: '2-digit' }
        );
        return (
          <div
            key={apt.id}
            className="surface-card rounded-2xl border border-line-strong p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-brass/15 text-brass flex items-center justify-center shrink-0">
                <BellRinging weight="fill" className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-brass">
                  {t('appointments.reminderBannerTitle')} • {timeStr}
                </p>
                <p className="text-sm sm:text-base font-bold text-ink truncate">
                  {apt.client_first_name} {apt.client_last_name}
                </p>
                <p className="text-xs text-ink-2 truncate">
                  {apt.phone}
                  {apt.notes ? ` • ${apt.notes}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <a
                href={`tel:${apt.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-info/10 hover:bg-info/15 border border-info/30 text-info text-xs font-bold transition"
              >
                <Phone weight="regular" className="w-3.5 h-3.5" />
                <span>{t('appointments.call')}</span>
              </a>
              <button
                onClick={() => void updateAppointmentStatus(apt.id, 'completed')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-success-soft hover:bg-success-line border border-success-line text-success text-xs font-bold transition cursor-pointer"
              >
                <CheckCircle weight="fill" className="w-3.5 h-3.5" />
                <span>{t('appointments.markDone')}</span>
              </button>
              <button
                type="button"
                onClick={() => setDismissedIds((prev) => [...prev, apt.id])}
                className="p-2 rounded-xl bg-surface hover:bg-line-strong text-ink-2 transition cursor-pointer"
                title={t('app.close')}
                aria-label={`${t('app.close')} — ${apt.client_first_name} ${apt.client_last_name}`}
              >
                <X weight="bold" className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
