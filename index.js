// 进程调度模拟器 - 修复版前端交互逻辑
document.addEventListener('DOMContentLoaded', function() {
    // ==================== 全局变量和状态 ====================
    const simulationState = {
        status: 'ready', // ready, running, paused, finished
        currentTime: 0,
        speed: 3,
        processes: [],
        readyQueue: [],
        blockedQueue: [],
        finishedProcesses: [],
        runningProcess: null,
        timeline: [],
        algorithm: 'RR',
        timeQuantum: 4,
        isComparing: false,
        experimentResults: [],
        comparisonData: null,
        simulationInterval: null,
        mlfqSettings: {
            queueCount: 3,
            timeQuanta: [4, 8, 16],  // 各队列时间片
            boostingEnabled: true,    // 是否启用老化提升
            preemptive: true,         // 是否启用抢占
            agingThreshold: 10,       // 老化提升阈值
            queues: []               // 多级队列
        },
    };

    // ==================== DOM元素引用 ====================
    const elements = {
        algorithmSelect: document.getElementById('algorithm-select'),
        timeQuantum: document.getElementById('time-quantum'),
        rrSettings: document.getElementById('rr-settings'),
        btnStart: document.getElementById('btn-start'),
        btnPause: document.getElementById('btn-pause'),
        btnReset: document.getElementById('btn-reset'),
        btnStep: document.getElementById('btn-step'),
        btnCompare: document.getElementById('btn-compare'),
        speedSlider: document.getElementById('speed-slider'),
        speedDisplay: document.getElementById('speed-display'),
        testCaseSelect: document.getElementById('test-case-select'),
        simStatus: document.getElementById('sim-status'),
        simTime: document.getElementById('sim-time'),
        pidInput: document.getElementById('pid-input'),
        arrivalInput: document.getElementById('arrival-input'),
        burstInput: document.getElementById('burst-input'),
        priorityInput: document.getElementById('priority-input'),
        btnAddProcess: document.getElementById('btn-add-process'),
        batchCount: document.getElementById('batch-count'),
        arrivalDist: document.getElementById('arrival-dist'),
        burstDist: document.getElementById('burst-dist'),
        btnGenerate: document.getElementById('btn-generate'),
        processTable: document.getElementById('process-table'),
        processList: document.getElementById('process-list'),
        processCount: document.getElementById('process-count'),
        btnClearAll: document.getElementById('btn-clear-all'),
        btnExport: document.getElementById('btn-export'),
        currentPid: document.getElementById('current-pid'),
        currentProcessDetail: document.getElementById('current-process-detail'),
        readyQueue: document.getElementById('ready-queue'),
        readyCount: document.getElementById('ready-count'),
        blockedQueue: document.getElementById('blocked-queue'),
        blockedCount: document.getElementById('blocked-count'),
        avgTurnaround: document.getElementById('avg-turnaround'),
        avgWaiting: document.getElementById('avg-waiting'),
        cpuUtil: document.getElementById('cpu-util'),
        throughput: document.getElementById('throughput'),
        cpuProgress: document.getElementById('cpu-progress'),
        responseRatio: document.getElementById('response-ratio'),
        finishedCount: document.getElementById('finished-count'),
        comparisonResults: document.getElementById('comparison-results'),
        btnRunComparison: document.getElementById('btn-run-comparison'),

        // 新增：对比相关元素
        btnCompare: document.getElementById('btn-compare'),
        comparisonResults: document.getElementById('comparison-results'),
        btnRunComparison: document.getElementById('btn-run-comparison'),

        // === 添加以下MLFQ相关元素引用 ===
        mlfqSettings: document.getElementById('mlfq-settings'),
        mlfqQueueCount: document.getElementById('mlfq-queue-count'),
        mlfqTimeQuantumMode: document.getElementById('mlfq-time-quantum-mode'),
        mlfqBaseQuantum: document.getElementById('mlfq-base-quantum'),
        mlfqBoosting: document.getElementById('mlfq-boosting'),
        mlfqPremptive: document.getElementById('mlfq-premptive'),
        mlfqQueueDetails: document.getElementById('mlfq-queue-details'),
        
        // 如果没有这些元素，可以创建
        algorithmComparisonModal: null, // 模态框
        algorithmCheckboxes: {} // 算法复选框
    };

    // ==================== 辅助函数 ====================
    function getStatusText(status) {
        const statusMap = {
            'ready': '就绪',
            'running': '运行中',
            'paused': '已暂停',
            'finished': '已完成',
            'blocked': '阻塞'
        };
        return statusMap[status] || status;
    }

    function getStatusColor(status) {
        const colorMap = {
            'ready': 'warning',
            'running': 'success',
            'paused': 'secondary',
            'finished': 'info',
            'blocked': 'danger'
        };
        return colorMap[status] || 'secondary';
    }

    function getStatusColorClass(status) {
        const colorClassMap = {
            'ready': 'text-warning',
            'running': 'text-success',
            'paused': 'text-secondary',
            'finished': 'text-info',
            'blocked': 'text-danger'
        };
        return colorClassMap[status] || 'text-secondary';
    }

    // ==================== 核心模拟函数 ====================

    //开始模拟
    function startSimulation() {
        if (simulationState.status === 'running') return;
        
        if (simulationState.processes.length === 0) {
            alert('请先添加至少一个进程！');
            return;
        }
        
        if (simulationState.processes.every(p => p.state === 'finished')) {
            alert('所有进程已完成，请重置后重新开始！');
            return;
        }
        
        // === 添加MLFQ初始化 ===
        if (simulationState.algorithm === 'MLFQ') {
            if (!simulationState.mlfqSettings.queues || simulationState.mlfqSettings.queues.length === 0) {
                initMLFQQueues();
            }
        }
        
        simulationState.status = 'running';
        simulationState.timeline = [];
        
        elements.btnStart.disabled = true;
        elements.btnPause.disabled = false;
        elements.btnStep.disabled = true;
        
        updateUI();
        
        console.log('模拟开始，算法: ' + simulationState.algorithm);
        
        if (simulationState.algorithm === 'RR') {
            console.log('时间片大小: ' + simulationState.timeQuantum);
        } else if (simulationState.algorithm === 'MLFQ') {
            console.log('MLFQ队列设置:', simulationState.mlfqSettings);
        }
        
        simulationLoop();
    }

    //控制循环
    function simulationLoop() {
        if (simulationState.status !== 'running') return;
        
        const stepDuration = 1000 / simulationState.speed;
        
        if (simulationState.simulationInterval) {
            clearInterval(simulationState.simulationInterval);
        }
        
        simulationState.simulationInterval = setInterval(() => {
            if (simulationState.status !== 'running') {
                clearInterval(simulationState.simulationInterval);
                return;
            }
            
            executeSimulationStep();
            
            if (checkSimulationFinished()) {
                simulationFinished();
            }
            
            updateUI();
            updateGanttChart();
        }, stepDuration);
    }

    //暂停模拟
    function pauseSimulation() {
        if (simulationState.status !== 'running') return;
        
        simulationState.status = 'paused';
        
        if (simulationState.simulationInterval) {
            clearInterval(simulationState.simulationInterval);
        }
        
        elements.btnStart.disabled = false;
        elements.btnPause.disabled = true;
        elements.btnStep.disabled = false;
        
        updateUI();
        
        console.log('模拟暂停');
    }

    //重置
    function resetSimulation() {
        if (confirm('确定要重置模拟吗？所有模拟进度将被清除。')) {
            if (simulationState.simulationInterval) {
                clearInterval(simulationState.simulationInterval);
            }
            
            simulationState.status = 'ready';
            simulationState.currentTime = 0;
            simulationState.readyQueue = [];
            simulationState.blockedQueue = [];
            simulationState.finishedProcesses = [];
            simulationState.runningProcess = null;
            simulationState.timeline = [];
            
            simulationState.processes.forEach(process => {
                process.remaining = process.burst;
                process.state = 'ready';
                process.startTime = undefined;
                process.finishTime = undefined;
                process.waitingTime = 0;
                process.turnaroundTime = 0;
                process.responseTime = undefined;
                process.timeUsed = 0;
                process.queueLevel = 0;
            });
            
            // 重置MLFQ队列
            if (simulationState.algorithm === 'MLFQ') {
                initMLFQQueues();
            }
            
            elements.btnStart.disabled = false;
            elements.btnPause.disabled = true;
            elements.btnStep.disabled = false;
            
            updateUI();
            updateGanttChart();
            
            console.log('模拟已重置');
        }
    }

    //单步执行
    function stepSimulation() {
        if (simulationState.status === 'running') {
            alert('请先暂停模拟再进行单步执行！');
            return;
        }
        
        if (simulationState.processes.length === 0) {
            alert('请先添加至少一个进程！');
            return;
        }
        
        if (simulationState.processes.every(p => p.state === 'finished')) {
            alert('所有进程已完成！');
            return;
        }
        
        executeSimulationStep();
        
        if (checkSimulationFinished()) {
            simulationFinished();
        }
        
        updateUI();
        updateGanttChart();
    }

    function executeSimulationStep() {

        // 如果是对比模式，使用快速版本
        if (simulationState.isComparing) {
            executeSimulationStepWithoutUI();
            return;
        }

        console.log(`时间: ${simulationState.currentTime}, 算法: ${simulationState.algorithm}`);
        
        updateArrivingProcesses();
        handleBlockedProcesses();
        handleRunningProcess();
        scheduleNextProcess();
        updateProcessStates();
        simulationState.currentTime++;

        // 更新UI
        updateUI();
        updateGanttChart();
    }

    //更新已经到达的进程
    function updateArrivingProcesses() {
        simulationState.processes.forEach(process => {
            if (process.arrival <= simulationState.currentTime && process.state === 'ready') {
                if (simulationState.algorithm === 'MLFQ') {
                    // === 添加安全检查 ===
                    if (!simulationState.mlfqSettings.queues || 
                        !Array.isArray(simulationState.mlfqSettings.queues[0])) {
                        console.warn('MLFQ队列未初始化，正在初始化...');
                        initMLFQQueues();
                    }
                    
                    // MLFQ: 新进程进入最高优先级队列
                    if (process.mlfqQueueLevel === undefined) {
                        process.mlfqQueueLevel = 0;
                        process.mlfqTimeUsed = 0;
                        process.mlfqWaitTime = 0;
                    }
                    
                    // 检查是否已在MLFQ队列中
                    const inQueue = simulationState.mlfqSettings.queues.some(queue => 
                        queue && queue.some(p => p.pid === process.pid)
                    );
                    
                    if (!inQueue && simulationState.mlfqSettings.queues[0]) {
                        simulationState.mlfqSettings.queues[0].push(process);
                        console.log(`进程 ${process.pid} 到达，加入MLFQ队列 0`);
                    }
                } else {
                    // 其他算法：使用原有逻辑
                    if (!simulationState.readyQueue.some(p => p.pid === process.pid)) {
                        simulationState.readyQueue.push(process);
                        console.log(`进程 ${process.pid} 到达系统`);
                    }
                }
            }
        });
    }

    //处理阻塞进程
    function handleBlockedProcesses() {
        const stillBlocked = [];
        
        simulationState.blockedQueue.forEach(process => {
            if (process.ioFinishTime && process.ioFinishTime <= simulationState.currentTime) {
                process.state = 'ready';
                simulationState.readyQueue.push(process);
                console.log(`进程 ${process.pid} I/O完成，加入就绪队列`);
            } else {
                stillBlocked.push(process);
            }
        });
        
        simulationState.blockedQueue = stillBlocked;
    }

    //处理运行中的进程
    function handleRunningProcess() {
        if (!simulationState.runningProcess) return;
        
        const currentProc = simulationState.runningProcess;
        
        if (currentProc.responseTime === undefined) {
            currentProc.responseTime = simulationState.currentTime - currentProc.arrival;
        }
        
        currentProc.remaining--;
        
        simulationState.timeline.push({
            start: simulationState.currentTime - 1,
            end: simulationState.currentTime,
            pid: currentProc.pid,
            status: 'running'
        });
        
        console.log(`进程 ${currentProc.pid} 运行，剩余时间: ${currentProc.remaining}`);
        
        if (currentProc.remaining <= 0) {
            currentProc.state = 'finished';
            currentProc.finishTime = simulationState.currentTime;
            currentProc.turnaroundTime = currentProc.finishTime - currentProc.arrival;
            currentProc.waitingTime = currentProc.turnaroundTime - currentProc.burst;
            
            simulationState.finishedProcesses.push(currentProc);
            simulationState.runningProcess = null;
            
            console.log(`进程 ${currentProc.pid} 完成，周转时间: ${currentProc.turnaroundTime}`);
        } else if (simulationState.algorithm === 'RR') {
            currentProc.timeUsed = (currentProc.timeUsed || 0) + 1;
            
            if (currentProc.timeUsed >= simulationState.timeQuantum) {
                currentProc.state = 'ready';
                currentProc.timeUsed = 0;
                simulationState.readyQueue.push(currentProc);
                simulationState.runningProcess = null;
                
                console.log(`进程 ${currentProc.pid} 时间片用完，重新加入就绪队列`);
            }
        }else if (simulationState.algorithm === 'MLFQ') {
            // MLFQ处理
            currentProc.mlfqTimeUsed = (currentProc.mlfqTimeUsed || 0) + 1;
            
            // 检查是否用完时间片或进程完成
            if (currentProc.mlfqTimeUsed >= currentProc.currentTimeQuantum) {
                handleMLFQProcessCompletion(
                    currentProc, 
                    currentProc.mlfqTimeUsed, 
                    currentProc.currentTimeQuantum
                );
                simulationState.runningProcess = null;
            }
        }
    }

    //调度下一个进程运行
    function scheduleNextProcess() {
        if (simulationState.runningProcess) return;

        // MLFQ算法使用特殊调度
        if (simulationState.algorithm === 'MLFQ') {
            const scheduled = mlfqSchedule();
            
            if (!scheduled) {
                // CPU空闲
                simulationState.timeline.push({
                    start: simulationState.currentTime - 1,
                    end: simulationState.currentTime,
                    pid: 'IDLE',
                    status: 'idle'
                });
                console.log('CPU空闲 (MLFQ)');
                return;
            }
            
            const { process, timeQuantum, queueLevel } = scheduled;
            process.state = 'running';
            simulationState.runningProcess = process;
            process.currentTimeQuantum = timeQuantum;
            process.mlfqQueueLevel = queueLevel;
            
            if (!process.startTime) {
                process.startTime = simulationState.currentTime;
            }
            
            console.log(`MLFQ调度进程 ${process.pid} 运行，队列: ${queueLevel}，时间片: ${timeQuantum}`);
            return;
        }
        
        if (simulationState.readyQueue.length === 0) {
            simulationState.timeline.push({
                start: simulationState.currentTime - 1,
                end: simulationState.currentTime,
                pid: 'IDLE',
                status: 'idle'
            });
            console.log('CPU空闲');
            return;
        }
        
        sortReadyQueue();
        
        const nextProcess = simulationState.readyQueue.shift();
        nextProcess.state = 'running';
        simulationState.runningProcess = nextProcess;
        
        if (!nextProcess.startTime) {
            nextProcess.startTime = simulationState.currentTime;
        }
        
        console.log(`调度进程 ${nextProcess.pid} 运行`);
    }

    //区分进程的优先级
    function sortReadyQueue() {
        const queue = simulationState.readyQueue;
        
        switch(simulationState.algorithm) {
            case 'FCFS':
                queue.sort((a, b) => a.arrival - b.arrival);
                break;
            case 'SJF':
            case 'SJF-P':
                queue.sort((a, b) => a.remaining - b.remaining);
                break;
            case 'RR':
                queue.sort((a, b) => a.queueTime - b.queueTime);
                break;
            case 'Priority':
            case 'Priority-P':
                queue.sort((a, b) => a.priority - b.priority);
                break;
            case 'MLFQ':
                // MLFQ不使用全局readyQueue，使用多级队列
                // 这里不排序，由mlfqSchedule处理
                break;
            default:
                queue.sort((a, b) => a.arrival - b.arrival);
        }
    }

    // ==================== MLFQ算法核心函数 ====================

    /**
     * 初始化MLFQ队列
     */
    function initMLFQQueues() {
        const queueCount = simulationState.mlfqSettings.queueCount;
        simulationState.mlfqSettings.queues = Array(queueCount).fill().map(() => []);
        
        // 初始化时间片（递增模式：1x, 2x, 4x, ...）
        const baseQuantum = simulationState.timeQuantum;
        simulationState.mlfqSettings.timeQuanta = Array(queueCount).fill().map((_, i) => 
            baseQuantum * Math.pow(2, i)
        );
        
        console.log(`初始化MLFQ队列: ${queueCount}个队列，时间片: ${simulationState.mlfqSettings.timeQuanta}`);
    }

    /**
     * 更新MLFQ老化计时
     */
    function updateMLFQAging() {
        if (!simulationState.mlfqSettings.boostingEnabled) return;
        
        const agingThreshold = simulationState.mlfqSettings.agingThreshold;
        
        // 检查低优先级队列中的进程
        for (let queueIndex = 1; queueIndex < simulationState.mlfqSettings.queues.length; queueIndex++) {
            const queue = simulationState.mlfqSettings.queues[queueIndex];
            
            for (let i = queue.length - 1; i >= 0; i--) {
                const process = queue[i];
                
                // 增加等待时间
                process.mlfqWaitTime = (process.mlfqWaitTime || 0) + 1;
                
                // 如果等待时间超过阈值，提升到上一级队列
                if (process.mlfqWaitTime >= agingThreshold && process.mlfqQueueLevel > 0) {
                    // 移除当前队列
                    queue.splice(i, 1);
                    
                    // 提升到上一级队列
                    const prevQueueIndex = process.mlfqQueueLevel - 1;
                    simulationState.mlfqSettings.queues[prevQueueIndex].push(process);
                    process.mlfqQueueLevel = prevQueueIndex;
                    process.mlfqWaitTime = 0; // 重置等待时间
                    
                    console.log(`进程 ${process.pid} 老化提升到队列 ${prevQueueIndex}`);
                }
            }
        }
    }

    /**
     * MLFQ调度器 - 选择下一个要运行的进程
     */
    function mlfqSchedule() {
        // 首先检查是否有更高优先级的进程到达（抢占）
        if (simulationState.mlfqSettings.preemptive && simulationState.runningProcess) {
            const currentQueueLevel = simulationState.runningProcess.mlfqQueueLevel;
            
            // 检查是否有更高优先级队列（数字更小）中有就绪进程
            for (let i = 0; i < currentQueueLevel; i++) {
                if (simulationState.mlfqSettings.queues[i].length > 0) {
                    // 抢占当前进程
                    const preemptedProcess = simulationState.runningProcess;
                    
                    // 将抢占的进程放回原队列，而不是全局就绪队列
                    if (simulationState.mlfqSettings.queues[currentQueueLevel]) {
                        simulationState.mlfqSettings.queues[currentQueueLevel].unshift(preemptedProcess);
                    }
                    
                    preemptedProcess.state = 'ready';
                    simulationState.runningProcess = null;
                    
                    console.log(`进程 ${preemptedProcess.pid} 被抢占，返回队列 ${currentQueueLevel}`);
                    break;
                }
            }
        }
        
        // 从最高优先级队列开始查找
        for (let i = 0; i < simulationState.mlfqSettings.queues.length; i++) {
            const queue = simulationState.mlfqSettings.queues[i];
            
            if (queue.length > 0) {
                // 使用FCFS策略选择进程
                const nextProcess = queue.shift();
                
                // 确保进程的MLFQ属性存在
                if (nextProcess.mlfqQueueLevel === undefined) {
                    nextProcess.mlfqQueueLevel = 0;
                    nextProcess.mlfqTimeUsed = 0;
                    nextProcess.mlfqWaitTime = 0;
                }
                
                return {
                    process: nextProcess,
                    timeQuantum: simulationState.mlfqSettings.timeQuanta[i],
                    queueLevel: i
                };
            }
        }
        
        return null; // 所有队列都为空
    }

    /**
     * 处理MLFQ进程完成或时间片用完
     */
    function handleMLFQProcessCompletion(process, usedTime, allocatedQuantum) {
        if (process.remaining <= 0) {
            // 进程完成
            console.log(`进程 ${process.pid} 完成，从MLFQ队列中移除`);
            return;
        }
        
        // 检查时间片是否用完
        process.mlfqTimeUsed = (process.mlfqTimeUsed || 0) + usedTime;
        
        if (process.mlfqTimeUsed >= allocatedQuantum) {
            // 时间片用完，降级到下一级队列
            const nextQueueLevel = Math.min(
                process.mlfqQueueLevel + 1,
                simulationState.mlfqSettings.queues.length - 1
            );
            
            // 重置时间片使用计数
            process.mlfqTimeUsed = 0;
            process.mlfqWaitTime = 0;
            process.mlfqQueueLevel = nextQueueLevel;
            
            // 加入下一级队列
            simulationState.mlfqSettings.queues[nextQueueLevel].push(process);
            process.state = 'ready';
            
            console.log(`进程 ${process.pid} 时间片用完，降级到队列 ${nextQueueLevel}`);
        } else {
            // 时间片未用完，返回原队列
            simulationState.mlfqSettings.queues[process.mlfqQueueLevel].push(process);
            process.state = 'ready';
        }
    }

    /**
     * 更新MLFQ队列显示
     */
    function updateMLFQQueueDisplay() {
        const container = document.getElementById('mlfq-queues-display');
        if (!container) return;
        
        let html = '<div class="row g-2">';
        
        simulationState.mlfqSettings.queues.forEach((queue, index) => {
            const timeQuantum = simulationState.mlfqSettings.timeQuanta[index];
            const queueColor = index === 0 ? 'danger' : 
                            index === 1 ? 'warning' : 
                            index === 2 ? 'info' : 'secondary';
            
            html += `
                <div class="col-md-4">
                    <div class="card border-${queueColor} mb-2">
                        <div class="card-header bg-transparent border-${queueColor} py-1">
                            <small>队列 ${index + 1} (优先级: ${index + 1})</small>
                            <span class="badge bg-${queueColor} float-end">${queue.length}</span>
                        </div>
                        <div class="card-body p-2">
                            <div class="small text-muted mb-1">时间片: ${timeQuantum}</div>
                            <div class="queue-container" style="min-height: 40px; max-height: 80px;">
            `;
            
            if (queue.length === 0) {
                html += '<div class="text-muted small">空</div>';
            } else {
                queue.forEach(proc => {
                    html += `<span class="badge bg-${queueColor} me-1 mb-1">${proc.pid}</span>`;
                });
            }
            
            html += `
                            </div>
                        </div>
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        container.innerHTML = html;
    }

    /**
     * 更新MLFQ参数
     */
    function updateMLFQSettings() {
        const queueCount = parseInt(elements.mlfqQueueCount.value) || 3;
        const baseQuantum = parseInt(elements.mlfqBaseQuantum.value) || 4;
        const boostingEnabled = elements.mlfqBoosting.checked;
        const preemptive = elements.mlfqPremptive.checked;
        
        simulationState.mlfqSettings.queueCount = Math.max(2, Math.min(5, queueCount));
        simulationState.mlfqSettings.boostingEnabled = boostingEnabled;
        simulationState.mlfqSettings.preemptive = preemptive;
        
        // 更新时间片
        const mode = elements.mlfqTimeQuantumMode.value;
        if (mode === 'increasing') {
            simulationState.mlfqSettings.timeQuanta = Array(queueCount)
                .fill()
                .map((_, i) => baseQuantum * Math.pow(2, i));
        } else if (mode === 'fixed') {
            simulationState.mlfqSettings.timeQuanta = Array(queueCount).fill(baseQuantum);
        }
        
        // 重新初始化队列
        initMLFQQueues();
        updateMLFQQueueDisplay();
        
        console.log('MLFQ参数已更新:', simulationState.mlfqSettings);
    }

    //将进程加入就绪队列
    function updateProcessStates() {
        simulationState.processes.forEach(process => {
            if (process.state !== 'running' && 
                process.state !== 'finished' && 
                process.state !== 'blocked') {
                process.state = 'ready';
            }
        });
    }

    //判断进程是否完成
    function checkSimulationFinished() {
    if (simulationState.algorithm === 'MLFQ') {
        // MLFQ算法：检查所有进程是否完成，且所有MLFQ队列为空
        const allQueuesEmpty = simulationState.mlfqSettings.queues.every(queue => queue.length === 0);
        return simulationState.processes.every(p => p.state === 'finished') &&
               allQueuesEmpty &&
               !simulationState.runningProcess;
    } else {
        return simulationState.processes.every(p => p.state === 'finished') &&
               simulationState.readyQueue.length === 0 &&
               simulationState.blockedQueue.length === 0 &&
               !simulationState.runningProcess;
    }
}

    //模拟完成
    function simulationFinished() {
        if (simulationState.simulationInterval) {
            clearInterval(simulationState.simulationInterval);
        }
        
        simulationState.status = 'finished';
        
        elements.btnStart.disabled = true;
        elements.btnPause.disabled = true;
        elements.btnStep.disabled = true;
        
        updateUI();
        updateGanttChart();
        
        showCompletionSummary();
    }

    //展示各项性能指标
    function showCompletionSummary() {
        const metrics = calculateMetrics();
        
        let summary = `🎉 模拟完成！\n\n`;
        summary += `总模拟时间: ${simulationState.currentTime}\n`;
        summary += `完成进程数: ${simulationState.finishedProcesses.length}\n`;
        summary += `平均周转时间: ${metrics.avgTurnaround.toFixed(2)}\n`;
        summary += `平均等待时间: ${metrics.avgWaiting.toFixed(2)}\n`;
        summary += `CPU利用率: ${metrics.cpuUtilization.toFixed(1)}%\n\n`;
        summary += `调度算法: ${simulationState.algorithm}\n`;
        
        if (simulationState.algorithm === 'RR') {
            summary += `时间片大小: ${simulationState.timeQuantum}`;
        }
        
        setTimeout(() => {
            alert(summary);
        }, 500);
    }

    // ==================== 进程管理函数 ====================
    function addProcess() {
        const pid = elements.pidInput.value.trim();
        const arrival = parseInt(elements.arrivalInput.value);
        const burst = parseInt(elements.burstInput.value);
        const priority = parseInt(elements.priorityInput.value);
        
        if (!pid) {
            alert('请输入进程ID');
            elements.pidInput.focus();
            return;
        }
        
        if (isNaN(arrival) || arrival < 0) {
            alert('到达时间必须是非负整数');
            elements.arrivalInput.focus();
            return;
        }
        
        if (isNaN(burst) || burst <= 0) {
            alert('运行时间必须是正整数');
            elements.burstInput.focus();
            return;
        }
        
        if (isNaN(priority) || priority <= 0) {
            alert('优先级必须是正整数');
            elements.priorityInput.focus();
            return;
        }
        
        if (simulationState.processes.some(p => p.pid === pid)) {
            alert(`进程 ${pid} 已存在！`);
            elements.pidInput.focus();
            return;
        }
        
        const newProcess = {
            pid: pid,
            arrival: arrival,
            burst: burst,
            remaining: burst,
            priority: priority,
            state: 'ready',
            addedTime: Date.now(),
            startTime: undefined,
            finishTime: undefined,
            waitingTime: 0,
            turnaroundTime: 0,
            responseTime: undefined,
            queueTime: Date.now(),
            timeUsed: 0,
            queueLevel: 0
        };
        
        simulationState.processes.push(newProcess);
        
        updateProcessTable();
        updateUI();
        
        const pidMatch = pid.match(/^P(\d+)$/);
        if (pidMatch) {
            const nextNumber = parseInt(pidMatch[1]) + 1;
            elements.pidInput.value = `P${nextNumber}`;
        } else {
            elements.pidInput.value = `P${simulationState.processes.length + 1}`;
        }
        
        elements.arrivalInput.value = Math.max(arrival, arrival + 1);
        elements.burstInput.value = Math.max(burst, 3);
        elements.priorityInput.value = Math.max(priority, 1);
        
        console.log(`已添加进程: ${pid}, 到达: ${arrival}, 运行: ${burst}, 优先级: ${priority}`);
    }

    function generateBatchProcesses() {
        const count = parseInt(elements.batchCount.value) || 5;
        const arrivalDist = elements.arrivalDist.value;
        const burstDist = elements.burstDist.value;
        
        if (count < 1 || count > 20) {
            alert('进程数量应在1-20之间');
            return;
        }
        
        const basePid = simulationState.processes.length + 1;
        
        for (let i = 0; i < count; i++) {
            let arrival, burst, priority;
            
            switch(arrivalDist) {
                case 'uniform':
                    arrival = Math.floor(Math.random() * 10);
                    break;
                case 'poisson':
                    arrival = Math.floor(-10 * Math.log(1 - Math.random()));
                    break;
                case 'burst':
                    arrival = Math.random() > 0.7 ? 0 : Math.floor(Math.random() * 5);
                    break;
                default:
                    arrival = Math.floor(Math.random() * 10);
            }
            
            switch(burstDist) {
                case 'short':
                    burst = Math.floor(Math.random() * 5) + 1;
                    break;
                case 'long':
                    burst = Math.floor(Math.random() * 15) + 5;
                    break;
                case 'mixed':
                    burst = Math.random() > 0.5 ? 
                        Math.floor(Math.random() * 5) + 1 : 
                        Math.floor(Math.random() * 15) + 5;
                    break;
                default:
                    burst = Math.floor(Math.random() * 10) + 1;
            }
            
            priority = Math.floor(Math.random() * 5) + 1;
            
            const pid = `P${basePid + i}`;
            
            const newProcess = {
                pid: pid,
                arrival: arrival,
                burst: burst,
                remaining: burst,
                priority: priority,
                state: 'ready',
                addedTime: Date.now(),
                startTime: undefined,
                finishTime: undefined,
                waitingTime: 0,
                turnaroundTime: 0,
                responseTime: undefined,
                queueTime: Date.now(),
                timeUsed: 0,
                queueLevel: 0
            };
            
            simulationState.processes.push(newProcess);
        }
        
        updateProcessTable();
        updateUI();
        
        console.log(`已批量生成 ${count} 个进程`);
        alert(`已成功生成 ${count} 个进程！`);
    }

    function loadTestCase(testCaseName) {
        if (simulationState.status === 'running') {
            alert('请先暂停模拟！');
            return;
        }
        
        if (confirm('加载测试用例将替换当前所有进程，确定继续吗？')) {
            const testCases = {
                simple: [
                    { pid: 'P1', arrival: 0, burst: 8, priority: 3 },
                    { pid: 'P2', arrival: 1, burst: 4, priority: 1 },
                    { pid: 'P3', arrival: 2, burst: 9, priority: 2 }
                ],
                starvation: [
                    { pid: '长进程', arrival: 0, burst: 100, priority: 1 },
                    { pid: '短进程1', arrival: 0, burst: 5, priority: 5 },
                    { pid: '短进程2', arrival: 0, burst: 5, priority: 5 },
                    { pid: '短进程3', arrival: 0, burst: 5, priority: 5 }
                ],
                'rr-test': [
                    { pid: 'P1', arrival: 0, burst: 6, priority: 1 },
                    { pid: 'P2', arrival: 1, burst: 3, priority: 2 },
                    { pid: 'P3', arrival: 2, burst: 8, priority: 3 },
                    { pid: 'P4', arrival: 3, burst: 4, priority: 1 }
                ],
                exam: [
                    { pid: 'P1', arrival: 0, burst: 7, priority: 3 },
                    { pid: 'P2', arrival: 2, burst: 4, priority: 1 },
                    { pid: 'P3', arrival: 4, burst: 1, priority: 2 },
                    { pid: 'P4', arrival: 5, burst: 4, priority: 4 }
                ]
            };
            
            if (testCases[testCaseName]) {
                simulationState.processes = testCases[testCaseName].map(proc => ({
                    ...proc,
                    remaining: proc.burst,
                    state: 'ready',
                    addedTime: Date.now(),
                    startTime: undefined,
                    finishTime: undefined,
                    waitingTime: 0,
                    turnaroundTime: 0,
                    responseTime: undefined,
                    queueTime: Date.now(),
                    timeUsed: 0,
                    queueLevel: 0
                }));
                
                updateProcessTable();
                updateUI();
                
                console.log(`已加载测试用例: ${testCaseName}`);
                alert(`已加载测试用例: ${testCaseName}`);
            } else if (testCaseName === 'random') {
                generateRandomProcesses();
            }
        }
    }

    function generateRandomProcesses() {
        const count = Math.floor(Math.random() * 8) + 3;
        
        simulationState.processes = [];
        
        for (let i = 1; i <= count; i++) {
            const arrival = Math.floor(Math.random() * 10);
            const burst = Math.floor(Math.random() * 10) + 1;
            const priority = Math.floor(Math.random() * 5) + 1;
            
            const newProcess = {
                pid: `P${i}`,
                arrival: arrival,
                burst: burst,
                remaining: burst,
                priority: priority,
                state: 'ready',
                addedTime: Date.now(),
                startTime: undefined,
                finishTime: undefined,
                waitingTime: 0,
                turnaroundTime: 0,
                responseTime: undefined,
                queueTime: Date.now(),
                timeUsed: 0,
                queueLevel: 0
            };
            
            simulationState.processes.push(newProcess);
        }
        
        updateProcessTable();
        updateUI();
        
        console.log(`已随机生成 ${count} 个进程`);
    }

    function deleteProcess(pid) {
        if (simulationState.status === 'running') {
            alert('请先暂停模拟！');
            return;
        }
        
        if (confirm(`确定要删除进程 ${pid} 吗？`)) {
            simulationState.processes = simulationState.processes.filter(p => p.pid !== pid);
            simulationState.readyQueue = simulationState.readyQueue.filter(p => p.pid !== pid);
            simulationState.blockedQueue = simulationState.blockedQueue.filter(p => p.pid !== pid);
            
            if (simulationState.runningProcess?.pid === pid) {
                simulationState.runningProcess = null;
            }
            
            updateProcessTable();
            updateUI();
            
            console.log(`已删除进程: ${pid}`);
        }
    }

    function clearAllProcesses() {
        if (simulationState.status === 'running') {
            alert('请先暂停模拟！');
            return;
        }
        
        if (confirm('确定要清空所有进程吗？')) {
            simulationState.processes = [];
            simulationState.readyQueue = [];
            simulationState.blockedQueue = [];
            simulationState.finishedProcesses = [];
            simulationState.runningProcess = null;
            simulationState.timeline = [];
            simulationState.currentTime = 0;
            simulationState.status = 'ready';
            
            elements.btnStart.disabled = false;
            elements.btnPause.disabled = true;
            elements.btnStep.disabled = false;
            
            updateProcessTable();
            updateUI();
            updateGanttChart();
            
            console.log('已清空所有进程');
        }
    }

    // ==================== UI更新函数 ====================
    function updateUI() {
        elements.simTime.textContent = simulationState.currentTime;
        elements.simStatus.textContent = getStatusText(simulationState.status);
        elements.simStatus.className = 'fw-bold ' + getStatusColorClass(simulationState.status);
        
        updateProcessTable();
        updateRealtimeStatus();
        updatePerformanceMetrics();
        
        elements.processCount.textContent = simulationState.processes.length;
        
        const speedText = ['极慢', '很慢', '慢速', '中速', '快速', '很快', '极快'][Math.min(6, simulationState.speed - 1)] || '中速';
        elements.speedDisplay.textContent = `${speedText} (${simulationState.speed}x)`;

        // 更新MLFQ队列显示
        if (simulationState.algorithm === 'MLFQ') {
            // 确保MLFQ队列已初始化
            if (!simulationState.mlfqSettings.queues || simulationState.mlfqSettings.queues.length === 0) {
                initMLFQQueues();
            }
            
            // 更新MLFQ队列显示
            updateMLFQQueueDisplay();
            
            // 显示MLFQ队列容器
            const mlfqDisplay = document.getElementById('mlfq-queues-display');
            if (mlfqDisplay) {
                mlfqDisplay.style.display = 'block';
            }
            
            // 隐藏单队列显示
            if (elements.readyQueue) {
                const readyQueueCard = elements.readyQueue.closest('.card');
                if (readyQueueCard) {
                    readyQueueCard.style.display = 'none';
                }
            }
        } else {
            // 隐藏MLFQ队列容器
            const mlfqDisplay = document.getElementById('mlfq-queues-display');
            if (mlfqDisplay) {
                mlfqDisplay.style.display = 'none';
            }
            
            // 显示单队列
            if (elements.readyQueue) {
                const readyQueueCard = elements.readyQueue.closest('.card');
                if (readyQueueCard) {
                    readyQueueCard.style.display = 'block';
                }
            }
        }
    }

    //更新已有进程列表
    function updateProcessTable() {
        const tbody = elements.processList;
        tbody.innerHTML = '';
        
        const sortedProcesses = [...simulationState.processes].sort((a, b) => {
            if (a.state === 'running') return -1;
            if (b.state === 'running') return 1;
            if (a.state === 'ready' && b.state !== 'ready') return -1;
            if (b.state === 'ready' && a.state !== 'ready') return 1;
            return a.arrival - b.arrival;
        });
        
        sortedProcesses.forEach(process => {
            const row = document.createElement('tr');
            
            const stateBadge = `<span class="badge bg-${getStatusColor(process.state)}">${getStatusText(process.state)}</span>`;
            
            let operationBtn = '';
            if (process.state !== 'finished' && simulationState.status !== 'running') {
                operationBtn = `<button class="btn btn-sm btn-outline-danger delete-btn" data-pid="${process.pid}"><i class="bi bi-trash"></i></button>`;
            } else {
                operationBtn = `<button class="btn btn-sm btn-outline-secondary" disabled><i class="bi bi-trash"></i></button>`;
            }
            
            row.innerHTML = `
                <td>${process.pid}</td>
                <td>${process.arrival}</td>
                <td>${process.burst}</td>
                <td>${process.remaining}</td>
                <td>${process.priority}</td>
                <td>${stateBadge}</td>
                <td>${operationBtn}</td>
            `;
            
            tbody.appendChild(row);
        });
        
        // 重新绑定删除按钮事件
        tbody.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const pid = this.getAttribute('data-pid');
                deleteProcess(pid);
            });
        });
    }

    //更新实时状态图
    function updateRealtimeStatus() {
        const readyProcesses = simulationState.processes.filter(p => p.state === 'ready');
        const blockedProcesses = simulationState.processes.filter(p => p.state === 'blocked');
        const finishedProcesses = simulationState.finishedProcesses;
        
        elements.readyCount.textContent = readyProcesses.length;
        elements.blockedCount.textContent = blockedProcesses.length;
        elements.finishedCount.textContent = finishedProcesses.length;
        
        updateReadyQueueDisplay();
        updateBlockedQueueDisplay();
        updateCurrentProcess();
    }

    //更新就绪队列展示
    function updateReadyQueueDisplay() {
        const readyQueueDiv = elements.readyQueue;
        readyQueueDiv.innerHTML = '';
        
        const readyProcesses = [...simulationState.readyQueue];
        
        if (readyProcesses.length === 0) {
            readyQueueDiv.innerHTML = '<div class="text-muted small">空</div>';
        } else {
            readyProcesses.forEach((process, index) => {
                const badge = document.createElement('span');
                badge.className = `badge bg-warning me-1 mb-1 ${index === 0 ? 'border border-2 border-dark' : ''}`;
                badge.textContent = process.pid;
                badge.title = `PID: ${process.pid}\n到达: ${process.arrival}\n剩余: ${process.remaining}\n优先级: ${process.priority}`;
                readyQueueDiv.appendChild(badge);
            });
        }
    }

    //更新阻塞队列
    function updateBlockedQueueDisplay() {
        const blockedQueueDiv = elements.blockedQueue;
        blockedQueueDiv.innerHTML = '';
        
        const blockedProcesses = [...simulationState.blockedQueue];
        
        if (blockedProcesses.length === 0) {
            blockedQueueDiv.innerHTML = '<div class="text-muted small">空</div>';
        } else {
            blockedProcesses.forEach(process => {
                const badge = document.createElement('span');
                badge.className = 'badge bg-danger me-1 mb-1';
                badge.textContent = process.pid;
                badge.title = `PID: ${process.pid}\nI/O完成时间: ${process.ioFinishTime || 'N/A'}`;
                blockedQueueDiv.appendChild(badge);
            });
        }
    }

    //更新运行中的进程
    function updateCurrentProcess() {
        if (simulationState.runningProcess) {
            const process = simulationState.runningProcess;
            elements.currentPid.textContent = process.pid;
            elements.currentProcessDetail.innerHTML = 
                `剩余时间: ${process.remaining} | 优先级: ${process.priority}<br>` +
                `已运行: ${process.burst - process.remaining} | 响应时间: ${process.responseTime || 'N/A'}`;
        } else if (simulationState.status === 'running') {
            const lastEvent = simulationState.timeline[simulationState.timeline.length - 1];
            if (lastEvent?.status === 'idle') {
                elements.currentPid.textContent = 'IDLE';
                elements.currentProcessDetail.textContent = 'CPU空闲';
            } else {
                elements.currentPid.textContent = '--';
                elements.currentProcessDetail.textContent = '无进程运行';
            }
        } else {
            elements.currentPid.textContent = '--';
            elements.currentProcessDetail.textContent = '模拟未运行';
        }
    }

    // ==================== 性能指标函数 ====================
    //更新各项性能指标
    function updatePerformanceMetrics() {
        const metrics = calculateMetrics();
        
        elements.avgTurnaround.textContent = metrics.avgTurnaround.toFixed(2);
        elements.avgWaiting.textContent = metrics.avgWaiting.toFixed(2);
        elements.cpuUtil.textContent = metrics.cpuUtilization.toFixed(1) + '%';
        elements.throughput.textContent = metrics.throughput.toFixed(3);
        elements.responseRatio.textContent = metrics.avgResponseRatio.toFixed(2);
        elements.finishedCount.textContent = simulationState.finishedProcesses.length;
        
        elements.cpuProgress.style.width = metrics.cpuUtilization + '%';
        elements.cpuProgress.textContent = `CPU: ${metrics.cpuUtilization.toFixed(1)}%`;
        
        elements.cpuProgress.className = `progress-bar progress-bar-striped ${simulationState.status === 'running' ? 'progress-bar-animated' : ''}`;
        
        if (metrics.cpuUtilization > 80) {
            elements.cpuProgress.style.backgroundColor = '#198754';
        } else if (metrics.cpuUtilization > 50) {
            elements.cpuProgress.style.backgroundColor = '#ffc107';
        } else {
            elements.cpuProgress.style.backgroundColor = '#dc3545';
        }
    }

    //计算各项性能指标
    function calculateMetrics() {
        if (simulationState.finishedProcesses.length === 0) {
            return {
                avgTurnaround: 0,
                avgWaiting: 0,
                cpuUtilization: 0,
                throughput: 0,
                avgResponseRatio: 0
            };
        }
        
        let totalTurnaround = 0;
        let totalWaiting = 0;
        let totalResponse = 0;
        
        simulationState.finishedProcesses.forEach(proc => {
            totalTurnaround += proc.turnaroundTime;
            totalWaiting += proc.waitingTime;
            if (proc.responseTime !== undefined) {
                totalResponse += proc.responseTime;
            }
        });
        
        const avgTurnaround = totalTurnaround / simulationState.finishedProcesses.length;
        const avgWaiting = totalWaiting / simulationState.finishedProcesses.length;
        const avgResponse = totalResponse / simulationState.finishedProcesses.length;
        
        const busyTime = simulationState.timeline.reduce((sum, event) => {
            if (event.status === 'running') {
                return sum + (event.end - event.start);
            }
            return sum;
        }, 0);
        
        const totalSimulationTime = simulationState.currentTime;
        const cpuUtilization = totalSimulationTime > 0 ? (busyTime / totalSimulationTime * 100) : 0;
        
        const throughput = simulationState.finishedProcesses.length / (totalSimulationTime || 1);
        
        const avgResponseRatio = avgTurnaround / (simulationState.finishedProcesses.reduce((sum, p) => sum + p.burst, 0) / simulationState.finishedProcesses.length);
        
        return {
            avgTurnaround: avgTurnaround,
            avgWaiting: avgWaiting,
            cpuUtilization: cpuUtilization,
            throughput: throughput,
            avgResponseRatio: avgResponseRatio,
            avgResponseTime: avgResponse
        };
    }

    // ==================== 甘特图函数 ====================
    function renderGanttItem(params, api) {
        const start = api.value(0);
        const end = api.value(1);
        const pid = api.value(2);
        const status = api.value(3) || 'running';
        
        const barLength = end - start;
        if (barLength <= 0) return;
        
        let color;
        switch(status) {
            case 'running': color = '#198754'; break;
            case 'ready': color = '#ffc107'; break;
            case 'blocked': color = '#dc3545'; break;
            case 'idle': color = '#6c757d'; break;
            default: color = '#0d6efd';
        }
        
        const yStart = api.coord([start, 0])[1];
        const width = api.size([barLength, 0])[0];
        const height = api.size([0, 1])[1] * 0.6;
        
        const rectShape = echarts.graphic.clipRectByRect({
            x: api.coord([start, 0])[0],
            y: yStart - height / 2,
            width: width,
            height: height
        }, {
            x: params.coordSys.x,
            y: params.coordSys.y,
            width: params.coordSys.width,
            height: params.coordSys.height
        });
        
        return rectShape && {
            type: 'rect',
            shape: rectShape,
            style: api.style({
                fill: color,
                stroke: '#fff',
                lineWidth: 1
            })
        };
    }

    function updateGanttChart() {
        if (!window.ganttChart) return;
        
        const ganttData = simulationState.timeline.map(event => {
            return [event.start, event.end, event.pid, event.status];
        });
        
        const maxTime = Math.max(simulationState.currentTime, ...ganttData.map(d => d[1]));
        
        const option = {
            xAxis: { 
                max: Math.max(20, maxTime + 2),
                name: `时间 (当前: ${simulationState.currentTime})`
            },
            series: [{ 
                data: ganttData
            }]
        };
        
        try {
            window.ganttChart.setOption(option, false);
        } catch (e) {
            console.error('更新甘特图失败:', e);
        }
    }

    // ==================== 事件绑定 ====================
    function bindEvents() {

        // 绑定算法选择事件
        elements.algorithmSelect.addEventListener('change', function() {
            simulationState.algorithm = this.value;
            toggleAlgorithmSettings();
            updateUI();
        });
        
        // 绑定时间片输入事件
        elements.timeQuantum.addEventListener('change', function() {
            simulationState.timeQuantum = parseInt(this.value) || 4;
        });

        // 绑定按钮点击事件
        elements.btnStart.addEventListener('click', startSimulation);
        elements.btnPause.addEventListener('click', pauseSimulation);
        elements.btnReset.addEventListener('click', resetSimulation);
        elements.btnStep.addEventListener('click', stepSimulation);
        if (elements.btnCompare) {
            elements.btnCompare.addEventListener('click', function() {
                showAlgorithmComparisonModal();
            });
        }
        
        // 绑定滑块输入事件
        elements.speedSlider.addEventListener('input', function() {
            const speed = parseInt(this.value);
            simulationState.speed = speed;
            const speedText = ['极慢', '很慢', '慢速', '中速', '快速', '很快', '极快'][Math.min(6, speed-1)] || '中速';
            elements.speedDisplay.textContent = `${speedText} (${speed}x)`;
            
            if (simulationState.simulationInterval) {
                clearInterval(simulationState.simulationInterval);
                if (simulationState.status === 'running') {
                    simulationLoop();
                }
            }
        });
        
        // 绑定测试用例选择事件
        elements.testCaseSelect.addEventListener('change', function() {
            if (this.value) {
                loadTestCase(this.value);
            }
        });
        
        // 绑定添加进程按钮
        elements.btnAddProcess.addEventListener('click', addProcess);
        
        // 绑定输入框回车键事件（多个输入框）
        [elements.pidInput, elements.arrivalInput, elements.burstInput, elements.priorityInput].forEach(input => {
            input.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    addProcess();
                }
            });
        });
        
        // 绑定其他按钮事件
        elements.btnGenerate.addEventListener('click', generateBatchProcesses);
        elements.btnClearAll.addEventListener('click', clearAllProcesses);
        elements.btnExport.addEventListener('click', exportProcessData);
        
        if (elements.btnRunComparison) {
            elements.btnRunComparison.addEventListener('click', function() {
                showAlgorithmComparisonModal();
            });
        }
        
         // 绑定窗口调整大小事件
        window.addEventListener('resize', function() {
            if (window.ganttChart) {
                window.ganttChart.resize();
            }
            if (window.comparisonChart) {
                window.comparisonChart.resize();
            }
        });
        // 添加MLFQ设置事件绑定
        if (elements.mlfqQueueCount) {
            elements.mlfqQueueCount.addEventListener('change', updateMLFQSettings);
            elements.mlfqBaseQuantum.addEventListener('change', updateMLFQSettings);
            elements.mlfqTimeQuantumMode.addEventListener('change', updateMLFQSettings);
            elements.mlfqBoosting.addEventListener('change', updateMLFQSettings);
            elements.mlfqPremptive.addEventListener('change', updateMLFQSettings);
        }
    }

    // ==================== 其他功能函数 ====================
    //修改界面（是否RR,MLFQ算法的界面不一样）
    function toggleAlgorithmSettings() {
        const algorithm = elements.algorithmSelect.value;
        
        // 隐藏所有设置
        if (elements.rrSettings) {
            elements.rrSettings.style.display = 'none';
        }
        if (elements.mlfqSettings) {
            elements.mlfqSettings.style.display = 'none';
        }
        
        // 显示对应算法的设置
        if (algorithm === 'RR') {
            if (elements.rrSettings) {
                elements.rrSettings.style.display = 'flex';
            }
            simulationState.timeQuantum = parseInt(elements.timeQuantum.value) || 4;
        } else if (algorithm === 'MLFQ') {
            if (elements.mlfqSettings) {
                elements.mlfqSettings.style.display = 'block';
            }
            // 确保MLFQ队列已初始化
            if (!simulationState.mlfqSettings.queues || simulationState.mlfqSettings.queues.length === 0) {
                initMLFQQueues();
            }
            updateMLFQQueueDisplay();
        }
        
        simulationState.algorithm = algorithm;
    }

    //导出进程数据
    function exportProcessData() {
        if (simulationState.processes.length === 0) {
            alert('没有进程数据可以导出！');
            return;
        }
        
        const exportData = {
            exportTime: new Date().toISOString(),
            algorithm: simulationState.algorithm,
            timeQuantum: simulationState.timeQuantum,
            currentTime: simulationState.currentTime,
            status: simulationState.status,
            processes: simulationState.processes.map(p => ({
                pid: p.pid,
                arrival: p.arrival,
                burst: p.burst,
                priority: p.priority,
                state: p.state,
                remaining: p.remaining,
                turnaroundTime: p.turnaroundTime || 0,
                waitingTime: p.waitingTime || 0,
                responseTime: p.responseTime || 0
            })),
            timeline: simulationState.timeline,
            metrics: calculateMetrics()
        };
        
        const dataStr = JSON.stringify(exportData, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `process_simulation_${new Date().getTime()}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        console.log('进程数据已导出');
        alert('数据已成功导出为JSON文件！');
    }

    // ==================== 算法对比功能 ====================

    // 创建并显示算法对比模态框
    function showAlgorithmComparisonModal() {
        // 如果模态框已经存在，先移除
        const existingModal = document.getElementById('algorithmComparisonModal');
        if (existingModal) {
            existingModal.remove();
        }
        
        // 创建模态框
        const modalContainer = document.createElement('div');
        modalContainer.innerHTML = algorithmComparisonModalHTML;
        document.body.appendChild(modalContainer.firstElementChild);
        
        // 初始化Bootstrap模态框
        const modalElement = document.getElementById('algorithmComparisonModal');
        const modal = new bootstrap.Modal(modalElement);
        
        // 绑定开始对比按钮事件
        document.getElementById('start-comparison-btn').addEventListener('click', function() {
            const selectedAlgorithms = getSelectedAlgorithms();
            if (selectedAlgorithms.length === 0) {
                alert('请至少选择一个算法进行对比！');
                return;
            }
            
            const timeQuantum = parseInt(document.getElementById('compare-time-quantum').value) || 4;
            const repetitions = parseInt(document.getElementById('compare-repetitions').value) || 3;
            const maxTime = parseInt(document.getElementById('compare-max-time').value) || 100;
            
            modal.hide();
            runAlgorithmComparison(selectedAlgorithms, timeQuantum, repetitions, maxTime);
        });
        
        // 修复：添加模态框关闭时的焦点处理
        modalElement.addEventListener('hidden.bs.modal', function() {
            // 将焦点返回到触发模态框的按钮
            if (elements.btnCompare) {
                elements.btnCompare.focus();
            }
        });
        
        // 显示模态框
        modal.show();
    }

    //获取选择的算法列表
    function getSelectedAlgorithms() {
        const checkboxes = document.querySelectorAll('.algorithm-checkbox:checked');
        const algorithms = Array.from(checkboxes).map(cb => {
            const id = cb.id.replace('compare-', '');
            // 映射到实际的算法标识符
            const algorithmMap = {
                'fcfs': 'FCFS',
                'sjf': 'SJF',
                'sjf-p': 'SJF-P',
                'rr': 'RR',
                'priority': 'Priority',
                'priority-p': 'Priority-P'
            };
            return algorithmMap[id] || id.toUpperCase();
        });
        return algorithms;
    }

    //运行算法对比
    async function runAlgorithmComparison(algorithms, timeQuantum = 4, repetitions = 3, maxTime = 100) {
        if (simulationState.processes.length === 0) {
            alert('请先添加进程再进行算法对比！');
            return;
        }
        
        if (simulationState.status === 'running') {
            alert('请先暂停当前模拟再进行算法对比！');
            return;
        }
        
        // 保存当前状态
        const originalState = {
            algorithm: simulationState.algorithm,
            timeQuantum: simulationState.timeQuantum,
            currentTime: simulationState.currentTime,
            status: simulationState.status,
            processes: JSON.parse(JSON.stringify(simulationState.processes)),
            timeline: [...simulationState.timeline],
            readyQueue: [...simulationState.readyQueue],
            finishedProcesses: [...simulationState.finishedProcesses],
            runningProcess: simulationState.runningProcess ? { ...simulationState.runningProcess } : null
        };
        
        // 设置对比模式
        simulationState.isComparing = true;
        simulationState.comparisonResults = [];
        
        // 显示加载状态
        showComparisonLoading(true, `正在对比 ${algorithms.length} 个算法...`);
        
        try {
            // 对每个算法进行多次运行取平均值
            const comparisonResults = [];
            
            for (const algorithm of algorithms) {
                console.log(`开始对比算法: ${algorithm}`);
                
                // 收集多次运行的结果
                const algorithmResults = {
                    algorithm: algorithm,
                    timeQuantum: algorithm === 'RR' ? timeQuantum : null,
                    runs: [],
                    metrics: {
                        avgTurnaround: [],
                        avgWaiting: [],
                        cpuUtilization: [],
                        throughput: [],
                        avgResponseTime: []
                    }
                };
                
                for (let i = 0; i < repetitions; i++) {
                    // 重置模拟
                    resetSimulationForComparison();
                    
                    // 设置算法参数
                    simulationState.algorithm = algorithm;
                    if (algorithm === 'RR') {
                        simulationState.timeQuantum = timeQuantum;
                    }
                    
                    // 恢复进程数据
                    simulationState.processes = JSON.parse(JSON.stringify(originalState.processes));
                    
                    // 运行模拟直到完成或达到最大时间
                    const runResult = await runSimulationToCompletion(maxTime);
                    
                    // 计算指标
                    const metrics = calculateMetrics();
                    
                    algorithmResults.runs.push({
                        completionTime: simulationState.currentTime,
                        metrics: metrics,
                        finishedProcesses: simulationState.finishedProcesses.length
                    });
                    
                    // 收集指标数据
                    algorithmResults.metrics.avgTurnaround.push(metrics.avgTurnaround);
                    algorithmResults.metrics.avgWaiting.push(metrics.avgWaiting);
                    algorithmResults.metrics.cpuUtilization.push(metrics.cpuUtilization);
                    algorithmResults.metrics.throughput.push(metrics.throughput);
                    algorithmResults.metrics.avgResponseTime.push(metrics.avgResponseTime || 0);
                }
                
                // 计算平均指标
                algorithmResults.summary = calculateAlgorithmSummary(algorithmResults.metrics);
                comparisonResults.push(algorithmResults);
                
                // 更新进度
                updateComparisonProgress(algorithms.indexOf(algorithm) + 1, algorithms.length);
            }
            
            // 存储对比结果
            simulationState.comparisonResults = comparisonResults;
            
            // 显示对比结果
            displayComparisonResults(comparisonResults);
            
            console.log('算法对比完成！', comparisonResults);
            
        } catch (error) {
            console.error('算法对比出错:', error);
            alert('算法对比过程中出错: ' + error.message);
        } finally {
            // 恢复原始状态
            Object.assign(simulationState, originalState);
            simulationState.isComparing = false;
            
            // 隐藏加载状态
            showComparisonLoading(false);
            
            // 更新UI
            updateUI();
            updateGanttChart();
        }
    }

    //为对比重置模拟（不更新UI）
    function resetSimulationForComparison() {
        simulationState.status = 'ready';
        simulationState.currentTime = 0;
        simulationState.readyQueue = [];
        simulationState.blockedQueue = [];
        simulationState.finishedProcesses = [];
        simulationState.runningProcess = null;
        simulationState.timeline = [];
        
        // 不清除进程数据，在调用函数中会重新设置
    }

    //运行模拟直到完成或达到最大时间
    function runSimulationToCompletion(maxTime = 100) {
        return new Promise((resolve) => {
            let steps = 0;
            
            // 禁用UI更新以提高性能
            const shouldUpdateUI = false;
            
            function step() {
                if (simulationState.status === 'finished' || steps >= maxTime) {
                    resolve({
                        completed: simulationState.status === 'finished',
                        steps: steps,
                        currentTime: simulationState.currentTime
                    });
                    return;
                }
                
                // 执行模拟步骤
                executeSimulationStepWithoutUI();
                steps++;
                
                // 使用setTimeout避免阻塞主线程
                setTimeout(step, 0);
            }
            
            step();
        });
    }

    //执行模拟步骤（不更新UI，用于对比模式）
    function executeSimulationStepWithoutUI() {
        // 直接调用核心逻辑，跳过UI更新
        simulationState.currentTime++;
        
        updateArrivingProcesses();
        handleBlockedProcesses();
        handleRunningProcess();
        scheduleNextProcess();
        updateProcessStates();
        
        // 检查是否完成
        if (checkSimulationFinished()) {
            simulationState.status = 'finished';
        }
    }

    /**
     * 计算算法运行的统计摘要
     */
    function calculateAlgorithmSummary(metrics) {
        const summary = {};
        
        for (const [metricName, values] of Object.entries(metrics)) {
            if (values.length === 0) {
                summary[metricName] = {
                    mean: 0,
                    min: 0,
                    max: 0,
                    stdDev: 0
                };
                continue;
            }
            
            // 计算平均值
            const mean = values.reduce((a, b) => a + b, 0) / values.length;
            
            // 计算标准差
            const squaredDiffs = values.map(value => Math.pow(value - mean, 2));
            const variance = squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
            const stdDev = Math.sqrt(variance);
            
            summary[metricName] = {
                mean: parseFloat(mean.toFixed(3)),
                min: parseFloat(Math.min(...values).toFixed(3)),
                max: parseFloat(Math.max(...values).toFixed(3)),
                stdDev: parseFloat(stdDev.toFixed(3))
            };
        }
        
        return summary;
    }

    /**
     * 显示对比加载状态
     */
    function showComparisonLoading(show, message = '') {
        if (show) {
            // 创建加载遮罩
            const loadingOverlay = document.createElement('div');
            loadingOverlay.id = 'comparison-loading-overlay';
            loadingOverlay.className = 'position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center';
            loadingOverlay.style.cssText = 'background: rgba(0,0,0,0.5); z-index: 9999;';
            loadingOverlay.innerHTML = `
                <div class="bg-white rounded p-4 text-center">
                    <div class="spinner-border text-primary mb-3" role="status">
                        <span class="visually-hidden">加载中...</span>
                    </div>
                    <h5>${message}</h5>
                    <p id="comparison-progress" class="text-muted mb-0">进度: 0/0</p>
                </div>
            `;
            document.body.appendChild(loadingOverlay);
        } else {
            // 移除加载遮罩
            const loadingOverlay = document.getElementById('comparison-loading-overlay');
            if (loadingOverlay) {
                loadingOverlay.remove();
            }
        }
    }

    /**
     * 更新对比进度
     */
    function updateComparisonProgress(current, total) {
        const progressElement = document.getElementById('comparison-progress');
        if (progressElement) {
            progressElement.textContent = `进度: ${current}/${total}`;
        }
    }

    /**
     * 显示对比结果
     */
    function displayComparisonResults(results) {
        if (!results || results.length === 0) {
            console.warn('没有对比结果可显示');
            return;
        }
        
        // 更新对比表格
        updateComparisonTable(results);
        
        // 更新对比图表
        updateComparisonChartWithResults(results);
        
        // 显示总结报告
        displayComparisonSummary(results);
    }

    /**
     * 更新对比表格
     */
    function updateComparisonTable(results) {
        const tbody = elements.comparisonResults;
        if (!tbody) return;
        
        tbody.innerHTML = '';
        
        // 按平均周转时间排序
        const sortedResults = [...results].sort((a, b) => 
            a.summary.avgTurnaround.mean - b.summary.avgTurnaround.mean
        );
        
        sortedResults.forEach((result, index) => {
            const row = document.createElement('tr');
            const rank = index + 1;
            
            // 设置行样式
            if (rank === 1) {
                row.className = 'table-success';
            } else if (rank === 2) {
                row.className = 'table-warning';
            }
            
            row.innerHTML = `
                <td>
                    ${result.algorithm}
                    ${result.algorithm === 'RR' ? ` (时间片: ${result.timeQuantum})` : ''}
                </td>
                <td>${result.summary.avgTurnaround.mean.toFixed(2)}</td>
                <td>${result.summary.avgWaiting.mean.toFixed(2)}</td>
                <td>${result.summary.cpuUtilization.mean.toFixed(1)}%</td>
                <td>${result.summary.throughput.mean.toFixed(3)}</td>
                <td>
                    <span class="badge bg-${rank === 1 ? 'success' : rank === 2 ? 'warning' : 'secondary'}">
                        第${rank}名
                    </span>
                </td>
            `;
            
            tbody.appendChild(row);
        });
    }

    /**
     * 用对比结果更新图表
     */
    function updateComparisonChartWithResults(results) {
        if (!window.comparisonChart) return;
        
        const algorithms = results.map(r => r.algorithm);
        const turnaroundData = results.map(r => r.summary.avgTurnaround.mean);
        const waitingData = results.map(r => r.summary.avgWaiting.mean);
        const cpuData = results.map(r => r.summary.cpuUtilization.mean);
        
        const option = {
            title: {
                text: '算法性能对比',
                left: 'center',
                textStyle: {
                    fontSize: 16,
                    fontWeight: 'bold'
                }
            },
            tooltip: {
                trigger: 'axis',
                axisPointer: {
                    type: 'shadow'
                },
                formatter: function(params) {
                    let result = params[0].name + '<br>';
                    params.forEach(param => {
                        const value = param.value.toFixed(2);
                        const seriesName = param.seriesName;
                        const color = param.color;
                        result += `<span style="display:inline-block;margin-right:5px;border-radius:50%;width:10px;height:10px;background-color:${color}"></span>`;
                        result += `${seriesName}: ${value}`;
                        if (seriesName.includes('CPU')) {
                            result += '%';
                        }
                        result += '<br>';
                    });
                    return result;
                }
            },
            legend: {
                data: ['平均周转时间', '平均等待时间', 'CPU利用率'],
                top: 40
            },
            grid: {
                left: '3%',
                right: '4%',
                bottom: '3%',
                top: '20%',
                containLabel: true
            },
            xAxis: {
                type: 'category',
                data: algorithms,
                axisLabel: {
                    rotate: 45,
                    fontSize: 12
                }
            },
            yAxis: [
                {
                    type: 'value',
                    name: '时间单位',
                    position: 'left'
                },
                {
                    type: 'value',
                    name: 'CPU利用率 (%)',
                    position: 'right',
                    min: 0,
                    max: 100
                }
            ],
            series: [
                {
                    name: '平均周转时间',
                    type: 'bar',
                    data: turnaroundData,
                    itemStyle: {
                        color: '#4e79a7'
                    },
                    label: {
                        show: true,
                        position: 'top',
                        formatter: function(params) {
                            return params.value.toFixed(2);
                        }
                    }
                },
                {
                    name: '平均等待时间',
                    type: 'bar',
                    data: waitingData,
                    itemStyle: {
                        color: '#f28e2c'
                    },
                    label: {
                        show: true,
                        position: 'top',
                        formatter: function(params) {
                            return params.value.toFixed(2);
                        }
                    }
                },
                {
                    name: 'CPU利用率',
                    type: 'line',
                    yAxisIndex: 1,
                    data: cpuData,
                    itemStyle: {
                        color: '#59a14f'
                    },
                    lineStyle: {
                        width: 3
                    },
                    symbolSize: 8,
                    label: {
                        show: true,
                        position: 'top',
                        formatter: function(params) {
                            return params.value.toFixed(1) + '%';
                        }
                    }
                }
            ]
        };
        
        window.comparisonChart.setOption(option, true);
    }

    /**
     * 显示对比总结报告
     */
    function displayComparisonSummary(results) {
        // 找到最佳算法（按周转时间）
        const bestAlgorithm = results.reduce((best, current) => {
            if (!best || current.summary.avgTurnaround.mean < best.summary.avgTurnaround.mean) {
                return current;
            }
            return best;
        });
        
        // 创建报告HTML
        const reportHtml = `
            <div class="card mt-3">
                <div class="card-header bg-info text-white">
                    <i class="bi bi-clipboard-check"></i> 对比总结报告
                </div>
                <div class="card-body">
                    <h6>🏆 最佳算法: <strong>${bestAlgorithm.algorithm}</strong></h6>
                    <p class="mb-2">平均周转时间: <strong>${bestAlgorithm.summary.avgTurnaround.mean.toFixed(2)}</strong> (比平均值低 ${calculateImprovementPercentage(results, bestAlgorithm)}%)</p>
                    <p class="mb-2">平均等待时间: <strong>${bestAlgorithm.summary.avgWaiting.mean.toFixed(2)}</strong></p>
                    <p class="mb-2">CPU利用率: <strong>${bestAlgorithm.summary.cpuUtilization.mean.toFixed(1)}%</strong></p>
                    
                    <hr>
                    
                    <h6>📊 关键发现：</h6>
                    <ul class="small">
                        <li>${generateAlgorithmInsights(results)}</li>
                        <li>共对比了 ${results.length} 个算法，每个算法运行 ${results[0].runs.length} 次取平均值</li>
                        <li>对比基于当前 ${simulationState.processes.length} 个进程的负载特征</li>
                    </ul>
                    
                    <button id="export-comparison-btn" class="btn btn-sm btn-outline-success mt-2">
                        <i class="bi bi-download"></i> 导出对比结果
                    </button>
                </div>
            </div>
        `;
        
        // 插入到对比结果下方
        const comparisonSection = document.querySelector('.card-header.bg-dark').closest('.card');
        const existingReport = comparisonSection.querySelector('.comparison-report');
        if (existingReport) {
            existingReport.remove();
        }
        
        const reportDiv = document.createElement('div');
        reportDiv.className = 'comparison-report';
        reportDiv.innerHTML = reportHtml;
        comparisonSection.querySelector('.card-body').appendChild(reportDiv);
        
        // 绑定导出按钮事件
        document.getElementById('export-comparison-btn').addEventListener('click', exportComparisonResults);
    }

    /**
     * 计算改进百分比
     */
    function calculateImprovementPercentage(results, bestAlgorithm) {
        const avgTurnaround = results.reduce((sum, r) => sum + r.summary.avgTurnaround.mean, 0) / results.length;
        const improvement = ((avgTurnaround - bestAlgorithm.summary.avgTurnaround.mean) / avgTurnaround) * 100;
        return improvement.toFixed(1);
    }

    /**
     * 生成算法洞察
     */
    function generateAlgorithmInsights(results) {
        const insights = [];
        
        // 按周转时间排序
        const sortedByTurnaround = [...results].sort((a, b) => 
            a.summary.avgTurnaround.mean - b.summary.avgTurnaround.mean
        );
        
        const best = sortedByTurnaround[0];
        const worst = sortedByTurnaround[sortedByTurnaround.length - 1];
        
        insights.push(`最佳算法 ${best.algorithm} 的平均周转时间比最差算法 ${worst.algorithm} 低 ${((worst.summary.avgTurnaround.mean - best.summary.avgTurnaround.mean) / worst.summary.avgTurnaround.mean * 100).toFixed(1)}%`);
        
        // 检查是否有明显的模式
        if (best.algorithm === 'SJF' || best.algorithm === 'SJF-P') {
            insights.push('短作业优先算法在当前负载下表现最佳，适合短作业较多的场景');
        } else if (best.algorithm === 'RR') {
            insights.push('时间片轮转算法平衡性最好，适合交互式系统');
        } else if (best.algorithm === 'FCFS') {
            insights.push('先来先服务算法实现简单，但平均等待时间较长');
        }
        
        return insights.join('；');
    }

    /**
     * 导出对比结果
     */
    function exportComparisonResults() {
        if (!simulationState.comparisonResults || simulationState.comparisonResults.length === 0) {
            alert('没有对比结果可以导出！');
            return;
        }
        
        const exportData = {
            exportTime: new Date().toISOString(),
            processCount: simulationState.processes.length,
            comparisonResults: simulationState.comparisonResults,
            processes: simulationState.processes.map(p => ({
                pid: p.pid,
                arrival: p.arrival,
                burst: p.burst,
                priority: p.priority
            }))
        };
        
        const dataStr = JSON.stringify(exportData, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `算法对比结果_${new Date().getTime()}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        console.log('对比结果已导出');
        alert('对比结果已成功导出为JSON文件！');
    }

    // ==================== 初始化函数 ====================
    function initCharts() {
        if (!document.getElementById('gantt-chart')) return;
        
        const ganttChart = echarts.init(document.getElementById('gantt-chart'));
        
        const ganttOption = {
            title: {
                text: '进程调度时间线',
                left: 'center',
                textStyle: { fontSize: 14, fontWeight: 'normal' }
            },
            tooltip: {
                trigger: 'item',
                formatter: function(params) {
                    const data = params.data;
                    if (!data) return '';
                    const duration = data[1] - data[0];
                    let statusText = '';
                    switch(data[3]) {
                        case 'running': statusText = '运行'; break;
                        case 'ready': statusText = '就绪'; break;
                        case 'blocked': statusText = '阻塞'; break;
                        case 'idle': statusText = '空闲'; break;
                        default: statusText = data[3];
                    }
                    return `${data[2]}<br/>状态: ${statusText}<br/>时间: ${data[0]} → ${data[1]}<br/>持续时间: ${duration}`;
                }
            },
            grid: {
                left: '3%',
                right: '4%',
                bottom: '3%',
                containLabel: true
            },
            xAxis: {
                type: 'value',
                name: '时间',
                min: 0,
                max: 20,
                nameTextStyle: { fontSize: 12 }
            },
            yAxis: {
                type: 'category',
                data: ['时间线'],
                axisLabel: { fontSize: 12 }
            },
            series: [
                {
                    type: 'custom',
                    renderItem: renderGanttItem,
                    data: [],
                    itemStyle: { opacity: 0.8 },
                    encode: { x: [0, 1], y: 2 }
                }
            ]
        };
        
        ganttChart.setOption(ganttOption);
        window.ganttChart = ganttChart;
        
        //initComparisonChart();
    }


    /**
     * 初始化对比图表
     */
    function initComparisonChart() {
        if (!document.getElementById('comparison-chart')) return;
        
        const comparisonChart = echarts.init(document.getElementById('comparison-chart'));
        window.comparisonChart = comparisonChart;
        
        // 设置默认图表选项
        const defaultOption = {
            title: {
                text: '算法性能对比',
                left: 'center',
                textStyle: {
                    fontSize: 14,
                    fontWeight: 'normal'
                }
            },
            tooltip: {
                trigger: 'axis',
                axisPointer: {
                    type: 'shadow'
                }
            },
            legend: {
                data: ['平均周转时间', '平均等待时间', 'CPU利用率'],
                top: 30
            },
            grid: {
                left: '3%',
                right: '4%',
                bottom: '3%',
                top: '20%',
                containLabel: true
            },
            xAxis: {
                type: 'category',
                data: ['FCFS', 'SJF', 'RR', 'Priority']
            },
            yAxis: [
                {
                    type: 'value',
                    name: '时间单位',
                    position: 'left'
                },
                {
                    type: 'value',
                    name: 'CPU利用率 (%)',
                    position: 'right',
                    min: 0,
                    max: 100
                }
            ],
            series: [
                {
                    name: '平均周转时间',
                    type: 'bar',
                    data: [0, 0, 0, 0],
                    itemStyle: {
                        color: '#4e79a7'
                    }
                },
                {
                    name: '平均等待时间',
                    type: 'bar',
                    data: [0, 0, 0, 0],
                    itemStyle: {
                        color: '#f28e2c'
                    }
                },
                {
                    name: 'CPU利用率',
                    type: 'line',
                    yAxisIndex: 1,
                    data: [0, 0, 0, 0],
                    itemStyle: {
                        color: '#59a14f'
                    },
                    lineStyle: {
                        width: 3
                    }
                }
            ]
        };
        
        comparisonChart.setOption(defaultOption);
    }

    function init() {
        // 初始化ECharts图表
        initCharts();

        // 绑定事件监听器
        bindEvents();

        // 初始化进程列表
        updateProcessTable();

        // 设置初始状态
        updateUI();

        // === 添加MLFQ队列显示容器创建 ===
        const readyQueueSection = document.querySelector('.card.border-primary');
        if (readyQueueSection && !document.getElementById('mlfq-queues-display')) {
            const mlfqDisplay = document.createElement('div');
            mlfqDisplay.id = 'mlfq-queues-display';
            mlfqDisplay.className = 'mt-3';
            mlfqDisplay.style.display = 'none'; // 默认隐藏
            readyQueueSection.parentNode.insertBefore(mlfqDisplay, readyQueueSection.nextSibling);
        }

        // 隐藏RR设置（如果不是RR算法）
        toggleAlgorithmSettings();

        // 初始化对比图表
        initComparisonChart();

        
        console.log('进程调度模拟器已初始化 - 修复版');
        console.log('可用算法: FCFS, SJF, SJF-P, RR, Priority, Priority-P, MLFQ');
    }

    // ==================== 启动应用 ====================
    init();
});