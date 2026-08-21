/**
 * ScanAble Content Script — In-Page WCAG 2.2 Analyzer & Visual Error Highlighter
 */

let activeViolations = [];
let highlightsVisible = true;

// Run audit when requested
function runPageAudit() {
  clearHighlights();
  const violations = [];

  // 1. Missing Image Alt Text (SC 1.1.1)
  document.querySelectorAll('img').forEach((img, idx) => {
    if (!img.hasAttribute('alt') && img.getAttribute('role') !== 'presentation') {
      violations.push({
        id: `ext_v_img_${idx}`,
        ruleId: 'image-alt',
        wcagCriterion: '1.1.1 Non-text Content',
        impact: 'serious',
        element: img,
        title: 'Image missing alt attribute',
        description: 'Screen reader users cannot perceive the purpose or content of this image.',
        fix: `<!-- Accessible fix -->\n<img src="${img.src || 'image.jpg'}" alt="Descriptive text of image">`,
      });
    }
  });

  // 2. Empty Links or Buttons (SC 4.1.2)
  document.querySelectorAll('a[href], button').forEach((el, idx) => {
    const text = el.textContent?.trim() || '';
    const ariaLabel = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || '';
    const hasImageWithAlt = el.querySelector('img[alt]:not([alt=""])') !== null;

    if (!text && !ariaLabel && !hasImageWithAlt && el.offsetWidth > 0) {
      const isLink = el.tagName === 'A';
      violations.push({
        id: `ext_v_name_${idx}`,
        ruleId: isLink ? 'link-name' : 'button-name',
        wcagCriterion: '4.1.2 Name, Role, Value',
        impact: 'serious',
        element: el,
        title: `${isLink ? 'Link' : 'Button'} has no accessible name`,
        description: 'Screen readers and voice control software cannot announce or trigger this control.',
        fix: isLink
          ? `<a href="${el.getAttribute('href') || '#'}" aria-label="Action description">...</a>`
          : `<button type="button" aria-label="Action description">...</button>`,
      });
    }
  });

  // 3. Target Size Minimum 24x24px (WCAG 2.2 SC 2.5.8)
  document.querySelectorAll('button, a[href], input:not([type="hidden"])').forEach((el, idx) => {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && (rect.width < 24 || rect.height < 24)) {
      if (el.tagName === 'A' && window.getComputedStyle(el).display === 'inline') return;
      violations.push({
        id: `ext_v_target_${idx}`,
        ruleId: 'wcag22-target-size',
        wcagCriterion: '2.5.8 Target Size (Minimum)',
        impact: 'moderate',
        element: el,
        title: `Target size (${Math.round(rect.width)}x${Math.round(rect.height)}px) is under 24x24px`,
        description: 'WCAG 2.2 requires pointer targets to be at least 24 by 24 CSS pixels.',
        fix: `/* Add min-width & min-height */\nmin-width: 24px;\nmin-height: 24px;\npadding: 6px;`,
      });
    }
  });

  // 4. Missing Form Input Labels (SC 1.3.1 / 3.3.2)
  document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), select, textarea').forEach((input, idx) => {
    const id = input.id;
    const hasLabel = id && document.querySelector(`label[for="${id}"]`) !== null;
    const hasAriaLabel = input.hasAttribute('aria-label') || input.hasAttribute('aria-labelledby');
    const isWrappedInLabel = input.closest('label') !== null;

    if (!hasLabel && !hasAriaLabel && !isWrappedInLabel) {
      violations.push({
        id: `ext_v_label_${idx}`,
        ruleId: 'label',
        wcagCriterion: '1.3.1 Info and Relationships',
        impact: 'critical',
        element: input,
        title: 'Form input missing associated label',
        description: 'Users cannot determine what data is required when focusing on this field.',
        fix: `<label for="${id || 'field-id'}">Field Name</label>\n<input id="${id || 'field-id'}" type="${input.type || 'text'}">`,
      });
    }
  });

  // 5. Focus Outline Removed (WCAG 2.2 SC 2.4.13)
  document.querySelectorAll('button, a[href], input').forEach((el, idx) => {
    const style = window.getComputedStyle(el);
    if (style.outlineStyle === 'none' || style.outlineWidth === '0px') {
      if (style.boxShadow === 'none' && style.borderWidth === '0px') {
        violations.push({
          id: `ext_v_focus_${idx}`,
          ruleId: 'wcag22-focus-appearance',
          wcagCriterion: '2.4.13 Focus Appearance',
          impact: 'minor',
          element: el,
          title: 'Focus indicator is removed (outline: none)',
          description: 'Keyboard navigators cannot see where active focus is positioned.',
          fix: `:focus-visible {\n  outline: 2px solid #0066FF;\n  outline-offset: 2px;\n}`,
        });
      }
    }
  });

  activeViolations = violations;
  applyHighlights();

  // Compute stats
  const critical = violations.filter(v => v.impact === 'critical').length;
  const serious = violations.filter(v => v.impact === 'serious').length;
  const moderate = violations.filter(v => v.impact === 'moderate').length;
  const minor = violations.filter(v => v.impact === 'minor').length;

  const penalty = critical * 4 + serious * 2 + moderate * 1 + minor * 0.4;
  const passBase = 45;
  const score = Math.max(20, Math.min(100, Math.round((passBase / (passBase + penalty)) * 100)));

  return {
    url: window.location.href,
    title: document.title,
    totalViolations: violations.length,
    score,
    critical,
    serious,
    moderate,
    minor,
    violations: violations.map(v => ({
      id: v.id,
      ruleId: v.ruleId,
      wcagCriterion: v.wcagCriterion,
      impact: v.impact,
      title: v.title,
      description: v.description,
      fix: v.fix,
      tagName: v.element.tagName.toLowerCase(),
      selector: v.element.id ? `#${v.element.id}` : v.element.className ? `.${v.element.className.split(' ')[0]}` : v.element.tagName.toLowerCase(),
    })),
  };
}

function applyHighlights() {
  document.querySelectorAll('.scanable-error-tag').forEach(t => t.remove());

  activeViolations.forEach((v) => {
    const el = v.element;
    if (!el) return;

    el.classList.add('scanable-highlight-error');

    // Create floating error badge
    const badge = document.createElement('div');
    badge.className = 'scanable-error-tag';
    badge.textContent = `WCAG ${v.wcagCriterion.split(' ')[0]} ${v.impact.toUpperCase()}`;
    el.appendChild(badge);

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      showInspectModal(v);
    });
  });
}

function clearHighlights() {
  document.querySelectorAll('.scanable-highlight-error').forEach(el => {
    el.classList.remove('scanable-highlight-error');
  });
  document.querySelectorAll('.scanable-error-tag').forEach(t => t.remove());
  const existingModal = document.getElementById('scanable-inspect-modal');
  if (existingModal) existingModal.remove();
}

function showInspectModal(v) {
  const existing = document.getElementById('scanable-inspect-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'scanable-inspect-modal';
  modal.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1E293B; padding-bottom: 8px; margin-bottom: 10px;">
      <div style="display: flex; align-items: center; gap: 6px;">
        <span style="background: #EF4444; color: #FFF; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; text-transform: uppercase;">${v.impact}</span>
        <strong style="color: #00C2FF; font-size: 13px;">${v.wcagCriterion}</strong>
      </div>
      <button id="scanable-modal-close" style="background: none; border: none; color: #94A3B8; font-size: 16px; cursor: pointer;">✕</button>
    </div>
    <div style="font-weight: 600; color: #F8FAFC; margin-bottom: 4px;">${v.title}</div>
    <div style="color: #94A3B8; font-size: 12px; margin-bottom: 10px;">${v.description}</div>
    <div style="font-size: 11px; font-weight: 700; color: #10B981; margin-bottom: 4px;">Suggested Remediation:</div>
    <pre style="background: #020617; border: 1px solid #1E293B; border-radius: 8px; padding: 8px; font-family: monospace; font-size: 11px; color: #38BDF8; overflow-x: auto; white-space: pre-wrap;"><code>${v.fix}</code></pre>
  `;

  document.body.appendChild(modal);
  document.getElementById('scanable-modal-close').addEventListener('click', () => modal.remove());
}

// Chrome message listener
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'RUN_AUDIT') {
    const result = runPageAudit();
    sendResponse(result);
  } else if (request.action === 'TOGGLE_HIGHLIGHTS') {
    highlightsVisible = request.visible;
    if (highlightsVisible) applyHighlights();
    else clearHighlights();
    sendResponse({ success: true });
  } else if (request.action === 'HIGHLIGHT_ELEMENT') {
    const target = activeViolations.find(v => v.id === request.id);
    if (target && target.element) {
      target.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showInspectModal(target);
    }
  }
  return true;
});
