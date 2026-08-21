import { Page } from 'puppeteer';
import axeSource from 'axe-core';
import { ViolationItem, WCAGLevel, IssueImpact } from '@/types/audit';
import { getRuleMapping } from './wcag-rules/mapping';
import { targetSizeScript } from './wcag-rules/custom/target-size';
import { focusObscuredScript } from './wcag-rules/custom/focus-obscured';
import { focusAppearanceScript } from './wcag-rules/custom/focus-appearance';
import { draggingMovementsScript } from './wcag-rules/custom/dragging-movements';
import { consistentHelpScript } from './wcag-rules/custom/consistent-help';
import { redundantEntryScript } from './wcag-rules/custom/redundant-entry';
import { accessibleAuthScript } from './wcag-rules/custom/accessible-authentication';
import { generateAIRemediation } from '@/lib/ai/remediation';

export interface PageAuditResult {
  url: string;
  violations: ViolationItem[];
  passedCount: number;
  inapplicableCount: number;
  incompleteCount: number;
}

/**
 * Executes axe-core and custom WCAG 2.2 checkers inside the rendered Puppeteer page.
 */
export async function analyzePageAccessibility(
  page: Page,
  url: string,
  wcagLevel: WCAGLevel = 'AA',
  aiEnabled = true
): Promise<PageAuditResult> {
  const violations: ViolationItem[] = [];
  let passedCount = 0;
  let inapplicableCount = 0;
  let incompleteCount = 0;

  try {
    // 1. Inject axe-core bundle
    await page.evaluate(axeSource.source);

    // 2. Configure WCAG standard tags
    const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
    if (wcagLevel === 'AAA') {
      tags.push('wcag2aaa', 'wcag21aaa', 'wcag22aaa');
    }

    // 3. Execute axe.run in browser context
    const axeResults: any = await page.evaluate((runTags) => {
      return (window as any).axe.run(document, {
        runOnly: {
          type: 'tag',
          values: runTags,
        },
      });
    }, tags);

    passedCount = axeResults.passes ? axeResults.passes.length : 0;
    inapplicableCount = axeResults.inapplicable ? axeResults.inapplicable.length : 0;
    incompleteCount = axeResults.incomplete ? axeResults.incomplete.length : 0;

    // 4. Process axe violations
    if (axeResults.violations && Array.isArray(axeResults.violations)) {
      for (const rule of axeResults.violations) {
        const mapping = getRuleMapping(rule.id);

        for (const node of (rule.nodes || []).slice(0, 5)) {
          const impact = (node.impact || rule.impact || 'moderate') as IssueImpact;
          const selector = Array.isArray(node.target) ? node.target.join(' > ') : String(node.target || 'body');
          const html = node.html ? String(node.html).substring(0, 400) : '';

          const violationId = 'v_' + Math.random().toString(36).substring(2, 11);

          // Extract bounding box for visual red box highlight
          let boundingBox: { x: number; y: number; width: number; height: number } | undefined;
          try {
            const rawBox: any = await page.evaluate((targetSelector) => {
              try {
                const el = document.querySelector(targetSelector);
                if (!el) return null;
                const r = el.getBoundingClientRect();
                return {
                  x: Math.max(0, Math.round(r.left + window.scrollX)),
                  y: Math.max(0, Math.round(r.top + window.scrollY)),
                  width: Math.max(20, Math.round(r.width)),
                  height: Math.max(20, Math.round(r.height)),
                };
              } catch {
                return null;
              }
            }, selector);
            if (rawBox && rawBox.width > 0 && rawBox.height > 0) {
              boundingBox = rawBox;
            }
          } catch {
            // ignore
          }

          // Generate AI/contextual remediation
          let remediation = {
            explanation: mapping.description,
            whyItMatters: mapping.defaultWhyItMatters,
            recommendedFix: rule.help || 'Resolve element HTML and ARIA attributes.',
            correctedCode: html,
            verificationSteps: ['Inspect element in browser accessibility tree.'],
          };

          if (aiEnabled) {
            try {
              remediation = await generateAIRemediation({
                url,
                pageUrl: url,
                ruleId: rule.id,
                wcagCriterion: mapping.criterionName,
                wcagLevel: mapping.level,
                impact,
                description: rule.description || mapping.description,
                html,
                target: selector,
                failureSummary: node.failureSummary || '',
              });
            } catch (aiErr) {
              console.warn('[AI Remediation error, skipping]:', aiErr);
            }
          }

          violations.push({
            id: violationId,
            pageUrl: url,
            ruleId: rule.id,
            wcagCriterion: mapping.criterionName,
            wcagLevel: mapping.level,
            principle: mapping.principle,
            impact,
            status: 'failed',
            description: rule.description || mapping.description,
            help: rule.help || mapping.title,
            helpUrl: rule.helpUrl || mapping.w3cUrl,
            html,
            target: selector,
            failureSummary: node.failureSummary || '',
            explanation: remediation.explanation,
            whyItMatters: remediation.whyItMatters,
            correctedCode: remediation.correctedCode,
            verification: remediation.verificationSteps.join(' | '),
            boundingBox,
          });
        }
      }
    }

    // 5. Execute Custom WCAG 2.2 Checkers
    const customScripts = [
      targetSizeScript,
      focusObscuredScript,
      focusAppearanceScript,
      draggingMovementsScript,
      consistentHelpScript,
      redundantEntryScript,
      accessibleAuthScript,
    ];

    for (const script of customScripts) {
      try {
        const customIssues: any = await page.evaluate(script);
        if (Array.isArray(customIssues)) {
          for (const ci of customIssues) {
            const vId = 'cv_' + Math.random().toString(36).substring(2, 11);
            violations.push({
              id: vId,
              pageUrl: url,
              ruleId: ci.ruleId,
              wcagCriterion: ci.wcagCriterion,
              wcagLevel: ci.wcagLevel,
              principle: ci.principle,
              impact: ci.impact,
              status: ci.status || 'failed',
              description: ci.description,
              help: ci.help,
              helpUrl: ci.helpUrl,
              html: ci.html,
              target: ci.target,
              failureSummary: ci.failureSummary,
              explanation: ci.explanation,
              whyItMatters: ci.whyItMatters,
              correctedCode: ci.correctedCode,
              verification: ci.verification,
            });
          }
        }
      } catch (custErr) {
        console.warn('[Custom WCAG Check execution warning]:', custErr);
      }
    }
  } catch (err) {
    console.error(`[Accessibility Analysis Error on ${url}]:`, err);
  }

  return {
    url,
    violations,
    passedCount,
    inapplicableCount,
    incompleteCount,
  };
}
