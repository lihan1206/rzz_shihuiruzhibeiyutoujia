// 系统管理设置模块
const settingsModule = {
    points: [],
    equips: [],
    users: [],

    async init() {
        if (!window.api.checkPermission('admin')) return;
        this.bindEvents();
        await this.loadDosingPoints();
        await this.loadEquipment();
        await this.loadUsers();
        await this.loadSystemConfig();
    },

    bindEvents() {
        // 投加点
        document.getElementById('btn-add-point').onclick = () => this.openPointModal();
        document.getElementById('form-point').onsubmit = (e) => { e.preventDefault(); this.saveDosingPoint(); };

        // 设备
        document.getElementById('btn-add-equip').onclick = () => this.openEquipModal();
        document.getElementById('form-equip').onsubmit = (e) => { e.preventDefault(); this.saveEquipment(); };

        // 用户
        document.getElementById('btn-add-user').onclick = () => this.openUserModal();
        document.getElementById('form-user').onsubmit = (e) => { e.preventDefault(); this.saveUser(); };
        document.getElementById('form-resetpwd').onsubmit = (e) => { e.preventDefault(); this.resetPassword(); };

        // 参数保存
        document.getElementById('btn-save-sysconfig').onclick = () => this.saveSystemConfig();
    },

    // ==========================================
    // 1. 投加地点管理
    // ==========================================
    async loadDosingPoints() {
        try {
            this.points = await window.api.invoke('get_dosing_points');
            const tbody = document.querySelector('#table-settings-points tbody');
            let html = '';
            this.points.forEach(p => {
                html += `
                    <tr>
                        <td style="font-weight: 500;">${p.name}</td>
                        <td>${p.location || '-'}</td>
                        <td>${p.description || '-'}</td>
                        <td>${p.is_active === 1 ? '<span class="badge badge-active">在用</span>' : '<span class="badge badge-warning">已停用</span>'}</td>
                        <td>
                            <div style="display: flex; gap: 4px;">
                                <button onclick="window.settingsModule.openPointModal(${p.id})" style="padding: 2px 6px; font-size: 11px;">编辑</button>
                                <button onclick="window.settingsModule.deletePoint(${p.id}, '${p.name}')" class="btn-danger" style="padding: 2px 6px; font-size: 11px;">删除</button>
                            </div>
                        </td>
                    </tr>
                `;
            });
            tbody.innerHTML = html || '<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">暂无配置数据</td></tr>';
        } catch (err) {
            console.error(err);
        }
    },

    openPointModal(id = null) {
        const modal = document.getElementById('modal-point');
        const title = document.getElementById('modal-point-title');
        const form = document.getElementById('form-point');
        form.reset();

        if (id) {
            title.textContent = '编辑投加地点';
            const p = this.points.find(item => item.id === id);
            document.getElementById('point-id').value = p.id;
            document.getElementById('point-name').value = p.name;
            document.getElementById('point-location').value = p.location;
            document.getElementById('point-desc').value = p.description;
            document.getElementById('point-active').value = p.is_active;
            document.getElementById('point-active-group').style.display = 'block';
        } else {
            title.textContent = '新增投加地点';
            document.getElementById('point-id').value = '';
            document.getElementById('point-active-group').style.display = 'none';
        }
        modal.classList.add('active');
    },

    async saveDosingPoint() {
        const id = document.getElementById('point-id').value;
        const name = document.getElementById('point-name').value.trim();
        const location = document.getElementById('point-location').value.trim();
        const description = document.getElementById('point-desc').value.trim();
        const isActive = parseInt(document.getElementById('point-active').value || '1');
        const opUsername = window.api.getCurrentUser().username;

        if (!name) return;

        try {
            if (id) {
                await window.api.invoke('update_dosing_point', { id: parseInt(id), name, location, description, isActive, opUsername });
                window.api.showToast('更新成功', 'success');
            } else {
                await window.api.invoke('create_dosing_point', { name, location, description, opUsername });
                window.api.showToast('新增成功', 'success');
            }
            document.getElementById('modal-point').classList.remove('active');
            await this.loadDosingPoints();
            // 同步刷新投加下拉菜单
            if (window.dosingModule) window.dosingModule.loadDosingPointsDropdown();
        } catch (err) {
            window.api.showToast(err || '操作失败', 'danger');
        }
    },

    async deletePoint(id, name) {
        if (!confirm(`确定要删除投加地点【${name}】吗？如果该地点已有投加日志，将无法删除。`)) return;
        const opUsername = window.api.getCurrentUser().username;
        try {
            await window.api.invoke('delete_dosing_point', { id, opUsername });
            window.api.showToast('删除成功', 'success');
            await this.loadDosingPoints();
            if (window.dosingModule) window.dosingModule.loadDosingPointsDropdown();
        } catch (err) {
            window.api.showToast(err || '删除失败，可能该地点已被投加记录引用，请尝试将其编辑为"停用"状态。', 'danger');
        }
    },

    // ==========================================
    // 2. 制备设备管理
    // ==========================================
    async loadEquipment() {
        try {
            this.equips = await window.api.invoke('get_equipment');
            const tbody = document.querySelector('#table-settings-equips tbody');
            let html = '';
            this.equips.forEach(e => {
                html += `
                    <tr>
                        <td style="font-weight: 500;">${e.name}</td>
                        <td>${e.capacity_l.toFixed(0)} L</td>
                        <td>${e.description || '-'}</td>
                        <td>${e.is_active === 1 ? '<span class="badge badge-active">在用</span>' : '<span class="badge badge-warning">停用维护</span>'}</td>
                        <td>
                            <div style="display: flex; gap: 4px;">
                                <button onclick="window.settingsModule.openEquipModal(${e.id})" style="padding: 2px 6px; font-size: 11px;">编辑</button>
                                <button onclick="window.settingsModule.deleteEquip(${e.id}, '${e.name}')" class="btn-danger" style="padding: 2px 6px; font-size: 11px;">删除</button>
                            </div>
                        </td>
                    </tr>
                `;
            });
            tbody.innerHTML = html || '<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">暂无配置数据</td></tr>';
        } catch (err) {
            console.error(err);
        }
    },

    openEquipModal(id = null) {
        const modal = document.getElementById('modal-equip');
        const title = document.getElementById('modal-equip-title');
        const form = document.getElementById('form-equip');
        form.reset();

        if (id) {
            title.textContent = '编辑制备设备';
            const e = this.equips.find(item => item.id === id);
            document.getElementById('equip-id').value = e.id;
            document.getElementById('equip-name').value = e.name;
            document.getElementById('equip-capacity').value = e.capacity_l;
            document.getElementById('equip-desc').value = e.description;
            document.getElementById('equip-active').value = e.is_active;
            document.getElementById('equip-active-group').style.display = 'block';
        } else {
            title.textContent = '新增制备容器';
            document.getElementById('equip-id').value = '';
            document.getElementById('equip-active-group').style.display = 'none';
        }
        modal.classList.add('active');
    },

    async saveEquipment() {
        const id = document.getElementById('equip-id').value;
        const name = document.getElementById('equip-name').value.trim();
        const capacityL = parseFloat(document.getElementById('equip-capacity').value);
        const description = document.getElementById('equip-desc').value.trim();
        const isActive = parseInt(document.getElementById('equip-active').value || '1');
        const opUsername = window.api.getCurrentUser().username;

        if (!name || isNaN(capacityL)) return;

        try {
            if (id) {
                await window.api.invoke('update_equipment', { id: parseInt(id), name, capacityL, description, isActive, opUsername });
                window.api.showToast('更新成功', 'success');
            } else {
                await window.api.invoke('create_equipment', { name, capacityL, description, opUsername });
                window.api.showToast('新增成功', 'success');
            }
            document.getElementById('modal-equip').classList.remove('active');
            await this.loadEquipment();
        } catch (err) {
            window.api.showToast(err || '操作失败', 'danger');
        }
    },

    async deleteEquip(id, name) {
        if (!confirm(`确定要删除容器/设备【${name}】吗？`)) return;
        const opUsername = window.api.getCurrentUser().username;
        try {
            await window.api.invoke('delete_equipment', { id, opUsername });
            window.api.showToast('删除成功', 'success');
            await this.loadEquipment();
        } catch (err) {
            window.api.showToast(err || '删除失败，该容器已有历史配制数据，无法直接删除，可编辑为"停用"状态。', 'danger');
        }
    },

    // ==========================================
    // 3. 用户账号管理
    // ==========================================
    async loadUsers() {
        try {
            this.users = await window.api.invoke('get_all_users');
            const tbody = document.querySelector('#table-settings-users tbody');
            let html = '';
            this.users.forEach(u => {
                const roleText = u.role === 'admin' ? '系统管理员' : '值班操作员';
                html += `
                    <tr>
                        <td style="font-weight: 500;">${u.username}</td>
                        <td>${u.real_name}</td>
                        <td>${roleText}</td>
                        <td>${u.phone || '-'}</td>
                        <td>${u.is_active === 1 ? '<span class="badge badge-active">启用</span>' : '<span class="badge badge-warning">禁用</span>'}</td>
                        <td>
                            <div style="display: flex; gap: 4px;">
                                <button onclick="window.settingsModule.openUserModal(${u.id})" style="padding: 2px 6px; font-size: 11px;">修改</button>
                                <button onclick="window.settingsModule.openResetPwdModal(${u.id}, '${u.username}')" class="btn-danger" style="padding: 2px 6px; font-size: 11px;">改密</button>
                            </div>
                        </td>
                    </tr>
                `;
            });
            tbody.innerHTML = html;
        } catch (err) {
            console.error(err);
        }
    },

    openUserModal(id = null) {
        const modal = document.getElementById('modal-user');
        const title = document.getElementById('modal-user-title');
        const form = document.getElementById('form-user');
        form.reset();

        if (id) {
            title.textContent = '修改账号信息';
            const u = this.users.find(item => item.id === id);
            document.getElementById('user-id').value = u.id;
            document.getElementById('user-username').value = u.username;
            document.getElementById('user-username').setAttribute('readonly', 'true');
            document.getElementById('user-pwd-group').style.display = 'none';
            document.getElementById('user-pwd').removeAttribute('required');
            document.getElementById('user-realname').value = u.real_name;
            document.getElementById('user-role').value = u.role;
            document.getElementById('user-phone').value = u.phone;
            document.getElementById('user-active').value = u.is_active;
            document.getElementById('user-active-group').style.display = 'block';
        } else {
            title.textContent = '新增系统账号';
            document.getElementById('user-id').value = '';
            document.getElementById('user-username').removeAttribute('readonly');
            document.getElementById('user-pwd-group').style.display = 'block';
            document.getElementById('user-pwd').setAttribute('required', 'true');
            document.getElementById('user-active-group').style.display = 'none';
        }
        modal.classList.add('active');
    },

    async saveUser() {
        const id = document.getElementById('user-id').value;
        const username = document.getElementById('user-username').value.trim();
        const pwd = document.getElementById('user-pwd').value;
        const realName = document.getElementById('user-realname').value.trim();
        const role = document.getElementById('user-role').value;
        const phone = document.getElementById('user-phone').value.trim();
        const isActive = parseInt(document.getElementById('user-active').value || '1');
        const opUsername = window.api.getCurrentUser().username;

        if (!username || !realName) return;

        try {
            if (id) {
                // 编辑
                await window.api.invoke('update_user', { id: parseInt(id), role, realName, phone, isActive, opUsername });
                window.api.showToast('用户信息更新成功', 'success');
            } else {
                // 新增
                if (!pwd || pwd.length < 6) {
                    window.api.showToast('密码不能少于6位', 'warning');
                    return;
                }
                await window.api.invoke('create_user', { username, password: pwd, role, realName, phone, opUsername });
                window.api.showToast('账号创建成功', 'success');
            }
            document.getElementById('modal-user').classList.remove('active');
            await this.loadUsers();
        } catch (err) {
            window.api.showToast(err || '保存失败', 'danger');
        }
    },

    openResetPwdModal(id, username) {
        document.getElementById('resetpwd-uid').value = id;
        document.getElementById('resetpwd-username').value = username;
        document.getElementById('resetpwd-newpwd').value = '';
        document.getElementById('modal-resetpwd').classList.add('active');
    },

    async resetPassword() {
        const id = parseInt(document.getElementById('resetpwd-uid').value);
        const newPwd = document.getElementById('resetpwd-newpwd').value;
        const opUsername = window.api.getCurrentUser().username;

        if (!newPwd || newPwd.length < 6) {
            window.api.showToast('新密码长度不能少于6位', 'warning');
            return;
        }

        try {
            await window.api.invoke('reset_password', { id, newPassword: newPwd, opUsername });
            window.api.showToast('密码修改成功', 'success');
            document.getElementById('modal-resetpwd').classList.remove('active');
        } catch (err) {
            window.api.showToast(err || '重置密码失败', 'danger');
        }
    },

    // ==========================================
    // 4. 系统工艺与报警参数管理
    // ==========================================
    async loadSystemConfig() {
        try {
            const cfg = await window.api.invoke('get_system_config');
            document.getElementById('cfg-cao-density').value = cfg.cao_density || '3.35';
            document.getElementById('cfg-stock-threshold').value = cfg.low_stock_threshold || '50';
            document.getElementById('cfg-company-name').value = cfg.company_name || '';
        } catch (err) {
            console.error("加载配置失败", err);
        }
    },

    async saveSystemConfig() {
        const caoDensity = document.getElementById('cfg-cao-density').value.trim();
        const threshold = document.getElementById('cfg-stock-threshold').value.trim();
        const companyName = document.getElementById('cfg-company-name').value.trim();
        const opUsername = window.api.getCurrentUser().username;

        if (!caoDensity || !threshold || !companyName) {
            window.api.showToast('核心配置项不能为空', 'warning');
            return;
        }

        try {
            await window.api.invoke('save_system_config', { key: 'cao_density', value: caoDensity, opUsername });
            await window.api.invoke('save_system_config', { key: 'low_stock_threshold', value: threshold, opUsername });
            await window.api.invoke('save_system_config', { key: 'company_name', value: companyName, opUsername });
            
            window.api.showToast('系统参数保存成功', 'success');
            await this.loadSystemConfig();
        } catch (err) {
            window.api.showToast('保存配置失败: ' + err, 'danger');
        }
    }
};

window.settingsModule = settingsModule;
