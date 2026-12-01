/**
 * periods.ts
 *
 * Règle métier du salon :
 * - Une journée de travail commence à 08h00 du matin et se termine à 01h00 du matin le lendemain.
 * - La semaine commence le Samedi à 08h00 et se termine le Vendredi soir (Samedi à 01h00).
 *
 * Exemple : si on est mardi à 00h45, on est encore dans la journée de lundi (lundi 08h00 → mardi 01h00).
 *           si on est mardi à 08h15, on est dans la journée de mardi (mardi 08h00 → mercredi 01h00).
 *
 * Aucune donnée en base n'est modifiée : seul le filtre temporel s'ajuste.
 */

import type { PeriodFilter, Transaction } from '../types';

/** Heure d'ouverture / début de journée (08h00) */
export const DAY_START_HOUR = 8;

/** Heure de fermeture / fin de journée le lendemain (01h00) */
export const DAY_END_HOUR = 1;

/**
 * Retourne la date locale au format YYYY-MM-DD (sans décalage UTC autour de minuit).
 */
export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Retourne la Date de début de la "journée salon" courante.
 * La coupure entre deux journées se fait à 01h00 du matin :
 * - Entre 00h00 et 00h59 (< 01h00), on appartient encore à la veille.
 * - À partir de 01h00, on appartient à la nouvelle journée (jusqu'à 01h00 le lendemain),
 *   ce qui évite tout "trou" entre 01h00 et 08h00 si une prestation est saisie tôt le matin.
 */
export function getSalonDayStart(now: Date = new Date()): Date {
  const d = new Date(now);
  if (d.getHours() < DAY_END_HOUR) {
    d.setDate(d.getDate() - 1);
  }
  d.setHours(DAY_END_HOUR, 0, 0, 0);
  return d;
}

/**
 * Retourne la Date de début de la semaine salon courante.
 * Samedi à 01h00 (fin du vendredi soir), borné au 1er du mois courant à 01h00
 * pour garantir que "Cette semaine" soit toujours inclus dans "Ce mois"
 * (Aujourd'hui ≤ Cette semaine ≤ Ce mois ≤ Cette année).
 */
export function getSalonWeekStart(now: Date = new Date()): Date {
  const dayStart = getSalonDayStart(now);
  const monthStart = getSalonMonthStart(now);
  const jsDay = dayStart.getDay(); // 0=Dimanche, 1=Lundi, ..., 6=Samedi
  const diffToSaturday = (jsDay + 1) % 7;
  const weekStart = new Date(dayStart);
  weekStart.setDate(weekStart.getDate() - diffToSaturday);
  return weekStart < monthStart ? monthStart : weekStart;
}

/**
 * Retourne la Date de début du mois salon courant.
 * 1er du mois à 01h00.
 */
export function getSalonMonthStart(now: Date = new Date()): Date {
  const dayStart = getSalonDayStart(now);
  return new Date(dayStart.getFullYear(), dayStart.getMonth(), 1, DAY_END_HOUR, 0, 0, 0);
}

/**
 * Retourne la Date de début de l'année salon courante.
 * 1er janvier à 01h00.
 */
export function getSalonYearStart(now: Date = new Date()): Date {
  const dayStart = getSalonDayStart(now);
  return new Date(dayStart.getFullYear(), 0, 1, DAY_END_HOUR, 0, 0, 0);
}

/**
 * Retourne l'intervalle [start, end[ pour une période donnée :
 * - start à 08h00
 * - end à 01h00 le lendemain du dernier jour de la période
 */
export function getPeriodRange(period: PeriodFilter, now: Date = new Date()): { start: Date; end: Date } {
  const start = getPeriodStart(period, now);
  const end = new Date(start);

  switch (period) {
    case 'day':
      end.setDate(end.getDate() + 1);
      end.setHours(DAY_END_HOUR, 0, 0, 0);
      break;
    case 'week': {
      // Fin de la semaine normale = samedi suivant à 01h00 (depuis le vrai samedi de la semaine),
      // bornée à la fin du mois courant pour rester strictement incluse dans "Ce mois".
      const dayStart = getSalonDayStart(now);
      const jsDay = dayStart.getDay();
      const diffToSaturday = (jsDay + 1) % 7;
      const rawWeekEnd = new Date(dayStart);
      rawWeekEnd.setDate(rawWeekEnd.getDate() - diffToSaturday + 7);
      rawWeekEnd.setHours(DAY_END_HOUR, 0, 0, 0);

      const monthEnd = getSalonMonthStart(now);
      monthEnd.setMonth(monthEnd.getMonth() + 1);
      monthEnd.setHours(DAY_END_HOUR, 0, 0, 0);

      end.setTime(Math.min(rawWeekEnd.getTime(), monthEnd.getTime()));
      break;
    }
    case 'month':
      end.setMonth(end.getMonth() + 1);
      end.setHours(DAY_END_HOUR, 0, 0, 0);
      break;
    case 'year':
      end.setFullYear(end.getFullYear() + 1);
      end.setHours(DAY_END_HOUR, 0, 0, 0);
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
 * Calcule les gains d'un coiffeur/poste pour Jour (08h-01h), Semaine (Sam 08h-Ven nuit 01h) et Mois.
 */
export function getBarberPeriodEarnings(transactions: Transaction[], barberId: string) {
  const dayRange = getPeriodRange('day');
  const weekRange = getPeriodRange('week');
  const monthRange = getPeriodRange('month');

  const barberTxs = transactions.filter((t) => t.barber_id === barberId);

  const inRange = (t: Transaction, range: { start: Date; end: Date }) => {
    const d = new Date(t.created_at);
    return d >= range.start && d < range.end;
  };

  const dayTxs = barberTxs.filter((t) => inRange(t, dayRange));
  const weekTxs = barberTxs.filter((t) => inRange(t, weekRange));
  const monthTxs = barberTxs.filter((t) => inRange(t, monthRange));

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
