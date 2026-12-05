import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';

const router = Router();
const ALLOWED_ROLES = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'] as const;

function getChurchId(req: Request): number {
  return (req as Request & { authorizedChurchId?: number }).authorizedChurchId || 1;
}

async function validateMemberOwnership(memberId: number, churchId: number): Promise<string | null> {
  const user = await prisma.user.findUnique({ where: { id: memberId }, select: { id: true } });
  if (!user) return 'Invalid member ID.';
  const membership = await prisma.memberChurch.findFirst({
    where: { userId: memberId, churchId, approvalStatus: 'APPROVED', isActive: true },
  });
  if (!membership) return 'Member does not belong to this church.';
  return null;
}

router.get('/baptism', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const includeArchived = req.query.includeArchived === 'true';
    const search = String(req.query.search || '').trim();
    const from = req.query.from ? new Date(String(req.query.from)) : null;
    const to = req.query.to ? new Date(String(req.query.to)) : null;

    const where: any = { churchId };
    if (!includeArchived) where.isArchived = false;
    if (search) {
      where.OR = [
        { memberName: { contains: search } },
        { certificateNumber: { contains: search } },
      ];
    }
    if (from || to) {
      where.baptismDate = {};
      if (from && !Number.isNaN(from.getTime())) where.baptismDate.gte = from;
      if (to && !Number.isNaN(to.getTime())) where.baptismDate.lte = to;
    }

    const records = await prisma.baptismRecord.findMany({
      where,
      orderBy: { baptismDate: 'desc' },
    });
    res.json({ records, total: records.length });
  } catch (err) {
    console.error('list baptism records error:', err);
    res.status(500).json({ error: 'Failed to load baptism records' });
  }
});

router.post('/baptism', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const b = req.body;
    const memberName = String(b.memberName || '').trim();
    const certificateNumber = String(b.certificateNumber || '').trim();
    const baptismDate = new Date(b.baptismDate);

    if (!memberName || !certificateNumber || Number.isNaN(baptismDate.getTime())) {
      res.status(400).json({ error: 'memberName, certificateNumber, and valid baptismDate are required.' });
      return;
    }

    let memberId: number | null = null;
    if (b.memberId !== undefined && b.memberId !== null && b.memberId !== '') {
      memberId = Number(b.memberId);
      if (!Number.isInteger(memberId) || memberId <= 0) {
        res.status(400).json({ error: 'Invalid member ID.' });
        return;
      }
      const errMsg = await validateMemberOwnership(memberId, churchId);
      if (errMsg) {
        res.status(errMsg.includes('belong') ? 403 : 400).json({ error: errMsg });
        return;
      }
    }

    const dup = await prisma.baptismRecord.findUnique({
      where: { churchId_certificateNumber: { churchId, certificateNumber } },
    });
    if (dup) {
      res.status(409).json({ error: 'Duplicate certificate number in this church.' });
      return;
    }

    const record = await prisma.baptismRecord.create({
      data: {
        churchId,
        memberId,
        memberName,
        baptismDate,
        baptismPlace: b.baptismPlace ? String(b.baptismPlace).trim() : null,
        officiatingPastor: b.officiatingPastor ? String(b.officiatingPastor).trim() : null,
        baptismType: b.baptismType ? String(b.baptismType).trim() : 'INFANT',
        certificateNumber,
        parentsNames: b.parentsNames ? String(b.parentsNames).trim() : null,
        notes: b.notes ? String(b.notes).trim() : null,
      },
    });
    res.status(201).json(record);
  } catch (err) {
    console.error('create baptism record error:', err);
    res.status(500).json({ error: 'Failed to create baptism record' });
  }
});

router.put('/baptism/:id', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid record ID' });
      return;
    }
    const existing = await prisma.baptismRecord.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Baptism record not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }

    const b = req.body;
    const nextCert = b.certificateNumber !== undefined ? String(b.certificateNumber).trim() : existing.certificateNumber;
    if (!nextCert) {
      res.status(400).json({ error: 'certificateNumber cannot be empty.' });
      return;
    }
    if (nextCert !== existing.certificateNumber) {
      const dup = await prisma.baptismRecord.findUnique({
        where: { churchId_certificateNumber: { churchId, certificateNumber: nextCert } },
      });
      if (dup) {
        res.status(409).json({ error: 'Duplicate certificate number in this church.' });
        return;
      }
    }

    const updated = await prisma.baptismRecord.update({
      where: { id },
      data: {
        memberName: b.memberName !== undefined ? String(b.memberName).trim() : undefined,
        baptismDate: b.baptismDate !== undefined ? new Date(b.baptismDate) : undefined,
        baptismPlace: b.baptismPlace !== undefined ? (b.baptismPlace ? String(b.baptismPlace).trim() : null) : undefined,
        officiatingPastor: b.officiatingPastor !== undefined ? (b.officiatingPastor ? String(b.officiatingPastor).trim() : null) : undefined,
        baptismType: b.baptismType !== undefined ? String(b.baptismType).trim() : undefined,
        certificateNumber: nextCert,
        parentsNames: b.parentsNames !== undefined ? (b.parentsNames ? String(b.parentsNames).trim() : null) : undefined,
        notes: b.notes !== undefined ? (b.notes ? String(b.notes).trim() : null) : undefined,
      },
    });
    res.json(updated);
  } catch (err) {
    console.error('update baptism record error:', err);
    res.status(500).json({ error: 'Failed to update baptism record' });
  }
});

router.patch('/baptism/:id/archive', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.baptismRecord.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Baptism record not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    const archived = await prisma.baptismRecord.update({
      where: { id },
      data: { isArchived: req.body?.isArchived !== undefined ? Boolean(req.body.isArchived) : true },
    });
    res.json(archived);
  } catch (err) {
    console.error('archive baptism record error:', err);
    res.status(500).json({ error: 'Failed to archive baptism record' });
  }
});

router.delete('/baptism/:id', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.baptismRecord.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Baptism record not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    await prisma.baptismRecord.delete({ where: { id } });
    res.json({ deleted: true, id });
  } catch (err) {
    console.error('delete baptism record error:', err);
    res.status(500).json({ error: 'Failed to delete baptism record' });
  }
});

// ==================== CONFIRMATION RECORDS ====================

router.get('/confirmation', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const includeArchived = req.query.includeArchived === 'true';
    const search = String(req.query.search || '').trim();
    const from = req.query.from ? new Date(String(req.query.from)) : null;
    const to = req.query.to ? new Date(String(req.query.to)) : null;

    const where: any = { churchId };
    if (!includeArchived) where.isArchived = false;
    if (search) {
      where.OR = [
        { memberName: { contains: search } },
        { certificateNumber: { contains: search } },
      ];
    }
    if (from || to) {
      where.confirmationDate = {};
      if (from && !Number.isNaN(from.getTime())) where.confirmationDate.gte = from;
      if (to && !Number.isNaN(to.getTime())) where.confirmationDate.lte = to;
    }

    const records = await prisma.confirmationRecord.findMany({
      where,
      orderBy: { confirmationDate: 'desc' },
    });
    res.json({ records, total: records.length });
  } catch (err) {
    console.error('list confirmation records error:', err);
    res.status(500).json({ error: 'Failed to load confirmation records' });
  }
});

router.post('/confirmation', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const b = req.body;
    const memberName = String(b.memberName || '').trim();
    const certificateNumber = String(b.certificateNumber || '').trim();
    const confirmationDate = new Date(b.confirmationDate);

    if (!memberName || !certificateNumber || Number.isNaN(confirmationDate.getTime())) {
      res.status(400).json({ error: 'memberName, certificateNumber, and valid confirmationDate are required.' });
      return;
    }

    let memberId: number | null = null;
    if (b.memberId !== undefined && b.memberId !== null && b.memberId !== '') {
      memberId = Number(b.memberId);
      if (!Number.isInteger(memberId) || memberId <= 0) {
        res.status(400).json({ error: 'Invalid member ID.' });
        return;
      }
      const errMsg = await validateMemberOwnership(memberId, churchId);
      if (errMsg) {
        res.status(errMsg.includes('belong') ? 403 : 400).json({ error: errMsg });
        return;
      }
    }

    const dup = await prisma.confirmationRecord.findUnique({
      where: { churchId_certificateNumber: { churchId, certificateNumber } },
    });
    if (dup) {
      res.status(409).json({ error: 'Duplicate certificate number in this church.' });
      return;
    }

    const record = await prisma.confirmationRecord.create({
      data: {
        churchId,
        memberId,
        memberName,
        confirmationDate,
        confirmationPlace: b.confirmationPlace ? String(b.confirmationPlace).trim() : null,
        officiatingBishop: b.officiatingBishop ? String(b.officiatingBishop).trim() : null,
        certificateNumber,
        remarks: b.remarks ? String(b.remarks).trim() : null,
      },
    });
    res.status(201).json(record);
  } catch (err) {
    console.error('create confirmation record error:', err);
    res.status(500).json({ error: 'Failed to create confirmation record' });
  }
});

router.put('/confirmation/:id', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid record ID' });
      return;
    }
    const existing = await prisma.confirmationRecord.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Confirmation record not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }

    const b = req.body;
    const nextCert = b.certificateNumber !== undefined ? String(b.certificateNumber).trim() : existing.certificateNumber;
    if (!nextCert) {
      res.status(400).json({ error: 'certificateNumber cannot be empty.' });
      return;
    }
    if (nextCert !== existing.certificateNumber) {
      const dup = await prisma.confirmationRecord.findUnique({
        where: { churchId_certificateNumber: { churchId, certificateNumber: nextCert } },
      });
      if (dup) {
        res.status(409).json({ error: 'Duplicate certificate number in this church.' });
        return;
      }
    }

    const updated = await prisma.confirmationRecord.update({
      where: { id },
      data: {
        memberName: b.memberName !== undefined ? String(b.memberName).trim() : undefined,
        confirmationDate: b.confirmationDate !== undefined ? new Date(b.confirmationDate) : undefined,
        confirmationPlace: b.confirmationPlace !== undefined ? (b.confirmationPlace ? String(b.confirmationPlace).trim() : null) : undefined,
        officiatingBishop: b.officiatingBishop !== undefined ? (b.officiatingBishop ? String(b.officiatingBishop).trim() : null) : undefined,
        certificateNumber: nextCert,
        remarks: b.remarks !== undefined ? (b.remarks ? String(b.remarks).trim() : null) : undefined,
      },
    });
    res.json(updated);
  } catch (err) {
    console.error('update confirmation record error:', err);
    res.status(500).json({ error: 'Failed to update confirmation record' });
  }
});

router.patch('/confirmation/:id/archive', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.confirmationRecord.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Confirmation record not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    const archived = await prisma.confirmationRecord.update({
      where: { id },
      data: { isArchived: req.body?.isArchived !== undefined ? Boolean(req.body.isArchived) : true },
    });
    res.json(archived);
  } catch (err) {
    console.error('archive confirmation record error:', err);
    res.status(500).json({ error: 'Failed to archive confirmation record' });
  }
});

router.delete('/confirmation/:id', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.confirmationRecord.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Confirmation record not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    await prisma.confirmationRecord.delete({ where: { id } });
    res.json({ deleted: true, id });
  } catch (err) {
    console.error('delete confirmation record error:', err);
    res.status(500).json({ error: 'Failed to delete confirmation record' });
  }
});

// ==================== MARRIAGE RECORDS ====================

router.get('/marriage', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const includeArchived = req.query.includeArchived === 'true';
    const search = String(req.query.search || '').trim();
    const from = req.query.from ? new Date(String(req.query.from)) : null;
    const to = req.query.to ? new Date(String(req.query.to)) : null;

    const where: any = { churchId };
    if (!includeArchived) where.isArchived = false;
    if (search) {
      where.OR = [
        { groomName: { contains: search } },
        { brideName: { contains: search } },
        { certificateNumber: { contains: search } },
      ];
    }
    if (from || to) {
      where.marriageDate = {};
      if (from && !Number.isNaN(from.getTime())) where.marriageDate.gte = from;
      if (to && !Number.isNaN(to.getTime())) where.marriageDate.lte = to;
    }

    const records = await prisma.marriageRecord.findMany({
      where,
      orderBy: { marriageDate: 'desc' },
    });
    res.json({ records, total: records.length });
  } catch (err) {
    console.error('list marriage records error:', err);
    res.status(500).json({ error: 'Failed to load marriage records' });
  }
});

router.post('/marriage', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const b = req.body;
    const groomName = String(b.groomName || '').trim();
    const brideName = String(b.brideName || '').trim();
    const certificateNumber = String(b.certificateNumber || '').trim();
    const marriageDate = new Date(b.marriageDate);

    if (!groomName || !brideName || !certificateNumber || Number.isNaN(marriageDate.getTime())) {
      res.status(400).json({ error: 'groomName, brideName, certificateNumber, and valid marriageDate are required.' });
      return;
    }

    let groomMemberId: number | null = null;
    if (b.groomMemberId !== undefined && b.groomMemberId !== null && b.groomMemberId !== '') {
      groomMemberId = Number(b.groomMemberId);
      if (!Number.isInteger(groomMemberId) || groomMemberId <= 0) {
        res.status(400).json({ error: 'Invalid groom member ID.' });
        return;
      }
      const errMsg = await validateMemberOwnership(groomMemberId, churchId);
      if (errMsg) {
        res.status(errMsg.includes('belong') ? 403 : 400).json({ error: `Groom: ${errMsg}` });
        return;
      }
    }

    let brideMemberId: number | null = null;
    if (b.brideMemberId !== undefined && b.brideMemberId !== null && b.brideMemberId !== '') {
      brideMemberId = Number(b.brideMemberId);
      if (!Number.isInteger(brideMemberId) || brideMemberId <= 0) {
        res.status(400).json({ error: 'Invalid bride member ID.' });
        return;
      }
      const errMsg = await validateMemberOwnership(brideMemberId, churchId);
      if (errMsg) {
        res.status(errMsg.includes('belong') ? 403 : 400).json({ error: `Bride: ${errMsg}` });
        return;
      }
    }

    const dup = await prisma.marriageRecord.findUnique({
      where: { churchId_certificateNumber: { churchId, certificateNumber } },
    });
    if (dup) {
      res.status(409).json({ error: 'Duplicate certificate number in this church.' });
      return;
    }

    const record = await prisma.marriageRecord.create({
      data: {
        churchId,
        groomMemberId,
        groomName,
        brideMemberId,
        brideName,
        marriageDate,
        certificateNumber,
        marriageVenue: b.marriageVenue ? String(b.marriageVenue).trim() : null,
        officiatingPastor: b.officiatingPastor ? String(b.officiatingPastor).trim() : null,
        witnessNames: b.witnessNames ? String(b.witnessNames).trim() : null,
        remarks: b.remarks ? String(b.remarks).trim() : null,
      },
    });
    res.status(201).json(record);
  } catch (err) {
    console.error('create marriage record error:', err);
    res.status(500).json({ error: 'Failed to create marriage record' });
  }
});

router.put('/marriage/:id', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid record ID' });
      return;
    }
    const existing = await prisma.marriageRecord.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Marriage record not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }

    const b = req.body;
    const nextCert = b.certificateNumber !== undefined ? String(b.certificateNumber).trim() : existing.certificateNumber;
    if (!nextCert) {
      res.status(400).json({ error: 'certificateNumber cannot be empty.' });
      return;
    }
    if (nextCert !== existing.certificateNumber) {
      const dup = await prisma.marriageRecord.findUnique({
        where: { churchId_certificateNumber: { churchId, certificateNumber: nextCert } },
      });
      if (dup) {
        res.status(409).json({ error: 'Duplicate certificate number in this church.' });
        return;
      }
    }

    const updated = await prisma.marriageRecord.update({
      where: { id },
      data: {
        groomName: b.groomName !== undefined ? String(b.groomName).trim() : undefined,
        brideName: b.brideName !== undefined ? String(b.brideName).trim() : undefined,
        marriageDate: b.marriageDate !== undefined ? new Date(b.marriageDate) : undefined,
        certificateNumber: nextCert,
        marriageVenue: b.marriageVenue !== undefined ? (b.marriageVenue ? String(b.marriageVenue).trim() : null) : undefined,
        officiatingPastor: b.officiatingPastor !== undefined ? (b.officiatingPastor ? String(b.officiatingPastor).trim() : null) : undefined,
        witnessNames: b.witnessNames !== undefined ? (b.witnessNames ? String(b.witnessNames).trim() : null) : undefined,
        remarks: b.remarks !== undefined ? (b.remarks ? String(b.remarks).trim() : null) : undefined,
      },
    });
    res.json(updated);
  } catch (err) {
    console.error('update marriage record error:', err);
    res.status(500).json({ error: 'Failed to update marriage record' });
  }
});

router.patch('/marriage/:id/archive', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.marriageRecord.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Marriage record not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    const archived = await prisma.marriageRecord.update({
      where: { id },
      data: { isArchived: req.body?.isArchived !== undefined ? Boolean(req.body.isArchived) : true },
    });
    res.json(archived);
  } catch (err) {
    console.error('archive marriage record error:', err);
    res.status(500).json({ error: 'Failed to archive marriage record' });
  }
});

router.delete('/marriage/:id', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.marriageRecord.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Marriage record not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    await prisma.marriageRecord.delete({ where: { id } });
    res.json({ deleted: true, id });
  } catch (err) {
    console.error('delete marriage record error:', err);
    res.status(500).json({ error: 'Failed to delete marriage record' });
  }
});

// ==================== FUNERAL RECORDS ====================

router.get('/funeral', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const includeArchived = req.query.includeArchived === 'true';
    const search = String(req.query.search || '').trim();
    const from = req.query.from ? new Date(String(req.query.from)) : null;
    const to = req.query.to ? new Date(String(req.query.to)) : null;

    const where: any = { churchId };
    if (!includeArchived) where.isArchived = false;
    if (search) {
      where.OR = [
        { deceasedName: { contains: search } },
        { certificateNumber: { contains: search } },
      ];
    }
    if (from || to) {
      where.dateOfDeath = {};
      if (from && !Number.isNaN(from.getTime())) where.dateOfDeath.gte = from;
      if (to && !Number.isNaN(to.getTime())) where.dateOfDeath.lte = to;
    }

    const records = await prisma.funeralRecord.findMany({
      where,
      orderBy: { dateOfDeath: 'desc' },
    });
    res.json({ records, total: records.length });
  } catch (err) {
    console.error('list funeral records error:', err);
    res.status(500).json({ error: 'Failed to load funeral records' });
  }
});

router.post('/funeral', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const b = req.body;
    const deceasedName = String(b.deceasedName || '').trim();
    const certificateNumber = String(b.certificateNumber || '').trim();
    const dateOfDeath = new Date(b.dateOfDeath);
    const funeralDate = b.funeralDate ? new Date(b.funeralDate) : null;

    if (!deceasedName || !certificateNumber || Number.isNaN(dateOfDeath.getTime())) {
      res.status(400).json({ error: 'deceasedName, certificateNumber, and valid dateOfDeath are required.' });
      return;
    }
    if (funeralDate && Number.isNaN(funeralDate.getTime())) {
      res.status(400).json({ error: 'Invalid funeralDate.' });
      return;
    }

    let memberId: number | null = null;
    if (b.memberId !== undefined && b.memberId !== null && b.memberId !== '') {
      memberId = Number(b.memberId);
      if (!Number.isInteger(memberId) || memberId <= 0) {
        res.status(400).json({ error: 'Invalid member ID.' });
        return;
      }
      const errMsg = await validateMemberOwnership(memberId, churchId);
      if (errMsg) {
        res.status(errMsg.includes('belong') ? 403 : 400).json({ error: errMsg });
        return;
      }
    }

    const dup = await prisma.funeralRecord.findUnique({
      where: { churchId_certificateNumber: { churchId, certificateNumber } },
    });
    if (dup) {
      res.status(409).json({ error: 'Duplicate certificate number in this church.' });
      return;
    }

    const record = await prisma.funeralRecord.create({
      data: {
        churchId,
        memberId,
        deceasedName,
        dateOfDeath,
        funeralDate,
        funeralVenue: b.funeralVenue ? String(b.funeralVenue).trim() : null,
        burialLocation: b.burialLocation ? String(b.burialLocation).trim() : null,
        officiatingPastor: b.officiatingPastor ? String(b.officiatingPastor).trim() : null,
        certificateNumber,
        nextOfKinName: b.nextOfKinName ? String(b.nextOfKinName).trim() : null,
        nextOfKinContact: b.nextOfKinContact ? String(b.nextOfKinContact).trim() : null,
        remarks: b.remarks ? String(b.remarks).trim() : null,
      },
    });
    res.status(201).json(record);
  } catch (err) {
    console.error('create funeral record error:', err);
    res.status(500).json({ error: 'Failed to create funeral record' });
  }
});

router.put('/funeral/:id', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid record ID' });
      return;
    }
    const existing = await prisma.funeralRecord.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Funeral record not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }

    const b = req.body;
    const nextCert = b.certificateNumber !== undefined ? String(b.certificateNumber).trim() : existing.certificateNumber;
    if (!nextCert) {
      res.status(400).json({ error: 'certificateNumber cannot be empty.' });
      return;
    }
    if (nextCert !== existing.certificateNumber) {
      const dup = await prisma.funeralRecord.findUnique({
        where: { churchId_certificateNumber: { churchId, certificateNumber: nextCert } },
      });
      if (dup) {
        res.status(409).json({ error: 'Duplicate certificate number in this church.' });
        return;
      }
    }

    const updated = await prisma.funeralRecord.update({
      where: { id },
      data: {
        deceasedName: b.deceasedName !== undefined ? String(b.deceasedName).trim() : undefined,
        dateOfDeath: b.dateOfDeath !== undefined ? new Date(b.dateOfDeath) : undefined,
        funeralDate: b.funeralDate !== undefined ? (b.funeralDate ? new Date(b.funeralDate) : null) : undefined,
        funeralVenue: b.funeralVenue !== undefined ? (b.funeralVenue ? String(b.funeralVenue).trim() : null) : undefined,
        burialLocation: b.burialLocation !== undefined ? (b.burialLocation ? String(b.burialLocation).trim() : null) : undefined,
        officiatingPastor: b.officiatingPastor !== undefined ? (b.officiatingPastor ? String(b.officiatingPastor).trim() : null) : undefined,
        certificateNumber: nextCert,
        nextOfKinName: b.nextOfKinName !== undefined ? (b.nextOfKinName ? String(b.nextOfKinName).trim() : null) : undefined,
        nextOfKinContact: b.nextOfKinContact !== undefined ? (b.nextOfKinContact ? String(b.nextOfKinContact).trim() : null) : undefined,
        remarks: b.remarks !== undefined ? (b.remarks ? String(b.remarks).trim() : null) : undefined,
      },
    });
    res.json(updated);
  } catch (err) {
    console.error('update funeral record error:', err);
    res.status(500).json({ error: 'Failed to update funeral record' });
  }
});

router.patch('/funeral/:id/archive', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.funeralRecord.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Funeral record not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    const archived = await prisma.funeralRecord.update({
      where: { id },
      data: { isArchived: req.body?.isArchived !== undefined ? Boolean(req.body.isArchived) : true },
    });
    res.json(archived);
  } catch (err) {
    console.error('archive funeral record error:', err);
    res.status(500).json({ error: 'Failed to archive funeral record' });
  }
});

router.delete('/funeral/:id', requireAuth, enforceTenantScope, requireRole(...ALLOWED_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.funeralRecord.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Funeral record not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    await prisma.funeralRecord.delete({ where: { id } });
    res.json({ deleted: true, id });
  } catch (err) {
    console.error('delete funeral record error:', err);
    res.status(500).json({ error: 'Failed to delete funeral record' });
  }
});

export default router;
