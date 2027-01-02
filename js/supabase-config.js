// js/supabase-config.js

// 1. КОНСТАНТЫ И НАСТРОЙКА КЛИЕНТА
const SUPABASE_URL = 'https://dozirkpilsfxthhzlfiv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_lRzYypPaoMrWUgbznU2zKg_T4kW_nkB';

if (typeof supabaseClient === 'undefined') {
    window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
window.supabase = window.supabaseClient; // перезаписываем: теперь window.supabase = готовый клиент
    console.log('✅ Supabase клиент создан');
}

// Переменная-флаг для защиты от многократных фоновых вызовов
let isUpdatingAuth = false; 

// 2. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ БЭКЕНДА
async function checkUser() {
    const { data: { user }, error } = await window.supabaseClient.auth.getUser();
    if (error) return null;
    return user;
}

window.signInWithGoogle = async function() {
    console.log('Инициирую вход через Google...');
    const { data, error } = await window.supabaseClient.auth.signInWithOAuth({
        provider: 'google',
        options: {
            redirectTo: window.location.origin
        }
    });
    
    if (error) {
        console.error('Ошибка входа через Google:', error.message);
        alert('❌ Ошибка авторизации: ' + error.message);
        return false;
    }
    return true;
};

window.signOut = async function() {
    // Сначала отправляем прогресс в аккаунт, затем выходим. Прогресс обучения не стираем
    if (window.Learn) await window.Learn.push();
    await window.supabaseClient.auth.signOut();
    localStorage.removeItem('userName');
    location.reload(); 
};

window.getUserProfile = async function() {
    const user = await checkUser();
    if (!user) return null;
    
    const { data, error } = await window.supabaseClient
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
    
    if (error && error.code !== 'PGRST116') {
        console.error('Ошибка загрузки профиля:', error);
    }
    return data;
};

// Имя отличается от saveUserName в chat.js: раньше та функция затирала эту,
// и имя из Google не попадало в профиль
window.saveProfileName = async function(name) {
    const user = await checkUser();
    if (!user) return;
    
    const { error } = await window.supabaseClient
        .from('profiles')
        .update({ name: name })
        .eq('id', user.id);
    
    if (error) {
        console.error('Ошибка сохранения имени:', error);
    } else {
        localStorage.setItem('userName', name);
    }
};

window.incrementTranslations = async function() {
    const user = await checkUser();
    if (!user) return;

    const { count, error } = await window.supabaseClient
        .from('translations')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);

    if (error) {
        console.error('Ошибка подсчета переводов:', error);
        return;
    }

    await window.supabaseClient
        .from('profiles')
        .update({ total_translations: count })
        .eq('id', user.id);
    
    const totalSpan = document.getElementById('totalTranslations');
    if (totalSpan) totalSpan.innerText = count;
};

window.saveTranslation = async function(russian, kazakh, theme = 'general') {
    const user = await checkUser();
    if (!user) return;
    
    const { error } = await window.supabaseClient
        .from('translations')
        .insert({ 
            user_id: user.id, 
            russian_phrase: russian, 
            kazakh_translation: kazakh,
            theme: theme
        });

    if (error) console.error('Ошибка сохранения перевода:', error);
};

window.saveMessage = async function(role, content) {
    const user = await checkUser();
    if (!user) return;
    
    const { error } = await window.supabaseClient
        .from('messages')
        .insert({ 
            user_id: user.id, 
            role: role, 
            content: content 
        });

    if (error) console.error('Ошибка сохранения сообщения:', error);
};

window.loadChatHistory = async function() {
    const user = await checkUser();
    if (!user) return [];
    
    const { data, error } = await window.supabaseClient
        .from('messages')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30);
    
    if (error) {
        console.error('Ошибка загрузки истории чата:', error);
        return [];
    }
    return (data || []).reverse();
};

// 3. ФУНКЦИЯ ОБНОВЛЕНИЯ ИНТЕРФЕЙСА (БЕЗОПАСНАЯ)
async function updateAuthUI() {
    if (isUpdatingAuth) return; 
    isUpdatingAuth = true;

    const loginBtn = document.getElementById('google-signin-btn');
    const logoutBtn = document.getElementById('logout-btn');
    const totalSpan = document.getElementById('totalTranslations');
    
    const user = await checkUser();
    // Кнопку правки видит только автор темы
    window.currentUserId = user?.id || null;
    drawHeadLogin();
    window.Sets?.load();
    const editBtn = document.getElementById('editConstructorBtn');
    const owner = window.WHEELS_LIBRARY?.[window.currentTheme]?.owner;
    if (editBtn && !window.isConstructorMode) editBtn.style.display = window.currentTheme?.startsWith('own_') || user && owner === user.id ? 'flex' : 'none';
    console.log('Проверка UI. Пользователь в системе:', user ? 'ДА' : 'НЕТ');
    console.log('Найдены элементы HTML:', { loginBtn: !!loginBtn, logoutBtn: !!logoutBtn, totalSpan: !!totalSpan });
    
    // Учитель входил со своей страницы, а Google возвращает на главную
    const back = JSON.parse(localStorage.getItem('tn_back') || 'null');
    if (user && back) {
        localStorage.removeItem('tn_back');
        if (Date.now() - back[0] < 6e5 && /^\/(uchitel(\?|$)|\?author=)/.test(back[1]) && !location.pathname.startsWith('/uchitel')) { location.replace(back[1]); return; }
    }
    if (user) {
        if (loginBtn) loginBtn.style.display = 'none';
        if (logoutBtn) logoutBtn.style.display = 'block';
        
        let displayName = user.user_metadata?.full_name || 'Пользователь';
        
        const profile = await window.getUserProfile();
        console.log('Загружен профиль из БД:', profile);
        
        if (profile?.name) {
            displayName = profile.name;
        } else {
            console.log('Имя в профиле пустое. Записываю имя из Google:', displayName);
            await window.saveProfileName(displayName);
        }
        
        localStorage.setItem('userName', displayName);
        drawHeadLogin();
        
        if (totalSpan) {
            totalSpan.innerText = profile?.total_translations || 0;
        }
        
        if (typeof updateStatsTitle === 'function') {
            console.log('Вызываю обновление заголовка статистики...');
            updateStatsTitle();
        }
    } else {
        if (loginBtn) loginBtn.style.display = 'inline-flex';
        if (logoutBtn) logoutBtn.style.display = 'none';
    }

    isUpdatingAuth = false; 
}

// Кнопка в шапке: гостю предлагает войти, вошедшему показывает имя и открывает меню аккаунта
function drawHeadLogin() {
    const button = document.getElementById('headLogin');
    if (!button) return;
    const signed = !!window.currentUserId, name = (localStorage.getItem('userName') || '').trim().split(/\s+/)[0];
    button.classList.toggle('in', signed);
    button.querySelector('i').textContent = signed ? (name || 'Я')[0].toUpperCase() : '';
    button.querySelector('span').textContent = signed ? '' : 'Войти';
    button.setAttribute('aria-label', signed ? 'Ваш аккаунт' : 'Войти через Google');
}

// 4. ПРИВЯЗКА СОБЫТИЙ К КНОПКАМ (БЕЗ КЛОНИРОВАНИЯ)
document.addEventListener('DOMContentLoaded', function() {
    const loginBtn = document.getElementById('google-signin-btn');
    const logoutBtn = document.getElementById('logout-btn');
    
    if (loginBtn) {
        loginBtn.addEventListener('click', function(e) {
            e.preventDefault();
            window.signInWithGoogle();
        });
    }
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            window.signOut();
        });
    }
    
    // Такие кнопки есть в шапке и в «Итогах»
    document.addEventListener('click', e => {
        if (!e.target.closest('.ln-login')) return;
        if (window.currentUserId) openMenu('account');
        else window.signInWithGoogle();
    });

    updateAuthUI();
});

// СЛУШАТЕЛЬ ИЗМЕНЕНИЙ АВТОРИЗАЦИИ
window.supabaseClient.auth.onAuthStateChange((event, session) => {
    console.log('Auth state change:', event);
    // Запросы к Supabase прямо внутри этого обработчика могут заблокировать клиент
    setTimeout(updateAuthUI, 0);
});
