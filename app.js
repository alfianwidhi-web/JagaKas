/**
 * ==============================================================================
 * JAGAKAS - LOGIKA UTAMA APLIKASI WEB KEUANGAN PRIBADI (MULTI-USER + SUPABASE)
 * ==============================================================================
 * Ditenagai oleh:
 * - Supabase JS v2 (Google OAuth, Email/Password, PostgreSQL Cloud, RLS)
 * - Chart.js (Grafik visual arus kas dan kategori pengeluaran)
 * - Desain Organik Anti-AI Slop & Mobile Thumb-Friendly
 * ==============================================================================
 */

(function () {
  'use strict';
  try {

    // ==============================================================================
    // 1. KONFIGURASI SUPABASE
    // ==============================================================================
    const SUPABASE_URL = 'https://nphvmxihylxgfznknvco.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5waHZteGloeWx4Z2Z6bmtudmNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0OTY3MzQsImV4cCI6MjExMTA3MjczNH0.VyK9WXUuOhUXDsz9XRsW8N_S7mwVutrRMcQTOW2RqSw';

    // Kunci Supabase pengguna sudah terkonfigurasi dan aktif
    const isSupabaseConfigured = true;

    let supabase = null;

    function initSupabase() {
      if (!supabase && isSupabaseConfigured && typeof window !== 'undefined' && window.supabase && window.supabase.createClient) {
        try {
          supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            auth: {
              persistSession: true,
              autoRefreshToken: true,
              detectSessionInUrl: true
            }
          });
          console.info('JagaKas: Supabase Client terhubung.');
        } catch (e) {
          console.warn('JagaKas: Inisialisasi Supabase:', e);
        }
      }
      return supabase;
    }

    // Modern In-App Toast Handler (Pengganti alert() standar browser yang memblokir layar)
    function alert(msg, customType, customTitle) {
      var type = customType || 'info';
      var lower = String(msg).toLowerCase();
      if (lower.includes('berhasil') || lower.includes('sukses')) type = 'success';
      else if (lower.includes('gagal') || lower.includes('kesalahan') || lower.includes('salah') || lower.includes('belum')) type = 'error';
      else if (lower.includes('harap') || lower.includes('perhatian') || lower.includes('peringatan') || lower.includes('wajib')) type = 'warning';
      if (typeof window !== 'undefined' && window.showToast) {
        window.showToast(msg, type, customTitle);
      } else if (typeof window !== 'undefined' && window.alert) {
        window.alert(msg);
      }
    }

    // ==============================================================================
    // 2. STATE APLIKASI
    // ==============================================================================
    let currentUser = null;
    let isDemoMode = false;

    let userProfile = {
      full_name: 'Pengguna JagaKas',
      currency: 'IDR',
      theme: 'light',
      pin_enabled: false,
      pin_code: ''
    };

    let wallets = [];
    let categories = [];
    let transactions = [];
    let budgets = [];
    let savingsGoals = [];
    let userStreak = { current_streak: 0, longest_streak: 0, last_activity_date: null };

    // UI State Finora Style
    let isBalanceHidden = false;
    let analyticsPeriod = 'month';
    let goalsTab = 'active';
    let currentLang = 'id';
    try {
      currentLang = localStorage.getItem('jagakas_lang') || 'id';
    } catch (e) { }

    // Chart.js instances
    let cashflowChart = null;
    let categoriesChart = null;

    // ==============================================================================
    // 3. FUNGSI DEMO INSTAN (TERSEDIA DI WINDOW KAPAN SAJA)
    // ==============================================================================
    function enterDemoMode() {
      console.info('JagaKas: Membuka Mode Demo...');
      isDemoMode = true;
      currentUser = { id: 'demo-user-123', email: 'demo@jagakas.app' };
      userProfile = {
        full_name: 'Alfian Widhi (Mode Demo)',
        currency: 'IDR',
        theme: 'light',
        pin_enabled: false,
        pin_code: ''
      };

      wallets = [
        { id: 'w1', name: 'Dompet Tunai', type: 'cash', initial_balance: 500000, color: '#143d2b' },
        { id: 'w2', name: 'BCA Rekening Utama', type: 'bank', initial_balance: 12500000, color: '#1d573d' },
        { id: 'w3', name: 'GoPay / OVO', type: 'ewallet', initial_balance: 750000, color: '#2e7d5b' }
      ];

      categories = [
        { id: 'c1', name: 'Gaji Bulanan', type: 'income', color: '#15803d' },
        { id: 'c2', name: 'Freelance & Usaha', type: 'income', color: '#22c55e' },
        { id: 'c3', name: 'Makanan & Minuman', type: 'expense', color: '#b91c1c' },
        { id: 'c4', name: 'Transport & Bensin', type: 'expense', color: '#c2410c' },
        { id: 'c5', name: 'Tagihan & Rumah', type: 'expense', color: '#d97706' },
        { id: 'c6', name: 'Hiburan & Liburan', type: 'expense', color: '#9333ea' }
      ];

      const today = new Date().toISOString().split('T')[0];
      transactions = [
        { id: 't1', type: 'income', amount: 8500000, wallet_id: 'w2', category_id: 'c1', transaction_date: today, notes: 'Gaji Pokok Awal Bulan' },
        { id: 't2', type: 'expense', amount: 45000, wallet_id: 'w1', category_id: 'c3', transaction_date: today, notes: 'Makan siang nasi padang' },
        { id: 't3', type: 'expense', amount: 250000, wallet_id: 'w3', category_id: 'c5', transaction_date: today, notes: 'Bayar internet wifi' },
        { id: 't4', type: 'expense', amount: 120000, wallet_id: 'w2', category_id: 'c4', transaction_date: today, notes: 'Isi bensin kendaraan' }
      ];

      budgets = [
        { id: 'b1', category_id: 'c3', monthly_limit: 1500000, month_year: today.substring(0, 7) },
        { id: 'b2', category_id: 'c5', monthly_limit: 1000000, month_year: today.substring(0, 7) }
      ];

      savingsGoals = [
        { id: 's1', name: 'Dana Darurat 6 Bulan', target_amount: 15000000, current_amount: 8500000, target_date: '2026-12-31' },
        { id: 's2', name: 'Upgrade Laptop Baru', target_amount: 18000000, current_amount: 6000000, target_date: '2027-04-01' }
      ];

      userStreak = {
        current_streak: 5,
        longest_streak: 12,
        last_activity_date: today
      };

      closeModal('modal-auth');
      showAppLayout();
      loadAllUserData();
    }

    // Buka tampilan utama aplikasi
    function showAppLayout() {
      const landing = document.getElementById('landing-section');
      const app = document.getElementById('app-shell');
      const mobileNav = document.getElementById('mobile-nav');

      if (landing) landing.style.setProperty('display', 'none', 'important');
      if (app) app.style.setProperty('display', 'flex', 'important');
      if (mobileNav) {
        mobileNav.style.display = (window.innerWidth < 860) ? 'flex' : 'none';
      }

      const tagDemo = document.getElementById('demo-mode-tag');
      if (tagDemo) {
        tagDemo.style.display = isDemoMode ? 'inline-block' : 'none';
      }

      safeRenderIcons();
    }

    // Buka landing page
    function showLandingPage() {
      const landing = document.getElementById('landing-section');
      const app = document.getElementById('app-shell');
      const mobileNav = document.getElementById('mobile-nav');

      if (landing) landing.style.setProperty('display', 'flex', 'important');
      if (app) app.style.setProperty('display', 'none', 'important');
      if (mobileNav) mobileNav.style.setProperty('display', 'none', 'important');

      safeRenderIcons();
    }

    // ==============================================================================
    // 4. AUTENTIKASI SUPABASE (GOOGLE OAUTH & EMAIL)
    // ==============================================================================
    function handleLoginClick() {
      // Buka modal login agar pengguna dapat memilih Google atau Email & Password
      openModal('modal-auth');
    }

    async function loginWithGoogle() {
      const client = initSupabase();
      if (!client) {
        showToast('Koneksi Supabase belum aktif. Pastikan kunci API sudah benar di file app.js.', 'error', 'Koneksi Gagal');
        return;
      }

      if (window.location.protocol === 'file:') {
        showToast('Google Login tidak dapat berjalan via file://. Jalankan web server (npx serve / Live Server) atau gunakan Mode Demo.', 'warning', 'Mode Pengujian');
        openModal('modal-auth');
        return;
      }

      const redirectUrl = window.location.origin + window.location.pathname;
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl
        }
      });

      if (error) {
        showToast('Gagal login Google: ' + error.message, 'error', 'Login Gagal');
      }
    }

    async function loginWithEmail(email, password) {
      const client = initSupabase();
      if (!client) {
        showToast('Koneksi Supabase belum aktif.', 'error', 'Koneksi Gagal');
        return;
      }

      try {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) {
          showToast('Gagal masuk: ' + error.message, 'error', 'Login Gagal');
          return;
        }
        if (data && data.user) {
          currentUser = data.user;
          isDemoMode = false;
          closeModal('modal-auth');
          await onUserAuthenticated();
          showToast('Selamat datang kembali di JagaKas!', 'success', 'Berhasil Masuk');
        }
      } catch (err) {
        showToast('Terjadi kesalahan saat masuk: ' + err.message, 'error', 'Kesalahan');
      }
    }

    async function signupWithEmail(email, password) {
      const client = initSupabase();
      if (!client) {
        showToast('Koneksi Supabase belum aktif.', 'error', 'Koneksi Gagal');
        return;
      }

      try {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: email.split('@')[0] }
          }
        });
        if (error) {
          showToast('Gagal mendaftar: ' + error.message, 'error', 'Pendaftaran Gagal');
          return;
        }
        showToast('Pendaftaran berhasil! Akun Anda telah dibuat.', 'success', 'Akun Dibuat');
        if (data && data.user && data.session) {
          currentUser = data.user;
          isDemoMode = false;
          closeModal('modal-auth');
          await onUserAuthenticated();
        }
      } catch (err) {
        showToast('Terjadi kesalahan saat mendaftar: ' + err.message, 'error', 'Kesalahan');
      }
    }

    async function logoutUser() {
      const confirmed = await showConfirm('Apakah Anda yakin ingin keluar dari akun JagaKas?', {
        title: 'Keluar Akun',
        okText: 'Ya, Keluar',
        cancelText: 'Batal',
        isDanger: true
      });
      if (confirmed) {
        const client = initSupabase();
        if (client && !isDemoMode) {
          try {
            await client.auth.signOut();
          } catch (e) {
            console.warn('Signout warning:', e);
          }
        }
        currentUser = null;
        isDemoMode = false;
        showLandingPage();
        showToast('Anda telah keluar dari akun JagaKas.', 'info', 'Berhasil Keluar');
      }
    }

    async function checkAuthSession() {
      const client = initSupabase();

      if (!client) {
        showLandingPage();
        return;
      }

      try {
        const { data: { session }, error } = await client.auth.getSession();

        if (error) {
          console.warn('Pengecekan sesi auth:', error.message);
          showLandingPage();
          return;
        }

        if (session && session.user) {
          currentUser = session.user;
          isDemoMode = false;
          await onUserAuthenticated();
        } else {
          showLandingPage();
        }

        client.auth.onAuthStateChange(async (event, session) => {
          if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session) {
            currentUser = session.user;
            isDemoMode = false;
            await onUserAuthenticated();
          } else if (event === 'SIGNED_OUT') {
            currentUser = null;
            isDemoMode = false;
            showLandingPage();
          }
        });

      } catch (err) {
        console.warn('Auth check exception:', err);
        showLandingPage();
      }
    }

    async function onUserAuthenticated() {
      showAppLayout();
      await loadAllUserData();
      checkPinLock();
    }

    // ==============================================================================
    // 5. AMBIL DATA DARI DATABASE SUPABASE (POSTGRESQL + RLS)
    // ==============================================================================
    async function loadAllUserData() {
      if (isDemoMode) {
        renderAllViewsSafely();
        return;
      }

      if (!currentUser) return;
      const client = initSupabase();

      if (client) {
        try {
          // 1. Profil Pengguna
          const { data: prof, error: profErr } = await client.from('profiles').select('*').eq('id', currentUser.id).maybeSingle();
          if (profErr && (profErr.code === '42P01' || profErr.message?.includes('does not exist'))) {
            showToast('Tabel database belum dibuat di Supabase! Jalankan seluruh isi file schema.sql di SQL Editor Supabase.', 'warning', 'Database Belum Siap');
            renderAllViewsSafely();
            return;
          }

          if (prof) {
            userProfile = { ...userProfile, ...prof };
          } else {
            const newName = currentUser.user_metadata?.full_name || currentUser.user_metadata?.name || currentUser.email?.split('@')[0] || 'Pengguna JagaKas';
            await client.from('profiles').upsert({ id: currentUser.id, full_name: newName, currency: 'IDR', theme: 'light' });
            userProfile.full_name = newName;
          }

          // 2. Wallets
          let { data: wList, error: wErr } = await client.from('wallets').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: true });

          // AUTO-SEED: Jika pengguna baru belum memiliki dompet di database
          if (!wList || wList.length === 0) {
            await seedDefaultDataIfEmpty(currentUser.id);
            const retry = await client.from('wallets').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: true });
            wList = retry.data || [];
          }
          wallets = wList || [];

          // 3. Categories
          let { data: cList } = await client.from('categories').select('*').eq('user_id', currentUser.id).order('name', { ascending: true });
          if (!cList || cList.length === 0) {
            await seedDefaultCategoriesIfEmpty(currentUser.id);
            const retryCat = await client.from('categories').select('*').eq('user_id', currentUser.id).order('name', { ascending: true });
            cList = retryCat.data || [];
          }
          categories = cList || [];

          // 4. Transactions
          const { data: tList } = await client.from('transactions').select('*').eq('user_id', currentUser.id).order('transaction_date', { ascending: false });
          transactions = tList || [];

          // 5. Budgets
          const { data: bList } = await client.from('budgets').select('*').eq('user_id', currentUser.id);
          budgets = bList || [];

          // 6. Savings Goals
          const { data: sList } = await client.from('savings_goals').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: true });
          savingsGoals = sList || [];

          // 7. Streak Harian
          const { data: strk } = await client.from('user_streaks').select('*').eq('user_id', currentUser.id).maybeSingle();
          if (strk) userStreak = strk;

        } catch (e) {
          console.warn('Error fetching Supabase data:', e);
        }
      }

      renderAllViewsSafely();
    }

    // Render seluruh view dengan proteksi try-catch terpisah
    function renderAllViewsSafely() {
      const tasks = [
        ['UserProfile', renderUserProfile],
        ['StreakBanner', renderStreakBanner],
        ['FinanceMetrics', renderFinanceMetrics],
        ['RecentTransactions', renderRecentTransactions],
        ['DashboardBudgets', renderDashboardBudgets],
        ['DashboardSavings', renderDashboardSavings],
        ['AnalyticsView', renderAnalyticsView],
        ['BudgetingView', renderBudgetingView],
        ['SavingsView', renderSavingsView],
        ['ReportsView', renderReportsView],
        ['DropdownOptions', renderDropdownOptions],
        ['Charts', renderCharts]
      ];

      tasks.forEach(([name, fn]) => {
        try {
          fn();
        } catch (err) {
          console.warn(`Render warning on ${name}:`, err);
        }
      });
    }

    // Bantuan Inisialisasi Otomatis (Auto-Seed Fallback)
    async function seedDefaultDataIfEmpty(userId) {
      const client = initSupabase();
      if (!client) return;

      try {
        await client.from('wallets').insert([
          { user_id: userId, name: 'Dompet Tunai', type: 'cash', color: '#143d2b', initial_balance: 0 },
          { user_id: userId, name: 'Rekening Bank', type: 'bank', color: '#1d573d', initial_balance: 0 },
          { user_id: userId, name: 'E-Wallet', type: 'ewallet', color: '#2e7d5b', initial_balance: 0 }
        ]);

        await client.from('categories').insert([
          { user_id: userId, name: 'Gaji Bulanan', type: 'income', icon: 'briefcase', color: '#15803d' },
          { user_id: userId, name: 'Bonus & THR', type: 'income', icon: 'gift', color: '#16a34a' },
          { user_id: userId, name: 'Hasil Usaha', type: 'income', icon: 'laptop', color: '#22c55e' },
          { user_id: userId, name: 'Makanan & Minuman', type: 'expense', icon: 'utensils', color: '#b91c1c' },
          { user_id: userId, name: 'Transportasi & Bensin', type: 'expense', icon: 'car', color: '#c2410c' },
          { user_id: userId, name: 'Kebutuhan Rumah', type: 'expense', icon: 'shopping-bag', color: '#d97706' },
          { user_id: userId, name: 'Tagihan & Langganan', type: 'expense', icon: 'file-text', color: '#b45309' },
          { user_id: userId, name: 'Hiburan & Liburan', type: 'expense', icon: 'film', color: '#9333ea' }
        ]);

        await client.from('user_streaks').upsert({
          user_id: userId,
          current_streak: 0,
          longest_streak: 0
        });
      } catch (err) {
        console.warn('Auto seed warning:', err);
      }
    }

    async function seedDefaultCategoriesIfEmpty(userId) {
      const client = initSupabase();
      if (!client) return;

      try {
        await client.from('categories').insert([
          { user_id: userId, name: 'Gaji Bulanan', type: 'income', icon: 'briefcase', color: '#15803d' },
          { user_id: userId, name: 'Bonus & THR', type: 'income', icon: 'gift', color: '#16a34a' },
          { user_id: userId, name: 'Hasil Usaha', type: 'income', icon: 'laptop', color: '#22c55e' },
          { user_id: userId, name: 'Makanan & Minuman', type: 'expense', icon: 'utensils', color: '#b91c1c' },
          { user_id: userId, name: 'Transportasi & Bensin', type: 'expense', icon: 'car', color: '#c2410c' },
          { user_id: userId, name: 'Kebutuhan Rumah', type: 'expense', icon: 'shopping-bag', color: '#d97706' },
          { user_id: userId, name: 'Tagihan & Langganan', type: 'expense', icon: 'file-text', color: '#b45309' },
          { user_id: userId, name: 'Hiburan & Liburan', type: 'expense', icon: 'film', color: '#9333ea' }
        ]);
      } catch (err) {
        console.warn('Auto seed categories warning:', err);
      }
    }

    // ==============================================================================
    // 6. PERHITUNGAN SALDO DOMPET & TOTAL SALDO BERSIH (INTERACTIVE CARD)
    // ==============================================================================
    function calculateWalletBalances() {
      return wallets.map(w => {
        const wInitial = Number(w.initial_balance || 0);
        const wIncomes = transactions
          .filter(t => t.wallet_id === w.id && t.type === 'income')
          .reduce((sum, t) => sum + Number(t.amount || 0), 0);
        const wExpenses = transactions
          .filter(t => t.wallet_id === w.id && t.type === 'expense')
          .reduce((sum, t) => sum + Number(t.amount || 0), 0);

        const currentBalance = wInitial + wIncomes - wExpenses;
        return {
          ...w,
          currentBalance
        };
      });
    }

    function toggleBalanceVisibility() {
      isBalanceHidden = !isBalanceHidden;
      const eyeIcon = document.getElementById('icon-balance-eye');
      if (eyeIcon) {
        eyeIcon.setAttribute('data-feather', isBalanceHidden ? 'eye-off' : 'eye');
        safeRenderIcons();
      }
      renderFinanceMetrics();
    }

    function renderFinanceMetrics() {
      const calculatedWallets = calculateWalletBalances();
      const netTotal = calculatedWallets.reduce((acc, w) => acc + w.currentBalance, 0);

      const now = new Date();
      const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      const monthIncomes = transactions
        .filter(t => t.type === 'income' && t.transaction_date && t.transaction_date.startsWith(currentMonthStr))
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);

      const monthExpenses = transactions
        .filter(t => t.type === 'expense' && t.transaction_date && t.transaction_date.startsWith(currentMonthStr))
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);

      const monthDelta = monthIncomes - monthExpenses;
      const netEl = document.getElementById('stat-net-balance');
      const deltaEl = document.getElementById('balance-card-delta');
      const incEl = document.getElementById('stat-month-income');
      const expEl = document.getElementById('stat-month-expense');

      if (netEl) netEl.textContent = isBalanceHidden ? 'Rp ••••••••' : formatCurrency(netTotal);
      if (deltaEl) {
        const sign = monthDelta >= 0 ? '+' : '-';
        deltaEl.innerHTML = `<i data-feather="${monthDelta >= 0 ? 'trending-up' : 'trending-down'}" style="width: 13px; height: 13px;"></i><span>${sign}${formatCurrency(Math.abs(monthDelta))} bulan ini</span>`;
        safeRenderIcons();
      }
      if (incEl) incEl.textContent = `+${formatShortNumber(monthIncomes)}`;
      if (expEl) expEl.textContent = `-${formatShortNumber(monthExpenses)}`;

      renderFinancialHealth(monthIncomes, monthExpenses);
    }

    function openWalletsDetailModal() {
      const calculatedWallets = calculateWalletBalances();
      const container = document.getElementById('wallets-breakdown-container');
      const sumEl = document.getElementById('breakdown-total-sum');

      if (!container) return;

      if (!calculatedWallets.length) {
        container.innerHTML = `<div class="empty-state">Belum ada dompet aktif. Tambahkan di menu Pengaturan.</div>`;
        if (sumEl) sumEl.textContent = formatCurrency(0);
        openModal('modal-wallets-detail');
        return;
      }

      let html = '';
      let grandTotal = 0;

      calculatedWallets.forEach(w => {
        grandTotal += w.currentBalance;
        const typeLabel = w.type === 'cash' ? 'Uang Tunai (Cash)' : w.type === 'bank' ? 'Rekening Bank' : 'Dompet Digital (E-Wallet)';

        html += `
      <div class="wallet-detail-item">
        <div class="wallet-detail-left">
          <div class="wallet-badge-icon" style="background-color: ${w.color || '#143d2b'}; color: #fff;">
            <i data-feather="${w.type === 'cash' ? 'dollar-sign' : w.type === 'bank' ? 'credit-card' : 'smartphone'}" style="width: 18px; height: 18px;"></i>
          </div>
          <div>
            <div class="wallet-detail-name">${escapeHTML(w.name)}</div>
            <div class="wallet-detail-type">${typeLabel}</div>
          </div>
        </div>
        <div class="wallet-detail-balance tabular-nums ${w.currentBalance < 0 ? 'color: var(--expense-red);' : ''}">
          ${formatCurrency(w.currentBalance)}
        </div>
      </div>
    `;
      });

      container.innerHTML = html;
      if (sumEl) sumEl.textContent = formatCurrency(grandTotal);

      safeRenderIcons();
      openModal('modal-wallets-detail');
    }

    // ==============================================================================
    // 7. STREAK API HARIAN (TIKTOK STYLE)
    // ==============================================================================
    function renderStreakBanner() {
      const streakIcon = document.getElementById('streak-icon');
      const streakBadge = document.getElementById('streak-badge');
      const streakTitle = document.getElementById('streak-title');
      const streakDesc = document.getElementById('streak-desc');

      const todayStr = new Date().toISOString().split('T')[0];
      const isRecordedToday = transactions.some(t => t.transaction_date === todayStr);

      const streakDays = userStreak.current_streak || 0;
      if (streakBadge) {
        streakBadge.textContent = String(streakDays);
      }

      if (isRecordedToday) {
        if (streakIcon) streakIcon.classList.add('active');
        if (streakTitle) streakTitle.textContent = 'Api Konsistensi Membara';
        if (streakDesc) streakDesc.textContent = `Luar biasa! Rekor konsistensi pencatatan Anda aktif di angka ${streakDays}.`;
      } else {
        if (streakIcon) streakIcon.classList.remove('active');
        if (streakTitle) streakTitle.textContent = 'Pemicu Konsistensi';
        if (streakDesc) streakDesc.textContent = 'Catat minimal 1 transaksi hari ini agar api konsistensi tetap menyala.';
      }
    }

    async function updateStreakOnNewTransaction(transactionDate) {
      const todayStr = new Date().toISOString().split('T')[0];
      if (transactionDate !== todayStr) return;

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      let newCurrent = userStreak.current_streak || 0;
      if (userStreak.last_activity_date === todayStr) {
        return;
      } else if (userStreak.last_activity_date === yesterdayStr) {
        newCurrent += 1;
      } else {
        newCurrent = 1;
      }

      const newLongest = Math.max(newCurrent, userStreak.longest_streak || 0);

      userStreak.current_streak = newCurrent;
      userStreak.longest_streak = newLongest;
      userStreak.last_activity_date = todayStr;

      const client = initSupabase();
      if (client && currentUser && !isDemoMode) {
        try {
          await client.from('user_streaks').upsert({
            user_id: currentUser.id,
            current_streak: newCurrent,
            longest_streak: newLongest,
            last_activity_date: todayStr,
            updated_at: new Date()
          });
        } catch (e) {
          console.warn('Gagal menyimpan streak ke Supabase:', e);
        }
      }

      renderStreakBanner();
    }

    // ==============================================================================
    // 8. ANALISIS KESEHATAN ARUS KAS (HOME TILE + PROFILE RING)
    // ==============================================================================
    function renderFinancialHealth(income, expense) {
      const titleEl = document.getElementById('health-title');
      const adviceEl = document.getElementById('health-advice');
      const ringPctEl = document.getElementById('health-badge-pct');
      const ringCircle = document.getElementById('health-ring-circle');
      const homeRatioEl = document.getElementById('home-savings-ratio');
      const homeStatusEl = document.getElementById('home-health-status');

      let ratio = 0;
      if (income > 0) {
        ratio = Math.round(((income - expense) / income) * 100);
      }

      // Hitung skor kesehatan 0-100 untuk ring di Profile
      let healthScore = 0;
      if (income === 0 && expense === 0) {
        healthScore = 0;
      } else if (ratio >= 30) {
        healthScore = Math.min(98, 85 + Math.round((ratio - 30) / 5));
      } else if (ratio >= 10) {
        healthScore = 70 + Math.round((ratio - 10) * 0.75);
      } else if (ratio >= 0) {
        healthScore = 50 + ratio * 2;
      } else {
        healthScore = Math.max(15, 45 + ratio);
      }

      if (homeRatioEl) {
        homeRatioEl.textContent = `${ratio}%`;
        homeRatioEl.style.color = ratio >= 20 ? 'var(--income-green)' : ratio >= 0 ? 'var(--warning-amber)' : 'var(--expense-red)';
      }

      if (income === 0 && expense === 0) {
        if (titleEl) titleEl.textContent = 'Mulai Mencatat';
        if (adviceEl) adviceEl.textContent = 'Catat pemasukan dan pengeluaran harian untuk melihat evaluasi finansial.';
        if (homeStatusEl) homeStatusEl.textContent = 'Baru';
      } else if (ratio >= 20) {
        if (titleEl) titleEl.textContent = 'Sangat Prima';
        if (adviceEl) adviceEl.textContent = 'Teruskan! Arus kas surplus tinggi dan berada di jalur yang sehat.';
        if (homeStatusEl) homeStatusEl.textContent = 'Prima';
      } else if (ratio >= 0) {
        if (titleEl) titleEl.textContent = 'Waspada';
        if (adviceEl) adviceEl.textContent = 'Pengeluaran mendekati pemasukan. Tinjau kembali belanja non-esensial.';
        if (homeStatusEl) homeStatusEl.textContent = 'Waspada';
      } else {
        if (titleEl) titleEl.textContent = 'Defisit';
        if (adviceEl) adviceEl.textContent = 'Pengeluaran lebih besar dari pemasukan. Segera kendalikan arus kas.';
        if (homeStatusEl) homeStatusEl.textContent = 'Defisit';
      }

      if (ringPctEl) ringPctEl.textContent = `${healthScore}%`;
      if (ringCircle) {
        const circumference = 201; // 2 * PI * 32
        const offset = circumference - (circumference * healthScore) / 100;
        ringCircle.style.strokeDashoffset = String(offset);
      }

      safeRenderIcons();
    }

    // ==============================================================================
    // 9. VISUALISASI GRAFIK CHART.JS
    // ==============================================================================
    function renderCharts() {
      if (typeof Chart === 'undefined') {
        return;
      }

      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const textColor = isDark ? '#a2a8a4' : '#5f6561';
      const gridColor = isDark ? '#2e3431' : '#eeece4';

      const ctxCashflow = document.getElementById('chart-cashflow');
      if (ctxCashflow) {
        const monthlyData = getMonthlyCashflowData();
        if (cashflowChart) cashflowChart.destroy();
        try {
          cashflowChart = new Chart(ctxCashflow, {
            type: 'bar',
            data: {
              labels: monthlyData.labels,
              datasets: [
                {
                  label: 'Pemasukan',
                  data: monthlyData.incomes,
                  backgroundColor: '#15803d',
                  borderRadius: 6
                },
                {
                  label: 'Pengeluaran',
                  data: monthlyData.expenses,
                  backgroundColor: '#b91c1c',
                  borderRadius: 6
                }
              ]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: {
                  labels: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 12 } }
                }
              },
              scales: {
                x: {
                  grid: { display: false },
                  ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 11 } }
                },
                y: {
                  grid: { color: gridColor },
                  ticks: {
                    color: textColor,
                    font: { family: 'JetBrains Mono', size: 11 },
                    callback: (val) => formatShortNumber(val)
                  }
                }
              }
            }
          });
        } catch (e) {
          console.warn('Cashflow chart warning:', e);
        }
      }

      const ctxCategory = document.getElementById('chart-categories');
      if (ctxCategory) {
        const catData = getExpenseCategoryData();
        if (categoriesChart) categoriesChart.destroy();
        try {
          categoriesChart = new Chart(ctxCategory, {
            type: 'doughnut',
            data: {
              labels: catData.labels.length ? catData.labels : ['Belum ada data'],
              datasets: [{
                data: catData.amounts.length ? catData.amounts : [1],
                backgroundColor: catData.colors.length ? catData.colors : ['#e2ede7'],
                borderWidth: 2,
                borderColor: isDark ? '#1e2220' : '#ffffff'
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              cutout: '68%',
              plugins: {
                legend: { display: false }
              }
            }
          });
        } catch (e) {
          console.warn('Category chart warning:', e);
        }

        // Render Breakdown Legend di sebelah Donut Chart
        const legendEl = document.getElementById('budget-breakdown-legend');
        if (legendEl) {
          const totalCatAmt = catData.amounts.reduce((a, b) => a + b, 0);
          if (!catData.labels.length || totalCatAmt === 0) {
            legendEl.innerHTML = `<div style="font-size: 0.82rem; color: var(--text-muted);">Belum ada pengeluaran bulan ini.</div>`;
          } else {
            legendEl.innerHTML = catData.labels.slice(0, 6).map((lbl, idx) => {
              const pct = Math.round((catData.amounts[idx] / totalCatAmt) * 100);
              return `
                <div class="breakdown-legend-row">
                  <div style="display: flex; align-items: center;">
                    <span class="legend-dot" style="background: ${catData.colors[idx]};"></span>
                    <span style="color: var(--text-primary); font-weight: 600;">${escapeHTML(lbl)}</span>
                  </div>
                  <span class="tabular-nums" style="color: var(--text-secondary); font-weight: 700;">${pct}%</span>
                </div>
              `;
            }).join('');
          }
        }
      }
    }

    function renderAnalyticsView() {
      const totalEl = document.getElementById('analytics-total-spending');
      const vsEl = document.getElementById('analytics-vs-last');
      const listEl = document.getElementById('analytics-top-categories');
      if (!totalEl && !listEl) return;

      const now = new Date();
      let filtered = transactions.filter(t => t.type === 'expense');

      if (analyticsPeriod === 'week') {
        const weekAgo = new Date();
        weekAgo.setDate(now.getDate() - 7);
        const wStr = weekAgo.toISOString().split('T')[0];
        filtered = filtered.filter(t => t.transaction_date && t.transaction_date >= wStr);
      } else if (analyticsPeriod === 'month') {
        const mStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        filtered = filtered.filter(t => t.transaction_date && t.transaction_date.startsWith(mStr));
      } else if (analyticsPeriod === 'year') {
        const yStr = `${now.getFullYear()}`;
        filtered = filtered.filter(t => t.transaction_date && t.transaction_date.startsWith(yStr));
      } else if (analyticsPeriod === 'custom') {
        const sDate = document.getElementById('analytics-start-date')?.value;
        const eDate = document.getElementById('analytics-end-date')?.value;
        if (sDate && eDate) {
          filtered = filtered.filter(t => t.transaction_date && t.transaction_date >= sDate && t.transaction_date <= eDate);
        }
      }

      const totalSpending = filtered.reduce((sum, t) => sum + Number(t.amount || 0), 0);
      if (totalEl) totalEl.textContent = formatCurrency(totalSpending);

      if (vsEl) {
        if (analyticsPeriod === 'custom') {
          const sDate = document.getElementById('analytics-start-date')?.value;
          const eDate = document.getElementById('analytics-end-date')?.value;
          vsEl.textContent = (sDate && eDate)
            ? `Rentang ${formatDateIndo(sDate)} - ${formatDateIndo(eDate)} (${filtered.length} transaksi)`
            : 'Pilih tanggal mulai dan tanggal selesai';
          vsEl.style.color = 'var(--accent-emerald)';
        } else if (analyticsPeriod === 'month') {
          const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          const prevStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
          const prevSpending = transactions
            .filter(t => t.type === 'expense' && t.transaction_date && t.transaction_date.startsWith(prevStr))
            .reduce((s, t) => s + Number(t.amount || 0), 0);
          if (prevSpending > 0) {
            const diffPct = Math.round(((totalSpending - prevSpending) / prevSpending) * 100);
            vsEl.textContent = `${diffPct > 0 ? '+' : ''}${diffPct}% dibanding bulan lalu`;
            vsEl.style.color = diffPct <= 0 ? 'var(--income-green)' : 'var(--expense-red)';
          } else {
            vsEl.textContent = `Periode bulan ini (${filtered.length} transaksi)`;
            vsEl.style.color = 'var(--accent-emerald)';
          }
        } else {
          vsEl.textContent = `${filtered.length} transaksi pengeluaran tercatat`;
          vsEl.style.color = 'var(--accent-emerald)';
        }
      }

      if (listEl) {
        if (!filtered.length) {
          listEl.innerHTML = `<div class="empty-state">Belum ada pengeluaran pada periode ini.</div>`;
          return;
        }

        const catTotals = {};
        filtered.forEach(t => {
          const c = categories.find(item => item.id === t.category_id);
          const key = c ? c.id : 'other';
          if (!catTotals[key]) {
            catTotals[key] = {
              name: c ? c.name : 'Lain-lain',
              color: c ? c.color : '#0e744c',
              amount: 0
            };
          }
          catTotals[key].amount += Number(t.amount || 0);
        });

        const sorted = Object.values(catTotals).sort((a, b) => b.amount - a.amount);
        listEl.innerHTML = sorted.map(item => {
          const pct = totalSpending > 0 ? Math.round((item.amount / totalSpending) * 100) : 0;
          return `
            <div class="finora-trx-item">
              <div class="trx-item-left">
                <div class="trx-icon-badge" style="background: ${item.color || '#0e744c'};">
                  <i data-feather="${getCategoryIcon(item.name, 'expense')}" style="width: 18px; height: 18px;"></i>
                </div>
                <div class="trx-item-info">
                  <div class="trx-item-title">${escapeHTML(item.name)}</div>
                  <div class="trx-item-sub">${pct}% dari total pengeluaran</div>
                </div>
              </div>
              <div class="trx-item-right">
                <span class="trx-item-amount tabular-nums">${formatCurrency(item.amount)}</span>
              </div>
            </div>
          `;
        }).join('');
        safeRenderIcons();
      }
    }

    function getMonthlyCashflowData() {
      const months = [];
      const now = new Date();
      for (let i = 4; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('id-ID', { month: 'short' });
        months.push({ key, label, income: 0, expense: 0 });
      }

      transactions.forEach(t => {
        if (!t.transaction_date) return;
        const mKey = t.transaction_date.substring(0, 7);
        const m = months.find(item => item.key === mKey);
        if (m) {
          if (t.type === 'income') m.income += Number(t.amount || 0);
          if (t.type === 'expense') m.expense += Number(t.amount || 0);
        }
      });

      return {
        labels: months.map(m => m.label),
        incomes: months.map(m => m.income),
        expenses: months.map(m => m.expense)
      };
    }

    function getExpenseCategoryData() {
      const catMap = {};
      const currentMonth = new Date().toISOString().substring(0, 7);

      transactions
        .filter(t => t.type === 'expense' && t.transaction_date && t.transaction_date.startsWith(currentMonth))
        .forEach(t => {
          const cat = categories.find(c => c.id === t.category_id);
          const name = cat ? cat.name : 'Lain-lain';
          const color = cat ? cat.color : '#b91c1c';
          if (!catMap[name]) {
            catMap[name] = { amount: 0, color };
          }
          catMap[name].amount += Number(t.amount || 0);
        });

      const labels = Object.keys(catMap);
      const amounts = labels.map(l => catMap[l].amount);
      const colors = labels.map(l => catMap[l].color);

      return { labels, amounts, colors };
    }

    // ==============================================================================
    // 10. DAFTAR PROGRESS BUDGET & TABUNGAN
    // ==============================================================================
    function getBudgetSpent(b) {
      const catIds = b.category_ids && Array.isArray(b.category_ids) && b.category_ids.length > 0 
        ? b.category_ids 
        : (b.category_id ? [b.category_id] : []);

      const now = new Date();
      const todayStr = now.toISOString().split('T')[0];
      const nowMonth = todayStr.substring(0, 7);

      return transactions
        .filter(t => {
          if (t.type !== 'expense') return false;
          if (catIds.length > 0 && !catIds.includes(t.category_id)) return false;
          
          const tDate = t.transaction_date;
          if (!tDate) return false;

          const period = b.period || 'monthly';
          if (period === 'daily') {
            return tDate === todayStr;
          } else if (period === 'weekly') {
            const oneWeekAgo = new Date();
            oneWeekAgo.setDate(now.getDate() - 7);
            const weekAgoStr = oneWeekAgo.toISOString().split('T')[0];
            return tDate >= weekAgoStr && tDate <= todayStr;
          } else if (period === 'monthly') {
            return tDate.startsWith(b.month_year || nowMonth);
          } else if (period === 'custom' && b.start_date && b.end_date) {
            return tDate >= b.start_date && tDate <= b.end_date;
          }
          return tDate.startsWith(nowMonth);
        })
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    }

    function renderDashboardBudgets() {
      const container = document.getElementById('dashboard-budget-list');
      if (!container) return;

      if (!budgets.length) {
        container.innerHTML = `<div class="empty-state" style="padding: 1.5rem 0;">Belum ada anggaran diatur.</div>`;
        return;
      }

      let html = '';
      budgets.slice(0, 3).forEach(b => {
        const spent = getBudgetSpent(b);
        const limit = Number(b.amount || b.monthly_limit || 1);
        const pct = Math.min(100, Math.round((spent / limit) * 100));
        const statusClass = pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : '';

        let title = b.name;
        if (!title) {
          const catIds = b.category_ids && Array.isArray(b.category_ids) && b.category_ids.length > 0 
            ? b.category_ids 
            : (b.category_id ? [b.category_id] : []);
          if (catIds.length === 1) {
            const cat = categories.find(c => c.id === catIds[0]);
            title = cat ? cat.name : 'Anggaran';
          } else if (catIds.length > 1) {
            title = `Anggaran (${catIds.length} Kategori)`;
          } else {
            title = 'Semua Kategori';
          }
        }

        html += `
      <div class="progress-item">
        <div class="progress-item-info">
          <span class="progress-item-title">${escapeHTML(title)}</span>
          <span class="progress-item-amt">${formatCurrency(spent)} / ${formatCurrency(limit)} (${pct}%)</span>
        </div>
        <div class="progress-track">
          <div class="progress-bar-fill ${statusClass}" style="width: ${pct}%;"></div>
        </div>
      </div>
    `;
      });

      container.innerHTML = html;
    }

    function renderDashboardSavings() {
      const container = document.getElementById('dashboard-savings-list');
      if (!container) return;

      if (!savingsGoals.length) {
        container.innerHTML = `<div class="empty-state" style="padding: 1.5rem 0;">Belum ada target tabungan dibuat.</div>`;
        return;
      }

      let html = '';
      savingsGoals.slice(0, 3).forEach(s => {
        const current = Number(s.current_amount || 0);
        const target = Number(s.target_amount || 1);
        const pct = Math.min(100, Math.round((current / target) * 100));

        html += `
      <div class="progress-item">
        <div class="progress-item-info">
          <span class="progress-item-title">${escapeHTML(s.name)}</span>
          <span class="progress-item-amt">${formatCurrency(current)} / ${formatCurrency(target)} (${pct}%)</span>
        </div>
        <div class="progress-track">
          <div class="progress-bar-fill" style="width: ${pct}%; background-color: var(--accent-sage);"></div>
        </div>
      </div>
    `;
      });

      container.innerHTML = html;
    }

    // ==============================================================================
    // 11. CRUD TRANSAKSI
    // ==============================================================================
    async function handleTransactionSubmit(e) {
      e.preventDefault();
      const id = document.getElementById('trx-id').value;
      const isExpense = document.getElementById('tab-trx-expense').classList.contains('active');
      const type = isExpense ? 'expense' : 'income';
      const amount = parseFloat(document.getElementById('trx-amount').value);
      const wallet_id = document.getElementById('trx-wallet').value;
      const category_id = document.getElementById('trx-category').value;
      const transaction_date = document.getElementById('trx-date').value;
      const notes = document.getElementById('trx-notes').value.trim();

      if (!amount || amount <= 0) {
        showToast('Harap masukkan nominal yang valid!', 'warning', 'Validasi Input');
        return;
      }

      if (!wallet_id) {
        showToast('Harap pilih akun dompet! Jika kosong, buat dompet baru di menu Pengaturan.', 'warning', 'Dompet Diperlukan');
        return;
      }

      if (!category_id) {
        showToast('Harap pilih kategori transaksi! Jika kosong, buat kategori baru di menu Pengaturan.', 'warning', 'Kategori Diperlukan');
        return;
      }

      const client = initSupabase();
      const trxPayload = {
        user_id: currentUser ? currentUser.id : 'demo-user',
        type,
        amount,
        wallet_id: wallet_id || null,
        category_id: category_id || null,
        transaction_date,
        notes
      };

      if (client && currentUser && !isDemoMode) {
        try {
          if (id) {
            const { error: updErr } = await client.from('transactions').update(trxPayload).eq('id', id);
            if (updErr) {
              showToast('Gagal memperbarui transaksi: ' + updErr.message, 'error', 'Gagal Memperbarui');
              return;
            }
          } else {
            const { error: insErr } = await client.from('transactions').insert(trxPayload);
            if (insErr) {
              showToast('Gagal menyimpan transaksi: ' + insErr.message, 'error', 'Gagal Menyimpan');
              return;
            }
            await updateStreakOnNewTransaction(transaction_date);
          }
        } catch (err) {
          showToast('Gagal menyimpan transaksi: ' + err.message, 'error', 'Kesalahan');
          return;
        }
      } else {
        if (id) {
          const idx = transactions.findIndex(t => t.id === id);
          if (idx !== -1) transactions[idx] = { ...transactions[idx], ...trxPayload };
        } else {
          const newTrx = { ...trxPayload, id: 'trx_' + Date.now() };
          transactions.unshift(newTrx);
          await updateStreakOnNewTransaction(transaction_date);
        }
      }

      closeModal('modal-transaction');
      document.getElementById('form-transaction').reset();
      await loadAllUserData();
      showToast(
        id ? `Transaksi ${formatCurrency(amount)} berhasil diperbarui.` : `Transaksi ${type === 'income' ? 'pemasukan' : 'pengeluaran'} ${formatCurrency(amount)} berhasil dicatat.`,
        'success',
        id ? 'Transaksi Diperbarui' : 'Transaksi Tersimpan'
      );
    }

    async function deleteTransaction(id) {
      const confirmed = await showConfirm('Apakah Anda yakin ingin menghapus transaksi ini? Saldo dompet akan disesuaikan kembali.', {
        title: 'Hapus Transaksi',
        okText: 'Hapus',
        cancelText: 'Batal',
        isDanger: true
      });
      if (confirmed) {
        const client = initSupabase();
        if (client && currentUser && !isDemoMode) {
          try {
            const { error } = await client.from('transactions').delete().eq('id', id);
            if (error) {
              showToast('Gagal menghapus transaksi: ' + error.message, 'error', 'Gagal Menghapus');
              return;
            }
          } catch (err) {
            showToast('Gagal menghapus: ' + err.message, 'error', 'Kesalahan');
            return;
          }
        } else {
          transactions = transactions.filter(t => t.id !== id);
        }
        await loadAllUserData();
        showToast('Transaksi berhasil dihapus.', 'success', 'Terhapus');
      }
    }

    function renderRecentTransactions() {
      const listEl = document.getElementById('dashboard-recent-list');
      if (!listEl) return;

      if (!transactions.length) {
        listEl.innerHTML = `<div class="empty-state">Belum ada transaksi tercatat. Tekan (+) untuk mulai.</div>`;
        return;
      }

      const html = transactions.slice(0, 5).map(t => {
        const w = wallets.find(item => item.id === t.wallet_id);
        const c = categories.find(item => item.id === t.category_id);
        const isInc = t.type === 'income';
        const catColor = c ? c.color : (isInc ? '#0f8a4b' : '#0e744c');
        const title = t.notes || (c ? c.name : 'Transaksi');

        return `
          <div class="finora-trx-item">
            <div class="trx-item-left">
              <div class="trx-icon-badge" style="background: ${catColor};">
                <i data-feather="${getCategoryIcon(c ? c.name : '', t.type)}" style="width: 18px; height: 18px;"></i>
              </div>
              <div class="trx-item-info">
                <div class="trx-item-title">${escapeHTML(title)}</div>
                <div class="trx-item-sub">
                  <span>${escapeHTML(c ? c.name : 'Lain-lain')}</span>
                  <span>&bull;</span>
                  <span>${formatDateIndo(t.transaction_date)}</span>
                  ${w ? `<span>&bull; ${escapeHTML(w.name)}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="trx-item-right">
              <span class="trx-item-amount tabular-nums ${t.type}">
                ${isInc ? '+' : '-'}${formatCurrency(t.amount)}
              </span>
            </div>
          </div>
        `;
      }).join('');

      listEl.innerHTML = html;
      safeRenderIcons();
    }

    // ==============================================================================
    // 12. LAPORAN KEUANGAN & RIWAYAT TRANSAKSI (GROUPED FINORA LIST + PDF TABLE)
    // ==============================================================================
    function renderReportsView() {
      const period = document.getElementById('filter-period')?.value || 'month';
      const walletFilter = document.getElementById('filter-wallet')?.value || 'all';
      const typeFilter = document.getElementById('filter-type')?.value || 'all';
      const searchQuery = (document.getElementById('filter-search')?.value || '').trim().toLowerCase();
      const startDate = document.getElementById('filter-start-date')?.value;
      const endDate = document.getElementById('filter-end-date')?.value;

      const now = new Date();
      let filtered = [...transactions];

      if (period === 'month') {
        const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        filtered = filtered.filter(t => t.transaction_date && t.transaction_date.startsWith(currentMonth));
      } else if (period === 'week') {
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(now.getDate() - 7);
        const weekAgoStr = oneWeekAgo.toISOString().split('T')[0];
        filtered = filtered.filter(t => t.transaction_date && t.transaction_date >= weekAgoStr);
      } else if (period === 'last_month') {
        const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const prevMonthStr = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;
        filtered = filtered.filter(t => t.transaction_date && t.transaction_date.startsWith(prevMonthStr));
      } else if (period === 'year') {
        const currentYear = `${now.getFullYear()}`;
        filtered = filtered.filter(t => t.transaction_date && t.transaction_date.startsWith(currentYear));
      } else if (period === 'custom' && startDate && endDate) {
        filtered = filtered.filter(t => t.transaction_date >= startDate && t.transaction_date <= endDate);
      }

      if (walletFilter !== 'all') {
        filtered = filtered.filter(t => t.wallet_id === walletFilter);
      }

      if (typeFilter !== 'all') {
        filtered = filtered.filter(t => t.type === typeFilter);
      }

      if (searchQuery) {
        filtered = filtered.filter(t => {
          const c = categories.find(item => item.id === t.category_id);
          const w = wallets.find(item => item.id === t.wallet_id);
          const hay = `${t.notes || ''} ${c ? c.name : ''} ${w ? w.name : ''}`.toLowerCase();
          return hay.includes(searchQuery);
        });
      }

      const totalInc = filtered.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
      const totalExp = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
      const net = totalInc - totalExp;

      const statInc = document.getElementById('report-stat-income');
      const statExp = document.getElementById('report-stat-expense');
      const statNet = document.getElementById('report-stat-net');

      if (statInc) statInc.textContent = `+${formatCurrency(totalInc)}`;
      if (statExp) statExp.textContent = `-${formatCurrency(totalExp)}`;
      if (statNet) statNet.textContent = formatCurrency(net);

      // 1. Render Grouped List (Tampilan Layar Finora)
      const groupedContainer = document.getElementById('report-transactions-grouped');
      if (groupedContainer) {
        if (!filtered.length) {
          groupedContainer.innerHTML = `<div class="empty-state">Tidak ada transaksi yang cocok dengan filter yang dipilih.</div>`;
        } else {
          const todayStr = now.toISOString().split('T')[0];
          const yest = new Date();
          yest.setDate(now.getDate() - 1);
          const yesterdayStr = yest.toISOString().split('T')[0];

          const groups = {};
          filtered.forEach(t => {
            const dKey = t.transaction_date || 'Tanpa Tanggal';
            if (!groups[dKey]) groups[dKey] = [];
            groups[dKey].push(t);
          });

          const sortedDates = Object.keys(groups).sort((a, b) => b.localeCompare(a));
          let gHtml = '';

          sortedDates.forEach(dateKey => {
            let label = formatDateIndo(dateKey);
            if (dateKey === todayStr) label = 'Hari Ini';
            else if (dateKey === yesterdayStr) label = 'Kemarin';

            gHtml += `<div class="trx-date-group-label">${label}</div>`;
            gHtml += `<div class="finora-trx-list" style="margin-bottom: 0.5rem;">`;
            groups[dateKey].forEach(t => {
              const w = wallets.find(item => item.id === t.wallet_id);
              const c = categories.find(item => item.id === t.category_id);
              const isInc = t.type === 'income';
              const catColor = c ? c.color : (isInc ? '#0f8a4b' : '#0e744c');
              const title = t.notes || (c ? c.name : 'Transaksi');

              gHtml += `
                <div class="finora-trx-item">
                  <div class="trx-item-left">
                    <div class="trx-icon-badge" style="background: ${catColor};">
                      <i data-feather="${getCategoryIcon(c ? c.name : '', t.type)}" style="width: 18px; height: 18px;"></i>
                    </div>
                    <div class="trx-item-info">
                      <div class="trx-item-title">${escapeHTML(title)}</div>
                      <div class="trx-item-sub">
                        <span>${escapeHTML(c ? c.name : 'Lain-lain')}</span>
                        <span>&bull;</span>
                        <span>${escapeHTML(w ? w.name : 'Umum')}</span>
                      </div>
                    </div>
                  </div>
                  <div class="trx-item-right">
                    <span class="trx-item-amount tabular-nums ${t.type}">
                      ${isInc ? '+' : '-'}${formatCurrency(t.amount)}
                    </span>
                    <button class="btn-delete-trx icon-btn" style="width: 30px; height: 30px; color: var(--expense-red);" data-id="${t.id}" title="Hapus">
                      <i data-feather="trash-2" style="width: 14px; height: 14px;"></i>
                    </button>
                  </div>
                </div>
              `;
            });
            gHtml += `</div>`;
          });

          groupedContainer.innerHTML = gHtml;
          groupedContainer.querySelectorAll('.btn-delete-trx').forEach(btn => {
            btn.onclick = () => deleteTransaction(btn.dataset.id);
          });
        }
      }

      // 2. Render Tabel Cetak PDF (@media print)
      const tbody = document.getElementById('report-transactions-body');
      if (tbody) {
        if (!filtered.length) {
          tbody.innerHTML = `<tr><td colspan="6" class="empty-state">Tidak ada transaksi yang cocok.</td></tr>`;
        } else {
          let html = '';
          filtered.forEach(t => {
            const w = wallets.find(item => item.id === t.wallet_id);
            const c = categories.find(item => item.id === t.category_id);
            const isInc = t.type === 'income';
            html += `
              <tr>
                <td style="white-space: nowrap;">${formatDateIndo(t.transaction_date)}</td>
                <td><span class="badge-type ${t.type}">${isInc ? 'Pemasukan' : 'Pengeluaran'}</span></td>
                <td><span class="badge-wallet">${escapeHTML(w ? w.name : 'Umum')}</span></td>
                <td><span class="badge-category">${escapeHTML(c ? c.name : 'Lain-lain')}</span></td>
                <td>${escapeHTML(t.notes || '-')}</td>
                <td class="tabular-nums" style="text-align: right; font-weight: 700; color: ${isInc ? 'var(--income-green)' : 'var(--expense-red)'};">
                  ${isInc ? '+' : '-'}${formatCurrency(t.amount)}
                </td>
              </tr>
            `;
          });
          tbody.innerHTML = html;
        }
      }

      safeRenderIcons();
    }

    function exportToCSV() {
      if (!transactions.length) {
        showToast('Belum ada transaksi untuk diekspor!', 'warning', 'Data Kosong');
        return;
      }

      const headers = ['Tanggal', 'Jenis', 'Nominal', 'Dompet', 'Kategori', 'Catatan'];
      const rows = transactions.map(t => {
        const w = wallets.find(item => item.id === t.wallet_id);
        const c = categories.find(item => item.id === t.category_id);
        return [
          t.transaction_date,
          t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
          t.amount,
          `"${(w ? w.name : 'Umum').replace(/"/g, '""')}"`,
          `"${(c ? c.name : 'Lain-lain').replace(/"/g, '""')}"`,
          `"${(t.notes || '').replace(/"/g, '""')}"`
        ];
      });

      const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `JagaKas_Laporan_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Laporan transaksi berhasil diekspor ke file CSV.', 'success', 'Ekspor Berhasil');
    }

    function printReportPDF() {
      window.print();
    }

    // ==============================================================================
    // 13. VIEW BUDGETING & TABUNGAN LENGKAP
    // ==============================================================================
    function getCategoryIcon(name, type) {
      const n = (name || '').toLowerCase();
      if (n.includes('makan') || n.includes('minum') || n.includes('food') || n.includes('resto') || n.includes('kopi')) return 'coffee';
      if (n.includes('belanja') || n.includes('hiburan') || n.includes('shop') || n.includes('mall')) return 'shopping-bag';
      if (n.includes('transport') || n.includes('bensin') || n.includes('kendaraan') || n.includes('ojek')) return 'truck';
      if (n.includes('tagihan') || n.includes('cicilan') || n.includes('listrik') || n.includes('wifi') || n.includes('pulsa')) return 'zap';
      if (n.includes('sosial') || n.includes('amal') || n.includes('donasi') || n.includes('zakat')) return 'heart';
      if (n.includes('investasi') || n.includes('saham') || n.includes('reksa') || n.includes('crypto')) return 'trending-up';
      if (n.includes('gaji') || n.includes('salary') || n.includes('upah')) return 'dollar-sign';
      if (n.includes('usaha') || n.includes('freelance') || n.includes('bisnis') || n.includes('proyek')) return 'briefcase';
      if (n.includes('kesehatan') || n.includes('obat') || n.includes('medis') || n.includes('dokter')) return 'activity';
      if (n.includes('pendidikan') || n.includes('kursus') || n.includes('buku') || n.includes('sekolah')) return 'book-open';
      return type === 'income' ? 'arrow-down-left' : 'more-horizontal';
    }

    function getWalletIcon(type, name) {
      const n = (name || '').toLowerCase();
      if (n.includes('bca') || n.includes('mandiri') || n.includes('bri') || n.includes('bni') || n.includes('seabank') || n.includes('jago') || type === 'bank') return 'credit-card';
      if (n.includes('dana') || n.includes('gopay') || n.includes('ovo') || n.includes('shopeepay') || n.includes('linkaja') || type === 'ewallet') return 'smartphone';
      return 'pocket';
    }

    function renderBudgetingView() {
      const container = document.getElementById('full-budget-list');
      const heroLimitEl = document.getElementById('budget-hero-limit');
      const heroBarEl = document.getElementById('budget-hero-bar');
      const heroSpentEl = document.getElementById('budget-hero-spent');
      const heroRemainEl = document.getElementById('budget-hero-remaining');
      const tipTextEl = document.getElementById('money-tip-text');

      let totalBudgetLimit = 0;
      let totalBudgetSpent = 0;

      budgets.forEach(b => {
        totalBudgetLimit += Number(b.amount || b.monthly_limit || 0);
        totalBudgetSpent += getBudgetSpent(b);
      });

      const totalRemain = totalBudgetLimit - totalBudgetSpent;
      const totalPct = totalBudgetLimit > 0 ? Math.min(100, Math.round((totalBudgetSpent / totalBudgetLimit) * 100)) : 0;

      if (heroLimitEl) heroLimitEl.textContent = formatCurrency(totalBudgetLimit);
      if (heroBarEl) heroBarEl.style.width = `${totalPct}%`;
      if (heroSpentEl) heroSpentEl.textContent = `${formatCurrency(totalBudgetSpent)} terpakai`;
      if (heroRemainEl) {
        heroRemainEl.textContent = totalRemain >= 0
          ? `${formatCurrency(totalRemain)} tersisa`
          : `Lebih ${formatCurrency(Math.abs(totalRemain))}`;
      }

      if (tipTextEl) {
        if (!budgets.length) {
          tipTextEl.textContent = 'Buat batas anggaran per kategori atau gabungan agar pengeluaran Anda lebih terkendali.';
        } else if (totalPct <= 70) {
          tipTextEl.textContent = `Kerja bagus! Pengeluaran Anda baru mencapai ${totalPct}% dari total anggaran (${totalRemain >= 0 ? 'masih aman di bawah 70%' : ''}).`;
        } else if (totalPct < 100) {
          tipTextEl.textContent = `Perhatian: Penggunaan anggaran sudah ${totalPct}%. Prioritaskan pengeluaran pokok hingga akhir periode.`;
        } else {
          tipTextEl.textContent = 'Pengeluaran telah melampaui batas anggaran. Evaluasi kategori dengan porsi terbesar di grafik atas.';
        }
      }

      if (!container) return;

      if (!budgets.length) {
        container.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">Belum ada batasan anggaran yang disetel. Tekan tombol (+ Atur) di atas.</div>`;
        return;
      }

      let html = '';
      budgets.forEach(b => {
        const spent = getBudgetSpent(b);
        const limit = Number(b.amount || b.monthly_limit || 1);
        const sisa = limit - spent;
        const pct = Math.min(100, Math.round((spent / limit) * 100));

        let title = b.name;
        const catIds = b.category_ids && Array.isArray(b.category_ids) && b.category_ids.length > 0 
          ? b.category_ids 
          : (b.category_id ? [b.category_id] : []);
        
        let catDesc = '';
        if (catIds.length === 0) {
          catDesc = 'Semua Kategori';
          if (!title) title = 'Anggaran Semua Kategori';
        } else if (catIds.length === 1) {
          const c = categories.find(item => item.id === catIds[0]);
          catDesc = c ? c.name : '1 Kategori';
          if (!title) title = catDesc;
        } else {
          catDesc = `${catIds.length} Kategori`;
          if (!title) title = `Anggaran Gabungan (${catIds.length} Kategori)`;
        }

        let periodBadge = 'Bulanan';
        if (b.period === 'daily') periodBadge = 'Harian';
        else if (b.period === 'weekly') periodBadge = 'Mingguan';
        else if (b.period === 'custom') periodBadge = (b.start_date && b.end_date) ? `${formatDateIndo(b.start_date)} - ${formatDateIndo(b.end_date)}` : 'Kustom';

        html += `
      <div class="metric-card" style="padding: 1.25rem;">
        <div class="metric-card-header" style="align-items: flex-start;">
          <div>
            <div style="font-weight: 700; font-size: 1.05rem; color: var(--text-primary); margin-bottom: 0.25rem;">${escapeHTML(title)}</div>
            <div style="display: flex; gap: 0.4rem; align-items: center; flex-wrap: wrap;">
              <span class="badge-category" style="font-size: 0.72rem;">${escapeHTML(catDesc)}</span>
              <span class="badge-wallet" style="font-size: 0.72rem;">${periodBadge}</span>
            </div>
          </div>
          <div class="wallet-card-actions">
            <button type="button" class="action-icon-btn edit btn-edit-budget" data-id="${b.id}" title="Edit Anggaran">
              <i data-feather="edit-2" style="width: 14px; height: 14px;"></i>
            </button>
            <button type="button" class="action-icon-btn delete btn-del-budget" data-id="${b.id}" title="Hapus Anggaran">
              <i data-feather="trash-2" style="width: 14px; height: 14px;"></i>
            </button>
          </div>
        </div>
        <div class="progress-track" style="margin: 0.85rem 0 0.65rem;">
          <div class="progress-bar-fill ${pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : ''}" style="width: ${pct}%;"></div>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 0.82rem; color: var(--text-secondary);">
          <span>Terpakai: <b class="tabular-nums">${formatCurrency(spent)}</b> (${pct}%)</span>
          <span>Batas: <b class="tabular-nums">${formatCurrency(limit)}</b></span>
        </div>
        <div style="margin-top: 0.65rem; font-size: 0.78rem; color: ${sisa < 0 ? 'var(--expense-red)' : 'var(--income-green)'}; font-weight: 600;">
          ${sisa < 0 ? 'Melebihi anggaran ' + formatCurrency(Math.abs(sisa)) : 'Sisa kuota ' + formatCurrency(sisa)}
        </div>
      </div>
    `;
      });

      container.innerHTML = html;
      safeRenderIcons();

      container.querySelectorAll('.btn-edit-budget').forEach(btn => {
        btn.onclick = () => openBudgetModal(btn.dataset.id);
      });
      container.querySelectorAll('.btn-del-budget').forEach(btn => {
        btn.onclick = () => deleteBudget(btn.dataset.id);
      });
    }

    async function deleteBudget(id) {
      const confirmed = await showConfirm('Hapus batasan anggaran ini?', {
        title: 'Hapus Anggaran',
        okText: 'Hapus',
        cancelText: 'Batal',
        isDanger: true
      });
      if (confirmed) {
        const client = initSupabase();
        if (client && currentUser && !isDemoMode) {
          try {
            const { error } = await client.from('budgets').delete().eq('id', id);
            if (error) {
              showToast('Gagal menghapus anggaran: ' + error.message, 'error', 'Gagal Menghapus');
              return;
            }
          } catch (err) {
            showToast('Gagal menghapus: ' + err.message, 'error', 'Kesalahan');
            return;
          }
        }
        budgets = budgets.filter(b => b.id !== id);
        renderBudgetingView();
        renderDashboardBudgets();
        showToast('Batasan anggaran berhasil dihapus.', 'success', 'Anggaran Terhapus');
      }
    }

    // STATE UNTUK MODAL BUDGET
    let selectedBudgetCats = [];
    let currentBudgetPeriod = 'monthly';
    let isBudgetModeAll = false;

    function renderBudgetCategoriesChips() {
      const container = document.getElementById('budget-categories-chips');
      const countLabel = document.getElementById('budget-cat-select-count');
      if (!container) return;

      const expCats = categories.filter(c => c.type === 'expense');
      if (!expCats.length) {
        container.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1; padding: 1rem 0; font-size: 0.8rem;">Belum ada kategori pengeluaran.</div>`;
        return;
      }

      if (countLabel) {
        countLabel.textContent = `Pilih Kategori (${selectedBudgetCats.length} dipilih)`;
      }

      let html = '';
      expCats.forEach(c => {
        const isSelected = selectedBudgetCats.includes(c.id);
        html += `
          <div class="category-card-choice ${isSelected ? 'selected' : ''}" data-cat-id="${c.id}">
            <div class="choice-icon" style="background: ${isSelected ? 'var(--accent-sage-soft)' : 'var(--bg-secondary)'}; color: ${isSelected ? 'var(--accent-forest)' : 'var(--accent-emerald)'};">
              <i data-feather="${getCategoryIcon(c.name, c.type)}" style="width: 16px; height: 16px;"></i>
            </div>
            <div class="choice-name">${escapeHTML(c.name)}</div>
          </div>
        `;
      });

      container.innerHTML = html;
      safeRenderIcons();

      container.querySelectorAll('.category-card-choice').forEach(card => {
        card.onclick = () => {
          const catId = card.dataset.catId;
          const idx = selectedBudgetCats.indexOf(catId);
          if (idx === -1) {
            selectedBudgetCats.push(catId);
          } else {
            selectedBudgetCats.splice(idx, 1);
          }
          renderBudgetCategoriesChips();
        };
      });
    }

    function openBudgetModal(budgetId = null) {
      const idInput = document.getElementById('budget-id');
      const nameInput = document.getElementById('budget-name');
      const limitInput = document.getElementById('budget-limit');
      const title = document.getElementById('modal-budget-title');
      const btnSubmit = document.getElementById('btn-submit-budget');
      const btnModeSelect = document.getElementById('btn-budget-mode-select');
      const btnModeAll = document.getElementById('btn-budget-mode-all');
      const catSection = document.getElementById('budget-cat-selection-section');
      const customDates = document.getElementById('budget-custom-dates');
      const startDateInput = document.getElementById('budget-start-date');
      const endDateInput = document.getElementById('budget-end-date');

      if (budgetId) {
        const b = budgets.find(item => item.id === budgetId);
        if (b) {
          if (idInput) idInput.value = b.id;
          if (nameInput) nameInput.value = b.name || '';
          if (limitInput) limitInput.value = b.amount || b.monthly_limit || '';
          if (title) title.textContent = 'Edit Anggaran';
          if (btnSubmit) btnSubmit.textContent = 'Perbarui Anggaran';

          const catIds = b.category_ids && Array.isArray(b.category_ids) ? b.category_ids : (b.category_id ? [b.category_id] : []);
          selectedBudgetCats = [...catIds];
          isBudgetModeAll = catIds.length === 0;

          currentBudgetPeriod = b.period || 'monthly';
          if (startDateInput) startDateInput.value = b.start_date || '';
          if (endDateInput) endDateInput.value = b.end_date || '';
        }
      } else {
        if (idInput) idInput.value = '';
        if (nameInput) nameInput.value = '';
        if (limitInput) limitInput.value = '';
        if (title) title.textContent = 'Atur Batas Anggaran';
        if (btnSubmit) btnSubmit.textContent = 'Simpan Anggaran';

        selectedBudgetCats = [];
        isBudgetModeAll = false;
        currentBudgetPeriod = 'monthly';
      }

      // Mode switch
      if (btnModeSelect && btnModeAll) {
        if (isBudgetModeAll) {
          btnModeAll.classList.add('active');
          btnModeSelect.classList.remove('active');
          if (catSection) catSection.style.display = 'none';
        } else {
          btnModeSelect.classList.add('active');
          btnModeAll.classList.remove('active');
          if (catSection) catSection.style.display = 'block';
        }
      }

      // Period pills
      document.querySelectorAll('.budget-period-pill').forEach(pill => {
        if (pill.dataset.period === currentBudgetPeriod) {
          pill.classList.add('active');
        } else {
          pill.classList.remove('active');
        }
      });

      if (customDates) {
        customDates.style.display = currentBudgetPeriod === 'custom' ? 'grid' : 'none';
      }

      renderBudgetCategoriesChips();
      openModal('modal-budget');
    }

    function calculateWalletBalance(walletId) {
      const w = wallets.find(item => item.id === walletId);
      if (!w) return 0;
      let bal = Number(w.initial_balance || 0);
      transactions.forEach(t => {
        if (t.wallet_id === walletId) {
          if (t.type === 'income') bal += Number(t.amount || 0);
          else if (t.type === 'expense') bal -= Number(t.amount || 0);
        }
      });
      return bal;
    }

    function renderSavingsView() {
      const container = document.getElementById('full-savings-list');
      if (!container) return;

      const filteredGoals = savingsGoals.filter(s => {
        const isDone = Number(s.current_amount || 0) >= Number(s.target_amount || 1);
        return goalsTab === 'completed' ? isDone : !isDone;
      });

      if (!filteredGoals.length) {
        container.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">${goalsTab === 'completed' ? 'Belum ada target tabungan yang tercapai 100%.' : 'Belum ada target tabungan aktif. Tekan + Target Baru untuk memulai!'}</div>`;
        return;
      }

      let html = '';
      filteredGoals.forEach(s => {
        const cur = Number(s.current_amount || 0);
        const tar = Number(s.target_amount || 1);
        const pct = Math.min(100, Math.round((cur / tar) * 100));

        html += `
      <div class="metric-card" style="padding: 1.25rem;">
        <div class="metric-card-header" style="align-items: flex-start;">
          <div>
            <div style="font-weight: 700; font-size: 1.05rem; color: var(--text-primary); margin-bottom: 0.25rem;">${escapeHTML(s.name)}</div>
            <span class="badge-category" style="background-color: var(--income-soft); color: var(--income-green); font-weight: 700;">${pct}% Terkumpul</span>
          </div>
          <div class="wallet-card-actions">
            <button type="button" class="action-icon-btn delete btn-del-savings" data-id="${s.id}" title="Hapus Target">
              <i data-feather="trash-2" style="width: 14px; height: 14px;"></i>
            </button>
          </div>
        </div>
        <div class="metric-value tabular-nums" style="font-size: 1.3rem; color: var(--accent-forest); margin: 0.75rem 0 0.5rem;">
          ${formatCurrency(cur)} <span style="font-size: 0.85rem; font-weight: normal; color: var(--text-muted);">/ ${formatCurrency(tar)}</span>
        </div>
        <div class="progress-track" style="margin-bottom: 0.85rem;">
          <div class="progress-bar-fill" style="width: ${pct}%; background-color: var(--accent-sage);"></div>
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
          <span style="font-size: 0.78rem; color: var(--text-muted);">${s.target_date ? 'Target: ' + formatDateIndo(s.target_date) : 'Tanpa batas waktu'}</span>
          <button class="btn-primary btn-topup-savings" data-id="${s.id}" style="padding: 0.4rem 0.95rem; font-size: 0.82rem; min-height: 34px;">
            + Setor Tabungan
          </button>
        </div>
      </div>
    `;
      });

      container.innerHTML = html;
      safeRenderIcons();

      container.querySelectorAll('.btn-topup-savings').forEach(btn => {
        btn.onclick = () => openTopupSavings(btn.dataset.id);
      });
      container.querySelectorAll('.btn-del-savings').forEach(btn => {
        btn.onclick = () => deleteSavingsGoal(btn.dataset.id);
      });
    }

    function openTopupSavings(id) {
      const goal = savingsGoals.find(s => s.id === id);
      if (!goal) return;

      const idInput = document.getElementById('topup-savings-id');
      const goalNameEl = document.getElementById('topup-goal-name');
      const amountInput = document.getElementById('topup-amount');
      const walletSelect = document.getElementById('topup-wallet');
      const dateInput = document.getElementById('topup-date');
      const notesInput = document.getElementById('topup-notes');

      if (idInput) idInput.value = goal.id;
      if (goalNameEl) {
        goalNameEl.textContent = `Target: ${goal.name} (Terkumpul: ${formatCurrency(goal.current_amount)} / ${formatCurrency(goal.target_amount)})`;
      }

      const sisaTarget = Math.max(0, Number(goal.target_amount || 0) - Number(goal.current_amount || 0));
      if (amountInput) {
        amountInput.value = '';
        amountInput.placeholder = sisaTarget > 0 ? `Sisa target: ${sisaTarget}` : '0';
      }

      if (walletSelect) {
        if (wallets.length === 0) {
          walletSelect.innerHTML = '<option value="" disabled selected>Belum ada dompet (atur di Pengaturan)</option>';
        } else {
          walletSelect.innerHTML = wallets.map(w => {
            const bal = calculateWalletBalance(w.id);
            return `<option value="${w.id}">${escapeHTML(w.name)} — Sisa Saldo: ${formatCurrency(bal)}</option>`;
          }).join('');
        }
      }

      if (dateInput) {
        dateInput.value = new Date().toISOString().split('T')[0];
      }
      if (notesInput) {
        notesInput.value = '';
      }

      openModal('modal-topup-savings');
    }

    async function deleteSavingsGoal(id) {
      const confirmed = await showConfirm('Hapus target tabungan ini?', {
        title: 'Hapus Target Tabungan',
        okText: 'Hapus',
        cancelText: 'Batal',
        isDanger: true
      });
      if (confirmed) {
        const client = initSupabase();
        if (client && currentUser && !isDemoMode) {
          const { error } = await client.from('savings_goals').delete().eq('id', id);
          if (error) {
            showToast('Gagal menghapus target tabungan: ' + error.message, 'error', 'Gagal Menghapus');
            return;
          }
        }
        savingsGoals = savingsGoals.filter(s => s.id !== id);
        renderSavingsView();
        renderDashboardSavings();
        showToast('Target tabungan berhasil dihapus.', 'success', 'Target Terhapus');
      }
    }

    // ==============================================================================
    // 14. KELOLA KATEGORI & DOMPET DINAMIS (DUAL COLUMN & SALDO AWAL EDIT)
    // ==============================================================================
    function renderCategoryCrudList() {
      const expList = document.getElementById('category-expense-list');
      const incList = document.getElementById('category-income-list');
      const countExp = document.getElementById('count-cat-expense');
      const countInc = document.getElementById('count-cat-income');

      const expenseCats = categories.filter(c => c.type === 'expense');
      const incomeCats = categories.filter(c => c.type === 'income');

      if (countExp) countExp.textContent = expenseCats.length;
      if (countInc) countInc.textContent = incomeCats.length;

      function renderCategoryItems(list, targetType) {
        if (!list.length) {
          return `<div class="empty-state" style="padding: 1rem 0; font-size: 0.82rem;">Belum ada kategori ${targetType === 'expense' ? 'pengeluaran' : 'pemasukan'}.</div>`;
        }
        return list.map(c => `
          <div class="category-row-item">
            <div class="category-row-left">
              <div class="category-row-icon" style="background: ${targetType === 'income' ? 'var(--income-soft)' : 'var(--expense-soft)'}; color: ${targetType === 'income' ? 'var(--income-green)' : 'var(--expense-red)'};">
                <i data-feather="${getCategoryIcon(c.name, c.type)}" style="width: 17px; height: 17px;"></i>
              </div>
              <div>
                <div class="category-row-name">${escapeHTML(c.name)}</div>
                <div style="font-size: 0.72rem; color: var(--text-muted);">${c.user_id ? 'Kategori kustom' : 'Kategori bawaan'}</div>
              </div>
            </div>
            <div class="wallet-card-actions">
              <button type="button" class="action-icon-btn edit btn-edit-cat" data-id="${c.id}" title="Edit Kategori">
                <i data-feather="edit-2" style="width: 14px; height: 14px;"></i>
              </button>
              <button type="button" class="action-icon-btn delete btn-del-cat" data-id="${c.id}" title="Hapus Kategori">
                <i data-feather="trash-2" style="width: 14px; height: 14px;"></i>
              </button>
            </div>
          </div>
        `).join('');
      }

      if (expList) expList.innerHTML = renderCategoryItems(expenseCats, 'expense');
      if (incList) incList.innerHTML = renderCategoryItems(incomeCats, 'income');

      safeRenderIcons();

      document.querySelectorAll('.btn-edit-cat').forEach(b => {
        b.onclick = () => editCategory(b.dataset.id);
      });
      document.querySelectorAll('.btn-del-cat').forEach(b => {
        b.onclick = () => deleteCategory(b.dataset.id);
      });
    }

    function editCategory(id) {
      const cat = categories.find(c => c.id === id);
      if (!cat) return;

      const editId = document.getElementById('edit-cat-id');
      const inputName = document.getElementById('new-cat-name');
      const selectType = document.getElementById('new-cat-type');
      const title = document.getElementById('cat-form-title');
      const btnSubmit = document.getElementById('btn-submit-cat');
      const btnCancel = document.getElementById('btn-cancel-edit-cat');

      if (editId) editId.value = cat.id;
      if (inputName) inputName.value = cat.name;
      if (selectType) selectType.value = cat.type;
      if (title) title.textContent = 'Edit Kategori: ' + cat.name;
      if (btnSubmit) btnSubmit.textContent = 'Perbarui Kategori';
      if (btnCancel) btnCancel.style.display = 'inline-flex';
      inputName?.focus();
    }

    function cancelEditCategory() {
      const form = document.getElementById('form-add-category');
      if (form) form.reset();
      const editId = document.getElementById('edit-cat-id');
      const title = document.getElementById('cat-form-title');
      const btnSubmit = document.getElementById('btn-submit-cat');
      const btnCancel = document.getElementById('btn-cancel-edit-cat');

      if (editId) editId.value = '';
      if (title) title.textContent = 'Tambah Kategori Baru';
      if (btnSubmit) btnSubmit.textContent = '+ Tambah Kategori';
      if (btnCancel) btnCancel.style.display = 'none';
    }

    async function deleteCategory(id) {
      const confirmed = await showConfirm('Hapus kategori ini?', {
        title: 'Hapus Kategori',
        okText: 'Hapus',
        cancelText: 'Batal',
        isDanger: true
      });
      if (confirmed) {
        const client = initSupabase();
        if (client && currentUser && !isDemoMode) {
          const { error } = await client.from('categories').delete().eq('id', id);
          if (error) {
            showToast('Gagal menghapus kategori: ' + error.message, 'error', 'Gagal Menghapus');
            return;
          }
        }
        categories = categories.filter(item => item.id !== id);
        renderCategoryCrudList();
        renderDropdownOptions();
        showToast('Kategori berhasil dihapus.', 'success', 'Kategori Terhapus');
      }
    }

    function renderWalletCrudList() {
      const listEl = document.getElementById('wallets-crud-list');
      if (!listEl) return;

      if (!wallets.length) {
        listEl.innerHTML = `<div class="empty-state" style="padding: 1.5rem 0;">Belum ada akun dompet tersimpan.</div>`;
        return;
      }

      let html = '';
      wallets.forEach((w, idx) => {
        const isDefault = idx === 0;
        html += `
          <div class="wallet-card-row">
            <div class="wallet-card-left">
              <div class="wallet-card-icon" style="background: var(--bg-secondary); color: var(--accent-forest);">
                <i data-feather="${getWalletIcon(w.type, w.name)}" style="width: 18px; height: 18px;"></i>
              </div>
              <div>
                <div class="wallet-card-title">
                  ${escapeHTML(w.name)}
                  ${isDefault ? '<span class="badge-category" style="background: #e0e7ff; color: #4338ca; font-size: 0.7rem; padding: 2px 6px;">Utama</span>' : ''}
                </div>
                <div class="wallet-card-subtitle">Saldo Awal: ${formatCurrency(w.initial_balance || 0)}</div>
              </div>
            </div>
            <div class="wallet-card-actions">
              <button type="button" class="action-icon-btn edit btn-edit-wallet" data-id="${w.id}" title="Edit Dompet">
                <i data-feather="edit-2" style="width: 14px; height: 14px;"></i>
              </button>
              ${isDefault ? '' : `
              <button type="button" class="action-icon-btn delete btn-del-wallet" data-id="${w.id}" title="Hapus Dompet">
                <i data-feather="trash-2" style="width: 14px; height: 14px;"></i>
              </button>
              `}
            </div>
          </div>
        `;
      });

      listEl.innerHTML = html;
      safeRenderIcons();

      listEl.querySelectorAll('.btn-edit-wallet').forEach(b => {
        b.onclick = () => editWallet(b.dataset.id);
      });
      listEl.querySelectorAll('.btn-del-wallet').forEach(b => {
        b.onclick = () => deleteWallet(b.dataset.id);
      });
    }

    function editWallet(id) {
      const wallet = wallets.find(w => w.id === id);
      if (!wallet) return;

      const editId = document.getElementById('edit-wallet-id');
      const inputName = document.getElementById('new-wallet-name');
      const selectType = document.getElementById('new-wallet-type');
      const inputInitial = document.getElementById('new-wallet-initial');
      const title = document.getElementById('wallet-form-title');
      const btnSubmit = document.getElementById('btn-submit-wallet');
      const btnCancel = document.getElementById('btn-cancel-edit-wallet');

      if (editId) editId.value = wallet.id;
      if (inputName) inputName.value = wallet.name;
      if (selectType) selectType.value = wallet.type;
      if (inputInitial) inputInitial.value = wallet.initial_balance || 0;
      if (title) title.textContent = 'Edit Dompet: ' + wallet.name;
      if (btnSubmit) btnSubmit.textContent = 'Perbarui Dompet';
      if (btnCancel) btnCancel.style.display = 'inline-flex';
      inputName?.focus();
    }

    function cancelEditWallet() {
      const form = document.getElementById('form-add-wallet');
      if (form) form.reset();
      const editId = document.getElementById('edit-wallet-id');
      const title = document.getElementById('wallet-form-title');
      const btnSubmit = document.getElementById('btn-submit-wallet');
      const btnCancel = document.getElementById('btn-cancel-edit-wallet');

      if (editId) editId.value = '';
      if (title) title.textContent = 'Tambah Dompet Baru';
      if (btnSubmit) btnSubmit.textContent = '+ Simpan Dompet';
      if (btnCancel) btnCancel.style.display = 'none';
    }

    async function deleteWallet(id) {
      const confirmed = await showConfirm('Hapus akun dompet ini?', {
        title: 'Hapus Akun Dompet',
        okText: 'Hapus',
        cancelText: 'Batal',
        isDanger: true
      });
      if (confirmed) {
        const client = initSupabase();
        if (client && currentUser && !isDemoMode) {
          const { error } = await client.from('wallets').delete().eq('id', id);
          if (error) {
            showToast('Gagal menghapus dompet: ' + error.message, 'error', 'Gagal Menghapus');
            return;
          }
        }
        wallets = wallets.filter(item => item.id !== id);
        renderWalletCrudList();
        renderDropdownOptions();
        renderFinanceMetrics();
        showToast('Akun dompet berhasil dihapus.', 'success', 'Dompet Terhapus');
      }
    }

    // ==============================================================================
    // 15. DROPDOWN OPTIONS
    // ==============================================================================
    function renderDropdownOptions() {
      const wSelect = document.getElementById('trx-wallet');
      const wFilter = document.getElementById('filter-wallet');
      let wHtml = '';
      if (wallets.length === 0) {
        wHtml = '<option value="" disabled selected>Belum ada dompet (cek Pengaturan)</option>';
      } else {
        wallets.forEach(w => {
          wHtml += `<option value="${w.id}">${escapeHTML(w.name)}</option>`;
        });
      }
      if (wSelect) wSelect.innerHTML = wHtml;
      if (wFilter) wFilter.innerHTML = `<option value="all">Semua Dompet</option>` + (wallets.length > 0 ? wallets.map(w => `<option value="${w.id}">${escapeHTML(w.name)}</option>`).join('') : '');

      updateCategoryDropdown();
      renderBudgetCategoriesChips();
    }

    function updateCategoryDropdown() {
      const isExpense = document.getElementById('tab-trx-expense')?.classList.contains('active');
      const targetType = isExpense ? 'expense' : 'income';
      const cSelect = document.getElementById('trx-category');

      let cHtml = '';
      const filtered = categories.filter(c => c.type === targetType);
      if (filtered.length === 0) {
        cHtml = `<option value="" disabled selected>Belum ada kategori ${targetType === 'expense' ? 'pengeluaran' : 'pemasukan'}</option>`;
      } else {
        filtered.forEach(c => {
          cHtml += `<option value="${c.id}">${escapeHTML(c.name)}</option>`;
        });
      }
      if (cSelect) cSelect.innerHTML = cHtml;
    }

    // ==============================================================================
    // 16. PROFIL, TEMA, & PIN
    // ==============================================================================
    function renderUserProfile() {
      const nameEl = document.getElementById('user-display-name');
      const avatarEl = document.getElementById('user-avatar');
      const profAvatarLg = document.getElementById('profile-avatar-lg');
      const profNameLg = document.getElementById('profile-name-lg');
      const profEmailLg = document.getElementById('profile-email-lg');
      const inputName = document.getElementById('setting-display-name');
      const inputConnectedEmail = document.getElementById('setting-connected-email');
      const pinToggle = document.getElementById('setting-pin-toggle');
      const langSelect = document.getElementById('setting-language');

      const displayName = userProfile.full_name || (currentUser && currentUser.email ? currentUser.email.split('@')[0] : 'Pengguna JagaKas');
      const userEmail = (currentUser && currentUser.email) ? currentUser.email : 'mode-demo@jagakas.app';
      const avatarUrl = userProfile.avatar_url || (currentUser && currentUser.user_metadata && currentUser.user_metadata.avatar_url) || '';

      if (nameEl) nameEl.textContent = displayName;
      if (profNameLg) profNameLg.textContent = displayName;
      if (profEmailLg) profEmailLg.textContent = userEmail;
      if (inputName) inputName.value = displayName;
      if (inputConnectedEmail) inputConnectedEmail.value = userEmail;

      [avatarEl, profAvatarLg].forEach(el => {
        if (!el) return;
        if (avatarUrl) {
          el.innerHTML = `<img src="${avatarUrl}" alt="${escapeHTML(displayName)}">`;
        } else {
          el.textContent = displayName.charAt(0).toUpperCase();
        }
      });

      if (pinToggle) {
        pinToggle.checked = !!userProfile.pin_enabled;
      }

      if (langSelect) {
        langSelect.value = currentLang;
      }
      applyLanguage(currentLang);
    }

    function applyLanguage(lang) {
      currentLang = lang || 'id';
      const dict = {
        id: {
          nav_home: 'Home',
          nav_analytics: 'Analisis',
          nav_budget: 'Budgeting',
          nav_goals: 'Goals',
          nav_history: 'Riwayat Transaksi',
          nav_settings: 'Pengaturan',
          btn_add_trx: 'Catat Transaksi',
          total_balance: 'Total Saldo Bersih',
          income: 'Pemasukan',
          expense: 'Pengeluaran'
        },
        en: {
          nav_home: 'Home',
          nav_analytics: 'Analytics',
          nav_budget: 'Budgeting',
          nav_goals: 'Goals',
          nav_history: 'Transactions',
          nav_settings: 'Settings',
          btn_add_trx: 'Add Transaction',
          total_balance: 'Total Balance',
          income: 'Income',
          expense: 'Expenses'
        }
      };
      const t = dict[currentLang] || dict.id;
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (t[key]) el.textContent = t[key];
      });
    }

    function initTheme() {
      try {
        const saved = localStorage.getItem('jagakas_theme') || 'light';
        document.documentElement.setAttribute('data-theme', saved);
        const themeSelect = document.getElementById('setting-theme');
        if (themeSelect) themeSelect.value = saved;
      } catch (e) {
        console.warn('Storage theme error:', e);
      }
    }

    function switchTheme(theme) {
      document.documentElement.setAttribute('data-theme', theme);
      try {
        localStorage.setItem('jagakas_theme', theme);
      } catch (e) { }
      renderCharts();
    }

    function checkPinLock() {
      if (userProfile.pin_enabled && userProfile.pin_code) {
        try {
          const isUnlocked = sessionStorage.getItem('jagakas_pin_unlocked');
          if (!isUnlocked) {
            openModal('modal-pin-lock');
          }
        } catch (e) { }
      }
    }

    function unlockWithPin() {
      const input = document.getElementById('input-pin-code')?.value;
      if (input === userProfile.pin_code) {
        try {
          sessionStorage.setItem('jagakas_pin_unlocked', 'true');
        } catch (e) { }
        closeModal('modal-pin-lock');
        showToast('Akses dibuka. Selamat menggunakan JagaKas!', 'success', 'PIN Benar');
      } else {
        showToast('PIN salah! Silakan coba lagi.', 'error', 'Akses Ditolak');
        const el = document.getElementById('input-pin-code');
        if (el) el.value = '';
      }
    }

    async function resetAllUserData() {
      const confirmText = await showPrompt('Ketik kata "HAPUS" dengan huruf besar untuk mengonfirmasi penghapusan seluruh data transaksi, anggaran, dan tabungan:', {
        title: 'Reset Seluruh Data',
        okText: 'Hapus Semua Data',
        cancelText: 'Batal',
        isDanger: true,
        placeholder: 'Ketik HAPUS'
      });
      if (confirmText === null) return;
      if (confirmText.trim() === 'HAPUS') {
        const client = initSupabase();
        if (client && currentUser && !isDemoMode) {
          await client.from('transactions').delete().eq('user_id', currentUser.id);
          await client.from('budgets').delete().eq('user_id', currentUser.id);
          await client.from('savings_goals').delete().eq('user_id', currentUser.id);
          await client.from('user_streaks').update({ current_streak: 0, longest_streak: 0, last_activity_date: null }).eq('user_id', currentUser.id);
        }
        transactions = [];
        budgets = [];
        savingsGoals = [];
        userStreak = { current_streak: 0, longest_streak: 0, last_activity_date: null };
        await loadAllUserData();
        showToast('Seluruh data transaksi, anggaran, dan tabungan berhasil dihapus.', 'success', 'Data Direset');
      } else {
        showToast('Konfirmasi tidak cocok. Penghapusan data dibatalkan.', 'warning', 'Dibatalkan');
      }
    }

    // ==============================================================================
    // 17. ROUTING VIEW (SPA TABS)
    // ==============================================================================
    function switchView(viewName) {
      document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
      document.querySelectorAll('.nav-link, .nav-bottom-item').forEach(btn => btn.classList.remove('active'));

      const targetView = document.getElementById(`view-${viewName}`);
      if (targetView) targetView.classList.add('active');

      document.querySelectorAll(`[data-view="${viewName}"]`).forEach(btn => btn.classList.add('active'));

      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (viewName === 'reports') {
        renderReportsView();
      } else if (viewName === 'analytics') {
        renderAnalyticsView();
        renderCharts();
      } else if (viewName === 'budgeting') {
        renderBudgetingView();
        renderCharts();
      } else if (viewName === 'savings') {
        renderSavingsView();
      }
    }

    // ==============================================================================
    // 18. MODAL CONTROLLER
    // ==============================================================================
    function openModal(id) {
      const modal = document.getElementById(id);
      if (modal) {
        modal.classList.add('active');
      }
    }

    function closeModal(id) {
      const modal = document.getElementById(id);
      if (modal) {
        modal.classList.remove('active');
      }
    }

    // ==============================================================================
    // 19. JAM & TANGGAL REAL-TIME
    // ==============================================================================
    function startLiveClock() {
      const clockEl = document.getElementById('live-clock');
      const printDateEl = document.getElementById('print-date-info');

      function update() {
        const now = new Date();
        const optionsDate = { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' };
        const dateStr = now.toLocaleDateString('id-ID', optionsDate);
        const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

        if (clockEl) {
          clockEl.textContent = `${dateStr} • ${timeStr} WIB`;
        }
        if (printDateEl) {
          printDateEl.textContent = `Dicetak pada: ${dateStr} pukul ${timeStr} WIB`;
        }
      }

      update();
      setInterval(update, 1000);
    }

    function safeRenderIcons() {
      try {
        if (typeof feather !== 'undefined' && feather.replace) {
          feather.replace();
        }
      } catch (err) { }
    }

    function checkFileProtocol() {
      const banner = document.getElementById('file-protocol-banner');
      if (banner && window.location.protocol === 'file:') {
        banner.style.display = 'block';
      }
    }

    // ==============================================================================
    // 20. SETUP EVENT LISTENERS
    // ==============================================================================
    function setupEventListeners() {
      // Tombol Navigasi View
      document.querySelectorAll('[data-view]').forEach(btn => {
        btn.onclick = () => switchView(btn.dataset.view);
      });
      document.querySelectorAll('[data-nav]').forEach(btn => {
        btn.onclick = () => switchView(btn.dataset.nav);
      });

      // Tombol Buka Modal Input Transaksi Cepat (+)
      const btnQuickAddDesktop = document.getElementById('btn-quick-add-desktop');
      const btnMobileAdd = document.getElementById('btn-mobile-add');
      const btnStreakAction = document.getElementById('btn-streak-action');

      function openTrxModal() {
        if (wallets.length === 0) {
          showToast('Anda belum memiliki akun dompet. Buat dompet baru di menu Pengaturan -> Kelola Akun Dompet.', 'warning', 'Dompet Kosong');
        }
        document.getElementById('form-transaction').reset();
        document.getElementById('trx-id').value = '';
        document.getElementById('trx-date').value = new Date().toISOString().split('T')[0];
        openModal('modal-transaction');
      }

      if (btnQuickAddDesktop) btnQuickAddDesktop.onclick = openTrxModal;
      if (btnMobileAdd) btnMobileAdd.onclick = openTrxModal;
      if (btnStreakAction) btnStreakAction.onclick = openTrxModal;

      // Klik Kartu Total Saldo Bersih -> Buka Rincian Aset Dompet
      const cardNetBalance = document.getElementById('card-net-balance');
      if (cardNetBalance) {
        cardNetBalance.onclick = openWalletsDetailModal;
      }

      // Header Shortcuts
      const btnSet = document.getElementById('btn-shortcut-settings');
      const headerProfileTrigger = document.getElementById('header-profile-trigger');
      if (btnSet) btnSet.onclick = () => switchView('settings');
      if (headerProfileTrigger) headerProfileTrigger.onclick = () => switchView('settings');

      // Pill Analytics (Minggu / Bulan / Tahun) & Kalender Custom Rentang Tanggal
      const analyticsCustomPanel = document.getElementById('analytics-custom-dates');
      const btnAnalyticsCal = document.getElementById('btn-analytics-calendar');
      const btnCloseAnalyticsCustom = document.getElementById('btn-close-analytics-custom');
      const aStartInput = document.getElementById('analytics-start-date');
      const aEndInput = document.getElementById('analytics-end-date');

      if (btnAnalyticsCal && analyticsCustomPanel) {
        btnAnalyticsCal.onclick = () => {
          const isOpen = analyticsCustomPanel.style.display === 'block';
          if (isOpen) {
            analyticsCustomPanel.style.display = 'none';
            analyticsPeriod = 'month';
            document.querySelectorAll('.analytics-pill').forEach(p => {
              p.classList.toggle('active', p.dataset.aperiod === 'month');
            });
          } else {
            const now = new Date();
            const firstOfMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
            const todayStr = now.toISOString().split('T')[0];
            if (aStartInput && !aStartInput.value) aStartInput.value = firstOfMonth;
            if (aEndInput && !aEndInput.value) aEndInput.value = todayStr;
            analyticsCustomPanel.style.display = 'block';
            analyticsPeriod = 'custom';
            document.querySelectorAll('.analytics-pill').forEach(p => p.classList.remove('active'));
          }
          renderAnalyticsView();
        };
      }

      if (btnCloseAnalyticsCustom && analyticsCustomPanel) {
        btnCloseAnalyticsCustom.onclick = () => {
          analyticsCustomPanel.style.display = 'none';
          analyticsPeriod = 'month';
          document.querySelectorAll('.analytics-pill').forEach(p => {
            p.classList.toggle('active', p.dataset.aperiod === 'month');
          });
          renderAnalyticsView();
        };
      }

      if (aStartInput) aStartInput.onchange = () => { analyticsPeriod = 'custom'; renderAnalyticsView(); };
      if (aEndInput) aEndInput.onchange = () => { analyticsPeriod = 'custom'; renderAnalyticsView(); };

      document.querySelectorAll('.analytics-pill').forEach(pill => {
        pill.onclick = () => {
          document.querySelectorAll('.analytics-pill').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          if (analyticsCustomPanel) analyticsCustomPanel.style.display = 'none';
          analyticsPeriod = pill.dataset.aperiod || 'month';
          renderAnalyticsView();
        };
      });

      // Pill Goals (Target Saya / Tercapai)
      document.querySelectorAll('.goals-pill').forEach(pill => {
        pill.onclick = () => {
          document.querySelectorAll('.goals-pill').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          goalsTab = pill.dataset.gtab || 'active';
          renderSavingsView();
        };
      });

      // Pill Filter Jenis Transaksi Laporan (Semua / Pemasukan / Pengeluaran) & Pencarian
      document.querySelectorAll('.trx-type-pill').forEach(pill => {
        pill.onclick = () => {
          document.querySelectorAll('.trx-type-pill').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          const filterTypeEl = document.getElementById('filter-type');
          if (filterTypeEl) filterTypeEl.value = pill.dataset.rtype || 'all';
          renderReportsView();
        };
      });
      const filterSearch = document.getElementById('filter-search');
      if (filterSearch) {
        filterSearch.oninput = renderReportsView;
      }

      // Modal Close Buttons
      document.querySelectorAll('[data-close]').forEach(btn => {
        btn.onclick = () => closeModal(btn.dataset.close);
      });

      // Klik Backdrop Modal untuk menutup
      document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
          if (e.target === overlay && overlay.id !== 'modal-pin-lock') {
            overlay.classList.remove('active');
          }
        });
      });

      // Form Transaksi Submit & Tab Switch
      const formTrx = document.getElementById('form-transaction');
      if (formTrx) formTrx.onsubmit = handleTransactionSubmit;

      const tabExp = document.getElementById('tab-trx-expense');
      const tabInc = document.getElementById('tab-trx-income');
      if (tabExp && tabInc) {
        tabExp.onclick = () => {
          tabExp.classList.add('active');
          tabInc.classList.remove('active');
          updateCategoryDropdown();
        };
        tabInc.onclick = () => {
          tabInc.classList.add('active');
          tabExp.classList.remove('active');
          updateCategoryDropdown();
        };
      }

      // Form Auth Email
      const formAuthEmail = document.getElementById('form-auth-email');
      const btnSubmitSignup = document.getElementById('btn-submit-signup');
      if (formAuthEmail) {
        formAuthEmail.onsubmit = async (e) => {
          e.preventDefault();
          const email = document.getElementById('auth-email-input').value.trim();
          const password = document.getElementById('auth-password-input').value;
          await loginWithEmail(email, password);
        };
      }
      if (btnSubmitSignup) {
        btnSubmitSignup.onclick = async () => {
          const email = document.getElementById('auth-email-input').value.trim();
          const password = document.getElementById('auth-password-input').value;
          if (!email || !password) {
            showToast('Harap isi alamat email dan kata sandi terlebih dahulu.', 'warning', 'Data Belum Lengkap');
            return;
          }
          await signupWithEmail(email, password);
        };
      }

      // Filter Laporan
      const filterPeriod = document.getElementById('filter-period');
      const filterWallet = document.getElementById('filter-wallet');
      const customDates = document.getElementById('custom-date-inputs');
      const filterStart = document.getElementById('filter-start-date');
      const filterEnd = document.getElementById('filter-end-date');

      if (filterPeriod) {
        filterPeriod.onchange = () => {
          if (filterPeriod.value === 'custom') {
            if (customDates) customDates.style.display = 'flex';
          } else {
            if (customDates) customDates.style.display = 'none';
            renderReportsView();
          }
        };
      }
      if (filterWallet) filterWallet.onchange = renderReportsView;
      if (filterStart) filterStart.onchange = renderReportsView;
      if (filterEnd) filterEnd.onchange = renderReportsView;
      const filterType = document.getElementById('filter-type');
      if (filterType) filterType.onchange = renderReportsView;

      // Ekspor & Cetak
      const btnExport = document.getElementById('btn-export-csv');
      const btnPrint = document.getElementById('btn-print-pdf');
      if (btnExport) btnExport.onclick = exportToCSV;
      if (btnPrint) btnPrint.onclick = printReportPDF;

      // Budgeting (Multi-Kategori & Custom Periode)
      const btnAddBudget = document.getElementById('btn-add-budget');
      if (btnAddBudget) btnAddBudget.onclick = () => openBudgetModal();

      // Mode Toggle Budget (Pilih Kategori vs Semua Kategori)
      const btnModeSelect = document.getElementById('btn-budget-mode-select');
      const btnModeAll = document.getElementById('btn-budget-mode-all');
      const catSection = document.getElementById('budget-cat-selection-section');
      if (btnModeSelect && btnModeAll) {
        btnModeSelect.onclick = () => {
          isBudgetModeAll = false;
          btnModeSelect.classList.add('active');
          btnModeAll.classList.remove('active');
          if (catSection) catSection.style.display = 'block';
        };
        btnModeAll.onclick = () => {
          isBudgetModeAll = true;
          btnModeAll.classList.add('active');
          btnModeSelect.classList.remove('active');
          if (catSection) catSection.style.display = 'none';
        };
      }

      // Tombol Pilih Semua Kategori di Budget
      const btnSelectAll = document.getElementById('btn-budget-select-all');
      if (btnSelectAll) {
        btnSelectAll.onclick = () => {
          const expCats = categories.filter(c => c.type === 'expense');
          if (selectedBudgetCats.length === expCats.length) {
            selectedBudgetCats = [];
          } else {
            selectedBudgetCats = expCats.map(c => c.id);
          }
          renderBudgetCategoriesChips();
        };
      }

      // Pills Periode Anggaran (Harian, Mingguan, Bulanan, Kustom)
      document.querySelectorAll('.budget-period-pill').forEach(pill => {
        pill.onclick = () => {
          document.querySelectorAll('.budget-period-pill').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          currentBudgetPeriod = pill.dataset.period;
          const customDates = document.getElementById('budget-custom-dates');
          if (customDates) {
            customDates.style.display = currentBudgetPeriod === 'custom' ? 'grid' : 'none';
          }
        };
      });

      // Submit Form Budget
      const formBudget = document.getElementById('form-budget');
      if (formBudget) {
        formBudget.onsubmit = async (e) => {
          e.preventDefault();
          const budgetId = document.getElementById('budget-id').value;
          const name = document.getElementById('budget-name').value.trim();
          const limit = parseFloat(document.getElementById('budget-limit').value);
          const startDate = document.getElementById('budget-start-date')?.value || null;
          const endDate = document.getElementById('budget-end-date')?.value || null;
          const nowMonth = new Date().toISOString().substring(0, 7);

          if (!limit || limit <= 0) {
            showToast('Harap masukkan target jumlah anggaran yang valid!', 'warning', 'Validasi Input');
            return;
          }

          if (!isBudgetModeAll && selectedBudgetCats.length === 0) {
            showToast('Harap pilih minimal 1 kategori pengeluaran untuk anggaran ini, atau pilih mode "Semua Kategori".', 'warning', 'Kategori Kosong');
            return;
          }

          if (currentBudgetPeriod === 'custom' && (!startDate || !endDate)) {
            showToast('Harap lengkapi tanggal mulai dan tanggal selesai untuk periode kustom!', 'warning', 'Periode Belum Lengkap');
            return;
          }

          const budgetPayload = {
            user_id: currentUser ? currentUser.id : 'demo-user',
            name: name || null,
            category_ids: isBudgetModeAll ? [] : selectedBudgetCats,
            category_id: !isBudgetModeAll && selectedBudgetCats.length === 1 ? selectedBudgetCats[0] : null,
            amount: limit,
            monthly_limit: limit,
            period: currentBudgetPeriod,
            start_date: currentBudgetPeriod === 'custom' ? startDate : null,
            end_date: currentBudgetPeriod === 'custom' ? endDate : null,
            month_year: nowMonth
          };

          const client = initSupabase();
          if (client && currentUser && !isDemoMode) {
            try {
              if (budgetId) {
                const { error } = await client.from('budgets').update(budgetPayload).eq('id', budgetId);
                if (error) {
                  showToast('Gagal memperbarui anggaran: ' + error.message, 'error', 'Gagal Memperbarui');
                  return;
                }
                const idx = budgets.findIndex(b => b.id === budgetId);
                if (idx !== -1) budgets[idx] = { ...budgets[idx], ...budgetPayload };
              } else {
                const { data, error } = await client.from('budgets').insert(budgetPayload).select().single();
                if (error) {
                  showToast('Gagal menyimpan anggaran: ' + error.message, 'error', 'Gagal Menyimpan');
                  return;
                }
                if (data) budgets.push(data);
                else budgets.push({ ...budgetPayload, id: 'b_' + Date.now() });
              }
            } catch (err) {
              showToast('Gagal menyimpan anggaran: ' + err.message, 'error', 'Kesalahan');
              return;
            }
          } else {
            if (budgetId) {
              const idx = budgets.findIndex(b => b.id === budgetId);
              if (idx !== -1) budgets[idx] = { ...budgets[idx], ...budgetPayload };
            } else {
              budgets.push({ ...budgetPayload, id: 'b_' + Date.now() });
            }
          }

          closeModal('modal-budget');
          renderBudgetingView();
          renderDashboardBudgets();
          showToast(
            budgetId ? 'Batasan anggaran berhasil diperbarui.' : `Anggaran baru sebesar ${formatCurrency(limit)} berhasil dibuat.`,
            'success',
            budgetId ? 'Anggaran Diperbarui' : 'Anggaran Tersimpan'
          );
        };
      }

      // Tabungan Impian
      const btnAddSavings = document.getElementById('btn-add-savings');
      if (btnAddSavings) btnAddSavings.onclick = () => openModal('modal-savings');

      const formSavings = document.getElementById('form-savings');
      if (formSavings) {
        formSavings.onsubmit = async (e) => {
          e.preventDefault();
          const name = document.getElementById('savings-name').value.trim();
          const target = parseFloat(document.getElementById('savings-target').value);
          const current = parseFloat(document.getElementById('savings-current').value || 0);
          const target_date = document.getElementById('savings-date').value || null;

          if (!name || !target || target <= 0) {
            showToast('Harap masukkan nama target dan nominal target yang valid!', 'warning', 'Validasi Input');
            return;
          }

          const payload = {
            user_id: currentUser ? currentUser.id : 'demo-user',
            name,
            target_amount: target,
            current_amount: current,
            target_date
          };

          const client = initSupabase();
          if (client && currentUser && !isDemoMode) {
            try {
              const { data, error } = await client.from('savings_goals').insert(payload).select().single();
              if (error) {
                showToast('Gagal menambah target tabungan ke database: ' + error.message, 'error', 'Gagal Menyimpan');
                return;
              }
              if (data) savingsGoals.push(data);
              else savingsGoals.push({ ...payload, id: 'sg_' + Date.now() });
            } catch (err) {
              showToast('Gagal menambah target tabungan: ' + err.message, 'error', 'Kesalahan');
              return;
            }
          } else {
            savingsGoals.push({ ...payload, id: 'sg_' + Date.now() });
          }

          closeModal('modal-savings');
          formSavings.reset();
          await loadAllUserData();
          showToast(`Target tabungan "${name}" sebesar ${formatCurrency(target)} berhasil dibuat!`, 'success', 'Target Tabungan Dibuat');
        };
      }

      // Setor Tabungan (Potong Saldo Dompet & Catat Transaksi Pengeluaran)
      const formTopupSavings = document.getElementById('form-topup-savings');
      if (formTopupSavings) {
        formTopupSavings.onsubmit = async (e) => {
          e.preventDefault();
          const goalId = document.getElementById('topup-savings-id').value;
          const amount = parseFloat(document.getElementById('topup-amount').value);
          const walletId = document.getElementById('topup-wallet').value;
          const date = document.getElementById('topup-date').value || new Date().toISOString().split('T')[0];
          const notes = document.getElementById('topup-notes').value.trim();

          if (!amount || amount <= 0) {
            showToast('Harap masukkan nominal setoran yang valid!', 'warning', 'Validasi Input');
            return;
          }

          if (!walletId) {
            showToast('Harap pilih akun dompet sumber dana untuk setoran tabungan ini!', 'warning', 'Dompet Diperlukan');
            return;
          }

          const goal = savingsGoals.find(g => g.id === goalId);
          if (!goal) {
            showToast('Target tabungan tidak ditemukan.', 'error', 'Tidak Ditemukan');
            return;
          }

          const newCurrentAmount = Number(goal.current_amount || 0) + amount;
          const isCompleted = newCurrentAmount >= Number(goal.target_amount || 0);

          // Cari kategori untuk transaksi pemotongan saldo (Tabungan/Investasi atau kategori expense apapun)
          let catSavings = categories.find(c => {
            const n = (c.name || '').toLowerCase();
            return n.includes('tabung') || n.includes('invest');
          });
          if (!catSavings) {
            catSavings = categories.find(c => c.type === 'expense');
          }

          const trxPayload = {
            user_id: currentUser ? currentUser.id : 'demo-user',
            type: 'expense',
            amount: amount,
            wallet_id: walletId,
            category_id: catSavings ? catSavings.id : null,
            transaction_date: date,
            notes: notes ? `Setor Tabungan: ${goal.name} (${notes})` : `Setor Tabungan: ${goal.name}`
          };

          const client = initSupabase();
          if (client && currentUser && !isDemoMode) {
            try {
              // 1. Update jumlah terkumpul di tabel savings_goals
              const { error: sgErr } = await client
                .from('savings_goals')
                .update({
                  current_amount: newCurrentAmount,
                  is_completed: isCompleted
                })
                .eq('id', goal.id);

              if (sgErr) {
                showToast('Gagal mengupdate target tabungan: ' + sgErr.message, 'error', 'Gagal Memperbarui');
                return;
              }

              // 2. Masukkan transaksi pengeluaran agar saldo dompet otomatis terpotong
              const { error: trxErr } = await client.from('transactions').insert(trxPayload);
              if (trxErr) {
                console.warn('Gagal mencatat transaksi pemotongan dompet:', trxErr);
                showToast('Target tabungan diupdate, tetapi gagal memotong saldo dompet: ' + trxErr.message, 'warning', 'Sebagian Berhasil');
              } else {
                await updateStreakOnNewTransaction(date);
              }
            } catch (err) {
              showToast('Terjadi kesalahan saat setor tabungan: ' + err.message, 'error', 'Kesalahan');
              return;
            }
          } else {
            // Mode Demo / Fallback
            goal.current_amount = newCurrentAmount;
            goal.is_completed = isCompleted;
            transactions.unshift({
              id: 't_' + Date.now(),
              ...trxPayload
            });
            await updateStreakOnNewTransaction(date);
          }

          closeModal('modal-topup-savings');
          formTopupSavings.reset();
          await loadAllUserData();
          showToast(`Setoran sebesar ${formatCurrency(amount)} berhasil disimpan ke target "${goal.name}". Saldo dompet otomatis terpotong.`, 'success', 'Setoran Berhasil');
        };
      }

      // Kelola Kategori (CRUD Dual Column & Edit)
      const btnManageCats = document.getElementById('btn-manage-categories');
      if (btnManageCats) {
        btnManageCats.onclick = () => {
          cancelEditCategory();
          renderCategoryCrudList();
          openModal('modal-manage-categories');
        };
      }

      const btnCancelEditCat = document.getElementById('btn-cancel-edit-cat');
      if (btnCancelEditCat) {
        btnCancelEditCat.onclick = cancelEditCategory;
      }

      const formAddCat = document.getElementById('form-add-category');
      if (formAddCat) {
        formAddCat.onsubmit = async (e) => {
          e.preventDefault();
          const editId = document.getElementById('edit-cat-id').value;
          const name = document.getElementById('new-cat-name').value.trim();
          const type = document.getElementById('new-cat-type').value;
          if (!name) {
            showToast('Harap masukkan nama kategori.', 'warning', 'Validasi Input');
            return;
          }

          const client = initSupabase();
          if (editId) {
            // Mode Update
            if (client && currentUser && !isDemoMode) {
              const { error } = await client.from('categories').update({ name, type }).eq('id', editId);
              if (error) {
                showToast('Gagal memperbarui kategori: ' + error.message, 'error', 'Gagal Memperbarui');
                return;
              }
            }
            const idx = categories.findIndex(c => c.id === editId);
            if (idx !== -1) {
              categories[idx].name = name;
              categories[idx].type = type;
            }
          } else {
            // Mode Tambah Baru
            const payload = {
              user_id: currentUser ? currentUser.id : 'demo-user',
              name,
              type,
              color: type === 'income' ? '#15803d' : '#b91c1c'
            };

            if (client && currentUser && !isDemoMode) {
              const { data, error } = await client.from('categories').insert(payload).select().single();
              if (error) {
                showToast('Gagal menambah kategori ke database: ' + error.message, 'error', 'Gagal Menyimpan');
                return;
              }
              if (data) categories.push(data);
              else categories.push({ ...payload, id: 'cat_' + Date.now() });
            } else {
              categories.push({ ...payload, id: 'cat_' + Date.now() });
            }
          }

          cancelEditCategory();
          renderCategoryCrudList();
          renderDropdownOptions();
          showToast(
            editId ? `Kategori "${name}" berhasil diperbarui.` : `Kategori "${name}" berhasil ditambahkan.`,
            'success',
            editId ? 'Kategori Diperbarui' : 'Kategori Ditambah'
          );
        };
      }

      // Kelola Dompet (CRUD + Saldo Awal & Edit)
      const btnManageWallets = document.getElementById('btn-manage-wallets');
      if (btnManageWallets) {
        btnManageWallets.onclick = () => {
          cancelEditWallet();
          renderWalletCrudList();
          openModal('modal-manage-wallets');
        };
      }

      const btnCancelEditWallet = document.getElementById('btn-cancel-edit-wallet');
      if (btnCancelEditWallet) {
        btnCancelEditWallet.onclick = cancelEditWallet;
      }

      const formAddWallet = document.getElementById('form-add-wallet');
      if (formAddWallet) {
        formAddWallet.onsubmit = async (e) => {
          e.preventDefault();
          const editId = document.getElementById('edit-wallet-id').value;
          const name = document.getElementById('new-wallet-name').value.trim();
          const type = document.getElementById('new-wallet-type').value;
          const initial = parseFloat(document.getElementById('new-wallet-initial').value || 0);
          if (!name) {
            showToast('Harap masukkan nama dompet.', 'warning', 'Validasi Input');
            return;
          }

          const client = initSupabase();
          if (editId) {
            // Mode Update
            if (client && currentUser && !isDemoMode) {
              const { error } = await client.from('wallets').update({ name, type, initial_balance: initial }).eq('id', editId);
              if (error) {
                showToast('Gagal memperbarui dompet: ' + error.message, 'error', 'Gagal Memperbarui');
                return;
              }
            }
            const idx = wallets.findIndex(w => w.id === editId);
            if (idx !== -1) {
              wallets[idx].name = name;
              wallets[idx].type = type;
              wallets[idx].initial_balance = initial;
            }
          } else {
            // Mode Tambah Baru
            const payload = {
              user_id: currentUser ? currentUser.id : 'demo-user',
              name,
              type,
              initial_balance: initial,
              color: '#143d2b'
            };

            if (client && currentUser && !isDemoMode) {
              const { data, error } = await client.from('wallets').insert(payload).select().single();
              if (error) {
                showToast('Gagal menambah dompet ke database: ' + error.message, 'error', 'Gagal Menyimpan');
                return;
              }
              if (data) wallets.push(data);
              else wallets.push({ ...payload, id: 'wal_' + Date.now() });
            } else {
              wallets.push({ ...payload, id: 'wal_' + Date.now() });
            }
          }

          cancelEditWallet();
          renderWalletCrudList();
          renderDropdownOptions();
          renderFinanceMetrics();
          showToast(
            editId ? `Dompet "${name}" berhasil diperbarui.` : `Dompet "${name}" berhasil ditambahkan.`,
            'success',
            editId ? 'Dompet Diperbarui' : 'Dompet Ditambah'
          );
        };
      }

      // Profil, Tema, & Bahasa
      const btnSaveProfile = document.getElementById('btn-save-profile');
      if (btnSaveProfile) {
        btnSaveProfile.onclick = async () => {
          const newName = document.getElementById('setting-display-name').value.trim();
          if (!newName) {
            showToast('Nama tampilan tidak boleh kosong.', 'warning', 'Validasi Input');
            return;
          }
          userProfile.full_name = newName;
          const client = initSupabase();
          if (client && currentUser && !isDemoMode) {
            const { error } = await client.from('profiles').update({ full_name: newName }).eq('id', currentUser.id);
            if (error) {
              showToast('Gagal memperbarui profil: ' + error.message, 'error', 'Gagal Memperbarui');
              return;
            }
          }
          renderUserProfile();
          closeModal('modal-edit-profile');
          showToast('Profil berhasil diperbarui!', 'success', 'Profil Tersimpan');
        };
      }

      const themeSelect = document.getElementById('setting-theme');
      if (themeSelect) {
        themeSelect.onchange = () => {
          switchTheme(themeSelect.value);
          showToast(`Tema diubah ke ${themeSelect.value === 'dark' ? 'Mode Gelap' : 'Mode Terang'}.`, 'info', 'Tema Diperbarui');
        };
      }

      const langSelect = document.getElementById('setting-language');
      if (langSelect) {
        langSelect.onchange = () => {
          const newLang = langSelect.value;
          try {
            localStorage.setItem('jagakas_lang', newLang);
          } catch (e) { }
          applyLanguage(newLang);
          showToast(`Bahasa diubah ke ${newLang === 'en' ? 'English' : 'Bahasa Indonesia'}.`, 'info', 'Bahasa Diperbarui');
        };
      }

      // PIN
      const pinToggle = document.getElementById('setting-pin-toggle');
      if (pinToggle) {
        pinToggle.onchange = async () => {
          const client = initSupabase();
          if (pinToggle.checked) {
            const pin = await showPrompt('Buat 4-digit PIN keamanan baru Anda:', {
              title: 'Aktifkan PIN Keamanan',
              okText: 'Aktifkan PIN',
              cancelText: 'Batal',
              isDanger: false,
              placeholder: '4 digit angka (mis. 1234)',
              defaultValue: '',
              inputType: 'password',
              maxLength: 4
            });
            if (pin && pin.length === 4 && !isNaN(pin)) {
              userProfile.pin_enabled = true;
              userProfile.pin_code = pin;
              if (client && currentUser && !isDemoMode) {
                await client.from('profiles').update({ pin_enabled: true, pin_code: pin }).eq('id', currentUser.id);
              }
              showToast('PIN keamanan 4-digit berhasil diaktifkan!', 'success', 'PIN Aktif');
            } else {
              pinToggle.checked = false;
              if (pin !== null) {
                showToast('PIN harus terdiri dari tepat 4 digit angka.', 'warning', 'PIN Tidak Valid');
              }
            }
          } else {
            userProfile.pin_enabled = false;
            userProfile.pin_code = '';
            if (client && currentUser && !isDemoMode) {
              await client.from('profiles').update({ pin_enabled: false, pin_code: null }).eq('id', currentUser.id);
            }
            showToast('PIN keamanan telah dinonaktifkan.', 'info', 'PIN Nonaktif');
          }
        };
      }

      const btnUnlock = document.getElementById('btn-unlock-pin');
      if (btnUnlock) btnUnlock.onclick = unlockWithPin;

      const btnDanger = document.getElementById('btn-danger-reset');
      if (btnDanger) btnDanger.onclick = resetAllUserData;

      // Tombol Logout
      const btnLogout = document.getElementById('btn-logout');
      if (btnLogout) btnLogout.onclick = logoutUser;
    }

    // ==============================================================================
    // 21. HELPER UTILITIES
    // ==============================================================================
    function formatCurrency(amount) {
      const num = Number(amount || 0);
      return 'Rp ' + num.toLocaleString('id-ID');
    }

    function formatShortNumber(num) {
      if (num >= 1000000) return (num / 1000000).toFixed(1) + ' jt';
      if (num >= 1000) return (num / 1000).toFixed(0) + ' rb';
      return num;
    }

    function formatDateIndo(dateStr) {
      if (!dateStr) return '-';
      const d = new Date(dateStr + 'T00:00:00');
      return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    }

    function showToast(message, type = 'info', title = '') {
      if (typeof window.showToast === 'function' && window.showToast !== showToast) {
        window.showToast(message, type, title);
      }
    }

    function showConfirm(message, options = {}) {
      const modal = document.getElementById('modal-confirm-custom');
      const titleEl = document.getElementById('confirm-title');
      const msgEl = document.getElementById('confirm-message');
      const iconWrap = document.getElementById('confirm-icon-wrap');
      const iconEl = document.getElementById('confirm-icon');
      const inputWrap = document.getElementById('confirm-input-wrap');
      const okBtn = document.getElementById('confirm-ok-btn');
      const cancelBtn = document.getElementById('confirm-cancel-btn');

      if (!modal || !okBtn || !cancelBtn) {
        return Promise.resolve(false);
      }

      const {
        title = 'Konfirmasi',
        okText = 'Ya, Lanjutkan',
        cancelText = 'Batal',
        isDanger = true
      } = options;

      if (titleEl) titleEl.textContent = title;
      if (msgEl) msgEl.textContent = message;
      if (inputWrap) inputWrap.style.display = 'none';
      okBtn.textContent = okText;
      cancelBtn.textContent = cancelText;
      okBtn.style.background = isDanger ? '#dc2626' : 'var(--accent-forest)';

      if (iconWrap) {
        iconWrap.style.background = isDanger ? 'var(--expense-soft)' : 'var(--accent-sage-soft)';
        iconWrap.style.color = isDanger ? 'var(--expense-red)' : 'var(--accent-emerald)';
      }
      if (iconEl) {
        iconEl.setAttribute('data-feather', isDanger ? 'alert-triangle' : 'help-circle');
        safeRenderIcons();
      }

      return new Promise((resolve) => {
        let settled = false;
        const finish = (val) => {
          if (settled) return;
          settled = true;
          closeModal('modal-confirm-custom');
          okBtn.onclick = null;
          cancelBtn.onclick = null;
          modal.onclick = null;
          resolve(val);
        };

        okBtn.onclick = () => finish(true);
        cancelBtn.onclick = () => finish(false);
        modal.onclick = (e) => {
          if (e.target === modal) finish(false);
        };
        openModal('modal-confirm-custom');
      });
    }

    function showPrompt(message, options = {}) {
      const modal = document.getElementById('modal-confirm-custom');
      const titleEl = document.getElementById('confirm-title');
      const msgEl = document.getElementById('confirm-message');
      const iconWrap = document.getElementById('confirm-icon-wrap');
      const iconEl = document.getElementById('confirm-icon');
      const inputWrap = document.getElementById('confirm-input-wrap');
      const inputEl = document.getElementById('confirm-input');
      const okBtn = document.getElementById('confirm-ok-btn');
      const cancelBtn = document.getElementById('confirm-cancel-btn');

      if (!modal || !inputWrap || !inputEl || !okBtn || !cancelBtn) {
        return Promise.resolve(null);
      }

      const {
        title = 'Masukkan Data',
        okText = 'Simpan',
        cancelText = 'Batal',
        isDanger = false,
        placeholder = '',
        defaultValue = '',
        inputType = 'text',
        maxLength = 64
      } = options;

      if (titleEl) titleEl.textContent = title;
      if (msgEl) msgEl.textContent = message;
      inputWrap.style.display = 'block';
      inputEl.type = inputType;
      inputEl.placeholder = placeholder;
      inputEl.value = defaultValue;
      inputEl.maxLength = maxLength;

      okBtn.textContent = okText;
      cancelBtn.textContent = cancelText;
      okBtn.style.background = isDanger ? '#dc2626' : 'var(--accent-forest)';

      if (iconWrap) {
        iconWrap.style.background = isDanger ? 'var(--expense-soft)' : 'var(--accent-sage-soft)';
        iconWrap.style.color = isDanger ? 'var(--expense-red)' : 'var(--accent-emerald)';
      }
      if (iconEl) {
        iconEl.setAttribute('data-feather', isDanger ? 'alert-triangle' : 'lock');
        safeRenderIcons();
      }

      return new Promise((resolve) => {
        let settled = false;
        const finish = (val) => {
          if (settled) return;
          settled = true;
          closeModal('modal-confirm-custom');
          inputWrap.style.display = 'none';
          okBtn.onclick = null;
          cancelBtn.onclick = null;
          inputEl.onkeydown = null;
          modal.onclick = null;
          resolve(val);
        };

        okBtn.onclick = () => finish(inputEl.value);
        cancelBtn.onclick = () => finish(null);
        inputEl.onkeydown = (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            finish(inputEl.value);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            finish(null);
          }
        };
        modal.onclick = (e) => {
          if (e.target === modal) finish(null);
        };
        openModal('modal-confirm-custom');
        setTimeout(() => {
          inputEl.focus();
          inputEl.select();
        }, 60);
      });
    }

    function escapeHTML(str) {
      if (!str) return '';
      return str.replace(/[&<>'"]/g, tag => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
      }[tag] || tag));
    }

    // ==============================================================================
    // 22. GLOBAL WINDOW EXPORTS (MENJAMIN FUNGSI BISA DIPANGGIL LANGSUNG DARI HTML)
    // ==============================================================================
    window.enterDemoMode = enterDemoMode;
    window.handleLoginClick = handleLoginClick;
    window.loginWithGoogle = loginWithGoogle;
    window.loginWithEmail = loginWithEmail;
    window.signupWithEmail = signupWithEmail;
    window.openModal = openModal;
    window.closeModal = closeModal;
    window.switchView = switchView;
    window.logoutUser = logoutUser;
    window.openWalletsDetailModal = openWalletsDetailModal;
    window.toggleBalanceVisibility = toggleBalanceVisibility;
    window.exportToCSV = exportToCSV;
    window.printReportPDF = printReportPDF;
    window.deleteTransaction = deleteTransaction;
    window.resetAllUserData = resetAllUserData;
    window.openBudgetModal = openBudgetModal;
    window.deleteBudget = deleteBudget;
    window.editCategory = editCategory;
    window.cancelEditCategory = cancelEditCategory;
    window.deleteCategory = deleteCategory;
    window.editWallet = editWallet;
    window.cancelEditWallet = cancelEditWallet;
    window.deleteWallet = deleteWallet;
    window.openTopupSavings = openTopupSavings;
    window.deleteSavingsGoal = deleteSavingsGoal;
    window.showConfirm = showConfirm;
    window.showPrompt = showPrompt;

    // ==============================================================================
    // 23. INISIALISASI UTAMA
    // ==============================================================================
    function initApp() {
      initSupabase();
      safeRenderIcons();
      startLiveClock();
      initTheme();
      applyLanguage(currentLang);
      checkFileProtocol();
      setupEventListeners();
      checkAuthSession();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initApp);
    } else {
      initApp();
    }

  } catch (err) {
    console.error('JagaKas: Kesalahan fatal saat memuat app.js:', err);
  }
})();
