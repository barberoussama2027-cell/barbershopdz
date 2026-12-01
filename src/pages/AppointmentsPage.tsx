import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Plus,
  Search,
  Phone,
  Bell,
  CheckCircle2,
  XCircle,
  Edit3,
  Trash2,
  X,
  AlertTriangle,
} from 'lucide-react';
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
        return 'bg-emerald-500/15 text-emerald-400';
      case 'cancelled':
        return 'bg-rose-500/15 text-rose-400';
      default:
        return 'bg-amber-500/15 text-amber-300';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold gold-gradient-text">
            {t('appointments.title')}
          </h2>
          <p className="text-sm text-slate-400 mt-1">{t('appointments.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {notifPermission === 'default' && (
            <button
              onClick={() => void requestNotif()}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-amber-500/30 text-amber-300 font-semibold text-xs sm:text-sm transition cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span>{t('appointments.enableAlerts')}</span>
            </button>
          )}
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('appointments.addAppointment')}</span>
          </button>
        </div>
      </div>

      {appointmentsLocalFallback && (
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
          <span>{t('appointments.sqlSyncNotice')}</span>
        </div>
      )}

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="premium-card rounded-2xl border border-amber-500/25 p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs font-semibold text-slate-400">
            {t('appointments.kpiToday')}
          </p>
          <p className="text-xl sm:text-2xl font-bold text-amber-400 mt-1.5">{stats.todayCount}</p>
        </div>
        <div className="premium-card rounded-2xl border border-slate-800 p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs font-semibold text-slate-400">
            {t('appointments.kpiUpcoming')}
          </p>
          <p className="text-xl sm:text-2xl font-bold text-white mt-1.5">{stats.upcomingCount}</p>
        </div>
        <div className="premium-card rounded-2xl border border-emerald-500/20 p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs font-semibold text-slate-400">
            {t('appointments.kpiReminders')}
          </p>
          <p className="text-xl sm:text-2xl font-bold text-emerald-400 mt-1.5">
            {stats.activeRemindersCount}
          </p>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('appointments.searchPlaceholder')}
            className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl ps-10 pe-3.5 py-2.5 text-sm text-white outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
          {(['upcoming', 'today', 'completed', 'cancelled', 'all'] as FilterMode[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                filter === f ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t(`appointments.filter.${f}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Appointments List */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden">
        <div className="divide-y divide-slate-800/80">
          {filteredAppointments.map((apt) => {
            const d = new Date(apt.appointment_at);
            const dateLabel = d.toLocaleDateString(language === 'ar' ? 'ar-DZ' : 'fr-FR', {
              weekday: 'short',
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            });
            const timeLabel = d.toLocaleTimeString(language === 'ar' ? 'ar-DZ' : 'fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={apt.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 hover:bg-slate-800/30 transition ${
                  apt.status === 'cancelled' ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                    <CalendarClock className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm sm:text-base text-white truncate">
                        {apt.client_first_name} {apt.client_last_name}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${statusBadge(
                          apt.status
                        )}`}
                      >
                        {t(`appointments.status.${apt.status}`)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-400">
                      <span className="text-amber-300 font-semibold">
                        {dateLabel} • {timeLabel}
                      </span>
                      <span>📞 {apt.phone}</span>
                      {apt.reminder_minutes > 0 && (
                        <span className="inline-flex items-center gap-1 text-sky-300">
                          <Bell className="w-3 h-3" />
                          {apt.reminder_minutes >= 60
                            ? `${apt.reminder_minutes / 60}h`
                            : `${apt.reminder_minutes}m`}
                        </span>
                      )}
                      {apt.notes && <span className="text-slate-300">• {apt.notes}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={`tel:${apt.phone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-semibold transition"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{t('appointments.call')}</span>
                  </a>

                  {apt.status === 'scheduled' && (
                    <>
                      <button
                        onClick={() => void updateAppointmentStatus(apt.id, 'completed')}
                        className="p-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 transition cursor-pointer"
                        title={t('appointments.markDone')}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => void updateAppointmentStatus(apt.id, 'cancelled')}
                        className="p-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 transition cursor-pointer"
                        title={t('appointments.markCancelled')}
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    </>
                  )}

                  <button
                    onClick={() => openEdit(apt)}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
                    title={t('app.edit')}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => void handleDelete(apt)}
                    className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition cursor-pointer"
                    title={t('app.delete')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
          {filteredAppointments.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-10">{t('app.noData')}</p>
          )}
        </div>
      </div>

      {/* Modal Add / Edit */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg text-white">
                {editing ? t('appointments.editAppointment') : t('appointments.addAppointment')}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {t('appointments.firstName')}
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Samir"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {t('appointments.lastName')}
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Boudjemaa"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('appointments.phone')}
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0551 23 45 67"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {t('app.date')}
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {t('appointments.time')}
                  </label>
                  <input
                    type="time"
                    required
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('appointments.reminderLabel')}
                </label>
                <select
                  value={reminderMinutes}
                  onChange={(e) => setReminderMinutes(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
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
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('expenses.notes')}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('appointments.notesPlaceholder')}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                />
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                  {errorMsg}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-slate-200 cursor-pointer"
                >
                  {t('app.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold cursor-pointer disabled:opacity-60"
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
