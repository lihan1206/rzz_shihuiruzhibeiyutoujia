// 数据驾驶舱模块
const dashboardModule = {
    async init() {
        try {
            const data = await window.api.invoke('get_dashboard');
            this.renderStats(data);
            this.renderLowStock(data.low_stock_batches);
            this.renderRecentLogs(data.recent_logs);
            this.renderTrendChart(data.trend_7days);
        } catch (err) {
            window.api.showToast('加载首页数据失败: ' + err, 'danger');
        }
    },

    // 渲染统计指标
    renderStats(data) {
        document.getElementById('stat-today-batches').textContent = data.today_batches;
        document.getElementById('stat-today-cao').textContent = `${data.today_cao_kg.toFixed(1)} kg`;
        document.getElementById('stat-today-dosing-cnt').textContent = data.today_dosing_count;
        document.getElementById('stat-today-dosed-l').textContent = `${data.today_dosed_l.toFixed(1)} L`;
    },

    // 渲染低余量报警列表
    renderLowStock(batches) {
        const container = document.getElementById('dashboard-low-stock-list');
        if (!batches || batches.length === 0) {
            container.innerHTML = `
                <div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 13px;">
                    暂无低余量批次，设备运行良好
                </div>
            `;
            return;
        }

        let html = '';
        batches.forEach(b => {
            const pct = (b.remaining_l / b.volume_l * 100).toFixed(0);
            html += `
                <div style="display: flex; flex-direction: column; gap: 4px; padding: 10px 0; border-bottom: 1px solid var(--border-color);">
                    <div style="display: flex; justify-content: space-between; font-size: 13px;">
                        <strong>${b.batch_no}</strong>
                        <span style="color: var(--color-danger); font-weight: 600;">余 ${b.remaining_l.toFixed(1)} L (${pct}%)</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 11px; color: var(--text-secondary);">
                        <span>容器: ${b.equipment_name || '未指定'}</span>
                        <span>浓度: ${b.concentration.toFixed(1)}%</span>
                    </div>
                </div>
            `;
        });
        container.innerHTML = html;
    },

    // 渲染最近操作日志
    renderRecentLogs(logs) {
        const container = document.getElementById('dashboard-recent-logs');
        if (!logs || logs.length === 0) {
            container.innerHTML = `
                <div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 13px;">
                    暂无操作日志记录
                </div>
            `;
            return;
        }

        let html = '';
        logs.forEach(l => {
            const formattedTime = l.occurred_at.substring(5, 16); // 取 MM-DD HH:MM
            html += `
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px dashed var(--border-color); font-size: 12px;">
                    <div style="display: flex; flex-direction: column; gap: 2px; max-width: 70%;">
                        <span style="font-weight: 500;">${l.summary}</span>
                        <span style="color: var(--text-muted); font-size: 11px;">操作人: ${l.username}</span>
                    </div>
                    <span style="color: var(--text-muted); font-size: 11px; flex-shrink: 0;">${formattedTime}</span>
                </div>
            `;
        });
        container.innerHTML = html;
    },

    // 绘制基于纯 SVG 的精美折线图
    renderTrendChart(trendData) {
        const svg = document.getElementById('trend-svg');
        svg.innerHTML = ''; // 清空旧图表
        if (!trendData || trendData.length === 0) return;

        const width = svg.clientWidth || 600;
        const height = svg.clientHeight || 350;

        // 图表边距
        const padding = { top: 40, right: 60, bottom: 40, left: 60 };
        const chartW = width - padding.left - padding.right;
        const chartH = height - padding.top - padding.bottom;

        // 计算最大值以匹配比例尺
        let maxCao = Math.max(...trendData.map(d => d.cao_kg), 100);
        let maxDosed = Math.max(...trendData.map(d => d.dosed_l), 1000);
        
        // 向上取整到整十/整百，优化显示
        maxCao = Math.ceil(maxCao / 20) * 20;
        maxDosed = Math.ceil(maxDosed / 200) * 200;

        // 绘制辅助线和刻度线
        const gridCount = 5;
        for (let i = 0; i <= gridCount; i++) {
            const ratio = i / gridCount;
            const y = padding.top + chartH * (1 - ratio);
            
            // 网格横线
            if (i > 0 && i < gridCount) {
                const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                line.setAttribute('x1', padding.left);
                line.setAttribute('y1', y);
                line.setAttribute('x2', width - padding.right);
                line.setAttribute('y2', y);
                line.setAttribute('stroke', '#334155');
                line.setAttribute('stroke-dasharray', '4 4');
                svg.appendChild(line);
            }

            // 左侧刻度文本 (生石灰 kg)
            const leftVal = (maxCao * ratio).toFixed(0);
            const leftText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            leftText.setAttribute('x', padding.left - 10);
            leftText.setAttribute('y', y + 4);
            leftText.setAttribute('text-anchor', 'end');
            leftText.setAttribute('fill', '#94a3b8');
            leftText.setAttribute('font-size', '10px');
            leftText.textContent = `${leftVal}kg`;
            svg.appendChild(leftText);

            // 右侧刻度文本 (投加量 L)
            const rightVal = (maxDosed * ratio).toFixed(0);
            const rightText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            rightText.setAttribute('x', width - padding.right + 10);
            rightText.setAttribute('y', y + 4);
            rightText.setAttribute('text-anchor', 'start');
            rightText.setAttribute('fill', '#94a3b8');
            rightText.setAttribute('font-size', '10px');
            rightText.textContent = `${rightVal}L`;
            svg.appendChild(rightText);
        }

        // 横轴刻度与标签
        const pointsCount = trendData.length;
        const xStep = chartW / (pointsCount - 1);
        const coordsCao = [];
        const coordsDosed = [];

        trendData.forEach((d, idx) => {
            const x = padding.left + idx * xStep;
            
            // X轴文本 (日期)
            // 提取日期后半段显示 "MM-DD"
            const shortDate = d.date.substring(5);
            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.setAttribute('x', x);
            text.setAttribute('y', height - padding.bottom + 20);
            text.setAttribute('text-anchor', 'middle');
            text.setAttribute('fill', '#94a3b8');
            text.setAttribute('font-size', '10px');
            text.textContent = shortDate;
            svg.appendChild(text);

            // 计算点坐标
            const yCao = padding.top + chartH * (1 - (d.cao_kg / maxCao));
            const yDosed = padding.top + chartH * (1 - (d.dosed_l / maxDosed));
            coordsCao.push({ x, y: yCao, val: d.cao_kg });
            coordsDosed.push({ x, y: yDosed, val: d.dosed_l });
        });

        // 绘制折线 1：生石灰消耗 (蓝线)
        this.drawCurve(svg, coordsCao, '#3b82f6', 'url(#blueGrad)');
        // 绘制折线 2：投加总体积 (绿线)
        this.drawCurve(svg, coordsDosed, '#10b981', 'url(#greenGrad)');

        // 定义渐变层以增加炫酷工业质感
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        defs.innerHTML = `
            <linearGradient id="blueGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.25"/>
                <stop offset="100%" stop-color="#3b82f6" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="greenGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#10b981" stop-opacity="0.25"/>
                <stop offset="100%" stop-color="#10b981" stop-opacity="0"/>
            </linearGradient>
        `;
        svg.appendChild(defs);

        // 绘制节点和悬浮显示的值
        this.drawDots(svg, coordsCao, '#3b82f6', 'kg');
        this.drawDots(svg, coordsDosed, '#10b981', 'L');

        // 图表图例
        this.drawLegend(svg, padding.left, 20, [
            { color: '#3b82f6', text: '生石灰(CaO)投入量 (kg)' },
            { color: '#10b981', text: '石灰乳浆液投加体积 (L)' }
        ]);
    },

    // 绘制曲线和填充渐变区
    drawCurve(svg, coords, color, gradUrl) {
        if (coords.length < 2) return;

        // 生成折线 Path
        let pathD = `M ${coords[0].x} ${coords[0].y}`;
        for (let i = 1; i < coords.length; i++) {
            pathD += ` L ${coords[i].x} ${coords[i].y}`;
        }

        // 渐变填充区域 Path
        const firstX = coords[0].x;
        const lastX = coords[coords.length - 1].x;
        const baseY = document.getElementById('trend-svg').clientHeight - 40; // bottom bound
        const fillD = `${pathD} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;

        // 先填充
        const fillPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        fillPath.setAttribute('d', fillD);
        fillPath.setAttribute('fill', gradUrl);
        svg.appendChild(fillPath);

        // 后画线
        const linePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        linePath.setAttribute('d', pathD);
        linePath.setAttribute('fill', 'none');
        linePath.setAttribute('stroke', color);
        linePath.setAttribute('stroke-width', '2.5');
        linePath.setAttribute('stroke-linecap', 'round');
        linePath.setAttribute('stroke-linejoin', 'round');
        svg.appendChild(linePath);
    },

    // 绘制数据点的圆圈与标签数值
    drawDots(svg, coords, color, unit) {
        coords.forEach(pt => {
            // 小圆点
            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            circle.setAttribute('cx', pt.x);
            circle.setAttribute('cy', pt.y);
            circle.setAttribute('r', '4');
            circle.setAttribute('fill', '#1e293b');
            circle.setAttribute('stroke', color);
            circle.setAttribute('stroke-width', '2');
            svg.appendChild(circle);

            // 数值文字 (悬浮质感，微弱显示在上方)
            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.setAttribute('x', pt.x);
            text.setAttribute('y', pt.y - 8);
            text.setAttribute('text-anchor', 'middle');
            text.setAttribute('fill', '#f8fafc');
            text.setAttribute('font-size', '9px');
            text.setAttribute('font-weight', '500');
            text.textContent = `${pt.val.toFixed(0)}${unit}`;
            svg.appendChild(text);
        });
    },

    // 绘制图例
    drawLegend(svg, x, y, items) {
        const legendGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        let currentX = x;

        items.forEach(item => {
            // 色块
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', currentX);
            rect.setAttribute('y', y - 8);
            rect.setAttribute('width', '16');
            rect.setAttribute('height', '8');
            rect.setAttribute('rx', '2');
            rect.setAttribute('fill', item.color);
            legendGroup.appendChild(rect);

            // 文字
            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.setAttribute('x', currentX + 22);
            text.setAttribute('y', y - 1);
            text.setAttribute('fill', '#94a3b8');
            text.setAttribute('font-size', '11px');
            text.textContent = item.text;
            legendGroup.appendChild(text);

            // 计算文字长度以横移图例
            const length = item.text.length * 7 + 40;
            currentX += length;
        });

        svg.appendChild(legendGroup);
    }
};

window.dashboardModule = dashboardModule;
document.addEventListener('DOMContentLoaded', () => {
    // 自动挂载模块到全局
});
