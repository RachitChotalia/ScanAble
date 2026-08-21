import { NextResponse } from 'next/server';
import { StorageService } from '@/lib/db/storage';
import { hashPassword } from '@/lib/auth/passwords';

export async function POST() {
  try {
    // 1. Ensure demo user exists
    let demoUser = await StorageService.findUserByEmail('demo@scanable.app');
    if (!demoUser) {
      const passwordHash = await hashPassword('scanable2026!');
      demoUser = await StorageService.createUser({
        name: 'Alex Vance (Lead Auditor)',
        email: 'demo@scanable.app',
        passwordHash,
      });
    }

    // 2. Create Realistic Demo Scan (matches prompt specs)
    const scan1Id = 'd25c318b-af31-4e89-9a12-88ec12f712aa';
    const demoScan1 = {
      id: scan1Id,
      userId: demoUser.id,
      sourceUrl: 'https://india.gov.in',
      normalizedUrl: 'https://india.gov.in',
      status: 'COMPLETED' as const,
      crawlDepth: 10,
      wcagLevel: 'AA' as const,
      followSubdomains: false,
      score: 88,
      totalIssues: 3,
      pagesCompleted: 8,
      totalPages: 12,
      durationSeconds: 23.2,
      summary: {
        pagesScanned: 8,
        totalPagesDiscovered: 12,
        totalIssues: 3,
        critical: 0,
        serious: 0,
        moderate: 3,
        minor: 0,
        manualReview: 7,
        automatedPassedCount: 132,
        score: 88,
        durationSeconds: 23.2,
      },
      principles: {
        Perceivable: { name: 'Perceivable' as const, passed: 32, failed: 1, manualReview: 3, percentage: 94 },
        Operable: { name: 'Operable' as const, passed: 36, failed: 1, manualReview: 3, percentage: 86 },
        Understandable: { name: 'Understandable' as const, passed: 24, failed: 1, manualReview: 1, percentage: 97 },
        Robust: { name: 'Robust' as const, passed: 20, failed: 0, manualReview: 0, percentage: 95 },
      },
      pages: [
        {
          id: 'pg_1',
          url: 'https://india.gov.in',
          depth: 0,
          title: 'National Portal of India',
          statusCode: 200,
          loadTimeMs: 420,
          violationsCount: { critical: 0, serious: 0, moderate: 1, minor: 0, total: 1 },
          score: 92,
        },
        {
          id: 'pg_2',
          url: 'https://india.gov.in/about',
          depth: 1,
          title: 'About the Portal | National Portal of India',
          statusCode: 200,
          loadTimeMs: 310,
          violationsCount: { critical: 0, serious: 0, moderate: 1, minor: 0, total: 1 },
          score: 91,
        },
        {
          id: 'pg_3',
          url: 'https://india.gov.in/topics',
          depth: 1,
          title: 'Topics & Services | National Portal of India',
          statusCode: 200,
          loadTimeMs: 512,
          violationsCount: { critical: 0, serious: 0, moderate: 1, minor: 0, total: 1 },
          score: 89,
        },
      ],
      violations: [
        {
          id: 'v_demo_1',
          pageUrl: 'https://india.gov.in',
          ruleId: 'landmark-one-main',
          wcagCriterion: '1.3.1 Info and Relationships',
          wcagLevel: 'A' as const,
          principle: 'Perceivable' as const,
          impact: 'moderate' as const,
          status: 'failed' as const,
          description: 'Document does not have a unique main landmark region.',
          help: 'Wrap the primary page content in a <main> element or add role="main".',
          helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html',
          html: '<div id="container" class="wrapper page-wrap">\n  <div class="content-body">\n    <h2>National Schemes</h2>\n  </div>\n</div>',
          target: 'div#container.wrapper',
          failureSummary: 'No <main> or role="main" element found in top-level DOM hierarchy.',
          explanation: 'Landmarks enable screen reader users to quickly jump over global navigation headers directly to primary editorial content without tabbing through dozens of repetitive header links.',
          whyItMatters: 'Screen reader users take significantly longer to navigate content when standard semantic landmarks are missing.',
          correctedCode: '<main id="main-content" role="main">\n  <div class="content-body">\n    <h2>National Schemes</h2>\n  </div>\n</main>',
          verification: 'Inspect DOM tree with Chrome Accessibility Inspector and verify the "main" landmark is announced.',
        },
        {
          id: 'v_demo_2',
          pageUrl: 'https://india.gov.in/about',
          ruleId: 'wcag22-target-size',
          wcagCriterion: '2.5.8 Target Size (Minimum)',
          wcagLevel: 'AA' as const,
          principle: 'Operable' as const,
          impact: 'moderate' as const,
          status: 'failed' as const,
          description: 'Pagination icon buttons measure 18x18 CSS pixels, failing the 24x24px minimum touch target requirement.',
          help: 'Increase touch target bounding box to at least 24 by 24 CSS pixels or provide 24px spacing diameter.',
          helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html',
          html: '<button class="btn-page-arrow" onclick="nextPage()">\n  <svg width="14" height="14">...</svg>\n</button>',
          target: 'button.btn-page-arrow',
          failureSummary: 'Target size (18x18px) is smaller than the WCAG 2.2 24x24px threshold.',
          explanation: 'WCAG 2.2 Success Criterion 2.5.8 ensures people with physical tremors, motor impairments, or touchscreen users can activate buttons without accidental mis-clicks.',
          whyItMatters: 'Small click areas cause high error rates on mobile and for users with motor disabilities.',
          correctedCode: '.btn-page-arrow {\n  min-width: 24px;\n  min-height: 24px;\n  padding: 6px;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n}',
          verification: 'Measure the button boundingClientRect in DevTools and confirm computed dimensions >= 24x24px.',
        },
        {
          id: 'v_demo_3',
          pageUrl: 'https://india.gov.in/topics',
          ruleId: 'wcag22-redundant-entry',
          wcagCriterion: '3.3.7 Redundant Entry',
          wcagLevel: 'A' as const,
          principle: 'Understandable' as const,
          impact: 'moderate' as const,
          status: 'failed' as const,
          description: 'Subscription form asks for confirmation email without enabling autofill or pre-population.',
          help: 'Add autocomplete="email" to enable password managers and browser auto-fill.',
          helpUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html',
          html: '<input type="text" name="verify_email_addr" id="verify_email">',
          target: 'input#verify_email',
          failureSummary: 'Input requires redundant entry without autocomplete attribute.',
          explanation: 'WCAG 2.2 SC 3.3.7 requires that data entered previously in a multi-step workflow is either auto-filled or available for user selection.',
          whyItMatters: 'Redundant typing increases cognitive load and causes friction for users with memory or motor difficulties.',
          correctedCode: '<input type="email" id="verify_email" name="verify_email" autocomplete="email" aria-label="Confirm your email address">',
          verification: 'Test form in browser and confirm autofill suggestions appear immediately upon focus.',
        },
      ],
      manualReviewItems: [
        {
          criterion: '1.3.2 Meaningful Sequence',
          level: 'A' as const,
          principle: 'Perceivable' as const,
          title: 'Visual vs. Programmatic Reading Order',
          whyManual: 'Automated tools cannot evaluate if multi-column CSS grid layouts maintain meaningful narrative sequence when linearized.',
          verificationSteps: ['Disable CSS and read content top-to-bottom.', 'Verify logical reading order.'],
          affectedPagesCount: 8,
          w3cUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html',
        },
        {
          criterion: '2.4.3 Focus Order',
          level: 'A' as const,
          principle: 'Operable' as const,
          title: 'Sequential Keyboard Navigation Order',
          whyManual: 'Keyboard tab order through interactive search widgets and mega-menus must be tested manually.',
          verificationSteps: ['Tab through entire page and verify focus does not jump erratically.'],
          affectedPagesCount: 8,
          w3cUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html',
        },
      ],
      createdAt: new Date().toISOString(),
    };

    await StorageService.saveScanResult(scan1Id, demoScan1);

    return NextResponse.json({
      success: true,
      message: 'Demo scan seeded successfully.',
      scanId: scan1Id,
      demoUser: { email: demoUser.email },
    });
  } catch (err: any) {
    console.error('[Seed Error]:', err);
    return NextResponse.json({ error: 'Failed to seed demo scan' }, { status: 500 });
  }
}

export async function GET() {
  return POST();
}
