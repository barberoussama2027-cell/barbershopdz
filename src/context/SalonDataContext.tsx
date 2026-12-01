import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type {
  AdvanceAmount,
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
import { createEphemeralSupabaseClient, supabase } from '../lib/supabase/client';
import {
  DEMO_ADVANCES,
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
  creditsLocalFallback: boolean;
  advancesLocalFallback: boolean;
  loadingData: boolean;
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
};

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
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
  const [creditsLocalFallback, setCreditsLocalFallback] = useState(false);
  const [advancesLocalFallback, setAdvancesLocalFallback] = useState(false);
  const [loadingData, setLoadingData] = useState(false);

  const reloadAll = useCallback(async () => {
    if (!profile) {
      setTransactions([]);
      setExpenses([]);
      setCredits([]);
      setAdvances([]);
      setProfiles([]);
      return;
    }

    setLoadingData(true);

    if (isDemoMode) {
      const settings = readLS(LS_KEYS.settings, DEMO_SALON_SETTINGS);
      const allProfiles = readLS(LS_KEYS.profiles, DEMO_PROFILES);
      const allServices = readLS(LS_KEYS.services, DEMO_SERVICES);
      const allTransactions = readLS(LS_KEYS.transactions, getDemoTransactions());
      const allExpenses = readLS(LS_KEYS.expenses, DEMO_EXPENSES);
      const allCredits = readLS(LS_KEYS.credits, DEMO_CREDITS);
      const allAdvances = readLS(LS_KEYS.advances, DEMO_ADVANCES);

      setSalonSettings(settings);
      setServices(allServices);

      // En mode démo, on applique exactement la même isolation stricte que la RLS Supabase
      if (profile.role === 'gerant') {
        setProfiles(allProfiles);
        setTransactions(allTransactions);
        setExpenses(allExpenses);
        setCredits(allCredits);
        setAdvances(allAdvances);
      } else {
        setProfiles([profile]);
        setTransactions(allTransactions.filter((t) => t.barber_id === profile.id));
        setExpenses([]);
        setCredits([]);
        setAdvances(allAdvances.filter((a) => a.barber_id === profile.id));
      }
      setCreditsLocalFallback(false);
      setAdvancesLocalFallback(false);
      setLoadingData(false);
      return;
    }

    if (!supabase) {
      setLoadingData(false);
      return;
    }

    try {
      const [settingsRes, servicesRes, profilesRes, txRes, advRes] = await Promise.all([
        supabase.from('salon_settings').select('*').eq('id', 1).single(),
        supabase.from('services').select('*').order('sort_order', { ascending: true }),
        supabase.from('profiles').select('*').order('created_at', { ascending: true }),
        supabase
          .from('transactions')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(2000),
        supabase
          .from('barber_advances')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(1000),
      ]);

      if (settingsRes.data) setSalonSettings(settingsRes.data as SalonSettings);
      if (servicesRes.data) setServices(servicesRes.data as Service[]);
      if (profilesRes.data) setProfiles(profilesRes.data as Profile[]);
      if (txRes.data) setTransactions(txRes.data as Transaction[]);
      if (advRes.error) {
        setAdvancesLocalFallback(true);
        const localAdvs = readLS(LS_KEYS.advancesFallback, [] as BarberAdvance[]);
        setAdvances(
          profile.role === 'gerant' ? localAdvs : localAdvs.filter((a) => a.barber_id === profile.id)
        );
      } else {
        setAdvancesLocalFallback(false);
        setAdvances((advRes.data ?? []) as BarberAdvance[]);
      }

      if (profile.role === 'gerant') {
        const [expRes, credRes] = await Promise.all([
          supabase.from('expenses').select('*').order('expense_date', { ascending: false }),
          supabase.from('credits').select('*').order('credit_date', { ascending: false }),
        ]);
        if (expRes.data) setExpenses(expRes.data as Expense[]);
        if (credRes.error) {
          // Si la table SQL credits n'existe pas encore dans Supabase, on utilise le stockage local sans bloquer
          setCreditsLocalFallback(true);
          setCredits(readLS(LS_KEYS.creditsFallback, [] as Credit[]));
        } else {
          setCreditsLocalFallback(false);
          setCredits((credRes.data ?? []) as Credit[]);
        }
      } else {
        setExpenses([]);
        setCredits([]);
        setCreditsLocalFallback(false);
      }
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
      const { error } = await supabase.from('transactions').insert({
        barber_id: targetBarberId,
        service_id: service.id,
        service_name_fr: service.name_fr,
        service_name_ar: service.name_ar,
        amount: service.price,
        commission_rate: profile.commission_rate,
        barber_share: 0,
        salon_share: 0,
        payment_method: 'cash',
      });

      if (error) return { error: error.message };
      await reloadAll();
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

      const ephemeral = createEphemeralSupabaseClient();
      if (!ephemeral) return { error: 'Supabase non configuré' };

      const { error } = await ephemeral.auth.signUp({
        email: input.email.trim(),
        password: input.password,
        options: {
          data: {
            full_name: input.full_name.trim(),
            role: 'coiffeur',
            commission_rate: input.commission_rate,
            station_name: input.station_name.trim(),
          },
        },
      });
      if (error) return { error: error.message };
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
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: input.full_name.trim(),
          commission_rate: input.commission_rate,
          station_name: input.station_name.trim() || null,
          is_active: input.is_active,
        })
        .eq('id', input.id);
      if (error) return { error: error.message };
      await reloadAll();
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

      // 1. Tenter la suppression complète via la fonction RPC (supprime transactions + profil + auth.users)
      const { error: rpcErr } = await supabase.rpc('delete_barber_account', {
        barber_id_to_delete: id,
      });

      if (rpcErr) {
        // Fallback standard : suppression explicite des transactions puis du profil
        const { error: txErr } = await supabase.from('transactions').delete().eq('barber_id', id);
        if (txErr) return { error: txErr.message };

        const { error: profErr } = await supabase.from('profiles').delete().eq('id', id);
        if (profErr) return { error: profErr.message };
      }

      await reloadAll();
      return { error: null };
    },
    [isDemoMode, reloadAll]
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
      const { error } = await supabase.from('expenses').insert({
        title: input.title.trim(),
        category: input.category,
        expense_type: input.expense_type,
        amount: input.amount,
        expense_date: input.expense_date,
        notes: input.notes?.trim() || null,
        created_by: profile.id,
      });
      if (error) return { error: error.message };
      await reloadAll();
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
      await reloadAll();
      return { error: null };
    },
    [isDemoMode, reloadAll]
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
      const { error } = await supabase
        .from('salon_settings')
        .update({ salon_name: salonName.trim(), updated_at: new Date().toISOString() })
        .eq('id', 1);
      if (error) return { error: error.message };
      await reloadAll();
      return { error: null };
    },
    [isDemoMode, reloadAll, salonSettings]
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
      if (input.id) {
        const { error } = await supabase
          .from('services')
          .update({
            name_fr: input.name_fr.trim(),
            name_ar: input.name_ar.trim(),
            price: input.price,
            duration_min: input.duration_min,
            category: input.category,
            is_active: input.is_active,
          })
          .eq('id', input.id);
        if (error) return { error: error.message };
      } else {
        const { error } = await supabase.from('services').insert({
          name_fr: input.name_fr.trim(),
          name_ar: input.name_ar.trim(),
          price: input.price,
          duration_min: input.duration_min,
          category: input.category,
          is_active: input.is_active,
          sort_order: services.length + 1,
        });
        if (error) return { error: error.message };
      }
      await reloadAll();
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
      await reloadAll();
      return { error: null };
    },
    [isDemoMode, reloadAll]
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
      await reloadAll();
      return { error: null };
    },
    [isDemoMode, reloadAll]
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
      if (input.id) {
        const { error } = await supabase
          .from('credits')
          .update({
            client_name: input.client_name.trim(),
            amount: input.amount,
            credit_date: input.credit_date,
            notes: input.notes?.trim() || null,
          })
          .eq('id', input.id);
        if (error) return { error: error.message };
      } else {
        const { error } = await supabase.from('credits').insert({
          client_name: input.client_name.trim(),
          amount: input.amount,
          credit_date: input.credit_date,
          is_paid: false,
          notes: input.notes?.trim() || null,
          created_by: profile.id,
        });
        if (error) return { error: error.message };
      }
      await reloadAll();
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
      const { error } = await supabase
        .from('credits')
        .update({ is_paid: nextPaid, paid_at: paidAt })
        .eq('id', credit.id);
      if (error) return { error: error.message };
      await reloadAll();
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
      await reloadAll();
      return { error: null };
    },
    [creditsLocalFallback, isDemoMode, reloadAll]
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
      const { error } = await supabase.from('barber_advances').insert({
        barber_id: targetBarberId,
        amount,
        notes: notes?.trim() || null,
        created_by: profile.id,
      });
      if (error) return { error: error.message };
      await reloadAll();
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
      await reloadAll();
      return { error: null };
    },
    [advancesLocalFallback, isDemoMode, reloadAll]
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
        creditsLocalFallback,
        advancesLocalFallback,
        loadingData,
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
