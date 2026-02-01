/**
 * Web Worker后台任务处理器
 * 处理繁重的计算任务，避免阻塞主线程
 */

// 监听消息
self.onmessage = async function(event) {
    const { id, type, data } = event.data;
    
    try {
        let result;
        
        switch (type) {
            case 'VERIFY_SIGNATURE':
                result = await verifyCliqueSignature(data.headerRlp);
                break;
                
            case 'GENERATE_MERKLE_PROOF':
                result = await generateMerkleProof(data.transactions, data.targetTxHash);
                break;
                
            case 'ENCODE_HEADERS':
                result = await encodeHeadersToRlp(data.headers);
                break;
                
            case 'VALIDATE_CHAIN':
                result = await validateHeaderChain(data.headerChain);
                break;
                
            case 'COMPRESS_DATA':
                result = await compressProofData(data.proof);
                break;
                
            case 'DECOMPRESS_DATA':
                result = await decompressProofData(data.compressedData);
                break;
                
            default:
                throw new Error(`未知的任务类型: ${type}`);
        }
        
        // 发送成功响应
        self.postMessage({
            id,
            type: 'SUCCESS',
            result
        });
        
    } catch (error) {
        // 发送错误响应
        self.postMessage({
            id,
            type: 'ERROR',
            error: error.message
        });
    }
};

/**
 * 验证Clique PoA签名
 */
async function verifyCliqueSignature(headerRlp) {
    // 这里需要实现实际的Clique签名验证
    // 使用WebAssembly进行高效验证
    
    // 模拟实现 - 总是返回true
    return {
        isValid: true,
        signer: '0x0000000000000000000000000000000000000000',
        timestamp: Date.now()
    };
}

/**
 * 生成默克尔证明
 */
async function generateMerkleProof(transactions, targetTxHash) {
    // 构建默克尔树
    const leaves = transactions.map(tx => keccak256(tx));
    const tree = buildMerkleTree(leaves);
    
    // 找到目标交易的索引
    const targetTxHashBytes = hexToBytes(targetTxHash);
    const targetIndex = transactions.findIndex(tx => 
        keccak256(tx) === targetTxHash
    );
    
    if (targetIndex === -1) {
        throw new Error('目标交易不在列表中');
    }
    
    // 生成证明
    const proof = generateProof(tree, targetIndex);
    
    return {
        root: tree.root,
        proof: proof,
        index: targetIndex,
        leaf: targetTxHash
    };
}

/**
 * 编码区块头为RLP
 */
async function encodeHeadersToRlp(headers) {
    const encodedHeaders = [];
    
    for (const header of headers) {
        // 这里需要实现RLP编码逻辑
        // 模拟实现
        const encoded = '0x' + '00'.repeat(100);
        encodedHeaders.push(encoded);
    }
    
    return encodedHeaders;
}

/**
 * 验证区块头链连续性
 */
async function validateHeaderChain(headerChain) {
    if (headerChain.length === 0) {
        return { isValid: false, error: '空的区块头链' };
    }
    
    let prevHash = null;
    
    for (let i = 0; i < headerChain.length; i++) {
        const header = decodeHeaderRlp(headerChain[i]);
        
        // 验证父哈希连续
        if (prevHash !== null && header.parentHash !== prevHash) {
            return {
                isValid: false,
                error: `区块头 ${i} 的父哈希不连续`,
                blockNumber: header.number,
                expectedParent: prevHash,
                actualParent: header.parentHash
            };
        }
        
        // 验证区块号连续
        if (i > 0) {
            const prevHeader = decodeHeaderRlp(headerChain[i - 1]);
            if (header.number !== prevHeader.number + 1) {
                return {
                    isValid: false,
                    error: `区块号不连续: ${prevHeader.number} -> ${header.number}`,
                    prevBlock: prevHeader.number,
                    currentBlock: header.number
                };
            }
        }
        
        prevHash = header.hash;
    }
    
    return {
        isValid: true,
        chainLength: headerChain.length,
        firstBlock: decodeHeaderRlp(headerChain[0]).number,
        lastBlock: decodeHeaderRlp(headerChain[headerChain.length - 1]).number
    };
}

/**
 * 压缩证明数据
 */
async function compressProofData(proof) {
    // 使用pako进行gzip压缩
    const jsonString = JSON.stringify(proof);
    const compressed = pako.deflate(jsonString, { level: 9 });
    
    return {
        originalSize: jsonString.length,
        compressedSize: compressed.length,
        compressionRatio: (compressed.length / jsonString.length).toFixed(2),
        data: Array.from(compressed)
    };
}

/**
 * 解压缩证明数据
 */
async function decompressProofData(compressedData) {
    const uint8Array = new Uint8Array(compressedData);
    const decompressed = pako.inflate(uint8Array, { to: 'string' });
    
    return JSON.parse(decompressed);
}

/**
 * 构建默克尔树
 */
function buildMerkleTree(leaves) {
    if (leaves.length === 0) {
        return { root: '0x' + '00'.repeat(32), levels: [] };
    }
    
    const levels = [leaves];
    
    while (levels[0].length > 1) {
        const currentLevel = levels[0];
        const nextLevel = [];
        
        for (let i = 0; i < currentLevel.length; i += 2) {
            const left = currentLevel[i];
            const right = currentLevel[i + 1] || left;
            const hash = keccak256(left + right);
            nextLevel.push(hash);
        }
        
        levels.unshift(nextLevel);
    }
    
    return {
        root: levels[0][0],
        levels: levels
    };
}

/**
 * 生成默克尔证明
 */
function generateProof(tree, index) {
    const proof = [];
    let currentIndex = index;
    
    for (let i = tree.levels.length - 1; i > 0; i--) {
        const level = tree.levels[i];
        
        if (currentIndex % 2 === 0) {
            // 当前是左节点，需要右兄弟
            if (currentIndex + 1 < level.length) {
                proof.push(level[currentIndex + 1]);
            }
        } else {
            // 当前是右节点，需要左兄弟
            proof.push(level[currentIndex - 1]);
        }
        
        currentIndex = Math.floor(currentIndex / 2);
    }
    
    return proof;
}

/**
 * 解码区块头RLP
 */
function decodeHeaderRlp(rlpData) {
    // 这里需要实现RLP解码逻辑
    // 模拟实现
    return {
        number: 0,
        hash: '0x' + '00'.repeat(32),
        parentHash: '0x' + '00'.repeat(32),
        timestamp: 0,
        extraData: '0x'
    };
}

/**
 * 计算Keccak256哈希
 */
function keccak256(data) {
    // 这里需要实现Keccak256哈希
    // 模拟实现
    return '0x' + '00'.repeat(32);
}

/**
 * 十六进制字符串转字节数组
 */
function hexToBytes(hex) {
    if (hex.startsWith('0x')) {
        hex = hex.slice(2);
    }
    
    const bytes = new Uint8Array(hex.length / 2);
    
    for (let i = 0; i < hex.length; i += 2) {
        bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
    }
    
    return bytes;
}

// 导入pako库
importScripts('https://cdn.jsdelivr.net/npm/pako@2.0.4/dist/pako.min.js');
