import type { SupabaseClient } from '@supabase/supabase-js';

/** Taille des lots demandés à PostgREST (chaque réponse est limitée à 1000 lignes max côté Supabase). */
const PAGE_SIZE = 1000;

/**
 * Garde-fou si la pagination ne progresse plus (réponse serveur anormale).
 * 500 000 lignes correspondent à plusieurs décennies d'activité pour un salon.
 */
const MAX_ROWS = 500_000;

export interface OrderRule {
  column: string;
  ascending?: boolean;
}

export interface FetchAllResult<T> {
  data: T[];
  error: string | null;
  code: string | null;
}

/**
 * Récupère toutes les lignes d'une table Supabase par lots successifs.
 * Sans pagination, PostgREST tronque silencieusement chaque réponse autour de
 * 1000 lignes : au-delà, les totaux du tableau de bord deviennent faux.
 *
 * L'ordre doit être stable et unique (ex. date + id) pour que les pages ne se
 * chevauchent pas et n'oublient aucune ligne.
 */
export async function fetchAllRows<T>(
  client: SupabaseClient,
  table: string,
  order: OrderRule[],
  pageSize = PAGE_SIZE
): Promise<FetchAllResult<T>> {
  const rows: T[] = [];
  let from = 0;

  while (rows.length < MAX_ROWS) {
    let query = client.from(table).select('*');
    for (const rule of order) {
      query = query.order(rule.column, { ascending: rule.ascending ?? false });
    }

    const { data, error } = await query.range(from, from + pageSize - 1);
    if (error) {
      return { data: rows, error: error.message, code: error.code ?? null };
    }

    const page = (data ?? []) as T[];
    if (page.length === 0) break;

    rows.push(...page);
    from += page.length;

    // Tant que le serveur renvoie des lignes, on continue, même si sa propre
    // limite de réponse est inférieure à la taille de page demandée.
  }

  if (rows.length >= MAX_ROWS) {
    return {
      data: rows,
      error: `Plus de ${MAX_ROWS.toLocaleString('fr-FR')} lignes dans ${table} : chargement interrompu.`,
      code: 'PAGINATION_LIMIT',
    };
  }

  return { data: rows, error: null, code: null };
}

/**
 * Détecte l'absence d'une table (schéma incomplet) pour déclencher le
 * stockage local de secours sans masquer les vraies erreurs réseau/RLS.
 */
export function isMissingTableError(error: string | null, code: string | null): boolean {
  if (!error) return false;
  if (code === '42P01' || code === 'PGRST205') return true;
  const lower = error.toLowerCase();
  return (
    lower.includes('does not exist') ||
    lower.includes('could not find the table') ||
    lower.includes('schema cache')
  );
}
