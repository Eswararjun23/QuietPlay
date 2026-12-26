(() => {
  'use strict';

  const defaults = { enabled: true, skip: true, soften: true, hide: true };
  const playerSelector = '#movie_player, #shorts-player, .html5-video-player';
  const adSelector = '.ad-showing, .ad-interrupting';
  const skipSelector = [
    '.ytp-skip-ad-button',
    '.ytp-ad-skip-button',
    '.ytp-ad-skip-button-modern',
    '.videoAdUiSkipButton'
  ].join(', ');
  const excluded = 'a, [href], [hidden], [inert], [disabled], [aria-disabled="true"], [aria-hidden="true"]';
  const breaks = new Map();
  let options;
  let timer;
  let skips = 0;
  let suspended = false;

  function canSkip(button, player) {
    if (!button.matches('button, [role="button"]') || button.closest(playerSelector) !== player ||
        button.closest(excluded) || button.disabled || button.form || !button.getClientRects().length) {
      return false;
    }
    if (button.checkVisibility && !button.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) {
      return false;
    }
    const style = getComputedStyle(button);
    return style.visibility === 'visible' && style.pointerEvents !== 'none' && style.opacity !== '0';
  }

  function trySkip(player, state) {
    const now = performance.now();
    if (now - state.lastClick < 900) return;
    for (const button of player.querySelectorAll(skipSelector)) {
      if (!canSkip(button, player)) continue;
      // A site can ignore synthetic clicks. Never hammer the same control.
      const attempts = state.attempts.get(button) || 0;
      if (attempts >= 2) continue;
      state.attempts.set(button, attempts + 1);
      state.lastClick = now;
      button.click();
      return;
    }
  }

  function adVideo(player) {
    const videos = Array.from(player.querySelectorAll('video')).filter(video =>
      video.closest(playerSelector) === player && !video.hidden && !video.ended);
    if (videos.length <= 1) return videos[0];
    // Do not change a paused main video behind a separate, playing ad.
    const playing = videos.filter(video => !video.paused && video.getClientRects().length);
    return playing.length === 1 ? playing[0] : undefined;
  }

  function soften(video) {
    const changes = new Map();
    function change(key, value) {
      const original = video[key];
      if (original === value) return;
      try {
        video[key] = value;
        if (video[key] === value) changes.set(key, { original, value });
      } catch {
        // Some playback modes reject a rate change. Leave them alone.
      }
    }
    change('muted', true);
    if (video.playbackRate > 0 && video.playbackRate < 4) change('playbackRate', 4);

    // Once the user or player changes a setting, give up ownership of it.
    // Never reapply a setting repeatedly during the same ad break.
    function checkEdits() {
      for (const [key, { value }] of changes) {
        if (video[key] !== value) changes.delete(key);
      }
    }
    video.addEventListener('volumechange', checkEdits);
    video.addEventListener('ratechange', checkEdits);
    return {
      video,
      changes,
      restore() {
        video.removeEventListener('volumechange', checkEdits);
        video.removeEventListener('ratechange', checkEdits);
        checkEdits();
        for (const [key, { original }] of changes) {
          try { video[key] = original; } catch { /* Media may have been detached. */ }
        }
      }
    };
  }

  function finish(player, state) {
    state.media?.restore();
    breaks.delete(player);
    // Count only a prompt transition out of the ad on the same player.
    if (player.isConnected && !player.matches(adSelector) && performance.now() - state.lastClick <= 1500) {
      skips++;
    }
  }

  function refresh() {
    clearTimeout(timer);
    const enabled = options?.enabled && !suspended && !!chrome.runtime?.id;
    document.documentElement?.toggleAttribute('data-quietplay-hide', !!(enabled && options.hide));
    for (const [player, state] of breaks) {
      if (!enabled || !player.isConnected || !player.matches(playerSelector) || !player.matches(adSelector)) {
        finish(player, state);
      }
    }
    if (!enabled) return;

    for (const player of document.querySelectorAll(adSelector)) {
      if (!player.matches(playerSelector)) continue;
      let state = breaks.get(player);
      if (!state) {
        state = { attempts: new WeakMap(), lastClick: -Infinity };
        breaks.set(player, state);
      }
      if (options.skip) trySkip(player, state);
      if (!player.isConnected || !player.matches(adSelector)) {
        finish(player, state);
        continue;
      }
      const video = options.soften ? adVideo(player) : undefined;
      if (state.media?.video !== video) {
        state.media?.restore();
        state.media = video ? soften(video) : undefined;
      }
    }
    // Backstop for missed SPA transitions and buttons becoming visible via CSS.
    timer = setTimeout(refresh, breaks.size ? 250 : 2500);
  }

  // Only player class transitions need immediate work. Ignore ordinary YouTube
  // DOM churn (recommendations, comments, progress bar and captions).
  const observer = new MutationObserver(records => {
    for (const { target } of records) {
      if (breaks.has(target) || (target.matches(adSelector) && target.matches(playerSelector))) {
        refresh();
        break;
      }
    }
  });
  function apply() {
    observer.disconnect();
    if (options?.enabled && !suspended) {
      observer.observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
    }
    refresh();
  }

  document.addEventListener('DOMContentLoaded', refresh, { once: true });
  document.addEventListener('yt-navigate-finish', refresh);
  document.addEventListener('playing', refresh, true);
  window.addEventListener('pagehide', () => { suspended = true; apply(); });
  window.addEventListener('pageshow', () => { suspended = false; apply(); });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'quietplay:status') {
      const softening = Array.from(breaks.values()).some(state => state.media?.changes.size);
      sendResponse({ inAd: breaks.size > 0, skips, softening });
    }
  });

  // Preserve any updates that arrive while the initial storage read is pending.
  const pending = {};
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const key of Object.keys(defaults)) {
      if (Object.hasOwn(changes, key)) {
        (options || pending)[key] = changes[key].newValue ?? defaults[key];
      }
    }
    if (options) apply();
  });
  chrome.storage.local.get(defaults, saved => {
    options = { ...defaults, ...saved, ...pending };
    if (chrome.runtime.lastError) options.enabled = false;
    apply();
  });
})();
