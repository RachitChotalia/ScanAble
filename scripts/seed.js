/**
 * Seed Script for ScanAble Demo Data
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding ScanAble Database...');

  // Create demo auditor
  const passwordHash = await bcrypt.hash('scanable2026!', 10);
  const user = await prisma.user.upsert({
    where: { email: 'demo@scanable.app' },
    update: {},
    create: {
      name: 'Alex Vance (Lead Auditor)',
      email: 'demo@scanable.app',
      passwordHash,
    },
  });

  console.log('Created User:', user.email);

  // Create Demo Scan
  const scan = await prisma.scan.create({
    data: {
      id: 'd25c318b-af31-4e89-9a12-88ec12f712aa',
      userId: user.id,
      sourceUrl: 'https://india.gov.in',
      normalizedUrl: 'https://india.gov.in',
      status: 'COMPLETED',
      crawlDepth: 10,
      wcagLevel: 'AA',
      followSubdomains: false,
      totalPages: 8,
      pagesCompleted: 8,
      totalIssues: 3,
      criticalCount: 0,
      seriousCount: 0,
      moderateCount: 3,
      minorCount: 0,
      manualReviewCount: 7,
      score: 88,
      durationSeconds: 23.2,
      startedAt: new Date(Date.now() - 3600000),
      completedAt: new Date(),
    },
  });

  console.log('Created Scan:', scan.id);

  // Create Pages
  const page1 = await prisma.scanPage.create({
    data: {
      scanId: scan.id,
      url: 'https://india.gov.in',
      depth: 0,
      title: 'National Portal of India',
      statusCode: 200,
      loadTimeMs: 420,
    },
  });

  const page2 = await prisma.scanPage.create({
    data: {
      scanId: scan.id,
      url: 'https://india.gov.in/about',
      depth: 1,
      title: 'About the Portal | National Portal of India',
      statusCode: 200,
      loadTimeMs: 310,
    },
  });

  // Create Violations
  await prisma.violation.createMany({
    data: [
      {
        scanPageId: page1.id,
        ruleId: 'landmark-one-main',
        wcagCriterion: '1.3.1 Info and Relationships',
        wcagLevel: 'A',
        principle: 'Perceivable',
        impact: 'moderate',
        status: 'failed',
        description: 'Document does not have a unique main landmark region.',
        help: 'Wrap primary page content inside <main> element.',
        html: '<div id="container" class="wrapper"><div class="content-body"><h2>National Schemes</h2></div></div>',
        target: 'div#container.wrapper',
        failureSummary: 'No <main> or role="main" element found.',
        explanation: 'Landmarks enable screen reader users to jump over repetitive headers directly to primary content.',
        whyItMatters: 'Screen reader users take significantly longer to navigate when landmarks are missing.',
        correctedCode: '<main id="main-content" role="main">\n  <div class="content-body">\n    <h2>National Schemes</h2>\n  </div>\n</main>',
        verification: 'Inspect DOM tree with Chrome Accessibility Inspector and verify main landmark.',
      },
      {
        scanPageId: page2.id,
        ruleId: 'wcag22-target-size',
        wcagCriterion: '2.5.8 Target Size (Minimum)',
        wcagLevel: 'AA',
        principle: 'Operable',
        impact: 'moderate',
        status: 'failed',
        description: 'Pagination icon buttons measure 18x18 CSS pixels, failing the 24x24px minimum requirement.',
        help: 'Increase touch target bounding box to at least 24x24 CSS pixels.',
        html: '<button class="btn-page-arrow" onclick="nextPage()"><svg width="14" height="14">...</svg></button>',
        target: 'button.btn-page-arrow',
        failureSummary: 'Target size (18x18px) is smaller than the WCAG 2.2 24x24px threshold.',
        explanation: 'WCAG 2.2 SC 2.5.8 ensures users with tremors or touchscreen devices can tap buttons accurately.',
        whyItMatters: 'Small click areas cause high error rates on mobile and for users with motor impairments.',
        correctedCode: '.btn-page-arrow {\n  min-width: 24px;\n  min-height: 24px;\n  padding: 6px;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n}',
        verification: 'Measure computed dimensions in DevTools and confirm width/height >= 24px.',
      },
    ],
  });

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(0); // non-blocking fallback
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
