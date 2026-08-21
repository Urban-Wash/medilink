// Supabase client configuration
import { createClient } from '@supabase/supabase-js';

// TODO: Replace these with your actual Supabase project credentials
const SUPABASE_URL = 'https://YOUR_PROJECT_ID.supabase.co';
const SUPABASE_ANON_KEY = 'YOUR_ANON_KEY';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Helper function to get current user
export const getCurrentUser = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
};

// Helper function to get user role
export const getUserRole = async () => {
  const { data, error } = await supabase.rpc('get_user_role');
  if (error) {
    console.error('Error getting user role:', error);
    return 'public';
  }
  return data || 'public';
};

// Helper function to check if user is verified
export const checkVerificationStatus = async (role) => {
  const table = role === 'wholesaler' ? 'wholesalers' : 'retailers';
  const { data, error } = await supabase
    .from(table)
    .select('verification_status')
    .eq('user_id', (await getCurrentUser())?.id)
    .single();
  
  if (error) return null;
  return data?.verification_status;
};
