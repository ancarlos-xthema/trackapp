import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = "https://oqegeucbpbsktsniympx.supabase.co"; // Substitua com sua URL
const SUPABASE_KEY = "sb_publishable_pjHb6eufYAnH3ATIrJ9KhA_QegT-HHL"; // Substitua com sua Anon Key

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);