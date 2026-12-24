import React, { useMemo, useState } from 'react';
import {
  CalendarBlank,
  Plus,
  MagnifyingGlass,
  Phone,
  Bell,
  CheckCircle,
  XCircle,
  PencilSimple,
  Trash,
  X,
  Warning,
} from '@phosphor-icons/react';
import { useSalonData } from '../context/SalonDataContext';
import { useLanguage } from '../context/LanguageContext';
import type { Appointment, AppointmentStatus } from '../types';
import { getLocalDateString } from '../lib/periods';

type FilterMode = 'upcoming' | 'today' | 'completed' | 'cancelled' | 'all';

function toLocalDateAndTime(isoString: string): { date: string; time: string } {
  const d = new Date(isoString);
  const date = getLocalDateString(d);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return { date, time: `${hh}:${mm}` };
}

export const AppointmentsPage: React.FC = () => {
  const {
    appointments,
    appointmentsLocalFallback,
    saveAppointment,
    updateAppointmentStatus,
    deleteAppointment,
  } = useSalonData();
  const { language, t } = useLanguage();

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('upcoming');
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState(() => getLocalDateString());
  const [time, setTime] = useState('14:00');
  const [reminderMinutes, setReminderMinutes] = useState('30');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayStr = getLocalDateString();

  const stats = useMemo(() => {
    const scheduled = appointments.filter((a) => a.status === 'scheduled');
    const todayCount = scheduled.filter(
      (a) => getLocalDateString(new Date(a.appointment_at)) === todayStr
    ).length;
    const now = Date.now();
    const activeRemindersCount = scheduled.filter((a) => {
      if (a.reminder_minutes <= 0) return false;
      const aptMs = new Date(a.appointment_at).getTime();
      return now >= aptMs - a.reminder_minutes * 60000 && now <= aptMs + 60 * 60000;
    }).length;
    return {
      todayCount,
      upcomingCount: scheduled.length,
      activeRemindersCount,
    };
  }, [appointments, todayStr]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments
      .filter((a) => {
        if (filter === 'upcoming' && a.status !== 'scheduled') return false;
        if (filter === 'completed' && a.status !== 'completed') return false;
        if (filter === 'cancelled' && a.status !== 'cancelled') return false;
        if (filter === 'today') {
          if (a.status === 'cancelled') return false;
          if (getLocalDateString(new Date(a.appointment_at)) !== todayStr) return false;
        }
        if (q) {
          const full = `${a.client_first_name} ${a.client_last_name} ${a.phone}`.toLowerCase();
          if (!full.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'scheduled' && b.status !== 'scheduled') return -1;
        if (a.status !== 'scheduled' && b.status === 'scheduled') return 1;
        return new Date(a.appointment_at).getTime() - new Date(b.appointment_at).getTime();
      });
  }, [appointments, filter, searchQuery, todayStr]);

  const groupedByDate = useMemo(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = getLocalDateString(tomorrow);

    const groups: { key: string; label: string; items: Appointment[] }[] = [];
    const map = new Map<string, Appointment[]>();
    for (const apt of filteredAppointments) {
      const k = getLocalDateString(new Date(apt.appointment_at));
      const arr = map.get(k) ?? [];
      arr.push(apt);
      map.set(k, arr);
    }

    for (const [key, items] of map.entries()) {
      const d = new Date(`${key}T12:00:00`);
      const formatted = d.toLocaleDateString(language === 'ar' ? 'ar-DZ' : 'fr-FR', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
      });
      const label =
        key === todayStr
          ? `${t('periods.day')} — ${formatted}`
          : key === tomorrowStr
          ? `${language === 'ar' ? 'غداً' : 'Demain'} — ${formatted}`
          : formatted;
      groups.push({ key, label, items });
    }
    return groups;
  }, [filteredAppointments, language, todayStr, t]);

  const requestNotif = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
  };

  const openCreate = () => {
    setEditing(null);
    setFirstName('');
    setLastName('');
    setPhone('');
    setDate(getLocalDateString());
    setTime('14:00');
    setReminderMinutes('30');
    setNotes('');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (apt: Appointment) => {
    const dt = toLocalDateAndTime(apt.appointment_at);
    setEditing(apt);
    setFirstName(apt.client_first_name);
    setLastName(apt.client_last_name);
    setPhone(apt.phone);
    setDate(dt.date);
    setTime(dt.time);
    setReminderMinutes(String(apt.reminder_minutes));
    setNotes(apt.notes ?? '');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!firstName.trim() || !lastName.trim() || !phone.trim() || !date || !time) {
      setErrorMsg(t('appointments.invalidInput'));
      return;
    }

    const localDateTime = new Date(`${date}T${time}:00`);
    if (Number.isNaN(localDateTime.getTime())) {
      setErrorMsg(t('appointments.invalidInput'));
      return;
    }

    setSaving(true);
    const res = await saveAppointment({
      id: editing?.id,
      client_first_name: firstName,
      client_last_name: lastName,
      phone,
      appointment_at: localDateTime.toISOString(),
      reminder_minutes: Number(reminderMinutes) || 0,
      notes,
    });
    setSaving(false);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setModalOpen(false);
  };

  const handleDelete = async (apt: Appointment) => {
    if (!window.confirm(t('appointments.deleteConfirm'))) return;
    await deleteAppointment(apt.id);
  };

  const statusBadge = (status: AppointmentStatus) => {
    switch (status) {
      case 'completed':
        return 'bg-[#0D231E] text-[#34D399]';
      case 'cancelled':
        return 'bg-[#27131A] text-[#FB7185]';
      default:
        return 'bg-[#13161D] text-[#3B82F6]';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
            {t('appointments.title')}
          </h2>
          <p className="text-sm text-[#64748B] mt-1">{t('appointments.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {notifPermission === 'default' && (
            <button
              onClick={() => void requestNotif()}
              className="lux-btn-secondary inline-flex items-center gap-2 px-3.5 py-2.5 text-[#3B82F6] font-semibold text-xs sm:text-sm cursor-pointer"
            >
              <Bell weight="regular" className="w-4 h-4" />
              <span>{t('appointments.enableAlerts')}</span>
            </button>
          )}
          <button
            onClick={openCreate}
            className="lux-btn inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-[#F8FAFC] font-bold text-sm transition cursor-pointer"
          >
            <Plus weight="bold" className="w-4 h-4" />
            <span>{t('appointments.addAppointment')}</span>
          </button>
        </div>
      </div>

      {appointmentsLocalFallback && (
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#13161D] border border-[#363D4F] text-[#F59E0B] text-xs">
          <Warning weight="fill" className="w-4 h-4 shrink-0 text-[#3B82F6] mt-0.5" />
          <span>{t('appointments.sqlSyncNotice')}</span>
        </div>
      )}

      {/* Single Architectural KPI Bar */}
      <div className="surface-card lux-card rounded-2xl border border-[#262B38] grid grid-cols-3 divide-x divide-[#262B38]">
        <div className="p-3.5 sm:px-5 sm:py-4">
          <p className="text-[11px] sm:text-xs font-semibold text-[#64748B] truncate">
            {t('appointments.kpiToday')}
          </p>
          <p className="text-xl sm:text-2xl font-bold text-[#3B82F6] mt-1 lux-nums">
            {stats.todayCount}
          </p>
        </div>
        <div className="p-3.5 sm:px-5 sm:py-4">
          <p className="text-[11px] sm:text-xs font-semibold text-[#64748B] truncate">
            {t('appointments.kpiUpcoming')}
          </p>
          <p className="text-xl sm:text-2xl font-bold text-[#F8FAFC] mt-1 lux-nums">
            {stats.upcomingCount}
          </p>
        </div>
        <div className="p-3.5 sm:px-5 sm:py-4">
          <p className="text-[11px] sm:text-xs font-semibold text-[#64748B] truncate">
            {t('appointments.kpiReminders')}
          </p>
          <p className="text-xl sm:text-2xl font-bold text-[#34D399] mt-1 lux-nums">
            {stats.activeRemindersCount}
          </p>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="rounded-2xl bg-[#181B23] border border-[#262B38] p-4 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <MagnifyingGlass weight="regular" className="w-4 h-4 text-[#64748B] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('appointments.searchPlaceholder')}
            className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl ps-10 pe-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
          />
        </div>

        <div className="lux-seg flex flex-wrap gap-1">
          {(['upcoming', 'today', 'completed', 'cancelled', 'all'] as FilterMode[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`lux-seg-item px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                filter === f ? 'lux-seg-item-active' : ''
              }`}
            >
              {t(`appointments.filter.${f}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Appointments Agenda — Grouped by Date with Time Column */}
      <div className="space-y-4">
        {groupedByDate.map((group) => (
          <div key={group.key} className="space-y-2">
            <div className="flex items-center gap-3 px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#3B82F6] whitespace-nowrap">
                {group.label}
              </span>
              <span className="h-px flex-1 bg-[#262B38]" />
              <span className="text-[11px] text-[#64748B] lux-nums">{group.items.length}</span>
            </div>

            <div className="rounded-2xl bg-[#181B23] border border-[#262B38] overflow-hidden divide-y divide-[#262B38]">
              {group.items.map((apt) => {
                const d = new Date(apt.appointment_at);
                const timeLabel = d.toLocaleTimeString(language === 'ar' ? 'ar-DZ' : 'fr-FR', {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={apt.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 p-4 hover:bg-[#13161D] transition ${
                      apt.status === 'cancelled' ? 'opacity-55' : ''
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      {/* Dedicated Time Column */}
                      <div className="w-16 sm:w-20 shrink-0 border-e border-[#262B38] pe-3 py-0.5 text-center">
                        <p className="text-base sm:text-lg font-extrabold text-[#F8FAFC] lux-nums leading-none">
                          {timeLabel}
                        </p>
                        {apt.reminder_minutes > 0 && (
                          <p className="inline-flex items-center gap-1 text-[10px] text-[#38BDF8] mt-1">
                            <Bell weight="regular" className="w-2.5 h-2.5" />
                            {apt.reminder_minutes >= 60
                              ? `${apt.reminder_minutes / 60}h`
                              : `${apt.reminder_minutes}m`}
                          </p>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-sm sm:text-base text-[#F8FAFC] truncate">
                            {apt.client_first_name} {apt.client_last_name}
                          </p>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusBadge(
                              apt.status
                            )}`}
                          >
                            {t(`appointments.status.${apt.status}`)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-[#64748B]">
                          <span className="inline-flex items-center gap-1 lux-nums">
                            <Phone weight="regular" className="w-3 h-3 text-[#3B82F6]" />
                            {apt.phone}
                          </span>
                          {apt.notes && <span className="text-[#CBD5E1]">• {apt.notes}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 sm:justify-end">
                      <a
                        href={`tel:${apt.phone.replace(/\s+/g, '')}`}
                        className="lux-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-[#38BDF8] text-xs font-semibold"
                      >
                        <Phone weight="regular" className="w-3.5 h-3.5" />
                        <span>{t('appointments.call')}</span>
                      </a>

                      {apt.status === 'scheduled' && (
                        <>
                          <button
                            onClick={() => void updateAppointmentStatus(apt.id, 'completed')}
                            className="p-2 rounded-lg bg-[#0D231E] hover:bg-[#112E26] border border-[#1B4B3E] text-[#34D399] transition cursor-pointer"
                            title={t('appointments.markDone')}
                          >
                            <CheckCircle weight="fill" className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => void updateAppointmentStatus(apt.id, 'cancelled')}
                            className="lux-btn-secondary p-2 text-[#3B82F6] cursor-pointer"
                            title={t('appointments.markCancelled')}
                          >
                            <XCircle weight="regular" className="w-4 h-4" />
                          </button>
                        </>
                      )}

                      <button
                        onClick={() => openEdit(apt)}
                        className="lux-btn-secondary p-2 cursor-pointer"
                        title={t('app.edit')}
                      >
                        <PencilSimple weight="regular" className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => void handleDelete(apt)}
                        className="lux-btn-danger p-2 cursor-pointer"
                        title={t('app.delete')}
                      >
                        <Trash weight="regular" className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {groupedByDate.length === 0 && (
          <div className="rounded-2xl bg-[#181B23] border border-[#262B38] py-12 text-center">
            <CalendarBlank weight="regular" className="w-8 h-8 text-[#64748B]/60 mx-auto mb-2" />
            <p className="text-sm text-[#64748B]">{t('app.noData')}</p>
          </div>
        )}
      </div>

      {/* Modal Add / Edit */}
      {modalOpen && (
        <div className="lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="lux-modal-panel w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-[#181B23] border border-[#262B38] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg text-[#F8FAFC]">
                {editing ? t('appointments.editAppointment') : t('appointments.addAppointment')}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#F8FAFC] hover:bg-[#13161D] cursor-pointer"
              >
                <X weight="bold" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                    {t('appointments.firstName')}
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Samir"
                    className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                    {t('appointments.lastName')}
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Boudjemaa"
                    className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                  {t('appointments.phone')}
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0551 23 45 67"
                  className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                    {t('app.date')}
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                    {t('appointments.time')}
                  </label>
                  <input
                    type="time"
                    required
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                  {t('appointments.reminderLabel')}
                </label>
                <select
                  value={reminderMinutes}
                  onChange={(e) => setReminderMinutes(e.target.value)}
                  className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                >
                  <option value="15">{t('appointments.reminders.m15')}</option>
                  <option value="30">{t('appointments.reminders.m30')}</option>
                  <option value="60">{t('appointments.reminders.h1')}</option>
                  <option value="120">{t('appointments.reminders.h2')}</option>
                  <option value="1440">{t('appointments.reminders.d1')}</option>
                  <option value="0">{t('appointments.reminders.none')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                  {t('expenses.notes')}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('appointments.notesPlaceholder')}
                  className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                />
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-[#27131A] border border-[#5B1D2D] px-3 py-2 text-xs text-[#FB7185]">
                  {errorMsg}
                </div>
              )}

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
                  disabled={saving}
                  className="lux-btn flex-1 py-2.5 bg-[#2563EB] hover:bg-[#3B82F6] text-[#F8FAFC] text-sm font-bold cursor-pointer disabled:opacity-60"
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
