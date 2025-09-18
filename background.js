// API端点，用于接收合约对象数组
const API_ENDPOINT = 'http://47.254.86.104:3000/api/etherscan/verifyContract';
const ETHERSCAN_URLS = [
  'https://etherscan.io/contractsVerified',
  'https://sepolia.etherscan.io/contractsVerified'
];

// 定时器和标签页管理逻辑 (这部分保持不变)
chrome.runtime.onInstalled.addListener(() => {
  console.log('Etherscan Scraper extension installed/updated.');
  chrome.alarms.create('refreshEtherscan', { delayInMinutes: 1, periodInMinutes: 5 });
});

chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === 'refreshEtherscan') {
    console.log('Alarm triggered: refreshing Etherscan pages.');
    handleTabOperations();
  }
});

function handleTabOperations() {
  ETHERSCAN_URLS.forEach(url => {
    chrome.tabs.query({ url: url }, tabs => {
      if (tabs.length > 0) {
        chrome.tabs.reload(tabs[0].id);
      } else {
        chrome.tabs.create({ url: url, active: false });
      }
    });
  });
}

// 监听内容脚本发来的新消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'foundContracts') {
    console.log(`Received ${message.contracts.length} contracts from ${sender.tab.url}:`, message.contracts);
    processContracts(message.contracts, message.network);
    sendResponse({ status: "Contracts received" });
  }
  return true;
});

/**
 * 处理并批量发送新的合约信息
 * @param {Array<{address: string, network: string}>} contracts
 */
async function processContracts(contracts, network) {
  const locKey = 'sentContractKeys'+network;
  const result = await chrome.storage.local.get([locKey]);
  const sentContractKeys = new Set(result[locKey] || []);

  // 过滤掉已经发送过的合约
  // 唯一键的格式为 "address:network"
  const newContracts = contracts.filter(
    contract => !sentContractKeys.has(contract.address)
  );

  if (newContracts.length === 0) {
    console.log('No new contracts to send.');
    return;
  }

  console.log(`Found ${newContracts.length} new contracts. Sending as a batch.`);

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contracts: newContracts, network }), // 直接发送新合约对象数组
    });

    if (response.ok) {
      console.log(`Successfully sent batch of ${newContracts.length} contracts.`);
      // 发送成功后，将新合约的唯一键添加到Set中
      newContracts.forEach(contract => {
        sentContractKeys.add(contract.address);
      });
      // 更新本地存储
      await chrome.storage.local.set({ [locKey]: Array.from(sentContractKeys) });
      console.log('Updated sent contracts in local storage.');
    } else {
      console.error(`Failed to send contract batch. Status: ${response.status}`);
    }
  } catch (error) {
    console.error('Error sending contract batch:', error);
  }
}