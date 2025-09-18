/**
* Determines the blockchain network based on the website's hostname.
* @returns {string} 'mainnet' or 'sepolia'
*/
function getNetwork() {
  const hostname = window.location.hostname;
  if (hostname === 'etherscan.io') {
    return 'mainnet';
  }
  return 'sepolia';
}

function scrapeContracts() {
  const network = getNetwork();
  console.log(`Content script running on network: ${network}`);

  const table = document.querySelector('.table-responsive table');
  if (!table) {
    console.error('Could not find the contracts table.');
    return;
  }

  const addressSet = new Set();
  const infoMap = {};
  const rows = table.querySelectorAll('tbody > tr');
  const addressRegex = /(0x[a-fA-F0-9]{40})/;

  rows.forEach(row => {
    const firstColumn = row.querySelector('td:first-child');
    if (firstColumn) {
      const link = firstColumn.querySelector('a');
      if (link && link.href) {
        const match = link.href.match(addressRegex);
        if (match && match[1]) {
          addressSet.add(match[1]);
          const name = row.querySelector('td:nth-child(2)')?.innerText;
          const deployedAt = row.querySelector('td:nth-child(8)')?.innerText;
          infoMap[match[1]] = {
            name,
            deployedAt,
            address: match[1],
          }
        }
      }
    }
  });

  if (addressSet.size > 0) {
    // 将地址Set转换为 { address, network } 格式的对象数组
    const contracts = Array.from(addressSet);

    console.log(`Scraped ${contracts.length} unique contracts. Sending to background script.`);
    chrome.runtime.sendMessage({
      action: 'foundContracts',
      contracts: contracts.map(item =>infoMap[item]),
      network,
    });
  } else {
    console.log('No contracts found on the page.');
  }
}

// 延迟执行以确保动态加载的表格已渲染
const runScraper = () => {
  setTimeout(scrapeContracts, 2000);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', runScraper);
} else {
  runScraper();
}