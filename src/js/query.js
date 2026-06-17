// 历史追溯查询模块
const queryModule = {
    async init() {
        this.bindEvents();
        await this.loadTraceList();
    },

    bindEvents() {
        const btnSearch = document.getElementById('btn-trace-search');
        btnSearch.onclick = () => { this.loadTraceList(); };
    },

    async loadTraceList() {
        const keyword = document.getElementById('trace-filter-keyword').value.trim();
        const dateFrom = document.getElementById('trace-filter-date-from').value;
        const dateTo = document.getElementById('trace-filter-date-to').value;

        try {
            // 获取全部批次用于追溯展示（这里不设太小分页，方便一眼通览）
            const res = await window.api.invoke('get_batches', {
                page: 1,
                pageSize: 100, // 多维追溯查较多批次
                statusFilter: '',
                dateFrom,
                dateTo,
                keyword
            });

            this.renderTraceTable(res.items);
        } catch (err) {
            window.api.showToast('加载追溯台账失败: ' + err, 'danger');
        }
    },

    renderTraceTable(batches) {
        const tbody = document.querySelector('#table-trace tbody');
        if (!batches || batches.length === 0) {
            tbody.innerHTML = `<tr><td colspan="11" style="text-align: center; color: var(--text-muted);">暂无批次追溯数据</td></tr>`;
            return;
        }

        let html = '';
        batches.forEach(b => {
            let statusText = '使用中';
            let statusClass = 'color: var(--color-success);';
            if (b.status === 'depleted') {
                statusText = '已耗尽';
                statusClass = 'color: var(--text-muted);';
            } else if (b.status === 'inactive') {
                statusText = '已停用';
                statusClass = 'color: var(--color-danger);';
            }

            html += `
                <tr class="trace-parent-row" data-batch-id="${b.id}" style="cursor: pointer;">
                    <td style="text-align: center; font-weight: bold; color: var(--color-primary); font-size: 15px;" class="toggle-icon">+</td>
                    <td style="font-weight: 600;">${b.batch_no}</td>
                    <td>${b.cao_kg.toFixed(1)} kg</td>
                    <td>${b.water_l.toFixed(0)} L</td>
                    <td>${b.concentration.toFixed(2)} %</td>
                    <td>${b.volume_l.toFixed(1)} L</td>
                    <td style="color: var(--color-warning); font-weight: 500;">${b.dosed_l.toFixed(1)} L</td>
                    <td style="font-weight: 600;">${b.remaining_l.toFixed(1)} L</td>
                    <td>${window.api.formatDateTime(b.prepared_at)}</td>
                    <td>${b.operator_name || '系统'}</td>
                    <td style="${statusClass} font-weight: 500;">${statusText}</td>
                </tr>
                <tr class="trace-child-row" id="child-row-${b.id}" style="display: none; background-color: rgba(0, 0, 0, 0.15);">
                    <td colspan="11" style="padding: 16px 24px;">
                        <div class="child-container" style="border-left: 3px solid var(--color-primary); padding-left: 16px;">
                            <h5 style="margin-bottom: 8px; font-size: 13px; color: var(--text-secondary);">该批次投加流向追溯明细：</h5>
                            <div class="table-container">
                                <table style="width: 100%; font-size: 12px; background: transparent;">
                                    <thead>
                                        <tr style="background-color: var(--bg-secondary);">
                                            <th>投加地点</th>
                                            <th>给药体积(L)</th>
                                            <th>给药方式</th>
                                            <th>原水 pH</th>
                                            <th>混合 pH</th>
                                            <th>执行人</th>
                                            <th>时间</th>
                                            <th>备注</th>
                                        </tr>
                                    </thead>
                                    <tbody class="child-tbody">
                                        <tr><td colspan="8" style="text-align: center; color: var(--text-muted);">加载中...</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </td>
                </tr>
            `;
        });
        tbody.innerHTML = html;

        // 绑定行展开事件
        const parentRows = tbody.querySelectorAll('.trace-parent-row');
        parentRows.forEach(row => {
            row.onclick = async () => {
                const batchId = row.getAttribute('data-batch-id');
                const childRow = document.getElementById(`child-row-${batchId}`);
                const toggleIcon = row.querySelector('.toggle-icon');

                if (childRow.style.display === 'none') {
                    // 展开
                    childRow.style.display = 'table-row';
                    toggleIcon.textContent = '-';
                    toggleIcon.style.color = 'var(--color-warning)';
                    
                    // 加载子记录
                    await this.loadChildDosing(batchId, childRow.querySelector('.child-tbody'));
                } else {
                    // 收起
                    childRow.style.display = 'none';
                    toggleIcon.textContent = '+';
                    toggleIcon.style.color = 'var(--color-primary)';
                }
            };
        });
    },

    // 异步加载该批次对应的投加流向记录
    async loadChildDosing(batchId, tbody) {
        try {
            const list = await window.api.invoke('get_dosing_by_batch', { batchId: parseInt(batchId) });
            if (!list || list.length === 0) {
                tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">该批次制备完成，目前无任何投加使用记录</td></tr>`;
                return;
            }

            let html = '';
            list.forEach(r => {
                const methodText = r.method === 'pump' ? '计量泵投加' : '手动投加';
                const phBefore = r.ph_before !== null ? r.ph_before.toFixed(2) : '-';
                const phAfter = r.ph_after !== null ? r.ph_after.toFixed(2) : '-';

                html += `
                    <tr>
                        <td style="font-weight: 500; color: var(--color-success);">${r.point_name}</td>
                        <td style="font-weight: 600;">${r.amount_l.toFixed(1)} L</td>
                        <td>${methodText}</td>
                        <td>${phBefore}</td>
                        <td>${phAfter}</td>
                        <td>${r.operator_name || '值班员'}</td>
                        <td>${window.api.formatDateTime(r.dosed_at)}</td>
                        <td>${r.notes || '-'}</td>
                    </tr>
                `;
            });
            tbody.innerHTML = html;
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--color-danger);">加载失败: ${err}</td></tr>`;
        }
    }
};

window.queryModule = queryModule;
