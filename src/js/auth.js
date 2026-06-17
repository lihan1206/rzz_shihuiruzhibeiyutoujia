document.addEventListener('DOMContentLoaded', () => {
    // 检查是否已登录，若是则直接跳转
    const currentUser = window.api.getCurrentUser();
    if (currentUser) {
        window.location.href = 'main.html';
        return;
    }

    const loginForm = document.getElementById('login-form');
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const usernameInput = document.getElementById('username');
        const passwordInput = document.getElementById('password');
        
        const username = usernameInput.value.trim();
        const password = passwordInput.value;
        
        if (!username || !password) {
            window.api.showToast('账户名和密码不能为空', 'danger');
            return;
        }

        try {
            const user = await window.api.invoke('login', { username, password });
            window.api.setCurrentUser(user);
            window.api.showToast('登录成功，正在加载系统...', 'success');
            
            setTimeout(() => {
                window.location.href = 'main.html';
            }, 800);
        } catch (err) {
            window.api.showToast(err || '登录失败，请检查用户名或密码', 'danger');
        }
    });
});
