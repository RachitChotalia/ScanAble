/**
 * Custom check for WCAG 2.2 SC 2.5.7 Dragging Movements (Level AA)
 * Detects drag-and-drop elements and draggable attributes lacking single-pointer click alternatives.
 */
export const draggingMovementsScript = `
(() => {
  const issues = [];
  const draggableElements = Array.from(document.querySelectorAll('[draggable="true"], [data-draggable], .draggable, .sortable-item'));

  for (const el of draggableElements) {
    // Check if element contains single-pointer buttons (e.g. Move Up / Move Down buttons)
    const hasSinglePointerAlternatives = el.querySelector('button, [role="button"]') !== null;

    if (!hasSinglePointerAlternatives) {
      let selector = el.tagName.toLowerCase();
      if (el.id) selector += '#' + el.id;

      issues.push({
        ruleId: 'wcag22-dragging-movements',
        wcagCriterion: '2.5.7 Dragging Movements',
        wcagLevel: 'AA',
        principle: 'Operable',
        impact: 'moderate',
        status: 'failed',
        description: 'Draggable component lacks a single-pointer tap/click alternative (such as Up/Down or Move buttons).',
        help: 'Provide single-pointer click/tap buttons or menus for all drag operations.',
        helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html',
        html: el.outerHTML.substring(0, 300),
        target: selector,
        failureSummary: 'Element relies on dragging movements without single-pointer equivalent.',
        explanation: 'WCAG 2.2 SC 2.5.7 mandates that functionality operated by dragging must also be achievable with single pointer clicks or taps.',
        whyItMatters: 'Users with tremors, motor impairments, or head pointers cannot maintain continuous pointer pressure required for drag-and-drop.',
        correctedCode: '<!-- Add accessible action buttons alongside draggable container -->\\n<div class="item-actions">\\n  <button aria-label="Move item up" onclick="moveItemUp(id)">▲</button>\\n  <button aria-label="Move item down" onclick="moveItemDown(id)">▼</button>\\n</div>',
        verification: 'Ensure every item can be reordered or moved using keyboard click or simple tap buttons.',
      });
      if (issues.length >= 2) break;
    }
  }
  return issues;
})()
`;
