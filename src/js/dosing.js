// 投加记录管理模块
const dosingModule = {
    page: 1,
    pageSize: 10,
    total: 0,

    async init() {
        this.bindEvents();
        await this.loadDosingPointsDropdown();
        await this.loadList();
    },

    bindEvents() {
        const btnSearch = document.getElementById('btn-dosing-search');
        const btnReset = document.getElementById('btn-dosing-reset');
        const btnCreate = document.getElementById('btn-dosing-create');
        const formDosing = document.getElementById('form-dosing');

        btnSearch.onclick = () => { this.page = 1; this.loadList(); };
        btnReset.onclick = () => { this.resetFilters(); };
        btnCreate.onclick = () => { this.openModal(); };
        formDosing.onsubmit = (e) => { e.preventDefault(); this.saveRecord(); };
    },

    resetFilters() {
        document.getElementById('dosing-filter-keyword').value = '';
        document.getElementById('dosing-filter-point').value = '';
        document.getElementById('dosing-filter-date-from').value = '';
        document.getElementById('dosing-filter-date-to').value = '';
        this.page = 1;
        this.loadList();
    },

    // 加载全部投加点到查询下拉框中
    async loadDosingPointsDropdown() {
        const select = document.getElementById('dosing-filter-point');
        // 保存第一个 "全部" 选项
        select.innerHTML = '<option value="">全部投加地点</option>';
        try {
            const points = await window.api.invoke('get_dosing_points');
            points.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = p.name;
                select.appendChild(opt);
            });
        } catch (err) {
            console.error("加载下拉框投加点失败", err);
        }
    },

    async loadList() {
        const keyword = document.getElementById('dosing-filter-keyword').value.trim();
        const ptVal = document.getElementById('dosing-filter-point').value;
        const dateFrom = document.getElementById('dosing-filter-date-from').value;
        const dateTo = document.getElementById('dosing-filter-date-to').value;

        const pointIdFilter = ptVal ? parseInt(ptVal) : null;

        try {
            const res = await window.api.invoke('get_dosing_records', {
                page: this.page,
                pageSize: this.pageSize,
                batchIdFilter: null,
                pointIdFilter,
                dateFrom,
                dateTo,
                keyword
            });
            this.total = res.total;
            this.renderTable(res.items);
            this.renderPagination();
        } catch (err) {
            window.api.showToast('加载投加列表失败: ' + err, 'danger');
        }
    },

    renderTable(items) {
        const tbody = document.querySelector('#table-dosing tbody');
        if (!items || items.length === 0) {
            tbody.innerHTML = `<tr><td colspan="10" style="text-align: center; color: var(--text-muted);">暂无符合条件的投加记录</td></tr>`;
            return;
        }

        let html = '';
        items.forEach(item => {
            const isOperator = window.api.getCurrentUser().role === 'operator';
            
            const methodText = item.method === 'pump' ? '计量泵投加' : '手动投加';
            const phBefore = item.ph_before !== null ? item.ph_before.toFixed(2) : '-';
            const phAfter = item.ph_after !== null ? item.ph_after.toFixed(2) : '-';

            html += `
                <tr>
                    <td>${window.api.formatDateTime(item.dosed_at)}</td>
                    <td style="font-weight: 500;">${item.batch_no}</td>
                    <td>${item.point_name}</td>
                    <td style="font-weight: 600; color: var(--color-success);">${item.amount_l.toFixed(1)} L</td>
                    <td>${methodText}</td>
                    <td>${phBefore}</td>
                    <td>${phAfter}</td>
                    <td>${item.operator_name || '系统'}</td>
                    <td style="max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${item.notes}">${item.notes || '-'}</td>
                    <td>
                        <div style="display: flex; gap: 8px;">
                            <button onclick="window.dosingModule.openModal(${item.id})" class="btn-primary" style="padding: 2px 6px; font-size: 11px;">编辑</button>
                            ${!isOperator ? 
                              `<button onclick="window.dosingModule.deleteRecord(${item.id})" class="btn-danger" style="padding: 2px 6px; font-size: 11px;">删除</button>` : 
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
        const container = document.getElementById('pagination-dosing');
        const pageCount = Math.ceil(this.total / this.pageSize) || 1;
        
        container.innerHTML = `
            <span>共 ${this.total} 条记录 / 第 ${this.page} 页</span>
            <div style="display: flex; gap: 4px;">
                <button onclick="window.dosingModule.changePage(${this.page - 1})" ${this.page === 1 ? 'disabled' : ''}>上一页</button>
                <button onclick="window.dosingModule.changePage(${this.page + 1})" ${this.page === pageCount ? 'disabled' : ''}>下一页</button>
            </div>
        `;
    },

    changePage(p) {
        const pageCount = Math.ceil(this.total / this.pageSize) || 1;
        if (p < 1 || p > pageCount) return;
        this.page = p;
        this.loadList();
    },

    // 加载表单下拉框（批次、投加点）
    async loadFormDropdowns(selectedBatchId = null, selectedPointId = null) {
        const batchSelect = document.getElementById('dosing-batch');
        const pointSelect = document.getElementById('dosing-point');

        batchSelect.innerHTML = '<option value="">-- 请选择关联批次 --</option>';
        pointSelect.innerHTML = '<option value="">-- 请选择投加地点 --</option>';

        try {
            // 加载投加点
            const points = await window.api.invoke('get_dosing_points');
            points.filter(p => p.is_active === 1 || p.id === selectedPointId).forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = p.name;
                if (p.id === selectedPointId) opt.selected = true;
                pointSelect.appendChild(opt);
            });

            // 加载在使用中的批次
            const batches = await window.api.invoke('get_active_batches');
            
            // 如果是编辑，也把当前已关联但不是 active 的批次放进去
            if (selectedBatchId && !batches.some(b => b.id === selectedBatchId)) {
                const curBatch = await window.api.invoke('get_batch_by_id', { id: selectedBatchId });
                batches.push(curBatch);
            }

            batches.forEach(b => {
                const opt = document.createElement('option');
                opt.value = b.id;
                opt.textContent = `${b.batch_no} (可用余量 ${b.remaining_l.toFixed(1)} L)`;
                if (b.id === selectedBatchId) opt.selected = true;
                batchSelect.appendChild(opt);
            });
        } catch (err) {
            console.error("加载表单下拉项失败", err);
        }
    },

    // 打开弹窗
    async openModal(id = null) {
        const modal = document.getElementById('modal-dosing');
        const title = document.getElementById('modal-dosing-title');
        const form = document.getElementById('form-dosing');
        form.reset();

        if (id) {
            title.textContent = '编辑投加记录';
            try {
                // 编辑模式需要拉取记录数据
                // 为了演示和数据加载，直接调用 list 查出当前条目，或者通过 API 查
                const res = await window.api.invoke('get_dosing_records', {
                    page: 1,
                    pageSize: 1,
                    batchIdFilter: null,
                    pointIdFilter: null,
                    dateFrom: '',
                    dateTo: '',
                    keyword: `ID:${id}` // 故意触发快速ID查找，或我们通过遍历/获取
                });
                
                let rec = null;
                // 如果后端没有直接单查记录，可以获取整个页来查，或者我们用更安全的方式：直接过滤
                const records = await window.api.invoke('get_dosing_records', {
                    page: 1, pageSize: 1000, batchIdFilter: null, pointIdFilter: null, dateFrom:'', dateTo:'', keyword:''
                });
                rec = records.items.find(r => r.id === id);

                if (!rec) {
                    window.api.showToast('未找到该条记录', 'danger');
                    return;
                }

                document.getElementById('dosing-id').value = rec.id;
                document.getElementById('dosing-amount').value = rec.amount_l;
                document.getElementById('dosing-method').value = rec.method;
                document.getElementById('dosing-ph-before').value = rec.ph_before !== null ? rec.ph_before : '';
                document.getElementById('dosing-ph-after').value = rec.ph_after !== null ? rec.ph_after : '';
                document.getElementById('dosing-notes').value = rec.notes;

                let localTime = rec.dosed_at.replace(' ', 'T');
                if (localTime.length > 16) localTime = localTime.substring(0, 16);
                document.getElementById('dosing-time').value = localTime;

                // 批次不可在编辑中修改，防止破坏总量平衡，置灰
                await this.loadFormDropdowns(rec.batch_id, rec.point_id);
                document.getElementById('dosing-batch').setAttribute('disabled', 'true');
            } catch (err) {
                window.api.showToast('加载记录详情失败: ' + err, 'danger');
                return;
            }
        } else {
            title.textContent = '新建投加动作记录';
            document.getElementById('dosing-id').value = '';
            document.getElementById('dosing-batch').removeAttribute('disabled');

            const now = new Date();
            const localTimeStr = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
            document.getElementById('dosing-time').value = localTimeStr;

            await this.loadFormDropdowns();
        }

        modal.classList.add('active');
    },

    // 提交保存投加记录
    async saveRecord() {
        const id = document.getElementById('dosing-id').value;
        const batchVal = document.getElementById('dosing-batch').value;
        const ptVal = document.getElementById('dosing-point').value;
        const amount = parseFloat(document.getElementById('dosing-amount').value);
        const method = document.getElementById('dosing-method').value;
        const phBVal = document.getElementById('dosing-ph-before').value;
        const phAVal = document.getElementById('dosing-ph-after').value;
        const dosedAtVal = document.getElementById('dosing-time').value;
        const notes = document.getElementById('dosing-notes').value.trim();
        const opUsername = window.api.getCurrentUser().username;
        const operatorId = window.api.getCurrentUser().id;

        if (isNaN(amount) || !ptVal || !dosedAtVal) {
            window.api.showToast('请填写所有必填字段', 'warning');
            return;
        }

        // 处理可选 pH
        const phBefore = phBVal ? parseFloat(phBVal) : null;
        const phAfter = phAVal ? parseFloat(phAVal) : null;
        const dosedAt = dosedAtVal.replace('T', ' ') + ":00";
        const pointId = parseInt(ptVal);

        try {
            if (id) {
                // 编辑
                await window.api.invoke('update_dosing', {
                    id: parseInt(id),
                    pointId,
                    amountL: amount,
                    method,
                    phBefore,
                    phAfter,
                    dosedAt,
                    notes,
                    opUsername
                });
                window.api.showToast('投加记录已更新', 'success');
            } else {
                // 新建
                if (!batchVal) {
                    window.api.showToast('新建记录必须选择关联批次', 'warning');
                    return;
                }
                const batchId = parseInt(batchVal);
                await window.api.invoke('create_dosing', {
                    batchId,
                    pointId,
                    amountL: amount,
                    method,
                    phBefore,
                    phAfter,
                    operatorId,
                    dosedAt,
                    notes,
                    opUsername
                });
                window.api.showToast('投加记录保存成功', 'success');
            }

            document.getElementById('modal-dosing').classList.remove('active');
            this.loadList();
        } catch (err) {
            window.api.showToast(err || '保存失败', 'danger');
        }
    },

    // 删除记录
    async deleteRecord(id) {
        if (!confirm('确认删除该条投加记录吗？删除后，关联的制备批次剩余量将自动回滚恢复！')) return;
        const opUsername = window.api.getCurrentUser().username;
        try {
            await window.api.invoke('delete_dosing', { id, opUsername });
            window.api.showToast('投加记录已删除，库存已回滚', 'success');
            this.loadList();
        } catch (err) {
            window.api.showToast(err || '删除失败', 'danger');
        }
    }
};

window.dosingModule = dosingModule;
