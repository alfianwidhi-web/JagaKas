-- ==============================================================================
-- SKEMA DATABASE JAGAKAS (PostgreSQL + Supabase Auth + Row Level Security)
-- ==============================================================================
-- CARA UPDATE DATABASE LAMA:
-- Cukup salin seluruh file ini dan jalankan di Supabase: SQL Editor -> New Query -> Run.
-- Skrip ini otomatis membersihkan tabel lama yang rusak dan membuat struktur baru
-- yang lengkap dan bersih. Akun login Anda di auth.users TIDAK AKAN HILANG!
-- ==============================================================================

-- 0. BERSIHKAN TABEL LAMA SECARA BERSIH (RESET DATABASE LAMA)
DROP TABLE IF EXISTS public.transactions CASCADE;
DROP TABLE IF EXISTS public.budgets CASCADE;
DROP TABLE IF EXISTS public.savings_goals CASCADE;
DROP TABLE IF EXISTS public.user_streaks CASCADE;
DROP TABLE IF EXISTS public.categories CASCADE;
DROP TABLE IF EXISTS public.wallets CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

-- 1. AKTIFKAN EXTENSION UUID (JIKA BELUM AKTIF)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABEL PROFILES (DATA PROFIL & PREFERENSI PENGGUNA)
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT,
    avatar_url TEXT,
    currency VARCHAR(10) DEFAULT 'IDR',
    theme VARCHAR(20) DEFAULT 'light',
    pin_code VARCHAR(10),
    pin_enabled BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. TABEL WALLETS (DOMPET & REKENING KEUANGAN)
CREATE TABLE public.wallets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type VARCHAR(20) DEFAULT 'cash', -- 'cash', 'bank', 'ewallet'
    color VARCHAR(20) DEFAULT '#143d2b',
    initial_balance NUMERIC(15, 2) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. TABEL CATEGORIES (KATEGORI PEMASUKAN & PENGELUARAN)
CREATE TABLE public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type VARCHAR(10) NOT NULL CHECK (type IN ('income', 'expense')),
    icon VARCHAR(30) DEFAULT 'tag',
    color VARCHAR(20) DEFAULT '#2e7d5b',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. TABEL TRANSACTIONS (CATATAN ARUS KAS)
CREATE TABLE public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    type VARCHAR(10) NOT NULL CHECK (type IN ('income', 'expense')),
    amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
    transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. TABEL BUDGETS (PENGATURAN ANGGARAN: HARIAN, MINGGUAN, BULANAN, & MULTI-KATEGORI)
CREATE TABLE public.budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT,
    category_ids JSONB DEFAULT '[]'::jsonb, -- Array ID kategori terpilih (gabungan kategori)
    category_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
    amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
    period VARCHAR(20) DEFAULT 'monthly', -- 'daily', 'weekly', 'monthly', 'custom'
    start_date DATE,
    end_date DATE,
    month_year VARCHAR(7),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. TABEL SAVINGS_GOALS (TARGET DANA IMPIAN / TABUNGAN)
CREATE TABLE public.savings_goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    target_amount NUMERIC(15, 2) NOT NULL CHECK (target_amount > 0),
    current_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    target_date DATE,
    icon VARCHAR(30) DEFAULT 'piggy-bank',
    is_completed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. TABEL USER_STREAKS (KONSISTENSI PENCATATAN HARIAN GAYA TIKTOK)
CREATE TABLE public.user_streaks (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    current_streak INT DEFAULT 0,
    longest_streak INT DEFAULT 0,
    last_activity_date DATE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- PEMBUATAN INDEKS PERFORMA QUERY
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_wallets_user ON public.wallets(user_id);
CREATE INDEX IF NOT EXISTS idx_categories_user ON public.categories(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON public.transactions(user_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_wallet ON public.transactions(wallet_id);
CREATE INDEX IF NOT EXISTS idx_budgets_user_month ON public.budgets(user_id, month_year);
CREATE INDEX IF NOT EXISTS idx_savings_user ON public.savings_goals(user_id);

-- ==============================================================================
-- KEAMANAN ROW LEVEL SECURITY (RLS) - DATA TERISOLASI 100% PER PENGGUNA
-- ==============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- PEMBERIAN HAK AKSES ROLE SUPABASE (MENCEGAH ERROR: permission denied)
-- ==============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;

-- 1. Kebijakan RLS untuk profiles
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- 2. Kebijakan RLS untuk wallets
DROP POLICY IF EXISTS "Users can view own wallets" ON public.wallets;
CREATE POLICY "Users can view own wallets" ON public.wallets FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own wallets" ON public.wallets;
CREATE POLICY "Users can insert own wallets" ON public.wallets FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own wallets" ON public.wallets;
CREATE POLICY "Users can update own wallets" ON public.wallets FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own wallets" ON public.wallets;
CREATE POLICY "Users can delete own wallets" ON public.wallets FOR DELETE USING (auth.uid() = user_id);

-- 3. Kebijakan RLS untuk categories
DROP POLICY IF EXISTS "Users can view own categories" ON public.categories;
CREATE POLICY "Users can view own categories" ON public.categories FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own categories" ON public.categories;
CREATE POLICY "Users can insert own categories" ON public.categories FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own categories" ON public.categories;
CREATE POLICY "Users can update own categories" ON public.categories FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own categories" ON public.categories;
CREATE POLICY "Users can delete own categories" ON public.categories FOR DELETE USING (auth.uid() = user_id);

-- 4. Kebijakan RLS untuk transactions
DROP POLICY IF EXISTS "Users can view own transactions" ON public.transactions;
CREATE POLICY "Users can view own transactions" ON public.transactions FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own transactions" ON public.transactions;
CREATE POLICY "Users can insert own transactions" ON public.transactions FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own transactions" ON public.transactions;
CREATE POLICY "Users can update own transactions" ON public.transactions FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own transactions" ON public.transactions;
CREATE POLICY "Users can delete own transactions" ON public.transactions FOR DELETE USING (auth.uid() = user_id);

-- 5. Kebijakan RLS untuk budgets
DROP POLICY IF EXISTS "Users can view own budgets" ON public.budgets;
CREATE POLICY "Users can view own budgets" ON public.budgets FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own budgets" ON public.budgets;
CREATE POLICY "Users can insert own budgets" ON public.budgets FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own budgets" ON public.budgets;
CREATE POLICY "Users can update own budgets" ON public.budgets FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own budgets" ON public.budgets;
CREATE POLICY "Users can delete own budgets" ON public.budgets FOR DELETE USING (auth.uid() = user_id);

-- 6. Kebijakan RLS untuk savings_goals
DROP POLICY IF EXISTS "Users can view own savings goals" ON public.savings_goals;
CREATE POLICY "Users can view own savings goals" ON public.savings_goals FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own savings goals" ON public.savings_goals;
CREATE POLICY "Users can insert own savings goals" ON public.savings_goals FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own savings goals" ON public.savings_goals;
CREATE POLICY "Users can update own savings goals" ON public.savings_goals FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own savings goals" ON public.savings_goals;
CREATE POLICY "Users can delete own savings goals" ON public.savings_goals FOR DELETE USING (auth.uid() = user_id);

-- 7. Kebijakan RLS untuk user_streaks
DROP POLICY IF EXISTS "Users can view own streak" ON public.user_streaks;
CREATE POLICY "Users can view own streak" ON public.user_streaks FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own streak" ON public.user_streaks;
CREATE POLICY "Users can insert own streak" ON public.user_streaks FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own streak" ON public.user_streaks;
CREATE POLICY "Users can update own streak" ON public.user_streaks FOR UPDATE USING (auth.uid() = user_id);

-- ==============================================================================
-- TRIGGER OTOMATIS: AUTO-SEED DATA SAAT PENGGUNA BARU LOGIN GOOGLE OAUTH
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
    new_user_name TEXT;
    new_avatar TEXT;
BEGIN
    -- Ambil nama dan avatar dari metadata Google OAuth jika tersedia
    new_user_name := COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1));
    new_avatar := COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', '');

    -- 1. Buat profil pengguna
    INSERT INTO public.profiles (id, full_name, avatar_url, currency, theme)
    VALUES (NEW.id, new_user_name, new_avatar, 'IDR', 'light')
    ON CONFLICT (id) DO NOTHING;

    -- 2. Buat data streak awal
    INSERT INTO public.user_streaks (user_id, current_streak, longest_streak)
    VALUES (NEW.id, 0, 0)
    ON CONFLICT (user_id) DO NOTHING;

    -- 3. Buat dompet bawaan (Default Wallets)
    INSERT INTO public.wallets (user_id, name, type, color, initial_balance) VALUES
    (NEW.id, 'Dompet Tunai', 'cash', '#143d2b', 0),
    (NEW.id, 'Rekening Bank', 'bank', '#1d573d', 0),
    (NEW.id, 'E-Wallet', 'ewallet', '#2e7d5b', 0);

    -- 4. Buat kategori pemasukan bawaan
    INSERT INTO public.categories (user_id, name, type, icon, color) VALUES
    (NEW.id, 'Gaji Bulanan', 'income', 'briefcase', '#15803d'),
    (NEW.id, 'Bonus & THR', 'income', 'gift', '#16a34a'),
    (NEW.id, 'Hasil Usaha / Freelance', 'income', 'laptop', '#22c55e'),
    (NEW.id, 'Investasi & Dividen', 'income', 'trending-up', '#059669'),
    (NEW.id, 'Pemasukan Lain-lain', 'income', 'plus-circle', '#10b981');

    -- 5. Buat kategori pengeluaran bawaan
    INSERT INTO public.categories (user_id, name, type, icon, color) VALUES
    (NEW.id, 'Makanan & Minuman', 'expense', 'utensils', '#b91c1c'),
    (NEW.id, 'Transportasi & Bensin', 'expense', 'car', '#c2410c'),
    (NEW.id, 'Kebutuhan Rumah & Belanja', 'expense', 'shopping-bag', '#d97706'),
    (NEW.id, 'Tagihan & Langganan', 'expense', 'file-text', '#b45309'),
    (NEW.id, 'Hiburan & Liburan', 'expense', 'film', '#9333ea'),
    (NEW.id, 'Kesehatan & Obat', 'expense', 'activity', '#0284c7'),
    (NEW.id, 'Pendidikan & Kursus', 'expense', 'book-open', '#0891b2'),
    (NEW.id, 'Sedekah & Donasi', 'expense', 'heart', '#4338ca'),
    (NEW.id, 'Pengeluaran Lain-lain', 'expense', 'more-horizontal', '#64748b');

    RETURN NEW;
END;
$$;

-- Pasang trigger pada tabel auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- 9. SEED OTOMATIS UNTUK PENGGUNA YANG SUDAH TERDAFTAR SEBELUM TRIGGER INI DIBUAT
-- ==============================================================================
DO $$
DECLARE
    u RECORD;
BEGIN
    FOR u IN SELECT id, email, raw_user_meta_data FROM auth.users LOOP
        -- Buat Profil jika belum ada
        INSERT INTO public.profiles (id, full_name, currency, theme)
        VALUES (u.id, COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1), 'Pengguna JagaKas'), 'IDR', 'light')
        ON CONFLICT (id) DO NOTHING;

        -- Buat Streak jika belum ada
        INSERT INTO public.user_streaks (user_id, current_streak, longest_streak)
        VALUES (u.id, 0, 0)
        ON CONFLICT (user_id) DO NOTHING;

        -- Buat 3 Dompet Bawaan jika belum ada
        IF NOT EXISTS (SELECT 1 FROM public.wallets WHERE user_id = u.id) THEN
            INSERT INTO public.wallets (user_id, name, type, color, initial_balance) VALUES
            (u.id, 'Dompet Tunai', 'cash', '#143d2b', 0),
            (u.id, 'Rekening Bank', 'bank', '#1d573d', 0),
            (u.id, 'E-Wallet', 'ewallet', '#2e7d5b', 0);
        END IF;

        -- Buat Kategori Bawaan jika belum ada
        IF NOT EXISTS (SELECT 1 FROM public.categories WHERE user_id = u.id) THEN
            INSERT INTO public.categories (user_id, name, type, icon, color) VALUES
            (u.id, 'Gaji Bulanan', 'income', 'briefcase', '#15803d'),
            (u.id, 'Bonus & THR', 'income', 'gift', '#16a34a'),
            (u.id, 'Hasil Usaha', 'income', 'laptop', '#22c55e'),
            (u.id, 'Investasi', 'income', 'trending-up', '#059669'),
            (u.id, 'Makanan & Minuman', 'expense', 'utensils', '#b91c1c'),
            (u.id, 'Transportasi & Bensin', 'expense', 'car', '#c2410c'),
            (u.id, 'Kebutuhan Rumah', 'expense', 'shopping-bag', '#d97706'),
            (u.id, 'Tagihan & Langganan', 'expense', 'file-text', '#b45309'),
            (u.id, 'Hiburan & Liburan', 'expense', 'film', '#9333ea'),
            (u.id, 'Kesehatan', 'expense', 'activity', '#0284c7');
        END IF;
    END LOOP;
END;
$$;
