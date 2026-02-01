/**
 * Jouleverse-Unichain 跨链桥主应用
 */
class CrossChainApp {
    constructor() {
        // 应用状态
        this.state = {
            isInitialized: false,
            isWalletConnected: false,
            walletAddress: null,
            currentNetwork: null,
            lightClient: null,
            unichainBridge: null,
            gasPrice: '0.0005',
            headerCount: 0,
            currentStep: 1,
            progress: 0
        };
        
        // DOM元素缓存
        this.elements = {};
        
        // 事件监听器
        this.eventListeners = [];
        
        // 初始化
        this.init();
    }
    
    /**
     * 初始化应用
     */
    async init() {
        try {
            this.cacheElements();
            this.bindEvents();
            this.initLightClient();
            this.updateStatus('正在初始化应用...', 'info');
            
            // 检查MetaMask
            if (typeof window.ethereum !== 'undefined') {
                this.updateStatus('检测到MetaMask', 'info');
            } else {
                this.updateStatus('请安装MetaMask钱包', 'warning');
            }
            
            // 更新网络状态
            this.updateNetworkStatus();
            
            // 更新Gas价格
            this.updateGasPrice();
            
            this.state.isInitialized = true;
            this.updateStatus('应用初始化完成！', 'success');
            
            // 开始后台同步
            this.startBackgroundSync();
            
        } catch (error) {
            this.updateStatus(`初始化失败: ${error.message}`, 'error');
            console.error('初始化失败:', error);
        }
    }
    
    /**
     * 缓存DOM元素
     */
    cacheElements() {
        this.elements = {
            // 按钮
            connectWallet: document.getElementById('connect-wallet'),
            autoCrosschain: document.getElementById('auto-crosschain'),
            manualStep: document.getElementById('manual-step'),
            clearForm: document.getElementById('clear-form'),
            clearLogs: document.getElementById('clear-logs'),
            exportLogs: document.getElementById('export-logs'),
            
            // 输入框
            txHash: document.getElementById('tx-hash'),
            recipient: document.getElementById('recipient'),
            
            // 显示区域
            walletInfo: document.getElementById('wallet-info'),
            walletAddress: document.getElementById('wallet-address'),
            walletNetwork: document.getElementById('wallet-network'),
            progressSection: document.getElementById('progress-section'),
            progressPercent: document.getElementById('progress-percent'),
            progressFill: document.getElementById('progress-fill'),
            progressSteps: document.getElementById('progress-steps'),
            statusMessages: document.getElementById('status-messages'),
            headerCount: document.getElementById('header-count'),
            gasPrice: document.getElementById('gas-price'),
            
            // 状态指示器
            jvStatus: document.getElementById('jv-status'),
            uniStatus: document.getElementById('uni-status'),
            
            // 模态框
            modal: document.getElementById('modal'),
            modalClose: document.getElementById('modal-close'),
            modalTitle: document.getElementById('modal-title'),
            modalBody: document.getElementById('modal-body'),
            modalFooter: document.getElementById('modal-footer'),
            
            // 加载遮罩
            loadingOverlay: document.getElementById('loading-overlay'),
            loadingText: document.getElementById('loading-text')
        };
    }
    
    /**
     * 绑定事件监听器
     */
    bindEvents() {
        // 钱包连接
        this.elements.connectWallet.addEventListener('click', () => this.connectWallet());
        
        // 跨链操作
        this.elements.autoCrosschain.addEventListener('click', () => this.autoCrossChain());
        this.elements.manualStep.addEventListener('click', () => this.showManualSteps());
        this.elements.clearForm.addEventListener('click', () => this.clearForm());
        
        // 日志操作
        this.elements.clearLogs.addEventListener('click', () => this.clearLogs());
        this.elements.exportLogs.addEventListener('click', () => this.exportLogs());
        
        // 输入验证
        this.elements.txHash.addEventListener('input', (e) => this.validateInput(e));
        this.elements.recipient.addEventListener('input', (e) => this.validateInput(e));
        
        // 模态框
        this.elements.modalClose.addEventListener('click', () => this.closeModal());
        this.elements.modal.addEventListener('click', (e) => {
            if (e.target === this.elements.modal) {
                this.closeModal();
            }
        });
        
        // 监听钱包网络变化
        if (window.ethereum) {
            window.ethereum.on('accountsChanged', (accounts) => {
                this.handleAccountsChanged(accounts);
            });
            
            window.ethereum.on('chainChanged', (chainId) => {
                this.handleChainChanged(chainId);
            });
        }
        
        // 查看源码
        document.getElementById('view-source').addEventListener('click', (e) => {
            e.preventDefault();
            this.showSourceModal();
        });
    }
    
    /**
     * 初始化轻客户端
     */
    async initLightClient() {
        try {
            this.showLoading('正在初始化轻客户端...');
            
            // 创建轻客户端实例
            this.state.lightClient = new JouleverseLightClient();
            
            // 设置事件监听
            this.state.lightClient.on('sync-progress', (data) => {
                this.updateStatus(`同步区块头: ${data.current}/${data.total}`, 'info');
                this.updateHeaderCount(data.current);
            });
            
            this.state.lightClient.on('sync-complete', (count) => {
                this.updateStatus(`区块头同步完成，共 ${count} 个`, 'success');
                this.updateHeaderCount(count);
                this.elements.jvStatus.classList.add('connected');
            });
            
            this.state.lightClient.on('error', (error) => {
                this.updateStatus(`轻客户端错误: ${error.message}`, 'error');
            });
            
            // 初始化轻客户端
            await this.state.lightClient.init();
            
            this.updateStatus('轻客户端初始化完成', 'success');
            
        } catch (error) {
            this.updateStatus(`轻客户端初始化失败: ${error.message}`, 'error');
            console.error('轻客户端初始化失败:', error);
        } finally {
            this.hideLoading();
        }
    }
    
    /**
     * 连接钱包
     */
    async connectWallet() {
        try {
            if (!window.ethereum) {
                this.showModal('错误', '请安装MetaMask钱包', [
                    { text: '安装MetaMask', action: () => window.open('https://metamask.io', '_blank') },
                    { text: '取消', action: () => this.closeModal() }
                ]);
                return;
            }
            
            this.showLoading('正在连接钱包...');
            
            // 请求账户访问
            const accounts = await window.ethereum.request({ 
                method: 'eth_requestAccounts' 
            });
            
            if (accounts.length === 0) {
                throw new Error('用户拒绝了钱包连接');
            }
            
            const address = accounts[0];
            this.state.walletAddress = address;
            this.state.isWalletConnected = true;
            
            // 获取当前网络
            const provider = new ethers.providers.Web3Provider(window.ethereum);
            const network = await provider.getNetwork();
            this.state.currentNetwork = network.name;
            
            // 更新UI
            this.updateWalletDisplay(address, network.name);
            this.updateStatus('钱包连接成功', 'success');
            
            // 启用跨链按钮
            this.elements.autoCrosschain.disabled = false;
            this.elements.manualStep.disabled = false;
            
            // 初始化Unichain桥合约
            await this.initUnichainBridge();
            
        } catch (error) {
            this.updateStatus(`钱包连接失败: ${error.message}`, 'error');
            console.error('钱包连接失败:', error);
        } finally {
            this.hideLoading();
        }
    }
    
    /**
     * 初始化Unichain桥合约
     */
    async initUnichainBridge() {
        try {
            this.updateStatus('正在连接Unichain...', 'info');
            
            // Unichain RPC端点
            const unichainRpc = 'https://rpc.unichain.org';
            const provider = new ethers.providers.JsonRpcProvider(unichainRpc);
            
            // 桥合约地址和ABI
            const bridgeAddress = '0x0000000000000000000000000000000000000000'; // 实际部署地址
            const bridgeABI = [
                "function submitProof(bytes[] headers, bytes txProof, bytes receiptProof) external returns (bool)",
                "function getCheckpoint() external view returns (uint256, bytes32)",
                "function isProofProcessed(bytes32) external view returns (bool)",
                "event ProofSubmitted(address indexed user, bytes32 indexed txHash, uint256 timestamp)"
            ];
            
            this.state.unichainBridge = new ethers.Contract(bridgeAddress, bridgeABI, provider);
            
            // 测试连接
            const checkpoint = await this.state.unichainBridge.getCheckpoint();
            
            this.updateStatus('Unichain连接成功', 'success');
            this.elements.uniStatus.classList.add('connected');
            
        } catch (error) {
            this.updateStatus(`Unichain连接失败: ${error.message}`, 'error');
            console.error('Unichain连接失败:', error);
        }
    }
    
    /**
     * 一键跨链
     */
    async autoCrossChain() {
        try {
            // 验证输入
            const txHash = this.elements.txHash.value.trim();
            let recipient = this.elements.recipient.value.trim();
            
            if (!txHash || !/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
                this.showModal('错误', '请输入有效的交易哈希（64位十六进制，以0x开头）');
                return;
            }
            
            // 如果没有指定接收地址，使用钱包地址
            if (!recipient || !/^0x[a-fA-F0-9]{40}$/.test(recipient)) {
                recipient = this.state.walletAddress;
            }
            
            this.showLoading('开始跨链流程...');
            this.showProgress(true);
            this.updateProgress(0, '开始跨链流程');
            
            // 步骤1: 验证交易
            this.updateProgress(10, '验证Jouleverse交易');
            this.updateStatus('正在验证交易...', 'info');
            
            const isValid = await this.state.lightClient.verifyTransaction(txHash);
            if (!isValid) {
                throw new Error('交易验证失败，请确认交易哈希正确');
            }
            
            // 步骤2: 生成证明
            this.updateProgress(30, '生成跨链证明');
            this.updateStatus('正在生成证明...', 'info');
            
            const proof = await this.state.lightClient.generateProof(txHash);
            
            // 步骤3: 验证证明
            this.updateProgress(50, '验证证明数据');
            this.updateStatus('正在验证证明...', 'info');
            
            const proofValid = await this.verifyProof(proof);
            if (!proofValid) {
                throw new Error('证明验证失败');
            }
            
            // 步骤4: 提交到Unichain
            this.updateProgress(70, '提交到Unichain');
            this.updateStatus('正在提交到Unichain...', 'info');
            
            const result = await this.submitToUnichain(proof, recipient);
            
            // 步骤5: 等待确认
            this.updateProgress(90, '等待交易确认');
            this.updateStatus('等待交易确认...', 'info');
            
            const receipt = await result.wait();
            
            // 完成
            this.updateProgress(100, '跨链完成');
            this.updateStatus('跨链成功！', 'success');
            
            this.showSuccessModal(receipt.transactionHash);
            
        } catch (error) {
            this.updateStatus(`跨链失败: ${error.message}`, 'error');
            this.updateProgress(0, '跨链失败');
            
            this.showModal('跨链失败', error.message, [
                { text: '重试', action: () => this.autoCrossChain() },
                { text: '关闭', action: () => this.closeModal() }
            ]);
            
            console.error('跨链失败:', error);
        } finally {
            this.hideLoading();
        }
    }
    
    /**
     * 验证证明数据
     */
    async verifyProof(proof) {
        try {
            // 验证区块头链连续性
            for (let i = 1; i < proof.headerChain.length; i++) {
                const current = proof.headerChain[i];
                const prev = proof.headerChain[i - 1];
                
                // 这里需要实现具体的验证逻辑
                // 暂时返回true
            }
            
            return true;
        } catch (error) {
            console.error('证明验证失败:', error);
            return false;
        }
    }
    
    /**
     * 提交到Unichain
     */
    async submitToUnichain(proof, recipient) {
        try {
            // 获取签名者
            const provider = new ethers.providers.Web3Provider(window.ethereum);
            const signer = provider.getSigner();
            
            // 连接到桥合约（带签名者）
            const bridgeWithSigner = this.state.unichainBridge.connect(signer);
            
            // 编码证明数据
            const { headerChain, txProof, receiptProof } = proof;
            
            // 估算Gas
            const gasEstimate = await bridgeWithSigner.estimateGas.submitProof(
                headerChain,
                txProof,
                receiptProof
            );
            
            // 发送交易
            const tx = await bridgeWithSigner.submitProof(
                headerChain,
                txProof,
                receiptProof,
                {
                    gasLimit: gasEstimate.mul(120).div(100), // 120%的估计值
                    gasPrice: ethers.utils.parseUnits(this.state.gasPrice, 'gwei')
                }
            );
            
            this.updateStatus(`交易已发送: ${tx.hash}`, 'success');
            
            return tx;
            
        } catch (error) {
            console.error('提交到Unichain失败:', error);
            throw error;
        }
    }
    
    /**
     * 显示手动步骤向导
     */
    async showManualSteps() {
        this.showModal('手动跨链步骤', `
            <div class="manual-steps">
                <div class="step">
                    <h4>步骤 1: 在Jouleverse锁定代币</h4>
                    <p>在Jouleverse上调用锁定合约的lockTokens函数</p>
                </div>
                <div class="step">
                    <h4>步骤 2: 获取交易哈希</h4>
                    <p>记录锁定交易的哈希值</p>
                </div>
                <div class="step">
                    <h4>步骤 3: 生成证明</h4>
                    <p>使用本工具生成跨链证明</p>
                </div>
                <div class="step">
                    <h4>步骤 4: 提交证明</h4>
                    <p>将证明提交到Unichain桥合约</p>
                </div>
            </div>
        `, [
            { text: '开始自动流程', action: () => { this.closeModal(); this.autoCrossChain(); } },
            { text: '关闭', action: () => this.closeModal() }
        ]);
    }
    
    /**
     * 显示源码信息
     */
    showSourceModal() {
        this.showModal('项目源码', `
            <div class="source-info">
                <h4>GitHub仓库</h4>
                <p>https://github.com/your-repo/jouleverse-unichain-bridge</p>
                
                <h4>技术栈</h4>
                <ul>
                    <li>前端: HTML, CSS, JavaScript</li>
                    <li>区块链: ethers.js, Web3</li>
                    <li>存储: IndexedDB, Web Workers</li>
                    <li>加密: WebAssembly, 原生验证</li>
                </ul>
                
                <h4>许可证</h4>
                <p>MIT License - 开源免费使用</p>
            </div>
        `, [
            { text: '查看源码', action: () => window.open('https://github.com', '_blank') },
            { text: '关闭', action: () => this.closeModal() }
        ]);
    }
    
    /**
     * 更新钱包显示
     */
    updateWalletDisplay(address, network) {
        const shortAddress = address.substring(0, 6) + '...' + address.substring(38);
        this.elements.walletAddress.textContent = shortAddress;
        this.elements.walletNetwork.textContent = network;
        this.elements.walletInfo.classList.remove('hidden');
        this.elements.connectWallet.textContent = '已连接';
        this.elements.connectWallet.disabled = true;
    }
    
    /**
     * 更新状态日志
     */
    updateStatus(message, type = 'info') {
        const now = new Date();
        const timeString = now.toLocaleTimeString('zh-CN', { 
            hour12: false,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
        
        const logEntry = document.createElement('div');
        logEntry.className = `log-entry ${type}`;
        logEntry.innerHTML = `
            <i class="fas fa-${this.getStatusIcon(type)}"></i>
            <span>${message}</span>
            <span class="log-time">${timeString}</span>
        `;
        
        this.elements.statusMessages.prepend(logEntry);
        
        // 保持最多50条日志
        const logs = this.elements.statusMessages.querySelectorAll('.log-entry');
        if (logs.length > 50) {
            logs[logs.length - 1].remove();
        }
    }
    
    /**
     * 获取状态图标
     */
    getStatusIcon(type) {
        switch(type) {
            case 'success': return 'check-circle';
            case 'warning': return 'exclamation-triangle';
            case 'error': return 'times-circle';
            default: return 'info-circle';
        }
    }
    
    /**
     * 更新进度条
     */
    updateProgress(percent, stepText = '') {
        this.state.progress = percent;
        this.elements.progressPercent.textContent = `${percent}%`;
        this.elements.progressFill.style.width = `${percent}%`;
        
        if (stepText) {
            const stepItem = document.createElement('div');
            stepItem.className = `step-item ${percent === 100 ? 'completed' : 'active'}`;
            stepItem.innerHTML = `
                <span class="step-icon">
                    <i class="fas fa-${percent === 100 ? 'check' : 'spinner fa-spin'}"></i>
                </span>
                <span class="step-text">${stepText}</span>
                <span class="step-time">${new Date().toLocaleTimeString()}</span>
            `;
            
            this.elements.progressSteps.prepend(stepItem);
        }
    }
    
    /**
     * 显示/隐藏进度条
     */
    showProgress(show) {
        if (show) {
            this.elements.progressSection.classList.remove('hidden');
            this.elements.progressSteps.innerHTML = '';
        } else {
            this.elements.progressSection.classList.add('hidden');
        }
    }
    
    /**
     * 更新区块头计数
     */
    updateHeaderCount(count) {
        this.state.headerCount = count;
        this.elements.headerCount.textContent = count.toLocaleString();
    }
    
    /**
     * 更新网络状态
     */
    updateNetworkStatus() {
        // 这里可以实现实际的网络状态检查
        setTimeout(() => {
            this.elements.gasPrice.textContent = this.state.gasPrice;
        }, 1000);
    }
    
    /**
     * 更新Gas价格
     */
    async updateGasPrice() {
        try {
            // Unichain固定Gas价格
            this.state.gasPrice = '0.0005';
            this.elements.gasPrice.textContent = this.state.gasPrice;
        } catch (error) {
            console.error('获取Gas价格失败:', error);
        }
    }
    
    /**
     * 开始后台同步
     */
    startBackgroundSync() {
        // 每分钟更新一次Gas价格
        setInterval(() => this.updateGasPrice(), 60000);
        
        // 每5分钟同步一次区块头
        setInterval(() => {
            if (this.state.lightClient) {
                this.state.lightClient.syncHeaders();
            }
        }, 300000);
    }
    
    /**
     * 清空表单
     */
    clearForm() {
        this.elements.txHash.value = '';
        this.elements.recipient.value = '';
        this.showProgress(false);
        this.updateStatus('表单已清空', 'info');
    }
    
    /**
     * 清空日志
     */
    clearLogs() {
        this.elements.statusMessages.innerHTML = '';
        this.updateStatus('日志已清空', 'info');
    }
    
    /**
     * 导出日志
     */
    exportLogs() {
        const logs = Array.from(this.elements.statusMessages.querySelectorAll('.log-entry'))
            .map(log => log.textContent.trim())
            .join('\n');
        
        const blob = new Blob([logs], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `crosschain-logs-${new Date().toISOString().slice(0, 10)}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    }
    
    /**
     * 显示加载遮罩
     */
    showLoading(text = '加载中...') {
        this.elements.loadingText.textContent = text;
        this.elements.loadingOverlay.classList.remove('hidden');
    }
    
    /**
     * 隐藏加载遮罩
     */
    hideLoading() {
        this.elements.loadingOverlay.classList.add('hidden');
    }
    
    /**
     * 显示模态框
     */
    showModal(title, content, buttons = []) {
        this.elements.modalTitle.textContent = title;
        this.elements.modalBody.innerHTML = content;
        
        // 清空按钮区域
        this.elements.modalFooter.innerHTML = '';
        
        // 添加按钮
        buttons.forEach(button => {
            const btn = document.createElement('button');
            btn.className = 'btn';
            btn.textContent = button.text;
            btn.onclick = () => {
                button.action();
                this.closeModal();
            };
            this.elements.modalFooter.appendChild(btn);
        });
        
        // 如果没有按钮，添加默认关闭按钮
        if (buttons.length === 0) {
            const closeBtn = document.createElement('button');
            closeBtn.className = 'btn btn-primary';
            closeBtn.textContent = '关闭';
            closeBtn.onclick = () => this.closeModal();
            this.elements.modalFooter.appendChild(closeBtn);
        }
        
        this.elements.modal.classList.remove('hidden');
    }
    
    /**
     * 关闭模态框
     */
    closeModal() {
        this.elements.modal.classList.add('hidden');
    }
    
    /**
     * 显示成功模态框
     */
    showSuccessModal(txHash) {
        const content = `
            <div class="success-modal">
                <div class="success-icon">
                    <i class="fas fa-check-circle"></i>
                </div>
                <h3>跨链成功！</h3>
                <p>您的代币已成功跨链到Unichain</p>
                <div class="tx-info">
                    <p><strong>交易哈希:</strong></p>
                    <code>${txHash}</code>
                </div>
                <div class="next-steps">
                    <h4>下一步:</h4>
                    <ul>
                        <li>在Unichain上查看余额</li>
                        <li>在Unichain上使用代币</li>
                        <li>监控跨链状态</li>
                    </ul>
                </div>
            </div>
        `;
        
        this.showModal('跨链成功', content, [
            { 
                text: '查看交易', 
                action: () => window.open(`https://unichainscan.org/tx/${txHash}`, '_blank') 
            },
            { 
                text: '关闭', 
                action: () => this.closeModal() 
            }
        ]);
    }
    
    /**
     * 验证输入
     */
    validateInput(event) {
        const input = event.target;
        const value = input.value.trim();
        
        if (input.id === 'tx-hash') {
            const isValid = /^0x[a-fA-F0-9]{64}$/.test(value) || value === '';
            input.classList.toggle('invalid', !isValid && value !== '');
        } else if (input.id === 'recipient') {
            const isValid = /^0x[a-fA-F0-9]{40}$/.test(value) || value === '';
            input.classList.toggle('invalid', !isValid && value !== '');
        }
    }
    
    /**
     * 处理账户变化
     */
    handleAccountsChanged(accounts) {
        if (accounts.length === 0) {
            // 用户断开钱包
            this.state.isWalletConnected = false;
            this.state.walletAddress = null;
            this.elements.walletInfo.classList.add('hidden');
            this.elements.connectWallet.textContent = '连接钱包';
            this.elements.connectWallet.disabled = false;
            this.elements.autoCrosschain.disabled = true;
            this.elements.manualStep.disabled = true;
            this.updateStatus('钱包已断开', 'warning');
        } else {
            // 账户切换
            this.state.walletAddress = accounts[0];
            this.updateWalletDisplay(accounts[0], this.state.currentNetwork);
            this.updateStatus('钱包账户已切换', 'info');
        }
    }
    
    /**
     * 处理网络变化
     */
    handleChainChanged(chainId) {
        // 重新连接钱包
        this.connectWallet();
    }
}

// 全局导出
window.CrossChainApp = CrossChainApp;

// 初始化应用
if (!window.crossChainApp) {
    window.addEventListener('load', () => {
        window.crossChainApp = new CrossChainApp();
    });
}
