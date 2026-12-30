document.addEventListener('DOMContentLoaded', () => {
    const optionSelect = document.getElementById('optionSelect');
    const runBtn = document.getElementById('runBtn');
    const status = document.getElementById('status');
    const output = document.getElementById('output');
    const systemInfo = document.getElementById('systemInfo');

    // ansi_up 인스턴스 생성
    const ansi_up = new AnsiUp();

    // 시스템 정보 파싱 함수 (기존과 동일)
    function parseSystemInfo(data) {
        if (!data) return {};
        const info = {};
        data.split('\n').forEach(line => {
            const colonIndex = line.indexOf(': ');
            if (colonIndex !== -1) {
                const key = line.substring(0, colonIndex).trim();
                const value = line.substring(colonIndex + 2).trim();
                info[key] = value;
            }
        });
        return info;
    }

    // DSM CSRF 토큰(SynoToken).
    //
    // DSM에서 enable_syno_token=yes 이면 세션 쿠키만으로는 인증이 통과하지
    // 않는다 - authenticate.cgi 가 X-SYNO-TOKEN 헤더까지 요구한다.
    // 실기기(DSM 7.4.1)로 확인: 같은 세션 쿠키로 토큰 없이 호출하면 rc=7에
    // 빈 출력(=미인증 취급), 토큰을 붙이면 rc=0에 사용자명이 나온다.
    // 현재 세션의 토큰은 login.cgi 를 GET 하면 받을 수 있다.
    let synoTokenPromise = null;
    function getSynoToken() {
        if (!synoTokenPromise) {
            synoTokenPromise = fetch('/webman/login.cgi', { credentials: 'same-origin' })
                .then(res => res.json())
                .then(data => data.SynoToken || '')
                // 토큰을 못 받아도(=해당 설정이 꺼진 DSM) 요청 자체는 계속 진행
                .catch(() => '');
        }
        return synoTokenPromise;
    }

    // API 호출 함수
    function callAPI(action, params = {}) {
        const urlParams = new URLSearchParams();
        urlParams.append('action', action);
        Object.keys(params).forEach(key => urlParams.append(key, params[key]));

        return getSynoToken().then(token => {
            const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
            if (token) headers['X-SYNO-TOKEN'] = token;

            return fetch('api.cgi', {
                method: 'POST',
                credentials: 'same-origin',
                headers: headers,
                body: urlParams.toString()
            });
        })
        .then(res => {
            if (!res.ok) throw new Error('网络响应异常');
            return res.json();
        });
    }

    // 加载系统信息
    function loadSystemInfo() {
        systemInfo.innerHTML = '<span style="color: #0066cc;">正在加载系统信息...</span>';

        callAPI('info')
            .then(data => {
                if (data.success) {
                    let infoObj = {};
                    try {
                        infoObj = JSON.parse(data.result);
                    } catch (e) {
                        console.error('Failed to parse system info:', e);
                    }
                    systemInfo.innerHTML = `
                        <strong>设备型号：</strong> <span>${infoObj.MODEL || '未知'}</span>
                        <strong>硬件平台：</strong> <span>${infoObj.PLATFORM || '未知'}</span>
                        <strong>DSM 版本：</strong> <span>${infoObj.DSM_VERSION || '未知'}</span>
                        <strong>更新版本：</strong> <span>${infoObj.Update || '无'}</span>
                    `;
                } else {
                    systemInfo.innerHTML = `<span style="color: red;">加载系统信息失败：${data.message || '未知错误'}</span>`;
                }
            })
            .catch(error => {
                systemInfo.innerHTML = `<span style="color: red;">加载系统信息出错：${error.message}</span>`;
            });
    }

    // 상태 업데이트 함수 (기존과 동일)
    function updateStatus(message, type = 'info') {
        status.textContent = message;
        status.className = 'status ' + type;
    }

    // 버튼 상태 관리
    function setButtonsEnabled(enabled) {
        runBtn.disabled = !enabled;
        optionSelect.disabled = !enabled;
    }

    function showSudoersGuide() {
        return `
            <div style="background:#fff3cd; border:1px solid #ffc107; border-radius:6px; padding:16px; margin-top:12px; font-family:monospace;">
                <strong style="color:#856404;">⚠️ 需要权限设置</strong><br><br>
                <span style="color:#333;">
                    setuid 提权辅助程序尚未就绪。通常 DSM 在安装套件时会自动配置好，出现此提示较为罕见。
                </span><br><br>
                <div style="background:#1e1e1e; color:#d4d4d4; padding:12px; border-radius:4px; line-height:1.8;">
                    <span style="color:#6a9955;"># 1) 通常重新安装或升级套件即可自动修复。</span><br>
                    <br>
                    <span style="color:#6a9955;"># 2) 若仍未解决，请通过 SSH 执行以下命令手动修复：</span><br>
                    <span style="color:#569cd6;">sudo chown</span> root:package /var/packages/Synosmartinfo/target/bin/helper/smartinfo-helper.$(uname -m)<br>
                    <span style="color:#569cd6;">sudo chmod</span> <span style="color:#b5cea8;">6550</span> /var/packages/Synosmartinfo/target/bin/helper/smartinfo-helper.$(uname -m)
                </div>
                <br>
                <span style="color:#856404;">
                    配置完成后，请再次点击“开始检测”按钮。
                </span>
            </div>
        `;
    }

    function renderSmartOutputHtml(text, ansiUp) {
        if (!text) return '';

        const ATTR_MAP = {
            'Raw_Read_Error_Rate': '读取错误率',
            'Throughput_Performance': '吞吐量性能',
            'Spin_Up_Time': '主轴起转时间',
            'Start_Stop_Count': '启停次数',
            'Reallocated_Sector_Ct': '重映射扇区计数',
            'Read_Channel_Margin': '读取通道余量',
            'Seek_Error_Rate': '寻道错误率',
            'Seek_Time_Performance': '寻道时间性能',
            'Power_On_Hours': '通电时间(小时)',
            'Spin_Retry_Count': '主轴重试次数',
            'Calibration_Retry_Count': '校准重试次数',
            'Power_Cycle_Count': '通电次数',
            'Soft_Read_Error_Rate': '软件读取错误率',
            'Current_Helium_Level': '当前氦气水平',
            'Helium_Level': '氦气水平',
            'Available_Reservd_Space': '可用保留空间',
            'Media_Wearout_Indicator': '介质磨损指标',
            'Program_Fail_Count': '编程失败计数',
            'Erase_Fail_Count': '擦除失败计数',
            'Wear_Leveling_Count': '磨损均衡计数',
            'Used_Rsvd_Blk_Cnt_Chip': '芯片已用保留块数',
            'Used_Rsvd_Blk_Cnt_Tot': '总已用保留块数',
            'Unused_Rsvd_Blk_Cnt_Tot': '总未用保留块数',
            'Program_Fail_Cnt_Total': '总编程失败次数',
            'Erase_Fail_Count_Total': '总擦除失败次数',
            'Runtime_Bad_Block': '运行时坏块',
            'End-to-End_Error': '端到端校验错误',
            'Reported_Uncorrect': '报告不可纠正错误',
            'Command_Timeout': '命令超时计数',
            'High_Fly_Writes': '高飞写入次数',
            'Airflow_Temperature_Cel': '气流温度(°C)',
            'G-Sense_Error_Rate': '震动/冲击错误率',
            'Power-Off_Retract_Count': '断电磁头缩回次数',
            'Load_Cycle_Count': '磁头加载/卸载次数',
            'Temperature_Celsius': '硬盘温度(°C)',
            'Hardware_ECC_Recovered': '硬件 ECC 恢复计数',
            'Reallocated_Event_Count': '重映射事件计数',
            'Current_Pending_Sector': '当前待映射扇区',
            'Offline_Uncorrectable': '脱机不可纠正扇区',
            'UDMA_CRC_Error_Count': 'UDMA CRC 校验错误',
            'Multi_Zone_Error_Rate': '多区域写入错误率',
            'Head_Flying_Hours': '磁头飞行小时数',
            'Total_LBAs_Written': '累计写入 LBA',
            'Total_LBAs_Read': '累计读取 LBA',
            'Percent_Lifetime_Remain': '剩余寿命百分比',
            'SSD_Life_Left': 'SSD 剩余寿命',
            'Uncorrectable_Error_Cnt': '不可纠正错误计数',
            'Write_Error_Rate': '写入错误率',
            'Helium_Condition_Lower': '氦气状态下限',
            'Helium_Condition_Upper': '氦气状态上限',
            // NVMe Title_Case_With_Underscores (默认模式)
            'Critical_Warning': '严重告警',
            'Temperature': '温度',
            'Available_Spare': '可用备用空间',
            'Available_Spare_Threshold': '可用备用空间阈值',
            'Percentage_Used': '已用寿命百分比',
            'Data_Units_Read': '读取数据单元',
            'Data_Units_Written': '写入数据单元',
            'Host_Read_Commands': '主机读命令数',
            'Host_Write_Commands': '主机写命令数',
            'Controller_Busy_Time': '控制器忙时间',
            'Power_Cycles': '通电次数',
            'Unsafe_Shutdowns': '异常断电次数',
            'Media_Errors': '介质错误次数',
            'Num_Err_Log_Entries': '错误日志条目数',
        };

        const NVME_KEY_MAP = {
            'Critical Warning': '严重告警',
            'Temperature': '温度',
            'Available Spare': '可用备用空间',
            'Available Spare Threshold': '可用备用空间阈值',
            'Percentage Used': '已用寿命百分比',
            'Data Units Read': '读取数据单元',
            'Data Units Written': '写入数据单元',
            'Host Read Commands': '主机读命令数',
            'Host Write Commands': '主机写命令数',
            'Controller Busy Time': '控制器忙时间',
            'Power Cycles': '通电次数',
            'Power On Hours': '通电小时数',
            'Unsafe Shutdowns': '异常断电次数',
            'Media and Data Integrity Errors': '介质与数据完整性错误',
            'Error Information Log Entries': '错误日志条目数',
            'Warning Comp. Temperature Time': '警告复合温度时间',
            'Critical Comp. Temperature Time': '严重复合温度时间',
            'Temperature Sensor 1': '温度传感器 1',
            'Temperature Sensor 2': '温度传感器 2',
            'critical_warning': '严重告警',
            'temperature': '温度',
            'available_spare': '可用备用空间',
            'available_spare_threshold': '可用备用空间阈值',
            'percentage_used': '已用寿命百分比',
            'data_units_read': '读取数据单元',
            'data_units_written': '写入数据单元',
            'host_read_commands': '主机读命令数',
            'host_write_commands': '主机写命令数',
            'controller_busy_time': '控制器忙时间',
            'power_cycles': '通电次数',
            'power_on_hours': '通电小时数',
            'unsafe_shutdowns': '异常断电次数',
            'media_errors': '介质错误次数',
            'num_err_log_entries': '错误日志条目数',
        };

        const ANSI_RE = /\x1b\[[0-9;]*m/g;
        const ANSI_SPLIT_RE = /(\x1b\[[0-9;]*m)/g;

        function stripAnsi(s) {
            return s.replace(ANSI_RE, '');
        }

        function unwrapAnsi(line) {
            const m = line.match(/^((?:\x1b\[[0-9;]*m)*)([\s\S]*?)((?:\x1b\[[0-9;]*m)*)$/);
            return m ? { prefix: m[1], body: m[2], suffix: m[3] } : { prefix: '', body: line, suffix: '' };
        }

        function wrapAnsi(str, prefix, suffix) {
            return ansiUp.ansi_to_html((prefix || '') + str + (suffix || ''));
        }

        // 保留行内局部 ANSI 颜色（如默认模式中属性名蓝字、错误数红字），按空白分词
        function tokenizeWithAnsi(line) {
            const tokens = [];
            let activeColor = '';
            let tokenColor = '';
            let currentRaw = '';
            let currentPlain = '';

            function flush() {
                if (currentPlain.length > 0) {
                    const endReset = tokenColor && !currentRaw.endsWith('\x1b[0m') ? '\x1b[0m' : '';
                    tokens.push({
                        plain: currentPlain,
                        raw: tokenColor + currentRaw + endReset,
                    });
                    tokenColor = '';
                    currentRaw = '';
                    currentPlain = '';
                }
            }

            const parts = line.split(ANSI_SPLIT_RE);
            for (const part of parts) {
                if (!part) continue;
                if (/^\x1b\[[0-9;]*m$/.test(part)) {
                    if (part === '\x1b[0m' || part === '\x1b[m') {
                        activeColor = '';
                    } else {
                        activeColor = part;
                    }
                    if (currentPlain.length > 0) currentRaw += part;
                } else {
                    for (const ch of part) {
                        if (ch === ' ' || ch === '\t') {
                            flush();
                        } else {
                            if (currentPlain.length === 0) tokenColor = activeColor;
                            currentPlain += ch;
                            currentRaw += ch;
                        }
                    }
                }
            }
            flush();
            return tokens;
        }

        function translateGeneral(line) {
            return line
                .replace(/Using smartctl\s+/g, '使用 smartctl ')
                .replace(/Using options:/g, '使用选项：')
                .replace(/There is a newer version of this script available\./g, '检测到有更新版本的脚本可用。')
                .replace(/Current version:/g, '当前版本：')
                .replace(/Latest version:/g, '最新版本：')
                .replace(/syno_smart_info\.sh updated/g, 'syno_smart_info.sh 已更新')
                .replace(/Failed to update syno_smart_info\.sh!/g, '更新 syno_smart_info.sh 失败！')
                .replace(/Missing file:/g, '缺少文件：')
                .replace(/Run (.+?) to update\./g, '请运行 $1 进行更新。')
                .replace(/Invalid option '([^']+)'/g, "无效选项 '$1'")
                .replace(/SMART overall-health self-assessment test result:/g, 'SMART 整体健康自检结果：')
                .replace(/SMART Health Status:/g, 'SMART 健康状态：')
                .replace(/(SMART 健康状态：\s*(?:\x1b\[[0-9;]*m)*)OK/g, '$1正常')
                .replace(/SMART Error Counter Log:/g, 'SMART 错误计数日志：')
                .replace(/No Errors Logged/g, '无错误记录')
                .replace(/PASSED/g, '通过')
                .replace(/FAILED/g, '失败')
                .replace(/No drives have increased important SMART attributes/g, '所有硬盘的关键 SMART 属性均无增长')
                .replace(/The above drives have important SMART attributes greater than zero/g, '以上硬盘存在大于 0 的关键 SMART 属性')
                .replace(/Increased by (\d+)/g, '增加 $1')
                .replace(/Decreased by (\d+)/g, '减少 $1')
                .replace(/No SCSI attributes found in expected format/g, '未找到预期格式的 SCSI 属性')
                .replace(/Duration:\s*(\d+)m\s*(\d+)s/g, '耗时：$1 分 $2 秒')
                .replace(/Duration:\s*(\d+)\s*seconds/g, '耗时：$1 秒')
                .replace(/\bFinished\b/g, '扫描完成')
                .replace(/M\.2 Drive (\S+)/g, 'M.2 硬盘 $1')
                .replace(/System Drive (\S+)/g, '系统硬盘 $1')
                .replace(/USB Drive/g, 'USB 硬盘')
                .replace(/Drive (\d+)/g, '硬盘 $1')
                .replace(/(\d+)% done\./g, '已完成 $1%。')
                .replace(/(\S+) remaining, (\S+) hours elapsed\./g, '剩余 $1，已运行 $2 小时。')
                .replace(/Usage:/g, '用法：')
                .replace(/\[options\]/g, '[选项]')
                .replace(/Options:/g, '选项：')
                .replace(/Show all SMART attributes/g, '显示全部 SMART 属性')
                .replace(/Disable colored text in output scheduler emails/g, '在计划任务邮件输出中禁用彩色文本')
                .replace(/Only show important attributes that have increased/g, '仅显示数值增长的关键 SMART 属性')
                .replace(/Update the script to the latest version/g, '将脚本更新到最新版本')
                .replace(/Show this help message/g, '显示此帮助信息')
                .replace(/Show usage options/g, '显示命令行用法')
                .replace(/Show the script version/g, '显示脚本版本')
                .replace(/Show script version/g, '显示脚本版本');
        }

        function translateRawValue(val) {
            return val
                .replace(/Increased by (\d+)/g, '增加 $1')
                .replace(/Decreased by (\d+)/g, '减少 $1')
                .replace(/\bAverage\b/g, '平均')
                .replace(/\bMin\/Max\b/g, '最低/最高');
        }

        const blocks = [];
        let currentTable = null;

        function flushTable() {
            if (!currentTable) return;
            const t = currentTable;
            let html = '<table class="smart-table">';
            if (t.headers && t.headers.length > 0) {
                html += '<thead><tr>';
                t.headers.forEach(h => {
                    const cls = [h.cls || '', h.num ? 'num' : ''].filter(Boolean).join(' ');
                    html += `<th${cls ? ` class="${cls}"` : ''}>${h.label}</th>`;
                });
                html += '</tr></thead>';
            }
            html += '<tbody>';
            for (const row of t.rows) {
                html += '<tr>';
                row.forEach(cell => {
                    const cls = [cell.cls || '', cell.num ? 'num' : ''].filter(Boolean).join(' ');
                    html += `<td${cls ? ` class="${cls}"` : ''}>${cell.html}</td>`;
                });
                html += '</tr>';
            }
            html += '</tbody></table>';
            blocks.push(html);
            currentTable = null;
        }

        function ensureTable(kind, headers) {
            if (!currentTable || currentTable.kind !== kind) {
                flushTable();
                currentTable = { kind, headers, rows: [] };
            }
            return currentTable;
        }

        for (const rawLine of text.split('\n')) {
            const { prefix, body, suffix } = unwrapAnsi(rawLine);
            const plain = stripAnsi(body);

            // 1) SATA/SAS -a 表头
            if (/^\s*ID#\s+ATTRIBUTE_NAME\b/.test(plain)) {
                const isScsiShort = /^\s*ID#\s+ATTRIBUTE_NAME\s+RAW_VALUE\b/.test(plain);
                if (isScsiShort) {
                    ensureTable('scsi3', [
                        { label: 'ID#', cls: 'col-id', num: true },
                        { label: '属性名称', cls: 'col-attr' },
                        { label: '原始值' },
                    ]);
                } else {
                    ensureTable('sata8', [
                        { label: 'ID#', cls: 'col-id', num: true },
                        { label: '属性名称', cls: 'col-attr' },
                        { label: '标志' },
                        { label: '当前值', num: true },
                        { label: '最差值', num: true },
                        { label: '阈值', num: true },
                        { label: '故障', num: true },
                        { label: '原始值' },
                    ]);
                }
                continue;
            }

            // 2) SATA 8 列数据行 (-a 模式)
            const sataMatch = plain.match(
                /^\s*(\d+)\s+([A-Za-z0-9_-]+)\s+([A-Za-z0-9_-]+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/
            );
            if (sataMatch) {
                const [, id, attr, flags, val, worst, thresh, fail, rawVal] = sataMatch;
                const zhName = ATTR_MAP[attr] || attr;
                const zhRaw = translateRawValue(rawVal);
                const tbl = ensureTable('sata8', [
                    { label: 'ID#', cls: 'col-id', num: true },
                    { label: '属性名称', cls: 'col-attr' },
                    { label: '标志' },
                    { label: '当前值', num: true },
                    { label: '最差值', num: true },
                    { label: '阈值', num: true },
                    { label: '故障', num: true },
                    { label: '原始值' },
                ]);
                tbl.rows.push([
                    { html: wrapAnsi(id, prefix, suffix), cls: 'col-id', num: true },
                    { html: wrapAnsi(zhName, prefix, suffix), cls: 'col-attr' },
                    { html: wrapAnsi(flags, prefix, suffix) },
                    { html: wrapAnsi(val, prefix, suffix), num: true },
                    { html: wrapAnsi(worst, prefix, suffix), num: true },
                    { html: wrapAnsi(thresh, prefix, suffix), num: true },
                    { html: wrapAnsi(fail, prefix, suffix), num: true },
                    { html: wrapAnsi(zhRaw, prefix, suffix) },
                ]);
                continue;
            }

            // 3) 默认模式 / SCSI 3 列行: "<id> <Attr_Name> <value>"
            const tokens = tokenizeWithAnsi(rawLine);
            if (
                tokens.length >= 3 &&
                /^\d+$/.test(tokens[0].plain) &&
                /^[A-Za-z][A-Za-z0-9_-]*$/.test(tokens[1].plain)
            ) {
                const idTok = tokens[0];
                const attrTok = tokens[1];
                const zhName = ATTR_MAP[attrTok.plain] || attrTok.plain;
                const attrColored = attrTok.raw.replace(attrTok.plain, zhName);
                const valHtml = tokens
                    .slice(2)
                    .map(t => ansiUp.ansi_to_html(translateRawValue(t.raw)))
                    .join(' ');
                const tbl = ensureTable('short3', [
                    { label: 'ID#', cls: 'col-id', num: true },
                    { label: '属性名称', cls: 'col-attr' },
                    { label: '数值' },
                ]);
                tbl.rows.push([
                    { html: ansiUp.ansi_to_html(idTok.raw), cls: 'col-id', num: true },
                    { html: ansiUp.ansi_to_html(attrColored), cls: 'col-attr' },
                    { html: valHtml },
                ]);
                continue;
            }

            // 4) NVMe 键值行: "key : value"
            const nvmeMatch = plain.match(/^\s*([A-Za-z0-9_ .-]+?)\s*:\s*(.+)$/);
            if (nvmeMatch) {
                const key = nvmeMatch[1].trim();
                const val = nvmeMatch[2].trim();
                if (Object.prototype.hasOwnProperty.call(NVME_KEY_MAP, key)) {
                    const tbl = ensureTable('nvme_kv', [
                        { label: 'ID#', cls: 'col-id', num: true },
                        { label: '属性名称', cls: 'col-kv-key' },
                        { label: '数值' },
                    ]);
                    tbl.rows.push([
                        { html: wrapAnsi(String(tbl.rows.length + 1), prefix, suffix), cls: 'col-id', num: true },
                        { html: wrapAnsi(NVME_KEY_MAP[key], prefix, suffix), cls: 'col-kv-key' },
                        { html: wrapAnsi(val, prefix, suffix) },
                    ]);
                    continue;
                }
            }

            // 5) 非表格普通行
            flushTable();
            const translated = translateGeneral(rawLine);
            blocks.push(`<div class="smart-line">${ansiUp.ansi_to_html(translated)}</div>`);
        }

        flushTable();
        return blocks.join('');
    }

    // 点击开始检测：转换 ANSI 颜色与中文表格输出
    runBtn.addEventListener('click', () => {
        const selectedOption = optionSelect.value;

        updateStatus('正在执行 SMART 扫描，请稍候...', 'warning');
        output.textContent = '正在启动 SMART 扫描...\n最多可能需要等待 2 分钟，请耐心等候。';
        setButtonsEnabled(false);

        callAPI('run', { option: selectedOption })
            .then(response => {
                if (response.success) {
                    updateStatus('成功：' + response.message, 'success');

                    if (response.result && response.result.trim()) {
                        output.innerHTML = renderSmartOutputHtml(response.result, ansi_up);
                    } else {
                        output.textContent = '未返回 SMART 检测数据。';
                    }
                } else {
                    updateStatus('失败：' + response.message, 'error');
                    if (response.sudoers_missing === true) {
                        output.innerHTML = '错误：' + response.message + showSudoersGuide();
                    } else {
                        output.textContent = '错误：' + response.message;
                    }
                }
            })
            .catch(error => {
                console.error('Run command error:', error);
                updateStatus('错误：' + error.message, 'error');
                output.textContent = '发生错误：' + error.message;
            })
            .finally(() => {
                setButtonsEnabled(true);
            });
    });

    // 초기 시스템 정보 자동 로드
    loadSystemInfo();
});
//
