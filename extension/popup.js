/**
 * ScanAble Extension Popup Controller
 */

document.addEventListener('DOMContentLoaded', () => {
  const btnScan = document.getElementById('btn-run-audit');
  const resultsContainer = document.getElementById('results-container');
  const scoreDisplay = document.getElementById('score-display');
  const pageDomain = document.getElementById('page-domain');
  const cntCrit = document.getElementById('cnt-crit');
  const cntSer = document.getElementById('cnt-ser');
  const cntMod = document.getElementById('cnt-mod');
  const cntMin = document.getElementById('cnt-min');
  const toggleOverlays = document.getElementById('toggle-overlays');
  const violationsList = document.getElementById('violations-list');
  const linkFullApp = document.getElementById('link-full-app');

  let currentTabId = null;

  // Auto trigger audit on open
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      currentTabId = tabs[0].id;
      pageDomain.textContent = tabs[0].url;
      linkFullApp.href = `http://localhost:3000?url=${encodeURIComponent(tabs[0].url)}`;
      runAudit();
    }
  });

  btnScan.addEventListener('click', runAudit);

  function runAudit() {
    btnScan.textContent = 'Auditing DOM...';
    btnScan.disabled = true;

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]?.id) return;
      currentTabId = tabs[0].id;

      chrome.tabs.sendMessage(currentTabId, { action: 'RUN_AUDIT' }, (res) => {
        btnScan.textContent = '⚡ Re-audit Current Page';
        btnScan.disabled = false;

        if (chrome.runtime.lastError || !res) {
          // Inject script if not present
          chrome.scripting.executeScript(
            { target: { tabId: currentTabId }, files: ['content.js'] },
            () => {
              chrome.scripting.insertCSS(
                { target: { tabId: currentTabId }, files: ['overlay.css'] },
                () => {
                  chrome.tabs.sendMessage(currentTabId, { action: 'RUN_AUDIT' }, renderResults);
                }
              );
            }
          );
          return;
        }
        renderResults(res);
      });
    });
  }

  function renderResults(data) {
    if (!data) return;
    resultsContainer.style.display = 'block';

    scoreDisplay.textContent = data.score;
    if (data.score >= 90) scoreDisplay.style.color = '#10B981';
    else if (data.score >= 70) scoreDisplay.style.color = '#0066FF';
    else if (data.score >= 50) scoreDisplay.style.color = '#F59E0B';
    else scoreDisplay.style.color = '#EF4444';

    cntCrit.textContent = data.critical;
    cntSer.textContent = data.serious;
    cntMod.textContent = data.moderate;
    cntMin.textContent = data.minor;

    violationsList.innerHTML = '';
    if (data.violations.length === 0) {
      violationsList.innerHTML = '<div style="text-align: center; color: #10B981; padding: 12px; font-weight: 700;">✓ No automated WCAG violations detected!</div>';
      return;
    }

    data.violations.forEach((v) => {
      const item = document.createElement('div');
      item.className = 'v-item';
      item.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span class="v-title">${v.wcagCriterion}</span>
          <span style="font-size: 9px; font-family: monospace; font-weight: 700; text-transform: uppercase; color: #EF4444;">${v.impact}</span>
        </div>
        <div class="v-desc">${v.title}</div>
        <div style="font-family: monospace; font-size: 10px; color: #0066FF; margin-top: 4px;">Click to scroll to red box element →</div>
      `;

      item.addEventListener('click', () => {
        chrome.tabs.sendMessage(currentTabId, { action: 'HIGHLIGHT_ELEMENT', id: v.id });
      });

      violationsList.appendChild(item);
    });
  }

  toggleOverlays.addEventListener('change', () => {
    if (currentTabId) {
      chrome.tabs.sendMessage(currentTabId, {
        action: 'TOGGLE_HIGHLIGHTS',
        visible: toggleOverlays.checked,
      });
    }
  });
});
