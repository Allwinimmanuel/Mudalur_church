import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import { DocumentVisibility } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';
import {
  buildStorageKey,
  saveDocumentBuffer,
  readDocumentBuffer,
  deleteDocumentFile,
  sanitizeFileName,
} from '../lib/documentStorage';

const router = Router();
const MANAGE_ROLES = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'] as const;
const READ_ROLES = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR', 'CHURCH_MEMBER'] as const;
const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'CHURCH_ADMIN']);
const VALID_VISIBILITIES = new Set<string>(['ADMIN_ONLY', 'PASTOR_AND_ADMIN', 'ALL_APPROVED_MEMBERS']);
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXT_MIME: Record<string, string[]> = {
  '.pdf': ['application/pdf'],
  '.txt': ['text/plain'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE_BYTES },
});

function handleUpload(req: Request, res: Response, next: NextFunction) {
  upload.single('file')(req, res, (err: any) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'File exceeds maximum allowed size of 10 MB.' });
      return;
    }
    if (err) {
      res.status(400).json({ error: err.message || 'File upload failed.' });
      return;
    }
    next();
  });
}

function getChurchId(req: Request): number {
  return (req as Request & { authorizedChurchId?: number }).authorizedChurchId || 1;
}

function getUser(req: Request): { id: number; role: string } {
  const u = (req as Request & { user?: { id?: number; userId?: number; role?: string } }).user;
  return {
    id: u?.id || u?.userId || 1,
    role: String(u?.role || ''),
  };
}

async function isApprovedMember(userId: number, churchId: number): Promise<boolean> {
  const m = await prisma.memberChurch.findFirst({
    where: { userId, churchId, approvalStatus: 'APPROVED', isActive: true },
  });
  return Boolean(m);
}

function canReadVisibility(role: string, visibility: DocumentVisibility): boolean {
  if (ADMIN_ROLES.has(role)) return true;
  if (role === 'PASTOR') return visibility === 'PASTOR_AND_ADMIN' || visibility === 'ALL_APPROVED_MEMBERS';
  if (role === 'CHURCH_MEMBER') return visibility === 'ALL_APPROVED_MEMBERS';
  return false;
}

async function logDocAudit(userId: number | null, action: string, entityId: number | null, details: string) {
  try {
    await prisma.activityLog.create({
      data: {
        userId,
        action,
        entity: 'ChurchDocument',
        entityId: entityId !== null ? String(entityId) : null,
        details,
      },
    });
  } catch {
    // Do not fail primary operation on audit log error
  }
}

router.get('/', requireAuth, enforceTenantScope, requireRole(...READ_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId, role } = getUser(req);

    if (role === 'CHURCH_MEMBER' && !(await isApprovedMember(userId, churchId))) {
      await logDocAudit(userId, 'DOCUMENT_ACCESS_DENIED', null, `churchId=${churchId} reason=unapproved_member`);
      res.status(403).json({ error: 'Approved church membership is required to view documents.' });
      return;
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const search = String(req.query.search || '').trim();
    const category = String(req.query.category || '').trim();
    const visibility = String(req.query.visibility || '').trim();
    const includeArchived = req.query.includeArchived === 'true' && ADMIN_ROLES.has(role);

    const where: any = { churchId };
    if (!includeArchived) where.isArchived = false;
    if (category && category !== 'ALL') where.category = category;
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { originalFileName: { contains: search } },
      ];
    }

    if (role === 'CHURCH_MEMBER') {
      where.visibility = 'ALL_APPROVED_MEMBERS';
    } else if (role === 'PASTOR') {
      where.visibility = visibility && (visibility === 'PASTOR_AND_ADMIN' || visibility === 'ALL_APPROVED_MEMBERS')
        ? visibility
        : { in: ['PASTOR_AND_ADMIN', 'ALL_APPROVED_MEMBERS'] };
    } else if (visibility && visibility !== 'ALL' && VALID_VISIBILITIES.has(visibility)) {
      where.visibility = visibility;
    }

    const [total, documents] = await Promise.all([
      prisma.churchDocument.count({ where }),
      prisma.churchDocument.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({
      documents,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    console.error('list documents error:', err);
    res.status(500).json({ error: 'Failed to load documents' });
  }
});

router.get('/expiry', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const now = new Date();
    const in7 = new Date(now.getTime() + 7 * 86400000);
    const in30 = new Date(now.getTime() + 30 * 86400000);

    const docs = await prisma.churchDocument.findMany({
      where: {
        churchId,
        isArchived: false,
        expiryDate: { gte: now, lte: in30 },
      },
      orderBy: { expiryDate: 'asc' },
    });

    const expiring7 = docs.filter((d) => d.expiryDate && d.expiryDate <= in7);
    const expiring30 = docs;
    const alertMap = new Map<string, { documentId: number; title: string; condition: string; date: Date }>();
    for (const d of expiring7) {
      if (d.expiryDate) alertMap.set(`${d.id}:EXPIRING_7D`, { documentId: d.id, title: d.title, condition: 'EXPIRING_7D', date: d.expiryDate });
    }
    for (const d of expiring30) {
      if (d.expiryDate && !alertMap.has(`${d.id}:EXPIRING_7D`)) {
        alertMap.set(`${d.id}:EXPIRING_30D`, { documentId: d.id, title: d.title, condition: 'EXPIRING_30D', date: d.expiryDate });
      }
    }

    res.json({ expiring7, expiring30, alerts: Array.from(alertMap.values()) });
  } catch (err) {
    console.error('expiry documents error:', err);
    res.status(500).json({ error: 'Failed to load expiring documents' });
  }
});

router.get('/overdue', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const now = new Date();

    const [expired, overdueReviews] = await Promise.all([
      prisma.churchDocument.findMany({
        where: { churchId, isArchived: false, expiryDate: { lt: now } },
        orderBy: { expiryDate: 'asc' },
      }),
      prisma.churchDocument.findMany({
        where: {
          churchId,
          isArchived: false,
          OR: [
            { reviewStatus: 'OVERDUE' },
            { reviewDate: { lt: now }, reviewStatus: 'PENDING' },
          ],
        },
        orderBy: { reviewDate: 'asc' },
      }),
    ]);

    const alertMap = new Map<string, { documentId: number; title: string; condition: string }>();
    for (const d of expired) alertMap.set(`${d.id}:EXPIRED`, { documentId: d.id, title: d.title, condition: 'EXPIRED' });
    for (const d of overdueReviews) alertMap.set(`${d.id}:OVERDUE_REVIEW`, { documentId: d.id, title: d.title, condition: 'OVERDUE_REVIEW' });

    res.json({ expired, overdueReviews, alerts: Array.from(alertMap.values()) });
  } catch (err) {
    console.error('overdue documents error:', err);
    res.status(500).json({ error: 'Failed to load overdue documents' });
  }
});

router.get('/:id', requireAuth, enforceTenantScope, requireRole(...READ_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId, role } = getUser(req);
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid document ID' });
      return;
    }
    const doc = await prisma.churchDocument.findUnique({ where: { id } });
    if (!doc) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }
    if (doc.churchId !== churchId) {
      await logDocAudit(userId, 'DOCUMENT_ACCESS_DENIED', id, `churchId=${churchId} reason=cross_church`);
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    if (role === 'CHURCH_MEMBER' && !(await isApprovedMember(userId, churchId))) {
      await logDocAudit(userId, 'DOCUMENT_ACCESS_DENIED', id, `churchId=${churchId} reason=unapproved_member`);
      res.status(403).json({ error: 'Approved church membership is required.' });
      return;
    }
    if (!canReadVisibility(role, doc.visibility)) {
      await logDocAudit(userId, 'DOCUMENT_ACCESS_DENIED', id, `churchId=${churchId} visibility=${doc.visibility}`);
      res.status(403).json({ error: 'You do not have permission to view this document.' });
      return;
    }
    res.json(doc);
  } catch (err) {
    console.error('get document error:', err);
    res.status(500).json({ error: 'Failed to load document' });
  }
});

router.get('/:id/download', requireAuth, enforceTenantScope, requireRole(...READ_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId, role } = getUser(req);
    const id = Number(req.params.id);
    const doc = await prisma.churchDocument.findUnique({ where: { id } });
    if (!doc) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }
    if (doc.churchId !== churchId) {
      await logDocAudit(userId, 'DOCUMENT_ACCESS_DENIED', id, `churchId=${churchId} reason=cross_church_download`);
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    if (role === 'CHURCH_MEMBER' && !(await isApprovedMember(userId, churchId))) {
      await logDocAudit(userId, 'DOCUMENT_ACCESS_DENIED', id, `churchId=${churchId} reason=unapproved_member_download`);
      res.status(403).json({ error: 'Approved church membership is required.' });
      return;
    }
    if (!canReadVisibility(role, doc.visibility)) {
      await logDocAudit(userId, 'DOCUMENT_ACCESS_DENIED', id, `churchId=${churchId} reason=visibility_download`);
      res.status(403).json({ error: 'You do not have permission to download this document.' });
      return;
    }

    const buf = await readDocumentBuffer(doc.storageKey);
    await logDocAudit(userId, 'DOCUMENT_DOWNLOADED', id, `churchId=${churchId} title=${doc.title}`);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${sanitizeFileName(doc.originalFileName)}"`);
    res.send(buf);
  } catch (err) {
    console.error('download document error:', err);
    res.status(500).json({ error: 'Failed to download document' });
  }
});

router.post('/', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), handleUpload, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: uploadedBy } = getUser(req);
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'File is required.' });
      return;
    }

    const ext = path.extname(file.originalname).toLowerCase();
    const allowedMimes = ALLOWED_EXT_MIME[ext];
    if (!allowedMimes) {
      res.status(400).json({ error: `Unsupported file extension: ${ext || 'none'}` });
      return;
    }
    if (!allowedMimes.includes(file.mimetype)) {
      res.status(400).json({ error: `MIME type ${file.mimetype} does not match extension ${ext}.` });
      return;
    }

    const title = String(req.body.title || '').trim() || sanitizeFileName(file.originalname);
    const description = req.body.description ? String(req.body.description).trim() : null;
    const category = String(req.body.category || 'Other').trim() || 'Other';
    const rawVis = String(req.body.visibility || 'ADMIN_ONLY').trim();
    const visibility = (VALID_VISIBILITIES.has(rawVis) ? rawVis : 'ADMIN_ONLY') as DocumentVisibility;
    const expiryDate = req.body.expiryDate ? new Date(req.body.expiryDate) : null;
    const reviewDate = req.body.reviewDate ? new Date(req.body.reviewDate) : null;

    const storageKey = buildStorageKey(churchId, file.originalname);
    await saveDocumentBuffer(storageKey, file.buffer);

    const doc = await prisma.churchDocument.create({
      data: {
        churchId,
        title,
        description,
        category,
        visibility,
        expiryDate: expiryDate && !Number.isNaN(expiryDate.getTime()) ? expiryDate : null,
        reviewDate: reviewDate && !Number.isNaN(reviewDate.getTime()) ? reviewDate : null,
        originalFileName: sanitizeFileName(file.originalname),
        storageKey,
        mimeType: file.mimetype,
        fileSize: file.size,
        uploadedBy,
      },
    });
    await logDocAudit(uploadedBy, 'DOCUMENT_UPLOADED', doc.id, `churchId=${churchId} visibility=${visibility}`);
    res.status(201).json(doc);
  } catch (err) {
    console.error('upload document error:', err);
    res.status(500).json({ error: 'Failed to upload document' });
  }
});

router.put('/:id', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId } = getUser(req);
    const id = Number(req.params.id);
    const existing = await prisma.churchDocument.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }

    const b = req.body;
    const nextVis = b.visibility !== undefined && VALID_VISIBILITIES.has(String(b.visibility))
      ? (String(b.visibility) as DocumentVisibility)
      : undefined;

    const updated = await prisma.churchDocument.update({
      where: { id },
      data: {
        title: b.title !== undefined ? String(b.title).trim() : undefined,
        description: b.description !== undefined ? (b.description ? String(b.description).trim() : null) : undefined,
        category: b.category !== undefined ? String(b.category).trim() : undefined,
        visibility: nextVis,
        expiryDate: b.expiryDate !== undefined ? (b.expiryDate ? new Date(b.expiryDate) : null) : undefined,
        reviewDate: b.reviewDate !== undefined ? (b.reviewDate ? new Date(b.reviewDate) : null) : undefined,
      },
    });
    await logDocAudit(userId, 'DOCUMENT_UPDATED', id, `churchId=${churchId} visibility=${updated.visibility}`);
    res.json(updated);
  } catch (err) {
    console.error('update document error:', err);
    res.status(500).json({ error: 'Failed to update document' });
  }
});

router.patch('/:id/archive', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId } = getUser(req);
    const id = Number(req.params.id);
    const existing = await prisma.churchDocument.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    const archived = await prisma.churchDocument.update({
      where: { id },
      data: { isArchived: req.body?.isArchived !== undefined ? Boolean(req.body.isArchived) : true },
    });
    await logDocAudit(userId, 'DOCUMENT_ARCHIVED', id, `churchId=${churchId} isArchived=${archived.isArchived}`);
    res.json(archived);
  } catch (err) {
    console.error('archive document error:', err);
    res.status(500).json({ error: 'Failed to archive document' });
  }
});

router.delete('/:id', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.churchDocument.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    await deleteDocumentFile(existing.storageKey);
    await prisma.churchDocument.delete({ where: { id } });
    res.json({ deleted: true, id });
  } catch (err) {
    console.error('delete document error:', err);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

router.patch('/:id/review', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId } = getUser(req);
    const id = Number(req.params.id);
    const existing = await prisma.churchDocument.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }

    const notes = req.body?.notes ? String(req.body.notes).trim() : null;
    const nextReviewDate = req.body?.nextReviewDate ? new Date(req.body.nextReviewDate) : null;
    if (nextReviewDate && Number.isNaN(nextReviewDate.getTime())) {
      res.status(400).json({ error: 'Invalid nextReviewDate.' });
      return;
    }

    const now = new Date();
    const [updated, review] = await Promise.all([
      prisma.churchDocument.update({
        where: { id },
        data: {
          reviewStatus: 'REVIEWED',
          lastReviewedAt: now,
          lastReviewedBy: userId,
          reviewDate: nextReviewDate || existing.reviewDate,
        },
      }),
      prisma.documentReview.create({
        data: {
          churchId,
          documentId: id,
          reviewedBy: userId,
          reviewDate: now,
          status: 'REVIEWED',
          notes,
        },
      }),
    ]);

    await logDocAudit(userId, 'DOCUMENT_REVIEWED', id, `churchId=${churchId} status=REVIEWED`);
    res.json({ document: updated, review });
  } catch (err) {
    console.error('review document error:', err);
    res.status(500).json({ error: 'Failed to review document' });
  }
});

router.get('/:id/review-history', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.churchDocument.findUnique({
      where: { id },
      include: {
        renewalOf: { select: { id: true, title: true, createdAt: true } },
        renewedBy: { select: { id: true, title: true, createdAt: true } },
      },
    });
    if (!existing) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }

    const reviews = await prisma.documentReview.findMany({
      where: { churchId, documentId: id },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ reviews, renewalOf: existing.renewalOf, renewedBy: existing.renewedBy });
  } catch (err) {
    console.error('review history error:', err);
    res.status(500).json({ error: 'Failed to load review history' });
  }
});

router.post('/:id/renew', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId } = getUser(req);
    const oldId = Number(req.params.id);
    const replacementId = Number(req.body?.replacementDocumentId);
    const renewalNotes = req.body?.renewalNotes ? String(req.body.renewalNotes).trim() : null;

    if (!Number.isInteger(replacementId) || replacementId <= 0) {
      res.status(400).json({ error: 'Valid replacementDocumentId is required.' });
      return;
    }

    const [oldDoc, newDoc] = await Promise.all([
      prisma.churchDocument.findUnique({ where: { id: oldId } }),
      prisma.churchDocument.findUnique({ where: { id: replacementId } }),
    ]);

    if (!oldDoc || !newDoc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (oldDoc.churchId !== churchId || newDoc.churchId !== churchId) {
      res.status(403).json({ error: 'Cross-church document renewal is not permitted.' });
      return;
    }

    const updated = await prisma.churchDocument.update({
      where: { id: replacementId },
      data: {
        renewalOfDocumentId: oldId,
        renewalNotes,
      },
    });

    await logDocAudit(userId, 'DOCUMENT_RENEWED', replacementId, `churchId=${churchId} renewalOf=${oldId}`);
    res.json(updated);
  } catch (err) {
    console.error('renew document error:', err);
    res.status(500).json({ error: 'Failed to link renewal document' });
  }
});

export default router;
