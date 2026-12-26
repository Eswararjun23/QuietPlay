'use strict';

const defaults = { enabled: true, skip: true, soften: true, hide: true };
const byId = id => document.getElementById(id);
const controls = Object.keys(defaults).map(byId);
const footer = document.querySelector('footer');
let ready = false;
let activity = null;

function showActivity() {
  const on = ready && byId('enabled').checked;
  footer.classList.toggle('live', Boolean(on && activity));
  let message = 'Open or refresh YouTube to see activity.';
  if (!ready) message = 'Settings unavailable';
  else if (!on) message = 'Filtering is paused.';
  else if (activity) message = activity.inAd ? 'Video ad detected' : 'Connected to YouTube';
  byId('status').textContent = message;
  byId('count').textContent = on && activity && Number.isSafeInteger(activity.skips)
    ? activity.skips + ' skipped on this page' : '';
}

function render() {
  const on = ready && byId('enabled').checked;
  byId('enabled').disabled = !ready;
  byId('features').disabled = !on;
  document.querySelector('.master').classList.toggle('on', on);
  byId('headline').textContent = ready ? (on ? 'Protection on' : 'Protection off') : 'Ad protection';
  byId('summary').textContent = !ready ? 'Could not read settings.'
    : on ? 'Filtering known ad requests' : 'Turn on to filter YouTube ads';
  showActivity();
}

function showError(message) {
  byId('error').textContent = message;
  byId('error').hidden = !message;
}

async function loadSettings() {
  try {
    const settings = await chrome.storage.local.get(defaults);
    for (const input of controls) input.checked = settings[input.id] !== false;
    ready = true;
  } catch {
    ready = false;
    showError('Reopen QuietPlay to retry.');
  }
  render();
}

for (const input of controls) {
  input.addEventListener('change', async () => {
    render();
    showError('');
    try {
      await chrome.storage.local.set({ [input.id]: input.checked });
    } catch {
      showError('Could not save this change. Please try again.');
      await loadSettings();
    }
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  for (const input of controls) {
    if (Object.hasOwn(changes, input.id)) input.checked = changes[input.id].newValue !== false;
  }
  render();
});

// Only poll while the popup is open. Missing content scripts are normal on other sites.
async function checkTab() {
  if (document.hidden) {
    setTimeout(checkTab, 1500);
    return;
  }
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const reply = await chrome.tabs.sendMessage(tab.id, { type: 'quietplay:status' });
    activity = typeof reply?.inAd === 'boolean' ? reply : null;
  } catch {
    activity = null;
  }
  showActivity();
  setTimeout(checkTab, 1500);
}

loadSettings().then(checkTab);
