/**
 * periods.ts
 *
 * Règle métier : la "journée" du salon commence à 01h00 du matin
 * et se termine à 01h00 le lendemain matin.
 *
 * Exemple : si on est le 30/11 à 00h45, on est encore dans la journée du 29/11 (qui a commencé le 29/11 à 01h00).
 *           si on est le 30/11 à 01h15, on est dans la journée du 30/11 (qui a commencé le 30/11 à 01h00 et finit le 01/12 à 01h00).
 *
 * Aucune donnée en base n'est modifiée : seul le filtre temporel s'ajuste.
 */

import type { PeriodFilter, Transaction } from '../types';

/** Heure de début de journée (01h00 du matin) */
export const DAY_START_HOUR = 1;

/**
 * Retourne la Date de début de la "journée salon" courante.
 * Si maintenant < 01h00 → on est encore dans la journée d'hier, début = hier à 01h00.
 * Si maintenant >= 01h00 → début = aujourd'hui à 01h00.
 */
export function getSalonDayStart(now: Date = new Date()): Date {
  const d = new Date(now);
  if (d.getHours() < DAY_START_HOUR) {
    d.setDate(d.getDate() - 1);
  }
  d.setHours(DAY_START_HOUR, 0, 0, 0);
  return d;
}

/**
 * Retourne la Date de début de la semaine salon courante.
 * Règle salon en Algérie : la semaine commence le SAMEDI à 01h00 du matin.
 * Elle court du samedi 01h00 au samedi suivant 01h00 (couvrant tout le vendredi jusqu'à 01h00).
 */
export function getSalonWeekStart(now: Date = new Date()): Date {
  const dayStart = getSalonDayStart(now);
  const jsDay = dayStart.getDay(); // 0=Dimanche, 1=Lundi, ..., 6=Samedi
  // Samedi (6) -> 0 jour en arrière
  // Dimanche (0) -> 1 jour en arrière
  // Lundi (1) -> 2 jours en arrière ...
  const diffToSaturday = (jsDay + 1) % 7;
  const weekStart = new Date(dayStart);
  weekStart.setDate(weekStart.getDate() - diffToSaturday);
  return weekStart;
}

/**
 * Retourne la Date de début du mois salon courant.
 * 1er du mois à 01h00.
 */
export function getSalonMonthStart(now: Date = new Date()): Date {
  const dayStart = getSalonDayStart(now);
  return new Date(dayStart.getFullYear(), dayStart.getMonth(), 1, DAY_START_HOUR, 0, 0, 0);
}

/**
 * Retourne la Date de début de l'année salon courante.
 * 1er janvier à 01h00.
 */
export function getSalonYearStart(now: Date = new Date()): Date {
  const dayStart = getSalonDayStart(now);
  return new Date(dayStart.getFullYear(), 0, 1, DAY_START_HOUR, 0, 0, 0);
}

/**
 * Retourne l'intervalle [start, end[ pour une période donnée (début à 01h00).
 */
export function getPeriodRange(period: PeriodFilter, now: Date = new Date()): { start: Date; end: Date } {
  const start = getPeriodStart(period, now);
  const end = new Date(start);

  switch (period) {
    case 'day':
      end.setDate(end.getDate() + 1);
      break;
    case 'week':
      end.setDate(end.getDate() + 7);
      break;
    case 'month':
      end.setMonth(end.getMonth() + 1);
      break;
    case 'year':
      end.setFullYear(end.getFullYear() + 1);
      break;
  }

  return { start, end };
}

/**
 * Retourne le début de période selon le filtre sélectionné.
 */
export function getPeriodStart(period: PeriodFilter, now: Date = new Date()): Date {
  switch (period) {
    case 'day':   return getSalonDayStart(now);
    case 'week':  return getSalonWeekStart(now);
    case 'month': return getSalonMonthStart(now);
    case 'year':  return getSalonYearStart(now);
    default:      return getSalonDayStart(now);
  }
}

/**
 * Calcule les gains d'un coiffeur/poste pour Jour (01h-01h), Semaine et Mois.
 */
export function getBarberPeriodEarnings(transactions: Transaction[], barberId: string) {
  const dayStart = getSalonDayStart();
  const weekStart = getSalonWeekStart();
  const monthStart = getSalonMonthStart();

  const barberTxs = transactions.filter((t) => t.barber_id === barberId);

  const dayTxs = barberTxs.filter((t) => new Date(t.created_at) >= dayStart);
  const weekTxs = barberTxs.filter((t) => new Date(t.created_at) >= weekStart);
  const monthTxs = barberTxs.filter((t) => new Date(t.created_at) >= monthStart);

  return {
    day: {
      revenue: dayTxs.reduce((s, t) => s + Number(t.amount), 0),
      barberShare: dayTxs.reduce((s, t) => s + Number(t.barber_share), 0),
      salonShare: dayTxs.reduce((s, t) => s + Number(t.salon_share), 0),
      cuts: dayTxs.length,
    },
    week: {
      revenue: weekTxs.reduce((s, t) => s + Number(t.amount), 0),
      barberShare: weekTxs.reduce((s, t) => s + Number(t.barber_share), 0),
      salonShare: weekTxs.reduce((s, t) => s + Number(t.salon_share), 0),
      cuts: weekTxs.length,
    },
    month: {
      revenue: monthTxs.reduce((s, t) => s + Number(t.amount), 0),
      barberShare: monthTxs.reduce((s, t) => s + Number(t.barber_share), 0),
      salonShare: monthTxs.reduce((s, t) => s + Number(t.salon_share), 0),
      cuts: monthTxs.length,
    },
  };
}
