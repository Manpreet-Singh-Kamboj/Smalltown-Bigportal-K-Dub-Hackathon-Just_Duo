// THE ONLY FILE THAT KNOWS IMAGES ARE STORED IN SUPABASE STORAGE.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { optional, required } from '../../config';

let client: SupabaseClient | null = null;
const bucket = () => optional('SUPABASE_STORAGE_BUCKET', 'images');

function storage() {
  client ??= createClient(required('SUPABASE_URL'), required('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client.storage.from(bucket());
}

export const provider = {
  /** Uploads and returns a public URL. */
  async upload(key: string, data: Buffer, contentType: string) {
    const { error } = await storage().upload(key, data, { contentType, upsert: false });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    return storage().getPublicUrl(key).data.publicUrl;
  },
  async remove(key: string) {
    const { error } = await storage().remove([key]);
    if (error) throw new Error(`Delete failed: ${error.message}`);
  },
};
