import { prisma } from './prisma';
import { ScanDetails, ScanStatus, WCAGLevel, ViolationItem, ScannedPageItem } from '@/types/audit';

// In-memory cache & fallback store for seamless dev & offline resiliency (persisted on globalThis)
const globalStore = global as unknown as {
  memoryUsers?: Map<string, { id: string; name: string; email: string; passwordHash: string; createdAt: Date }>;
  memoryScans?: Map<string, any>;
  memorySettings?: Map<string, any>;
};

if (!globalStore.memoryUsers) globalStore.memoryUsers = new Map();
if (!globalStore.memoryScans) globalStore.memoryScans = new Map();
if (!globalStore.memorySettings) globalStore.memorySettings = new Map();

const memoryUsers = globalStore.memoryUsers;
const memoryScans = globalStore.memoryScans;
const memorySettings = globalStore.memorySettings;

let isDatabaseConnected = true;

/**
 * Storage Service - Database repository layer
 */
export const StorageService = {
  // USER METHODS
  async findUserByEmail(email: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { email: email.toLowerCase().trim() },
      });
      return user;
    } catch (err) {
      console.warn('[DB] Prisma query failed, falling back to memory store:', err);
      isDatabaseConnected = false;
      for (const u of memoryUsers.values()) {
        if (u.email.toLowerCase() === email.toLowerCase().trim()) return u;
      }
      return null;
    }
  },

  async findUserById(id: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { id },
      });
      return user;
    } catch (err) {
      isDatabaseConnected = false;
      return memoryUsers.get(id) || null;
    }
  },

  async createUser(data: { name: string; email: string; passwordHash: string }) {
    const cleanEmail = data.email.toLowerCase().trim();
    try {
      const user = await prisma.user.create({
        data: {
          name: data.name.trim(),
          email: cleanEmail,
          passwordHash: data.passwordHash,
        },
      });
      return user;
    } catch (err) {
      console.warn('[DB] Prisma create user failed, using memory store fallback:', err);
      isDatabaseConnected = false;
      const id = 'usr_' + Math.random().toString(36).substring(2, 11);
      const user = {
        id,
        name: data.name.trim(),
        email: cleanEmail,
        passwordHash: data.passwordHash,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      memoryUsers.set(id, user);
      return user;
    }
  },

  // SCAN METHODS
  async createScan(data: {
    userId: string;
    sourceUrl: string;
    normalizedUrl: string;
    crawlDepth: number;
    wcagLevel: string;
    followSubdomains: boolean;
  }) {
    try {
      const scan = await prisma.scan.create({
        data: {
          userId: data.userId,
          sourceUrl: data.sourceUrl,
          normalizedUrl: data.normalizedUrl,
          crawlDepth: data.crawlDepth,
          wcagLevel: data.wcagLevel,
          followSubdomains: data.followSubdomains,
          status: 'PENDING',
          startedAt: new Date(),
        },
      });
      return scan;
    } catch (err) {
      console.warn('[DB] Prisma create scan failed, using memory store fallback:', err);
      isDatabaseConnected = false;
      const id = 'scn_' + Math.random().toString(36).substring(2, 11);
      const scan = {
        id,
        userId: data.userId,
        sourceUrl: data.sourceUrl,
        normalizedUrl: data.normalizedUrl,
        crawlDepth: data.crawlDepth,
        wcagLevel: data.wcagLevel,
        followSubdomains: data.followSubdomains,
        status: 'PENDING',
        totalPages: 0,
        pagesCompleted: 0,
        totalIssues: 0,
        criticalCount: 0,
        seriousCount: 0,
        moderateCount: 0,
        minorCount: 0,
        manualReviewCount: 0,
        score: 100,
        durationSeconds: 0,
        startedAt: new Date(),
        completedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        pages: [],
      };
      memoryScans.set(id, scan);
      return scan;
    }
  },

  async updateScanStatus(id: string, updates: Partial<{
    status: string;
    totalPages: number;
    pagesCompleted: number;
    totalIssues: number;
    criticalCount: number;
    seriousCount: number;
    moderateCount: number;
    minorCount: number;
    manualReviewCount: number;
    score: number;
    durationSeconds: number;
    completedAt: Date;
  }>) {
    try {
      const scan = await prisma.scan.update({
        where: { id },
        data: updates,
      });
      return scan;
    } catch (err) {
      isDatabaseConnected = false;
      const existing = memoryScans.get(id);
      if (existing) {
        Object.assign(existing, updates, { updatedAt: new Date() });
        memoryScans.set(id, existing);
        return existing;
      }
      return null;
    }
  },

  async saveScanResult(scanId: string, result: ScanDetails) {
    try {
      // 1. Update Scan summary
      await prisma.scan.update({
        where: { id: scanId },
        data: {
          status: result.status,
          totalPages: result.summary.totalPagesDiscovered,
          pagesCompleted: result.summary.pagesScanned,
          totalIssues: result.summary.totalIssues,
          criticalCount: result.summary.critical,
          seriousCount: result.summary.serious,
          moderateCount: result.summary.moderate,
          minorCount: result.summary.minor,
          manualReviewCount: result.summary.manualReview,
          score: result.summary.score,
          durationSeconds: result.summary.durationSeconds,
          completedAt: new Date(),
        },
      });

      // 2. Save Pages and Violations
      for (const p of result.pages) {
        const createdPage = await prisma.scanPage.create({
          data: {
            scanId,
            url: p.url,
            depth: p.depth,
            title: p.title,
            statusCode: p.statusCode,
            loadTimeMs: p.loadTimeMs,
            screenshotPath: p.screenshotPath,
            htmlSnapshot: p.htmlSnapshot,
          },
        });

        // Save violations for this page
        const pageViolations = result.violations.filter(v => v.pageUrl === p.url);
        if (pageViolations.length > 0) {
          await prisma.violation.createMany({
            data: pageViolations.map(v => ({
              scanPageId: createdPage.id,
              ruleId: v.ruleId,
              wcagCriterion: v.wcagCriterion,
              wcagLevel: v.wcagLevel,
              principle: v.principle,
              impact: v.impact,
              status: v.status,
              description: v.description,
              help: v.help,
              helpUrl: v.helpUrl,
              html: v.html,
              target: v.target,
              failureSummary: v.failureSummary,
              explanation: v.explanation,
              whyItMatters: v.whyItMatters,
              correctedCode: v.correctedCode,
              verification: v.verification,
              screenshotPath: v.screenshotPath,
            })),
          });
        }
      }
    } catch (err) {
      console.warn('[DB] Prisma saveScanResult failed, saving to memory cache:', err);
      isDatabaseConnected = false;
      memoryScans.set(scanId, {
        ...result,
        id: scanId,
        completedAt: new Date(),
      });
    }
  },

  async getScanById(scanId: string, userId?: string) {
    try {
      const whereClause: any = { id: scanId };
      if (userId && userId.trim() !== '') {
        whereClause.userId = userId;
      }

      let scan = await prisma.scan.findFirst({
        where: whereClause,
        include: {
          pages: {
            include: {
              violations: true,
            },
          },
        },
      });

      // If not found with specific userId, check if scan exists by id (e.g. demo scan)
      if (!scan && userId) {
        scan = await prisma.scan.findUnique({
          where: { id: scanId },
          include: {
            pages: {
              include: {
                violations: true,
              },
            },
          },
        });
      }

      if (scan) return scan;
    } catch (err) {
      isDatabaseConnected = false;
    }

    // Memory fallback lookup
    const mem = memoryScans.get(scanId);
    if (mem) {
      if (!userId || mem.userId === userId || userId === 'guest_user' || mem.id === scanId) {
        return mem;
      }
    }
    return null;
  },

  async getUserScans(userId: string) {
    try {
      const scans = await prisma.scan.findMany({
        where: userId ? { userId } : {},
        orderBy: { createdAt: 'desc' },
      });
      if (scans && scans.length > 0) return scans;
    } catch (err) {
      isDatabaseConnected = false;
    }

    const list: any[] = [];
    for (const s of memoryScans.values()) {
      if (!userId || s.userId === userId || userId === 'guest_user' || s.userId === 'usr_demo') {
        list.push(s);
      }
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async deleteScan(scanId: string, userId: string) {
    try {
      // Find scan ensuring it belongs to user
      const scan = await prisma.scan.findFirst({
        where: { id: scanId, userId },
      });
      if (!scan) return false;

      await prisma.scan.delete({
        where: { id: scanId },
      });
      return true;
    } catch (err) {
      isDatabaseConnected = false;
      const mem = memoryScans.get(scanId);
      if (mem && mem.userId === userId) {
        memoryScans.delete(scanId);
        return true;
      }
      return false;
    }
  },

  // USER SETTINGS
  async getUserSettings(userId: string) {
    try {
      let settings = await prisma.scanSetting.findUnique({
        where: { userId },
      });
      if (!settings) {
        settings = await prisma.scanSetting.create({
          data: { userId },
        });
      }
      return settings;
    } catch (err) {
      isDatabaseConnected = false;
      if (!memorySettings.has(userId)) {
        memorySettings.set(userId, {
          userId,
          defaultDepth: 10,
          defaultWcagLevel: 'AA',
          followSubdomains: false,
          aiEnabled: true,
          aiFixSuggestions: true,
          maxPages: 50,
        });
      }
      return memorySettings.get(userId);
    }
  },

  async updateUserSettings(userId: string, data: any) {
    try {
      const settings = await prisma.scanSetting.upsert({
        where: { userId },
        update: data,
        create: { ...data, userId },
      });
      return settings;
    } catch (err) {
      isDatabaseConnected = false;
      const curr = memorySettings.get(userId) || {};
      const updated = { ...curr, ...data, userId };
      memorySettings.set(userId, updated);
      return updated;
    }
  },
};
