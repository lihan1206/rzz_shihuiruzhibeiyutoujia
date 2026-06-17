document.addEventListener('DOMContentLoaded', () => {
    // 1. 登录与身份校验
    const currentUser = window.api.getCurrentUser();
    if (!currentUser) {
        window.location.href = 'index.html';
        return;
    }

    // 2. 显示用户信息与角色限制
    document.getElementById('display-realname').textContent = currentUser.real_name;
    const roleMap = { 'admin': '系统管理员', 'operator': '值班操作员' };
    document.getElementById('display-role').textContent = roleMap[currentUser.role] || '操作员';

    if (currentUser.role !== 'admin') {
        // 隐藏仅管理员可见的部分
        document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
    }

    // 3. 安全退出登录
    document.getElementById('btn-logout').addEventListener('click', () => {
        window.api.setCurrentUser(null);
        window.api.showToast('已安全登出系统', 'success');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 500);
    });

    // 4. 实时时钟
    const updateClock = () => {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        const h = String(now.getHours()).padStart(2, '0');
        const min = String(now.getMinutes()).padStart(2, '0');
        const s = String(now.getSeconds()).padStart(2, '0');
        document.getElementById('current-time-clock').textContent = `${y}-${m}-${d} ${h}:${min}:${s}`;
    };
    updateClock();
    setInterval(updateClock, 1000);

    // 5. 侧边栏导航 Tab 切换逻辑
    const sidebarLinks = document.querySelectorAll('.sidebar-link');
    const sections = document.querySelectorAll('.page-section');
    const pageTitle = document.getElementById('page-current-title');

    sidebarLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = link.getAttribute('data-target');
            
            // 切换激活状态
            sidebarLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');

            sections.forEach(sec => {
                if (sec.id === targetId) {
                    sec.classList.add('active');
                } else {
                    sec.classList.remove('active');
                }
            });

            // 更新标题与加载对应页面数据
            const label = link.querySelector('span').textContent;
            pageTitle.textContent = label;

            // 触发模块数据重载
            if (targetId === 'section-dashboard') {
                if (window.dashboardModule) window.dashboardModule.init();
            } else if (targetId === 'section-preparation') {
                if (window.preparationModule) window.preparationModule.init();
            } else if (targetId === 'section-dosing') {
                if (window.dosingModule) window.dosingModule.init();
            } else if (targetId === 'section-query') {
                if (window.queryModule) window.queryModule.init();
            } else if (targetId === 'section-settings') {
                if (window.settingsModule) window.settingsModule.init();
            }
        });
    });

    // 默认加载大盘数据
    if (window.dashboardModule) {
        window.dashboardModule.init();
    }
});
