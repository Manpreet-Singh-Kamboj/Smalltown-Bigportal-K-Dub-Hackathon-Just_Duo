// THE ONLY FILE THAT KNOWS WE USE SUPABASE FOR AUTH.
// To move to Firebase or Cognito, rewrite these four functions so they return the same shapes.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { required } from '../../config';
import { AuthError, type AuthProvider } from './types';

let admin: SupabaseClient | null = null;
let anon: SupabaseClient | null = null;

const opts = { auth: { persistSession: false, autoRefreshToken: false } };

function adminClient() {
  admin ??= createClient(required('SUPABASE_URL'), required('SUPABASE_SERVICE_ROLE_KEY'), opts);
  return admin;
}
function anonClient() {
  anon ??= createClient(required('SUPABASE_URL'), required('SUPABASE_ANON_KEY'), opts);
  return anon;
}

export const provider: AuthProvider = {
  async signUp(email, password) {
    const { data, error } = await adminClient().auth.admin.createUser({
      email,
      password,
      email_confirm: true, // we never send email
    });
    if (error || !data.user) throw new AuthError(error?.message ?? 'Could not create account', 400);
    return { externalId: data.user.id, email: data.user.email ?? email };
  },

  async signIn(email, password) {
    const { data, error } = await anonClient().auth.signInWithPassword({ email, password });
    if (error || !data.session || !data.user) throw new AuthError('Wrong email or password', 401);
    return {
      externalId: data.user.id,
      email: data.user.email ?? email,
      token: data.session.access_token,
      expiresIn: data.session.expires_in,
    };
  },

  async verifyToken(token) {
    try {
      const { data, error } = await adminClient().auth.getUser(token);
      if (error || !data.user) return null;
      return { externalId: data.user.id, email: data.user.email ?? '' };
    } catch {
      return null;
    }
  },

  async signOut() {
    // Sessions are stateless tokens in an httpOnly cookie; clearing the cookie is enough here.
  },
};
