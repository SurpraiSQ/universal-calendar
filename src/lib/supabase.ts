import 'react-native-url-polyfill/auto';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';

// Public project URL and publishable key are safe in a distributed app.
// All user data is restricted by authenticated PostgreSQL RLS policies.
// NEVER put sb_secret/service_role/database credentials in EXPO_PUBLIC_*.
// Built-in public client configuration allows testing without manually copying a .env file.
// This is a publishable key, NOT a database secret or service-role key.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://tcsswqrcasoitoeatimc.supabase.co';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_LrpgK5ud4aSvpZNfpDBq4A_dNYAeV-c";
export const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) &&
  (key.startsWith('sb_publishable_') || key.startsWith('eyJ'));

const authStorage = {
  getItem: (name: string) => SecureStore.getItemAsync(name),
  setItem: (name: string, value: string) => SecureStore.setItemAsync(name, value),
  removeItem: (name: string) => SecureStore.deleteItemAsync(name),
};

export const supabase = configured
  ? createClient(url, key, {
      auth: {
        storage: authStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;
