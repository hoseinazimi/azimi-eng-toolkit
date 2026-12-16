// با کلیک روی آیکون اکستنشن، برنامه در یک تب بزرگ و جداگانه باز می‌شود.
// اگر از قبل باز باشد، روی همان تب فوکوس می‌کند تا تب‌های تکراری ایجاد نشود.
chrome.action.onClicked.addListener(async () => {
  const appUrl = chrome.runtime.getURL('index.html');
  const existingTabs = await chrome.tabs.query({ url: appUrl });

  if (existingTabs.length > 0 && existingTabs[0].id) {
    await chrome.tabs.update(existingTabs[0].id, { active: true });
    if (existingTabs[0].windowId) {
      await chrome.windows.update(existingTabs[0].windowId, { focused: true });
    }
  } else {
    await chrome.tabs.create({ url: appUrl });
  }
});
