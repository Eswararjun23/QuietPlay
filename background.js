// Static rules stay enabled across restarts. Reconcile them with the local
// preference on install/update, on startup and when the master switch changes.
const ruleset = 'youtube_ads';
const title = 'QuietPlay for YouTube';
let pending = Promise.resolve();

async function syncNetwork() {
  const { enabled } = await chrome.storage.local.get({ enabled: true });
  const dnr = chrome.declarativeNetRequest;
  const active = (await dnr.getEnabledRulesets()).includes(ruleset);
  if (active !== enabled) {
    await dnr.updateEnabledRulesets(enabled
      ? { enableRulesetIds: [ruleset] }
      : { disableRulesetIds: [ruleset] });
  }
  await chrome.action.setBadgeBackgroundColor({ color: '#435367' });
  await chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' });
  await chrome.action.setTitle({ title: enabled ? title : title + ' (off)' });
}

function scheduleSync() {
  // A slower request must not apply an old preference after a newer one.
  pending = pending.then(syncNetwork).catch(async error => {
    console.warn('QuietPlay could not sync network rules', error);
    await Promise.allSettled([
      chrome.action.setBadgeBackgroundColor({ color: '#9F3319' }),
      chrome.action.setBadgeText({ text: '!' }),
      chrome.action.setTitle({ title: title + ' — network rule error. Reload the extension.' })
    ]);
  });
}

chrome.runtime.onInstalled.addListener(scheduleSync);
chrome.runtime.onStartup.addListener(scheduleSync);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.enabled) scheduleSync();
});
