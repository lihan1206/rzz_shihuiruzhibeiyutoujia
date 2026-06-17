// Tauri API 封装模块
const api = {
    // 调用 Rust 后端命令
    async invoke(cmd, args = {}) {
        try {
            let invoker = null;
            if (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke) {
                invoker = window.__TAURI__.core.invoke;
            } else if (window.__TAURI__ && window.__TAURI__.invoke) {
                invoker = window.__TAURI__.invoke;
            } else {
                console.error("未检测到 Tauri 环境，运行在浏览器模拟状态中");
                // 仅为了防止前端直接崩溃，提供降级机制，但交付包中会在 Tauri 容器中运行
                throw new Error("环境加载失败，请确保在客户端内运行");
            }
            return await invoker(cmd, args);
        } catch (error) {
            console.error(`Tauri command ${cmd} failed:`, error);
            throw error;
        }
    },

    // 显示 Toast 通知
    showToast(message, type = 'success') {
        let container = document.querySelector('.toast-container');
        if (!container) {
            container = document.createElement('div');
            container.className = 'toast-container';
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        let typeText = "提示";
        if (type === 'success') typeText = "成功";
        if (type === 'warning') typeText = "警告";
        if (type === 'danger') typeText = "错误";

        toast.innerHTML = `
            <div>
                <strong>${typeText}</strong>
                <div style="margin-top: 2px;">${message}</div>
            </div>
        `;
        
        container.appendChild(toast);
        setTimeout(() => toast.classList.add('active'), 50);

        setTimeout(() => {
            toast.classList.remove('active');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    // 格式化日期时间
    formatDateTime(dateStr) {
        if (!dateStr) return '';
        try {
            const date = new Date(dateStr);
            if (isNaN(date.getTime())) return dateStr;
            const y = date.getFullYear();
            const m = String(date.getMonth() + 1).padStart(2, '0');
            const d = String(date.getDate()).padStart(2, '0');
            const h = String(date.getHours()).padStart(2, '0');
            const min = String(date.getMinutes()).padStart(2, '0');
            const s = String(date.getSeconds()).padStart(2, '0');
            return `${y}-${m}-${d} ${h}:${min}:${s}`;
        } catch(e) {
            return dateStr;
        }
    },

    // 获取当前登录用户
    getCurrentUser() {
        const userStr = sessionStorage.getItem('currentUser');
        return userStr ? JSON.parse(userStr) : null;
    },

    // 设置登录用户
    setCurrentUser(user) {
        if (user) {
            sessionStorage.setItem('currentUser', JSON.stringify(user));
        } else {
            sessionStorage.removeItem('currentUser');
        }
    },

    // 权限检查
    checkPermission(requiredRole) {
        const user = this.getCurrentUser();
        if (!user) return false;
        if (requiredRole === 'admin') {
            return user.role === 'admin';
        }
        return true;
    }
};

window.api = api;
