// 制备批次管理模块
const preparationModule = {
    page: 1,
    pageSize: 10,
    total: 0,

    async init() {
        this.bindEvents();
        await this.loadList();
    },

    bindEvents() {
        // 防止重复绑定，先解绑
        const btnSearch = document.getElementById('btn-prep-search');
        const btnReset = document.getElementById('btn-prep-reset');
        const btnCreate = document.getElementById('btn-prep-create');
        const formPrep = document.getElementById('form-prep');

        btnSearch.onclick = () => { this.page = 1; this.loadList(); };
        btnReset.onclick = () => { this.resetFilters(); };
        btnCreate.onclick = () => { this.openModal(); };
        formPrep.onsubmit = (e) => { e.preventDefault(); this.saveBatch(); };

        // 监听配比计算器输入
        const caoInput = document.getElementById('prep-cao');
        const waterInput = document.getElementById('prep-water');
        
        const updateCalc = () => {
            const cao = parseFloat(caoInput.value) || 0;
            const water = parseFloat(waterInput.value) || 0;
            this.calculatePreview(cao, water);
        };
        
        caoInput.oninput = updateCalc;
        waterInput.oninput = updateCalc;
    },

    resetFilters() {
        document.getElementById('prep-filter-keyword').value = '';
        document.getElementById('prep-filter-status').value = '';
        document.getElementById('prep-filter-date-from').value = '';
        document.getElementById('prep-filter-date-to').value = '';
        this.page = 1;
        this.loadList();
    },

    async loadList() {
        const keyword = document.getElementById('prep-filter-keyword').value.trim();
        const statusFilter = document.getElementById('prep-filter-status').value;
        const dateFrom = document.getElementById('prep-filter-date-from').value;
        const dateTo = document.getElementById('prep-filter-date-to').value;

        try {
            const res = await window.api.invoke('get_batches', {
                page: this.page,
                pageSize: this.pageSize,
                statusFilter,
                dateFrom,
                dateTo,
                keyword
            });

            this.total = res.total;
            this.renderTable(res.items);
            this.renderPagination();
        } catch (err) {
            window.api.showToast('加载列表失败: ' + err, 'danger');
        }
    },

    renderTable(items) {
        const tbody = document.querySelector('#table-preparation tbody');
        if (!items || items.length === 0) {
            tbody.innerHTML = `<tr><td colspan="11" style="text-align: center; color: var(--text-muted);">暂无符合条件的制备记录</td></tr>`;
            return;
        }

        let html = '';
        items.forEach(item => {
            const isOperator = window.api.getCurrentUser().role === 'operator';
            
            // 状态徽章
            let statusBadge = '';
            if (item.status === 'active') {
                statusBadge = '<span class="badge badge-active">使用中</span>';
            } else if (item.status === 'depleted') {
                statusBadge = '<span class="badge badge-depleted">已耗尽</span>';
            } else {
                statusBadge = '<span class="badge badge-warning">停用</span>';
            }

            // 是否允许删除：无投加记录允许删除
            const canDelete = item.dosed_l === 0;

            html += `
                <tr>
                    <td style="font-weight: 600; color: var(--color-primary);">${item.batch_no}</td>
                    <td>${item.equipment_name || '未指定'}</td>
                    <td>${item.cao_kg.toFixed(1)}</td>
                    <td>${item.water_l.toFixed(0)}</td>
                    <td>${item.concentration.toFixed(2)} %</td>
                    <td>${item.volume_l.toFixed(1)}</td>
                    <td style="font-weight: 500;">${item.remaining_l.toFixed(1)}</td>
                    <td>${window.api.formatDateTime(item.prepared_at)}</td>
                    <td>${statusBadge}</td>
                    <td>${item.operator_name || '系统'}</td>
                    <td>
                        <div style="display: flex; gap: 8px;">
                            ${item.status === 'active' ? 
                              `<button onclick="window.preparationModule.updateStatus(${item.id}, 'depleted')" style="padding: 2px 6px; font-size: 11px;">标为耗尽</button>` : 
                              `<button onclick="window.preparationModule.updateStatus(${item.id}, 'active')" style="padding: 2px 6px; font-size: 11px;">重新启用</button>`
                            }
                            <button onclick="window.preparationModule.openModal(${item.id})" class="btn-primary" style="padding: 2px 6px; font-size: 11px;">编辑</button>
                            ${!isOperator && canDelete ? 
                              `<button onclick="window.preparationModule.deleteBatch(${item.id}, '${item.batch_no}')" class="btn-danger" style="padding: 2px 6px; font-size: 11px;">删除</button>` : 
                              ''
                            }
                        </div>
                    </td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
    },

    renderPagination() {
        const container = document.getElementById('pagination-prep');
        const pageCount = Math.ceil(this.total / this.pageSize) || 1;
        
        container.innerHTML = `
            <span>共 ${this.total} 条记录 / 第 ${this.page} 页</span>
            <div style="display: flex; gap: 4px;">
                <button onclick="window.preparationModule.changePage(${this.page - 1})" ${this.page === 1 ? 'disabled' : ''}>上一页</button>
                <button onclick="window.preparationModule.changePage(${this.page + 1})" ${this.page === pageCount ? 'disabled' : ''}>下一页</button>
            </div>
        `;
    },

    changePage(p) {
        const pageCount = Math.ceil(this.total / this.pageSize) || 1;
        if (p < 1 || p > pageCount) return;
        this.page = p;
        this.loadList();
    },

    // 预览自动计算
    calculatePreview(cao, water) {
        const pctEl = document.getElementById('calc-pct');
        const densEl = document.getElementById('calc-density');
        const volEl = document.getElementById('calc-vol');

        if (cao <= 0 || water <= 0) {
            pctEl.textContent = '0.00 %';
            densEl.textContent = '1.000 g/cm³';
            volEl.textContent = '0 L';
            return;
        }

        const concentration = cao / (cao + water) * 100;
        const density = 1.0 + concentration * 0.008;
        const volume_l = (cao * 1000.0 / density + water).round ? (cao * 1000.0 / density + water).round() : Math.round(cao * 1000.0 / density + water);
        
        pctEl.textContent = `${concentration.toFixed(2)} %`;
        densEl.textContent = `${density.toFixed(3)} g/cm³`;
        volEl.textContent = `${volume_l.toFixed(1)} L`;
    },

    // 加载制备容器列表到下拉菜单
    async loadEquipmentDropdown(selectedId = null) {
        const select = document.getElementById('prep-equipment');
        select.innerHTML = '<option value="">-- 请选择制备设备 --</option>';
        try {
            const equips = await window.api.invoke('get_equipment');
            equips.filter(e => e.is_active === 1 || e.id === selectedId).forEach(e => {
                const opt = document.createElement('option');
                opt.value = e.id;
                opt.textContent = `${e.name} (容量 ${e.capacity_l}L)`;
                if (e.id === selectedId) opt.selected = true;
                select.appendChild(opt);
            });
        } catch (err) {
            console.error("加载设备失败", err);
        }
    },

    // 打开新建/编辑模态窗
    async openModal(id = null) {
        const modal = document.getElementById('modal-prep');
        const title = document.getElementById('modal-prep-title');
        const form = document.getElementById('form-prep');
        form.reset();

        if (id) {
            title.textContent = '编辑制备批次';
            try {
                const b = await window.api.invoke('get_batch_by_id', { id });
                document.getElementById('prep-id').value = b.id;
                document.getElementById('prep-batch-no').value = b.batch_no;
                document.getElementById('prep-cao').value = b.cao_kg;
                document.getElementById('prep-water').value = b.water_l;
                document.getElementById('prep-notes').value = b.notes;
                
                // 转换ISO时间格式到 datetime-local 匹配的格式 (YYYY-MM-DDTHH:MM)
                let localTime = b.prepared_at.replace(' ', 'T');
                if (localTime.length > 16) localTime = localTime.substring(0, 16);
                document.getElementById('prep-time').value = localTime;
                
                await this.loadEquipmentDropdown(b.equipment_id);
                this.calculatePreview(b.cao_kg, b.water_l);
            } catch (err) {
                window.api.showToast('加载详情失败: ' + err, 'danger');
                return;
            }
        } else {
            title.textContent = '新建制备批次';
            document.getElementById('prep-id').value = '';
            
            // 自动生成批次号
            try {
                const batchNo = await window.api.invoke('gen_batch_no');
                document.getElementById('prep-batch-no').value = batchNo;
            } catch (err) {
                document.getElementById('prep-batch-no').value = 'PB-' + new Date().toISOString().slice(0,10).replace(/-/g,'');
            }

            // 自动填充当前本地时间
            const now = new Date();
            const localTimeStr = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
            document.getElementById('prep-time').value = localTimeStr;

            await this.loadEquipmentDropdown();
            this.calculatePreview(0, 0);
        }

        modal.classList.add('active');
    },

    // 保存制备数据到后端
    async saveBatch() {
        const id = document.getElementById('prep-id').value;
        const batchNo = document.getElementById('prep-batch-no').value.trim();
        const caoKg = parseFloat(document.getElementById('prep-cao').value);
        const waterL = parseFloat(document.getElementById('prep-water').value);
        const equipVal = document.getElementById('prep-equipment').value;
        const preparedAtVal = document.getElementById('prep-time').value;
        const notes = document.getElementById('prep-notes').value.trim();
        const opUsername = window.api.getCurrentUser().username;
        const operatorId = window.api.getCurrentUser().id;

        if (!batchNo || isNaN(caoKg) || isNaN(waterL) || !equipVal || !preparedAtVal) {
            window.api.showToast('请填写所有必填字段', 'warning');
            return;
        }

        // 把 T 替换为标准日期时间空格
        const preparedAt = preparedAtVal.replace('T', ' ') + ":00";
        const equipmentId = parseInt(equipVal);

        try {
            if (id) {
                // 编辑
                await window.api.invoke('update_batch', {
                    id: parseInt(id),
                    batchNo,
                    caoKg,
                    waterL,
                    equipmentId,
                    preparedAt,
                    notes,
                    opUsername
                });
                window.api.showToast('批次保存成功', 'success');
            } else {
                // 新增
                await window.api.invoke('create_batch', {
                    batchNo,
                    caoKg,
                    waterL,
                    equipmentId,
                    operatorId,
                    preparedAt,
                    notes,
                    opUsername
                });
                window.api.showToast('新批次创建成功', 'success');
            }

            document.getElementById('modal-prep').classList.remove('active');
            this.loadList();
        } catch (err) {
            window.api.showToast(err || '保存失败', 'danger');
        }
    },

    // 更新批次状态为耗尽/启用
    async updateStatus(id, status) {
        const opUsername = window.api.getCurrentUser().username;
        try {
            await window.api.invoke('update_batch_status', { id, status, opUsername });
            window.api.showToast('批次状态更新成功', 'success');
            this.loadList();
        } catch (err) {
            window.api.showToast('修改失败: ' + err, 'danger');
        }
    },

    // 删除批次
    async deleteBatch(id, batchNo) {
        if (!confirm(`确认彻底删除批次【${batchNo}】吗？删除后不可恢复！`)) return;
        const opUsername = window.api.getCurrentUser().username;
        try {
            await window.api.invoke('delete_batch', { id, opUsername });
            window.api.showToast('删除批次成功', 'success');
            this.loadList();
        } catch (err) {
            window.api.showToast(err || '删除失败', 'danger');
        }
    }
};

window.preparationModule = preparationModule;
