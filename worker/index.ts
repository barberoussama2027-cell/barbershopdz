import { createClient, type SupabaseClient } from '@supabase/supabase-js';

interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  SUPABASE_URL: string;
  SUPABASE_SECRET_KEY: string;
}

interface CreateBarberInput {
  full_name: string;
  email: string;
  password: string;
  commission_rate: number;
  station_name: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function readInput(value: unknown): CreateBarberInput | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Record<string, unknown>;
  const fullName = typeof input.full_name === 'string' ? input.full_name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';
  const stationName =
    typeof input.station_name === 'string' ? input.station_name.trim() : '';
  const commissionRate = Number(input.commission_rate);

  if (!fullName || fullName.length > 120) return null;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (password.length < 6 || password.length > 128) return null;
  if (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 100) {
    return null;
  }
  if (stationName.length > 120) return null;

  return {
    full_name: fullName,
    email,
    password,
    commission_rate: commissionRate,
    station_name: stationName,
  };
}

interface GerantAuthResult {
  admin: SupabaseClient;
  userId: string;
  body: unknown;
}

async function requireActiveGerant(
  request: Request,
  env: Env,
  forbiddenMessage: string
): Promise<GerantAuthResult | Response> {
  if (request.method !== 'POST') {
    return json({ error: 'Méthode non autorisée.' }, 405);
  }

  const origin = request.headers.get('Origin');
  if (!origin || origin !== new URL(request.url).origin) {
    return json({ error: 'Requête refusée.' }, 403);
  }

  if (!request.headers.get('Content-Type')?.toLowerCase().includes('application/json')) {
    return json({ error: 'Format de requête invalide.' }, 415);
  }

  const authorization = request.headers.get('Authorization') ?? '';
  const accessToken = /^Bearer\s+([^\s]+)$/i.exec(authorization)?.[1];
  if (!accessToken) return json({ error: 'Connectez-vous comme gérant.' }, 401);

  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    return json({ error: 'Le service d’administration des comptes n’est pas configuré.' }, 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Les informations envoyées sont invalides.' }, 400);
  }

  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });

  const { data: authData, error: authError } = await admin.auth.getUser(accessToken);
  if (authError || !authData.user) {
    return json({ error: 'Votre session a expiré. Reconnectez-vous.' }, 401);
  }

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('role,is_active')
    .eq('id', authData.user.id)
    .maybeSingle();

  if (profileError) {
    return json({ error: 'Impossible de vérifier les droits du gérant.' }, 503);
  }
  if (profile?.role !== 'gerant' || profile.is_active !== true) {
    return json({ error: forbiddenMessage }, 403);
  }

  return { admin, userId: authData.user.id, body };
}

async function createBarber(request: Request, env: Env): Promise<Response> {
  const auth = await requireActiveGerant(
    request,
    env,
    'Seul un gérant actif peut créer un compte coiffeur.'
  );
  if (auth instanceof Response) return auth;

  const input = readInput(auth.body);
  if (!input) return json({ error: 'Vérifiez les informations du coiffeur.' }, 400);

  const { error: createError } = await auth.admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    app_metadata: {
      role: 'coiffeur',
      commission_rate: input.commission_rate,
      barbershop_provisioned: true,
    },
    user_metadata: {
      full_name: input.full_name,
      station_name: input.station_name,
    },
  });

  if (createError) {
    const errorMessage = createError.message.toLowerCase();
    if (errorMessage.includes('already') || errorMessage.includes('registered')) {
      return json({ error: 'Cette adresse e-mail est déjà utilisée.' }, 409);
    }
    return json({ error: 'Supabase n’a pas pu créer ce compte. Vérifiez les informations.' }, 400);
  }

  return json({ ok: true }, 201);
}

async function deleteBarber(request: Request, env: Env): Promise<Response> {
  const auth = await requireActiveGerant(
    request,
    env,
    'Seul un gérant actif peut supprimer un compte coiffeur.'
  );
  if (auth instanceof Response) return auth;

  const rawBody = auth.body && typeof auth.body === 'object' ? (auth.body as Record<string, unknown>) : null;
  const barberId = typeof rawBody?.barber_id === 'string' ? rawBody.barber_id.trim() : '';
  if (!UUID_REGEX.test(barberId)) {
    return json({ error: 'Identifiant du coiffeur invalide.' }, 400);
  }

  if (barberId === auth.userId) {
    return json({ error: 'Impossible de supprimer le compte du gérant connecté.' }, 400);
  }

  const { data: targetProfile, error: targetError } = await auth.admin
    .from('profiles')
    .select('role')
    .eq('id', barberId)
    .maybeSingle();

  if (targetError) {
    return json({ error: 'Impossible de vérifier le compte à supprimer.' }, 503);
  }
  if (targetProfile?.role === 'gerant') {
    return json({ error: 'Impossible de supprimer un compte gérant.' }, 403);
  }

  const { error: deleteError } = await auth.admin.auth.admin.deleteUser(barberId);
  if (deleteError) {
    const msg = deleteError.message.toLowerCase();
    if (msg.includes('not found')) {
      return json({ error: 'Ce compte coiffeur est introuvable.' }, 404);
    }
    return json({ error: 'Impossible de supprimer ce compte coiffeur.' }, 400);
  }

  return json({ ok: true }, 200);
}

interface AccountUpdateInput {
  email?: string;
  password?: string;
}

function readAccountUpdate(value: unknown): AccountUpdateInput | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Record<string, unknown>;
  const hasEmail = typeof input.email === 'string';
  const hasPassword = typeof input.password === 'string';
  if (hasEmail === hasPassword) return null;

  if (hasEmail) {
    const email = (input.email as string).trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    return { email };
  }

  const password = input.password as string;
  if (password.length < 8 || password.length > 128) return null;
  return { password };
}

function hasRecentSignIn(accessToken: string): boolean {
  try {
    const payload = accessToken.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
    if (!payload) return false;
    const claims = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '='))) as {
      iat?: unknown;
    };
    const issuedAt = Number(claims.iat);
    const age = Date.now() / 1000 - issuedAt;
    return Number.isFinite(issuedAt) && age >= -30 && age <= 300;
  } catch {
    return false;
  }
}

async function updateAccount(request: Request, env: Env): Promise<Response> {
  const auth = await requireActiveGerant(
    request,
    env,
    'account_forbidden'
  );
  if (auth instanceof Response) return auth;

  const accessToken = /^Bearer\s+([^\s]+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!accessToken || !hasRecentSignIn(accessToken)) {
    return json({ error: 'reauthentication_required' }, 401);
  }

  const input = readAccountUpdate(auth.body);
  if (!input) return json({ error: 'invalid_account_data' }, 400);

  const { data: currentUser, error: currentUserError } = await auth.admin.auth.admin.getUserById(auth.userId);
  if (currentUserError || !currentUser.user) return json({ error: 'account_not_found' }, 404);
  if ('email' in input && currentUser.user.email?.toLowerCase() === input.email) {
    return json({ error: 'email_unchanged' }, 400);
  }

  const attributes = 'email' in input
    ? { email: input.email, email_confirm: true }
    : { password: input.password };
  const { error: updateError } = await auth.admin.auth.admin.updateUserById(auth.userId, attributes);
  if (updateError) {
    const message = updateError.message.toLowerCase();
    if (message.includes('already') || message.includes('exists') || message.includes('registered')) {
      return json({ error: 'email_already_used' }, 409);
    }
    if (message.includes('password') || message.includes('characters')) {
      return json({ error: 'password_rejected' }, 400);
    }
    return json({ error: 'account_update_failed' }, 400);
  }

  if ('email' in input) {
    const { data: updatedProfile, error: profileError } = await auth.admin
      .from('profiles')
      .update({ email: input.email })
      .eq('id', auth.userId)
      .select('id')
      .maybeSingle();
    if (profileError || !updatedProfile) {
      const { error: rollbackError } = await auth.admin.auth.admin.updateUserById(auth.userId, {
        email: currentUser.user.email,
        email_confirm: true,
      });
      if (rollbackError) console.error('[BarberShop] account email rollback failed', rollbackError.code);
      return json({ error: 'profile_update_failed' }, 500);
    }
  }

  return json({ ok: true });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/admin/create-barber') {
      return createBarber(request, env);
    }
    if (url.pathname === '/api/admin/delete-barber') {
      return deleteBarber(request, env);
    }
    if (url.pathname === '/api/account/update') {
      return updateAccount(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
