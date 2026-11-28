// THE ONLY FILE THAT KNOWS IMAGES ARE STORED IN SUPABASE STORAGE.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { optional, required } from '../../config';

let client: SupabaseClient | null = null;
const bucket = () => optional('SUPABASE_STORAGE_BUCKET', 'images');

function client_() {
  client ??= createClient(required('SUPABASE_URL'), required('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

function storage() {
  return client_().storage.from(bucket());
}

export const provider = {
  /** One-time setup: creates the public image bucket if it is missing. */
  async ensureBucket() {
    const { data } = await client_().storage.listBuckets();
    if (data?.some((b) => b.name === bucket())) return false;
    const { error } = await client_().storage.createBucket(bucket(), {
      public: true,
      fileSizeLimit: 5 * 1024 * 1024,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    });
    if (error) throw new Error(`Could not create bucket: ${error.message}`);
    return true;
  },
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
