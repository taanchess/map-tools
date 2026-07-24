// background.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'captureTab') {
    chrome.tabs.captureVisibleTab(
      sender.tab.windowId,
      { format: 'png', quality: 100 },
      (dataUrl) => {
        if (chrome.runtime.lastError) {
          sendResponse({ success: false });
          return;
        }
        chrome.downloads.download({
          url: dataUrl,
          filename: message.filename || 'map_screenshot.png',
          saveAs: false,
        }, (downloadId) => sendResponse({ success: true, downloadId }));
      }
    );
    return true;
  }

  // Переключение панели — из popup через background к content script
  if (message.action === 'togglePanelFromPopup') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]) { sendResponse({ error: 'no_tab' }); return; }
      chrome.tabs.sendMessage(tabs[0].id, { action: 'togglePanel' }, (response) => {
        if (chrome.runtime.lastError) {
          sendResponse({ error: chrome.runtime.lastError.message });
        } else {
          sendResponse(response);
        }
      });
    });
    return true;
  }
});

chrome.runtime.onInstalled.addListener(() => {
  console.log('Map Tools установлен');
});
