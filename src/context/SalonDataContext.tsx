import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type {
  AdvanceAmount,
  Appointment,
  AppointmentStatus,
  BarberAdvance,
  Credit,
  Expense,
  ExpenseCategory,
  ExpenseType,
  Profile,
  SalonSettings,
  Service,
  Transaction,
} from '../types';
import { supabase } from '../lib/supabase/client';
import { fetchAllRows, isMissingTableError } from '../lib/supabase/fetchAll';
import {
  DEMO_ADVANCES,
  DEMO_APPOINTMENTS,
  DEMO_CREDITS,
  DEMO_EXPENSES,
  DEMO_PROFILES,
  DEMO_SALON_SETTINGS,
  DEMO_SERVICES,
  getDemoTransactions,
} from '../lib/demoData';
import { useAuth } from './AuthContext';

interface CreateBarberInput {
  full_name: string;
  email: string;
  password: string;
  commission_rate: number;
  station_name: string;
}

interface UpdateBarberInput {
  id: string;
  full_name: string;
  commission_rate: number;
  station_name: string;
  is_active: boolean;
}

interface AddExpenseInput {
  title: string;
  category: ExpenseCategory;
  expense_type: ExpenseType;
  amount: number;
  expense_date: string;
  notes?: string;
}

interface SaveCreditInput {
  id?: string;
  client_name: string;
  amount: number;
  credit_date: string;
  notes?: string;
}

interface SaveAppointmentInput {
  id?: string;
  client_first_name: string;
  client_last_name: string;
  phone: string;
  appointment_at: string;
  reminder_minutes: number;
  notes?: string;
}

interface SaveServiceInput {
  id?: string;
  name_fr: string;
  name_ar: string;
  price: number;
  duration_min: number;
  category: string;
  is_active: boolean;
}

interface SalonDataContextValue {
  salonSettings: SalonSettings;
  services: Service[];
  profiles: Profile[];
  transactions: Transaction[];
  expenses: Expense[];
  credits: Credit[];
  advances: BarberAdvance[];
  appointments: Appointment[];
  creditsLocalFallback: boolean;
  advancesLocalFallback: boolean;
  appointmentsLocalFallback: boolean;
  loadingData: boolean;
  loadError: string | null;
  reloadAll: () => Promise<void>;
  recordTransaction: (service: Service, barberId?: string) => Promise<{ error: string | null }>;
  recordAdvance: (amount: AdvanceAmount, barberId?: string, notes?: string) => Promise<{ error: string | null }>;
  deleteAdvance: (id: string) => Promise<{ error: string | null }>;
  createBarber: (input: CreateBarberInput) => Promise<{ error: string | null }>;
  updateBarber: (input: UpdateBarberInput) => Promise<{ error: string | null }>;
  deleteBarber: (id: string) => Promise<{ error: string | null }>;
  addExpense: (input: AddExpenseInput) => Promise<{ error: string | null }>;
  deleteExpense: (id: string) => Promise<{ error: string | null }>;
  saveCredit: (input: SaveCreditInput) => Promise<{ error: string | null }>;
  toggleCreditPaid: (credit: Credit) => Promise<{ error: string | null }>;
  deleteCredit: (id: string) => Promise<{ error: string | null }>;
  saveAppointment: (input: SaveAppointmentInput) => Promise<{ error: string | null }>;
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => Promise<{ error: string | null }>;
  deleteAppointment: (id: string) => Promise<{ error: string | null }>;
  updateSalonName: (salonName: string) => Promise<{ error: string | null }>;
  saveService: (input: SaveServiceInput) => Promise<{ error: string | null }>;
  deleteService: (id: string) => Promise<{ error: string | null }>;
  deleteTransaction: (id: string) => Promise<{ error: string | null }>;
}

const SalonDataContext = createContext<SalonDataContextValue | undefined>(undefined);

const LS_KEYS = {
  settings: 'barbershopdz_demo_settings',
  profiles: 'barbershopdz_demo_profiles',
  services: 'barbershopdz_demo_services',
  transactions: 'barbershopdz_demo_transactions',
  expenses: 'barbershopdz_demo_expenses',
  credits: 'barbershopdz_demo_credits',
  creditsFallback: 'barbershopdz_credits_local',
  advances: 'barbershopdz_demo_advances',
  advancesFallback: 'barbershopdz_advances_local',
  appointments: 'barbershopdz_demo_appointments',
  appointmentsFallback: 'barbershopdz_appointments_local',
};

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Insère ou remplace un élément puis maintient le même ordre que la requête paginée. */
function upsertSorted<T extends { id: string }>(
  list: T[],
  item: T,
  compare: (a: T, b: T) => number
): T[] {
  return [...list.filter((entry) => entry.id !== item.id), item].sort(compare);
}

function sortByCreatedAtDesc<T extends { id: string; created_at: string }>(a: T, b: T): number {
  return b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id);
}

function sortProfilesAsc(a: Profile, b: Profile): number {
  return a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id);
}

function sortServicesAsc(a: Service, b: Service): number {
  return a.sort_order - b.sort_order || a.id.localeCompare(b.id);
}

function sortExpensesDesc(a: Expense, b: Expense): number {
  return b.expense_date.localeCompare(a.expense_date) || b.id.localeCompare(a.id);
}

function sortCreditsDesc(a: Credit, b: Credit): number {
  return b.credit_date.localeCompare(a.credit_date) || b.id.localeCompare(a.id);
}

function sortAppointmentsAsc(a: Appointment, b: Appointment): number {
  return a.appointment_at.localeCompare(b.appointment_at) || a.id.localeCompare(b.id);
}

export const SalonDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, isDemoMode } = useAuth();

  const [salonSettings, setSalonSettings] = useState<SalonSettings>(DEMO_SALON_SETTINGS);
  const [services, setServices] = useState<Service[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [credits, setCredits] = useState<Credit[]>([]);
  const [advances, setAdvances] = useState<BarberAdvance[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [creditsLocalFallback, setCreditsLocalFallback] = useState(false);
  const [advancesLocalFallback, setAdvancesLocalFallback] = useState(false);
  const [appointmentsLocalFallback, setAppointmentsLocalFallback] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reloadAll = useCallback(async () => {
    if (!profile) {
      setTransactions([]);
      setExpenses([]);
      setCredits([]);
      setAdvances([]);
      setAppointments([]);
      setProfiles([]);
      setLoadError(null);
      return;
    }

    setLoadingData(true);
    setLoadError(null);

    if (isDemoMode) {
      const settings = readLS(LS_KEYS.settings, DEMO_SALON_SETTINGS);
      const allProfiles = readLS(LS_KEYS.profiles, DEMO_PROFILES);
      const allServices = readLS(LS_KEYS.services, DEMO_SERVICES);
      const allTransactions = readLS(LS_KEYS.transactions, getDemoTransactions());
      const allExpenses = readLS(LS_KEYS.expenses, DEMO_EXPENSES);
      const allCredits = readLS(LS_KEYS.credits, DEMO_CREDITS);
      const allAdvances = readLS(LS_KEYS.advances, DEMO_ADVANCES);
      const allAppointments = readLS(LS_KEYS.appointments, DEMO_APPOINTMENTS);

      setSalonSettings(settings);
      setServices(allServices);

      // En mode démo, on applique exactement la même isolation stricte que la RLS Supabase
      if (profile.role === 'gerant') {
        setProfiles(allProfiles);
        setTransactions(allTransactions);
        setExpenses(allExpenses);
        setCredits(allCredits);
        setAdvances(allAdvances);
        setAppointments(allAppointments);
      } else {
        setProfiles([profile]);
        setTransactions(allTransactions.filter((t) => t.barber_id === profile.id));
        setExpenses([]);
        setCredits([]);
        setAdvances(allAdvances.filter((a) => a.barber_id === profile.id));
        setAppointments([]);
      }
      setCreditsLocalFallback(false);
      setAdvancesLocalFallback(false);
      setAppointmentsLocalFallback(false);
      setLoadError(null);
      setLoadingData(false);
      return;
    }

    if (!supabase) {
      setLoadingData(false);
      return;
    }

    try {
      let nextLoadError: string | null = null;
      const rememberError = (label: string, message: string) => {
        console.error(`[BarberShop] ${label}:`, message);
        if (!nextLoadError) nextLoadError = message;
      };

      const [settingsRes, servicesRes, profilesRes, txRes, advRes] = await Promise.all([
        supabase.from('salon_settings').select('*').eq('id', 1).single(),
        fetchAllRows<Service>(supabase, 'services', [
          { column: 'sort_order', ascending: true },
          { column: 'id', ascending: true },
        ]),
        fetchAllRows<Profile>(supabase, 'profiles', [
          { column: 'created_at', ascending: true },
          { column: 'id', ascending: true },
        ]),
        // Historique complet paginé : sans cela, PostgREST tronque la réponse
        // autour de 1000 lignes et les totaux deviennent silencieusement faux.
        fetchAllRows<Transaction>(supabase, 'transactions', [
          { column: 'created_at', ascending: false },
          { column: 'id', ascending: false },
        ]),
        fetchAllRows<BarberAdvance>(supabase, 'barber_advances', [
          { column: 'created_at', ascending: false },
          { column: 'id', ascending: false },
        ]),
      ]);

      if (settingsRes.error) {
        // Les paramètres du salon ne faussent pas les totaux financiers :
        // on garde les valeurs par défaut et on journalise l'erreur.
        console.error('[BarberShop] chargement des paramètres du salon:', settingsRes.error.message);
      } else if (settingsRes.data) {
        setSalonSettings(settingsRes.data as SalonSettings);
      }
      if (!servicesRes.error) {
        setServices(servicesRes.data);
      } else {
        rememberError('chargement des prestations', servicesRes.error);
      }
      if (!profilesRes.error) {
        setProfiles(profilesRes.data);
      } else {
        rememberError('chargement des profils', profilesRes.error);
      }
      if (!txRes.error) {
        setTransactions(txRes.data);
      } else {
        rememberError('chargement des transactions', txRes.error);
      }
      if (advRes.error) {
        if (isMissingTableError(advRes.error, advRes.code)) {
          setAdvancesLocalFallback(true);
          const localAdvs = readLS(LS_KEYS.advancesFallback, [] as BarberAdvance[]);
          setAdvances(
            profile.role === 'gerant' ? localAdvs : localAdvs.filter((a) => a.barber_id === profile.id)
          );
        } else {
          rememberError('chargement des acomptes', advRes.error);
        }
      } else {
        setAdvancesLocalFallback(false);
        setAdvances(advRes.data);
      }

      if (profile.role === 'gerant') {
        const [expRes, credRes, aptRes] = await Promise.all([
          fetchAllRows<Expense>(supabase, 'expenses', [
            { column: 'expense_date', ascending: false },
            { column: 'id', ascending: false },
          ]),
          fetchAllRows<Credit>(supabase, 'credits', [
            { column: 'credit_date', ascending: false },
            { column: 'id', ascending: false },
          ]),
          fetchAllRows<Appointment>(supabase, 'appointments', [
            { column: 'appointment_at', ascending: true },
            { column: 'id', ascending: true },
          ]),
        ]);
        if (!expRes.error) {
          setExpenses(expRes.data);
        } else {
          rememberError('chargement des dépenses', expRes.error);
        }
        if (credRes.error) {
          // Si la table SQL credits n'existe pas encore dans Supabase, on utilise le stockage local sans bloquer
          if (isMissingTableError(credRes.error, credRes.code)) {
            setCreditsLocalFallback(true);
            setCredits(readLS(LS_KEYS.creditsFallback, [] as Credit[]));
          } else {
            rememberError('chargement des crédits', credRes.error);
          }
        } else {
          setCreditsLocalFallback(false);
          setCredits(credRes.data);
        }
        if (aptRes.error) {
          if (isMissingTableError(aptRes.error, aptRes.code)) {
            setAppointmentsLocalFallback(true);
            setAppointments(readLS(LS_KEYS.appointmentsFallback, [] as Appointment[]));
          } else {
            rememberError('chargement des rendez-vous', aptRes.error);
          }
        } else {
          setAppointmentsLocalFallback(false);
          setAppointments(aptRes.data);
        }
      } else {
        setExpenses([]);
        setCredits([]);
        setAppointments([]);
        setCreditsLocalFallback(false);
        setAppointmentsLocalFallback(false);
      }

      setLoadError(nextLoadError);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[BarberShop] erreur inattendue de chargement:', err);
      setLoadError(message);
    } finally {
      setLoadingData(false);
    }
  }, [isDemoMode, profile]);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  const recordTransaction = useCallback(
    async (service: Service, barberId?: string): Promise<{ error: string | null }> => {
      if (!profile) return { error: 'Non connecté' };
      const targetBarberId = barberId ?? profile.id;

      if (isDemoMode) {
        const allProfiles = readLS(LS_KEYS.profiles, DEMO_PROFILES);
        const barber = allProfiles.find((p) => p.id === targetBarberId) ?? profile;
        const barberShare = Math.round((service.price * barber.commission_rate) / 100);
        const newTx: Transaction = {
          id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          barber_id: targetBarberId,
          service_id: service.id,
          service_name_fr: service.name_fr,
          service_name_ar: service.name_ar,
          amount: service.price,
          commission_rate: barber.commission_rate,
          barber_share: barberShare,
          salon_share: service.price - barberShare,
          payment_method: 'cash',
          notes: null,
          created_at: new Date().toISOString(),
        };
        const allTx = readLS(LS_KEYS.transactions, getDemoTransactions());
        const next = [newTx, ...allTx];
        localStorage.setItem(LS_KEYS.transactions, JSON.stringify(next));
        setTransactions(
          profile.role === 'gerant' ? next : next.filter((t) => t.barber_id === profile.id)
        );
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      // Le trigger SQL compute_transaction_shares calcule automatiquement commission_rate, barber_share et salon_share
      const { data, error } = await supabase
        .from('transactions')
        .insert({
          barber_id: targetBarberId,
          service_id: service.id,
          service_name_fr: service.name_fr,
          service_name_ar: service.name_ar,
          amount: service.price,
          commission_rate: profile.commission_rate,
          barber_share: 0,
          salon_share: 0,
          payment_method: 'cash',
        })
        .select('*')
        .single();

      if (error) return { error: error.message };
      if (data) {
        // Mise à jour locale avec la ligne réellement calculée par le trigger :
        // pas besoin de recharger tout l'historique paginé après chaque vente.
        setTransactions((prev) =>
          upsertSorted(prev, data as Transaction, sortByCreatedAtDesc)
        );
      } else {
        await reloadAll();
      }
      return { error: null };
    },
    [isDemoMode, profile, reloadAll]
  );

  const createBarber = useCallback(
    async (input: CreateBarberInput): Promise<{ error: string | null }> => {
      if (isDemoMode) {
        const allProfiles = readLS(LS_KEYS.profiles, DEMO_PROFILES);
        if (allProfiles.some((p) => p.email.toLowerCase() === input.email.trim().toLowerCase())) {
          return { error: 'Cet email existe déjà' };
        }
        const newBarber: Profile = {
          id: `demo-coiffeur-${Date.now()}`,
          full_name: input.full_name.trim(),
          email: input.email.trim().toLowerCase(),
          role: 'coiffeur',
          commission_rate: input.commission_rate,
          station_name: input.station_name.trim() || null,
          is_active: true,
          created_at: new Date().toISOString(),
        };
        const next = [...allProfiles, newBarber];
        localStorage.setItem(LS_KEYS.profiles, JSON.stringify(next));
        setProfiles(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) return { error: sessionError.message };
      if (!data.session) return { error: 'Reconnectez-vous pour créer un compte coiffeur.' };

      let response: Response;
      try {
        response = await fetch('/api/admin/create-barber', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            full_name: input.full_name.trim(),
            email: input.email.trim(),
            password: input.password,
            commission_rate: input.commission_rate,
            station_name: input.station_name.trim(),
          }),
        });
      } catch {
        return { error: 'Le service de création de comptes est indisponible.' };
      }

      const result = (await response.json().catch(() => null)) as
        | { error?: string; ok?: boolean }
        | null;
      if (!response.ok || !result?.ok) {
        return { error: result?.error ?? 'La création du compte a échoué.' };
      }
      await reloadAll();
      return { error: null };
    },
    [isDemoMode, reloadAll]
  );

  const updateBarber = useCallback(
    async (input: UpdateBarberInput): Promise<{ error: string | null }> => {
      if (isDemoMode) {
        const allProfiles = readLS(LS_KEYS.profiles, DEMO_PROFILES);
        const next = allProfiles.map((p) =>
          p.id === input.id
            ? {
                ...p,
                full_name: input.full_name.trim(),
                commission_rate: input.commission_rate,
                station_name: input.station_name.trim() || null,
                is_active: input.is_active,
              }
            : p
        );
        localStorage.setItem(LS_KEYS.profiles, JSON.stringify(next));
        setProfiles(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const { data, error } = await supabase
        .from('profiles')
        .update({
          full_name: input.full_name.trim(),
          commission_rate: input.commission_rate,
          station_name: input.station_name.trim() || null,
          is_active: input.is_active,
        })
        .eq('id', input.id)
        .select('*')
        .single();
      if (error) return { error: error.message };
      if (data) {
        setProfiles((prev) => upsertSorted(prev, data as Profile, sortProfilesAsc));
      } else {
        await reloadAll();
      }
      return { error: null };
    },
    [isDemoMode, reloadAll]
  );

  const deleteBarber = useCallback(
    async (id: string): Promise<{ error: string | null }> => {
      if (isDemoMode) {
        const allProfiles = readLS(LS_KEYS.profiles, DEMO_PROFILES);
        const nextProfiles = allProfiles.filter((p) => p.id !== id);
        localStorage.setItem(LS_KEYS.profiles, JSON.stringify(nextProfiles));
        setProfiles(nextProfiles);

        // Supprimer également tous les gains / transactions et acomptes du poste supprimé
        const allTx = readLS(LS_KEYS.transactions, getDemoTransactions());
        const nextTx = allTx.filter((t) => t.barber_id !== id);
        localStorage.setItem(LS_KEYS.transactions, JSON.stringify(nextTx));
        setTransactions(nextTx);

        const allAdv = readLS(LS_KEYS.advances, DEMO_ADVANCES);
        const nextAdv = allAdv.filter((a) => a.barber_id !== id);
        localStorage.setItem(LS_KEYS.advances, JSON.stringify(nextAdv));
        setAdvances(nextAdv);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      if (profile?.id === id) {
        return { error: 'Impossible de supprimer le compte du gérant connecté.' };
      }

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) return { error: sessionError.message };
      if (!sessionData.session) {
        return { error: 'Reconnectez-vous pour supprimer un compte coiffeur.' };
      }

      // 1. Suppression serveur via le Worker (supprime auth.users et cascade sur profiles/transactions/acomptes)
      let deleted = false;
      let workerUnavailable = false;
      try {
        const response = await fetch('/api/admin/delete-barber', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionData.session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ barber_id: id }),
        });
        const result = (await response.json().catch(() => null)) as
          | { error?: string; ok?: boolean }
          | null;

        if (response.ok && result?.ok) {
          deleted = true;
        } else if (response.status >= 500 || (response.status === 404 && !result)) {
          workerUnavailable = true;
        } else {
          return { error: result?.error ?? 'La suppression du compte a échoué.' };
        }
      } catch {
        workerUnavailable = true;
      }

      // 2. Fallback uniquement via RPC serveur atomique (supprime transactions + profil + auth.users)
      if (!deleted && workerUnavailable) {
        const { error: rpcErr } = await supabase.rpc('delete_barber_account', {
          barber_id_to_delete: id,
        });
        if (rpcErr) return { error: rpcErr.message };
      }

      setProfiles((prev) => prev.filter((p) => p.id !== id));
      setTransactions((prev) => prev.filter((t) => t.barber_id !== id));
      setAdvances((prev) => prev.filter((a) => a.barber_id !== id));
      setExpenses((prev) =>
        prev.map((exp) => (exp.created_by === id ? { ...exp, created_by: null } : exp))
      );
      setCredits((prev) =>
        prev.map((crd) => (crd.created_by === id ? { ...crd, created_by: null } : crd))
      );
      setAppointments((prev) =>
        prev.map((apt) => (apt.created_by === id ? { ...apt, created_by: null } : apt))
      );
      return { error: null };
    },
    [isDemoMode, profile?.id]
  );

  const addExpense = useCallback(
    async (input: AddExpenseInput): Promise<{ error: string | null }> => {
      if (!profile) return { error: 'Non connecté' };

      if (isDemoMode) {
        const newExp: Expense = {
          id: `exp-${Date.now()}`,
          title: input.title.trim(),
          category: input.category,
          expense_type: input.expense_type,
          amount: input.amount,
          expense_date: input.expense_date,
          notes: input.notes?.trim() || null,
          created_by: profile.id,
          created_at: new Date().toISOString(),
        };
        const allExp = readLS(LS_KEYS.expenses, DEMO_EXPENSES);
        const next = [newExp, ...allExp];
        localStorage.setItem(LS_KEYS.expenses, JSON.stringify(next));
        setExpenses(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const { data, error } = await supabase
        .from('expenses')
        .insert({
          title: input.title.trim(),
          category: input.category,
          expense_type: input.expense_type,
          amount: input.amount,
          expense_date: input.expense_date,
          notes: input.notes?.trim() || null,
          created_by: profile.id,
        })
        .select('*')
        .single();
      if (error) return { error: error.message };
      if (data) {
        setExpenses((prev) => upsertSorted(prev, data as Expense, sortExpensesDesc));
      } else {
        await reloadAll();
      }
      return { error: null };
    },
    [isDemoMode, profile, reloadAll]
  );

  const deleteExpense = useCallback(
    async (id: string): Promise<{ error: string | null }> => {
      if (isDemoMode) {
        const allExp = readLS(LS_KEYS.expenses, DEMO_EXPENSES);
        const next = allExp.filter((e) => e.id !== id);
        localStorage.setItem(LS_KEYS.expenses, JSON.stringify(next));
        setExpenses(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const { error } = await supabase.from('expenses').delete().eq('id', id);
      if (error) return { error: error.message };
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      return { error: null };
    },
    [isDemoMode]
  );

  const updateSalonName = useCallback(
    async (salonName: string): Promise<{ error: string | null }> => {
      if (isDemoMode) {
        const updated: SalonSettings = {
          ...salonSettings,
          salon_name: salonName.trim(),
          updated_at: new Date().toISOString(),
        };
        localStorage.setItem(LS_KEYS.settings, JSON.stringify(updated));
        setSalonSettings(updated);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const updatedAt = new Date().toISOString();
      const { data, error } = await supabase
        .from('salon_settings')
        .update({ salon_name: salonName.trim(), updated_at: updatedAt })
        .eq('id', 1)
        .select('*')
        .single();
      if (error) return { error: error.message };
      if (data) {
        setSalonSettings(data as SalonSettings);
      } else {
        setSalonSettings((prev) => ({
          ...prev,
          salon_name: salonName.trim(),
          updated_at: updatedAt,
        }));
      }
      return { error: null };
    },
    [isDemoMode, salonSettings]
  );

  const saveService = useCallback(
    async (input: SaveServiceInput): Promise<{ error: string | null }> => {
      if (isDemoMode) {
        const allServices = readLS(LS_KEYS.services, DEMO_SERVICES);
        let next: Service[];
        if (input.id) {
          next = allServices.map((s) =>
            s.id === input.id
              ? {
                  ...s,
                  name_fr: input.name_fr.trim(),
                  name_ar: input.name_ar.trim(),
                  price: input.price,
                  duration_min: input.duration_min,
                  category: input.category,
                  is_active: input.is_active,
                }
              : s
          );
        } else {
          const newSrv: Service = {
            id: `srv-${Date.now()}`,
            name_fr: input.name_fr.trim(),
            name_ar: input.name_ar.trim(),
            price: input.price,
            duration_min: input.duration_min,
            category: input.category,
            is_active: input.is_active,
            sort_order: allServices.length + 1,
            created_at: new Date().toISOString(),
          };
          next = [...allServices, newSrv];
        }
        localStorage.setItem(LS_KEYS.services, JSON.stringify(next));
        setServices(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      let savedService: Service | null = null;
      if (input.id) {
        const { data, error } = await supabase
          .from('services')
          .update({
            name_fr: input.name_fr.trim(),
            name_ar: input.name_ar.trim(),
            price: input.price,
            duration_min: input.duration_min,
            category: input.category,
            is_active: input.is_active,
          })
          .eq('id', input.id)
          .select('*')
          .single();
        if (error) return { error: error.message };
        savedService = (data as Service | null) ?? null;
      } else {
        const { data, error } = await supabase
          .from('services')
          .insert({
            name_fr: input.name_fr.trim(),
            name_ar: input.name_ar.trim(),
            price: input.price,
            duration_min: input.duration_min,
            category: input.category,
            is_active: input.is_active,
            sort_order: services.length + 1,
          })
          .select('*')
          .single();
        if (error) return { error: error.message };
        savedService = (data as Service | null) ?? null;
      }
      if (savedService) {
        setServices((prev) => upsertSorted(prev, savedService as Service, sortServicesAsc));
      } else {
        await reloadAll();
      }
      return { error: null };
    },
    [isDemoMode, reloadAll, services.length]
  );

  const deleteService = useCallback(
    async (id: string): Promise<{ error: string | null }> => {
      if (isDemoMode) {
        const allServices = readLS(LS_KEYS.services, DEMO_SERVICES);
        const next = allServices.filter((s) => s.id !== id);
        localStorage.setItem(LS_KEYS.services, JSON.stringify(next));
        setServices(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const { error } = await supabase.from('services').delete().eq('id', id);
      if (error) return { error: error.message };
      setServices((prev) => prev.filter((s) => s.id !== id));
      return { error: null };
    },
    [isDemoMode]
  );

  const deleteTransaction = useCallback(
    async (id: string): Promise<{ error: string | null }> => {
      if (isDemoMode) {
        const allTx = readLS(LS_KEYS.transactions, getDemoTransactions());
        const next = allTx.filter((t) => t.id !== id);
        localStorage.setItem(LS_KEYS.transactions, JSON.stringify(next));
        setTransactions(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const { error } = await supabase.from('transactions').delete().eq('id', id);
      if (error) return { error: error.message };
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      return { error: null };
    },
    [isDemoMode]
  );

  const saveCredit = useCallback(
    async (input: SaveCreditInput): Promise<{ error: string | null }> => {
      if (!profile) return { error: 'Non connecté' };
      const useLocal = isDemoMode || creditsLocalFallback;

      if (useLocal) {
        const key = isDemoMode ? LS_KEYS.credits : LS_KEYS.creditsFallback;
        const fallback = isDemoMode ? DEMO_CREDITS : ([] as Credit[]);
        const allCredits = readLS(key, fallback);
        let next: Credit[];
        if (input.id) {
          next = allCredits.map((c) =>
            c.id === input.id
              ? {
                  ...c,
                  client_name: input.client_name.trim(),
                  amount: input.amount,
                  credit_date: input.credit_date,
                  notes: input.notes?.trim() || null,
                }
              : c
          );
        } else {
          const newCredit: Credit = {
            id: `crd-${Date.now()}`,
            client_name: input.client_name.trim(),
            amount: input.amount,
            credit_date: input.credit_date,
            is_paid: false,
            paid_at: null,
            notes: input.notes?.trim() || null,
            created_by: profile.id,
            created_at: new Date().toISOString(),
          };
          next = [newCredit, ...allCredits];
        }
        localStorage.setItem(key, JSON.stringify(next));
        setCredits(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      let savedCredit: Credit | null = null;
      if (input.id) {
        const { data, error } = await supabase
          .from('credits')
          .update({
            client_name: input.client_name.trim(),
            amount: input.amount,
            credit_date: input.credit_date,
            notes: input.notes?.trim() || null,
          })
          .eq('id', input.id)
          .select('*')
          .single();
        if (error) return { error: error.message };
        savedCredit = (data as Credit | null) ?? null;
      } else {
        const { data, error } = await supabase
          .from('credits')
          .insert({
            client_name: input.client_name.trim(),
            amount: input.amount,
            credit_date: input.credit_date,
            is_paid: false,
            notes: input.notes?.trim() || null,
            created_by: profile.id,
          })
          .select('*')
          .single();
        if (error) return { error: error.message };
        savedCredit = (data as Credit | null) ?? null;
      }
      if (savedCredit) {
        setCredits((prev) => upsertSorted(prev, savedCredit as Credit, sortCreditsDesc));
      } else {
        await reloadAll();
      }
      return { error: null };
    },
    [creditsLocalFallback, isDemoMode, profile, reloadAll]
  );

  const toggleCreditPaid = useCallback(
    async (credit: Credit): Promise<{ error: string | null }> => {
      const nextPaid = !credit.is_paid;
      const paidAt = nextPaid ? new Date().toISOString() : null;
      const useLocal = isDemoMode || creditsLocalFallback;

      if (useLocal) {
        const key = isDemoMode ? LS_KEYS.credits : LS_KEYS.creditsFallback;
        const fallback = isDemoMode ? DEMO_CREDITS : ([] as Credit[]);
        const allCredits = readLS(key, fallback);
        const next = allCredits.map((c) =>
          c.id === credit.id ? { ...c, is_paid: nextPaid, paid_at: paidAt } : c
        );
        localStorage.setItem(key, JSON.stringify(next));
        setCredits(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const { data, error } = await supabase
        .from('credits')
        .update({ is_paid: nextPaid, paid_at: paidAt })
        .eq('id', credit.id)
        .select('*')
        .single();
      if (error) return { error: error.message };
      if (data) {
        setCredits((prev) => upsertSorted(prev, data as Credit, sortCreditsDesc));
      } else {
        await reloadAll();
      }
      return { error: null };
    },
    [creditsLocalFallback, isDemoMode, reloadAll]
  );

  const deleteCredit = useCallback(
    async (id: string): Promise<{ error: string | null }> => {
      const useLocal = isDemoMode || creditsLocalFallback;

      if (useLocal) {
        const key = isDemoMode ? LS_KEYS.credits : LS_KEYS.creditsFallback;
        const fallback = isDemoMode ? DEMO_CREDITS : ([] as Credit[]);
        const allCredits = readLS(key, fallback);
        const next = allCredits.filter((c) => c.id !== id);
        localStorage.setItem(key, JSON.stringify(next));
        setCredits(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const { error } = await supabase.from('credits').delete().eq('id', id);
      if (error) return { error: error.message };
      setCredits((prev) => prev.filter((c) => c.id !== id));
      return { error: null };
    },
    [creditsLocalFallback, isDemoMode]
  );

  const recordAdvance = useCallback(
    async (
      amount: AdvanceAmount,
      barberId?: string,
      notes?: string
    ): Promise<{ error: string | null }> => {
      if (!profile) return { error: 'Non connecté' };
      const targetBarberId = barberId ?? profile.id;
      const useLocal = isDemoMode || advancesLocalFallback;

      if (useLocal) {
        const key = isDemoMode ? LS_KEYS.advances : LS_KEYS.advancesFallback;
        const fallback = isDemoMode ? DEMO_ADVANCES : ([] as BarberAdvance[]);
        const allAdv = readLS(key, fallback);
        const newAdv: BarberAdvance = {
          id: `adv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          barber_id: targetBarberId,
          amount,
          notes: notes?.trim() || null,
          created_by: profile.id,
          created_at: new Date().toISOString(),
        };
        const next = [newAdv, ...allAdv];
        localStorage.setItem(key, JSON.stringify(next));
        setAdvances(
          profile.role === 'gerant' ? next : next.filter((a) => a.barber_id === profile.id)
        );
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const { data, error } = await supabase
        .from('barber_advances')
        .insert({
          barber_id: targetBarberId,
          amount,
          notes: notes?.trim() || null,
          created_by: profile.id,
        })
        .select('*')
        .single();
      if (error) return { error: error.message };
      if (data) {
        setAdvances((prev) => upsertSorted(prev, data as BarberAdvance, sortByCreatedAtDesc));
      } else {
        await reloadAll();
      }
      return { error: null };
    },
    [advancesLocalFallback, isDemoMode, profile, reloadAll]
  );

  const deleteAdvance = useCallback(
    async (id: string): Promise<{ error: string | null }> => {
      const useLocal = isDemoMode || advancesLocalFallback;

      if (useLocal) {
        const key = isDemoMode ? LS_KEYS.advances : LS_KEYS.advancesFallback;
        const fallback = isDemoMode ? DEMO_ADVANCES : ([] as BarberAdvance[]);
        const allAdv = readLS(key, fallback);
        const next = allAdv.filter((a) => a.id !== id);
        localStorage.setItem(key, JSON.stringify(next));
        setAdvances(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const { error } = await supabase.from('barber_advances').delete().eq('id', id);
      if (error) return { error: error.message };
      setAdvances((prev) => prev.filter((a) => a.id !== id));
      return { error: null };
    },
    [advancesLocalFallback, isDemoMode]
  );

  const saveAppointment = useCallback(
    async (input: SaveAppointmentInput): Promise<{ error: string | null }> => {
      if (!profile) return { error: 'Non connecté' };
      const useLocal = isDemoMode || appointmentsLocalFallback;

      if (useLocal) {
        const key = isDemoMode ? LS_KEYS.appointments : LS_KEYS.appointmentsFallback;
        const fallback = isDemoMode ? DEMO_APPOINTMENTS : ([] as Appointment[]);
        const allApts = readLS(key, fallback);
        let next: Appointment[];
        if (input.id) {
          next = allApts.map((a) =>
            a.id === input.id
              ? {
                  ...a,
                  client_first_name: input.client_first_name.trim(),
                  client_last_name: input.client_last_name.trim(),
                  phone: input.phone.trim(),
                  appointment_at: input.appointment_at,
                  reminder_minutes: input.reminder_minutes,
                  notes: input.notes?.trim() || null,
                }
              : a
          );
        } else {
          const newApt: Appointment = {
            id: `apt-${Date.now()}`,
            client_first_name: input.client_first_name.trim(),
            client_last_name: input.client_last_name.trim(),
            phone: input.phone.trim(),
            appointment_at: input.appointment_at,
            reminder_minutes: input.reminder_minutes,
            status: 'scheduled',
            notes: input.notes?.trim() || null,
            created_by: profile.id,
            created_at: new Date().toISOString(),
          };
          next = [newApt, ...allApts];
        }
        localStorage.setItem(key, JSON.stringify(next));
        setAppointments(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      let savedAppointment: Appointment | null = null;
      if (input.id) {
        const { data, error } = await supabase
          .from('appointments')
          .update({
            client_first_name: input.client_first_name.trim(),
            client_last_name: input.client_last_name.trim(),
            phone: input.phone.trim(),
            appointment_at: input.appointment_at,
            reminder_minutes: input.reminder_minutes,
            notes: input.notes?.trim() || null,
          })
          .eq('id', input.id)
          .select('*')
          .single();
        if (error) return { error: error.message };
        savedAppointment = (data as Appointment | null) ?? null;
      } else {
        const { data, error } = await supabase
          .from('appointments')
          .insert({
            client_first_name: input.client_first_name.trim(),
            client_last_name: input.client_last_name.trim(),
            phone: input.phone.trim(),
            appointment_at: input.appointment_at,
            reminder_minutes: input.reminder_minutes,
            status: 'scheduled',
            notes: input.notes?.trim() || null,
            created_by: profile.id,
          })
          .select('*')
          .single();
        if (error) return { error: error.message };
        savedAppointment = (data as Appointment | null) ?? null;
      }
      if (savedAppointment) {
        setAppointments((prev) =>
          upsertSorted(prev, savedAppointment as Appointment, sortAppointmentsAsc)
        );
      } else {
        await reloadAll();
      }
      return { error: null };
    },
    [appointmentsLocalFallback, isDemoMode, profile, reloadAll]
  );

  const updateAppointmentStatus = useCallback(
    async (id: string, status: AppointmentStatus): Promise<{ error: string | null }> => {
      const useLocal = isDemoMode || appointmentsLocalFallback;
      if (useLocal) {
        const key = isDemoMode ? LS_KEYS.appointments : LS_KEYS.appointmentsFallback;
        const fallback = isDemoMode ? DEMO_APPOINTMENTS : ([] as Appointment[]);
        const allApts = readLS(key, fallback);
        const next = allApts.map((a) => (a.id === id ? { ...a, status } : a));
        localStorage.setItem(key, JSON.stringify(next));
        setAppointments(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const { data, error } = await supabase
        .from('appointments')
        .update({ status })
        .eq('id', id)
        .select('*')
        .single();
      if (error) return { error: error.message };
      if (data) {
        setAppointments((prev) =>
          upsertSorted(prev, data as Appointment, sortAppointmentsAsc)
        );
      } else {
        await reloadAll();
      }
      return { error: null };
    },
    [appointmentsLocalFallback, isDemoMode, reloadAll]
  );

  const deleteAppointment = useCallback(
    async (id: string): Promise<{ error: string | null }> => {
      const useLocal = isDemoMode || appointmentsLocalFallback;
      if (useLocal) {
        const key = isDemoMode ? LS_KEYS.appointments : LS_KEYS.appointmentsFallback;
        const fallback = isDemoMode ? DEMO_APPOINTMENTS : ([] as Appointment[]);
        const allApts = readLS(key, fallback);
        const next = allApts.filter((a) => a.id !== id);
        localStorage.setItem(key, JSON.stringify(next));
        setAppointments(next);
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase non configuré' };
      const { error } = await supabase.from('appointments').delete().eq('id', id);
      if (error) return { error: error.message };
      setAppointments((prev) => prev.filter((a) => a.id !== id));
      return { error: null };
    },
    [appointmentsLocalFallback, isDemoMode]
  );

  return (
    <SalonDataContext.Provider
      value={{
        salonSettings,
        services,
        profiles,
        transactions,
        expenses,
        credits,
        advances,
        appointments,
        creditsLocalFallback,
        advancesLocalFallback,
        appointmentsLocalFallback,
        loadingData,
        loadError,
        reloadAll,
        recordTransaction,
        recordAdvance,
        deleteAdvance,
        createBarber,
        updateBarber,
        deleteBarber,
        addExpense,
        deleteExpense,
        saveCredit,
        toggleCreditPaid,
        deleteCredit,
        saveAppointment,
        updateAppointmentStatus,
        deleteAppointment,
        updateSalonName,
        saveService,
        deleteService,
        deleteTransaction,
      }}
    >
      {children}
    </SalonDataContext.Provider>
  );
};

export const useSalonData = (): SalonDataContextValue => {
  const ctx = useContext(SalonDataContext);
  if (!ctx) throw new Error('useSalonData must be used within a SalonDataProvider');
  return ctx;
};
