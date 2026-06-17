// 数据导出模块
const exportModule = {
    init() {
        this.bindEvents();
    },

    bindEvents() {
        document.getElementById('btn-export-prep-csv').onclick = () => this.handleExport('prep_csv');
        document.getElementById('btn-export-dosing-csv').onclick = () => this.handleExport('dosing_csv');
        document.getElementById('btn-export-all-xlsx').onclick = () => this.handleExport('all_xlsx');
    },

    async handleExport(type) {
        // 获取 tauri dialog save 函数
        let saveFn = null;
        if (window.__TAURI__ && window.__TAURI__.dialog && window.__TAURI__.dialog.save) {
            saveFn = window.__TAURI__.dialog.save;
        } else if (window.__TAURI_PLUGINS__ && window.__TAURI_PLUGINS__.dialog && window.__TAURI_PLUGINS__.dialog.save) {
            saveFn = window.__TAURI_PLUGINS__.dialog.save;
        }

        if (!saveFn) {
            window.api.showToast('导出失败：未在 Tauri 客户端容器中运行，无法调起系统保存窗口。', 'danger');
            return;
        }

        const now = new Date();
        const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
        let defaultName = '';
        let filters = [];
        let rustCmd = '';

        if (type === 'prep_csv') {
            defaultName = `石灰乳制备记录台账_${dateStr}.csv`;
            filters = [{ name: 'CSV Data File', extensions: ['csv'] }];
            rustCmd = 'export_preparation_csv';
        } else if (type === 'dosing_csv') {
            defaultName = `石灰乳投加记录台账_${dateStr}.csv`;
            filters = [{ name: 'CSV Data File', extensions: ['csv'] }];
            rustCmd = 'export_dosing_csv';
        } else if (type === 'all_xlsx') {
            defaultName = `石灰乳全流程数字化台账_${dateStr}.xlsx`;
            filters = [{ name: 'Excel Worksheet', extensions: ['xlsx'] }];
            rustCmd = 'export_all_xlsx';
        }

        try {
            // 弹出系统保存对话框选择保存路径
            const filePath = await saveFn({
                title: '选择导出数据存储地点',
                defaultPath: defaultName,
                filters: filters
            });

            if (!filePath) {
                // 用户取消了保存
                return;
            }

            window.api.showToast('正在生成报表，请稍候...', 'warning');
            
            // 调用 Rust 后端进行文件写入
            await window.api.invoke(rustCmd, { filePath });
            
            window.api.showToast(`数据已成功导出至：${filePath}`, 'success');
        } catch (err) {
            window.api.showToast(`导出失败: ${err}`, 'danger');
        }
    }
};

window.exportModule = exportModule;
