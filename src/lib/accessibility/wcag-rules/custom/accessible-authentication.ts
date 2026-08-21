/**
 * Custom check for WCAG 2.2 SC 3.3.8 Accessible Authentication (Minimum) (Level AA)
 * Verifies that password fields and authentication forms do not block copy/paste or password managers.
 */
export const accessibleAuthScript = `
(() => {
  const issues = [];
  const passwordInputs = Array.from(document.querySelectorAll('input[type="password"]'));

  for (const pw of passwordInputs) {
    // Check if onpaste is disabled or if user-select is none
    const hasPasteBlocked = pw.getAttribute('onpaste') === 'return false' || pw.hasAttribute('data-disable-paste');
    const style = window.getComputedStyle(pw);
    const isUserSelectNone = style.userSelect === 'none' || (style as any).webkitUserSelect === 'none';

    if (hasPasteBlocked || isUserSelectNone) {
      let selector = pw.tagName.toLowerCase();
      if (pw.id) selector += '#' + pw.id;

      issues.push({
        ruleId: 'wcag22-accessible-auth',
        wcagCriterion: '3.3.8 Accessible Authentication (Minimum)',
        wcagLevel: 'AA',
        principle: 'Understandable',
        impact: 'serious',
        status: 'failed',
        description: 'Password input blocks clipboard paste or password manager autofill, requiring cognitive memorization.',
        help: 'Allow users to paste passwords and use third-party password managers without script interception.',
        helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html',
        html: pw.outerHTML.substring(0, 300),
        target: selector,
        failureSummary: 'Password field explicitly blocks paste event (onpaste="return false").',
        explanation: 'WCAG 2.2 SC 3.3.8 requires that authentication steps must not require cognitive function tests (such as memorizing complex passwords) without supporting paste mechanisms.',
        whyItMatters: 'Blocking paste prevents users with dyslexia, dyscalculia, or memory conditions from using password managers.',
        correctedCode: '<input type="password" id="' + (pw.id || 'password') + '" name="password" autocomplete="current-password">',
        verification: 'Attempt to paste a 30-character password from 1Password/Bitwarden and verify it pastes cleanly.',
      });
      if (issues.length >= 2) break;
    }
  }
  return issues;
})()
`;
