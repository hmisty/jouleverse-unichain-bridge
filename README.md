# Jouleverse ↔ Unichain 跨链桥

完全在浏览器中运行的去中心化跨链桥，无需信任第三方服务。

## 功能特性

- 🚀 **一键跨链**：简单直观的用户界面
- 🔒 **完全去中心化**：用户自己验证所有数据
- 💰 **超低成本**：Unichain Gas费极低
- 🛡️ **安全可靠**：本地验证，无中间人风险
- 📱 **响应式设计**：支持桌面和移动设备
- 🗃️ **本地存储**：使用IndexedDB缓存区块头

## 技术架构

### 前端技术栈
- **HTML/CSS/JavaScript**：基础前端技术
- **ethers.js**：区块链交互
- **IndexedDB**：本地数据存储
- **Web Workers**：后台计算
- **WebAssembly**：高性能签名验证

### 区块链交互
- **Jouleverse**：源链（Clique PoA）
- **Unichain**：目标链（L2，极低Gas）
- **智能合约**：去中心化验证桥

## 快速开始

### 1. 克隆项目
```bash
git clone https://github.com/your-repo/jouleverse-unichain-bridge.git
cd jouleverse-unichain-bridgeeverse-unichain-bridge
