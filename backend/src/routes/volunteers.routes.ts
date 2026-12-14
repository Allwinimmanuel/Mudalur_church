import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';

const router = Router();
const ADMIN_ROLES = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'] as const;

function getChurchId(req: Request): number | undefined {
  return (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
}

// Departments
router.get('/departments', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const departments = await prisma.volunteerDepartment.findMany({
      where: churchId ? { churchId } : {},
      orderBy: { name: 'asc' },
    });
    res.json({ departments });
  } catch {
    res.status(500).json({ error: 'Failed to load departments' });
  }
});

router.post('/departments', requireAuth, enforceTenantScope, requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const name = String(req.body.name || '').trim();
    if (!churchId || !name) {
      res.status(400).json({ error: 'Department name and authorized church are required' });
      return;
    }
    const department = await prisma.volunteerDepartment.create({
      data: { churchId, name, description: req.body.description || null },
    });
    res.status(201).json({ department });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      res.status(409).json({ error: 'Department already exists in this church' });
      return;
    }
    res.status(500).json({ error: 'Failed to create department' });
  }
});

// Volunteer Memberships
router.get('/memberships', requireAuth, enforceTenantScope, requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const memberships = await prisma.volunteerMembership.findMany({
      where: churchId ? { churchId } : {},
      include: { department: true },
      orderBy: { createdAt: 'desc' },
    });
    const memberIds = Array.from(new Set(memberships.map((m) => m.memberId)));
    const memberRows = memberIds.length
      ? await prisma.member.findMany({
          where: { id: { in: memberIds } },
          select: { id: true, fullName: true, phone: true },
        })
      : [];
    const memberMap = new Map(memberRows.map((m) => [m.id, m]));
    res.json({
      memberships: memberships.map((m) => ({
        ...m,
        member: memberMap.get(m.memberId) || null,
      })),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load volunteer memberships' });
  }
});

router.post('/memberships', requireAuth, enforceTenantScope, requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const departmentId = Number(req.body.departmentId);
    const memberId = Number(req.body.memberId);
    if (!churchId || !departmentId || !memberId) {
      res.status(400).json({ error: 'departmentId and memberId are required' });
      return;
    }
    const dept = await prisma.volunteerDepartment.findUnique({ where: { id: departmentId } });
    if (!dept || dept.churchId !== churchId) {
      res.status(403).json({ error: 'Department does not belong to authorized church' });
      return;
    }
    const membership = await prisma.volunteerMembership.create({
      data: { churchId, departmentId, memberId, role: req.body.role || null },
    });
    res.status(201).json({ membership });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      res.status(409).json({ error: 'Member is already assigned to this department' });
      return;
    }
    res.status(500).json({ error: 'Failed to assign volunteer' });
  }
});

// Assignments
router.get('/assignments', requireAuth, enforceTenantScope, requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const assignments = await prisma.volunteerAssignment.findMany({
      where: churchId ? { churchId } : {},
      include: { department: true },
      orderBy: { assignmentDate: 'asc' },
    });
    res.json({ assignments });
  } catch {
    res.status(500).json({ error: 'Failed to load assignments' });
  }
});

router.post('/assignments', requireAuth, enforceTenantScope, requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { departmentId, memberId, title, assignmentDate, startTime, endTime, notes } = req.body;
    if (!churchId || !departmentId || !memberId || !title || !assignmentDate) {
      res.status(400).json({ error: 'departmentId, memberId, title, and assignmentDate are required' });
      return;
    }
    const assignment = await prisma.volunteerAssignment.create({
      data: {
        churchId,
        departmentId: Number(departmentId),
        memberId: Number(memberId),
        title: String(title).trim(),
        assignmentDate: new Date(assignmentDate),
        startTime: startTime || null,
        endTime: endTime || null,
        notes: notes || null,
      },
    });
    res.status(201).json({ assignment });
  } catch {
    res.status(500).json({ error: 'Failed to create assignment' });
  }
});

router.patch('/departments/:id', requireAuth, enforceTenantScope, requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.volunteerDepartment.findUnique({ where: { id } });
    if (!existing || (churchId && existing.churchId !== churchId)) {
      res.status(404).json({ error: 'Department not found' });
      return;
    }
    const department = await prisma.volunteerDepartment.update({
      where: { id },
      data: {
        ...(req.body.name !== undefined ? { name: String(req.body.name).trim() } : {}),
        ...(req.body.isActive !== undefined ? { isActive: Boolean(req.body.isActive) } : {}),
      },
    });
    res.json({ department });
  } catch {
    res.status(500).json({ error: 'Failed to update department' });
  }
});

router.delete('/memberships/:id', requireAuth, enforceTenantScope, requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.volunteerMembership.findUnique({ where: { id } });
    if (!existing || (churchId && existing.churchId !== churchId)) {
      res.status(404).json({ error: 'Membership not found' });
      return;
    }
    await prisma.volunteerMembership.delete({ where: { id } });
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Failed to remove membership' });
  }
});

router.patch('/assignments/:id', requireAuth, enforceTenantScope, requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.volunteerAssignment.findUnique({ where: { id } });
    if (!existing || (churchId && existing.churchId !== churchId)) {
      res.status(404).json({ error: 'Assignment not found' });
      return;
    }
    const assignment = await prisma.volunteerAssignment.update({
      where: { id },
      data: {
        ...(req.body.status !== undefined ? { status: String(req.body.status) } : {}),
        ...(req.body.notes !== undefined ? { notes: req.body.notes } : {}),
      },
    });
    res.json({ assignment });
  } catch {
    res.status(500).json({ error: 'Failed to update assignment' });
  }
});

router.get('/my-assignments', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const member = await prisma.member.findFirst({ where: { userId: req.user!.userId } });
    if (!member || !churchId) {
      res.json({ assignments: [] });
      return;
    }
    const assignments = await prisma.volunteerAssignment.findMany({
      where: { churchId, memberId: member.id },
      include: { department: true },
      orderBy: { assignmentDate: 'asc' },
    });
    res.json({ assignments });
  } catch {
    res.status(500).json({ error: 'Failed to load my assignments' });
  }
});

// Member self-service: view joined ministry groups
router.get('/my-memberships', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const member = await prisma.member.findFirst({ where: { userId: req.user!.userId } });
    if (!member || !churchId) {
      res.json({ memberships: [] });
      return;
    }
    const memberships = await prisma.volunteerMembership.findMany({
      where: { churchId, memberId: member.id, isActive: true },
      include: { department: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ memberships });
  } catch {
    res.status(500).json({ error: 'Failed to load my ministry groups' });
  }
});

// Member self-service: join a ministry group
router.post('/join', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const departmentId = Number(req.body.departmentId);
    if (!churchId || !Number.isInteger(departmentId) || departmentId <= 0) {
      res.status(400).json({ error: 'Valid departmentId and church are required' });
      return;
    }
    const member = await prisma.member.findFirst({ where: { userId: req.user!.userId } });
    if (!member) {
      res.status(404).json({ error: 'Member profile not found' });
      return;
    }
    const dept = await prisma.volunteerDepartment.findFirst({ where: { id: departmentId, churchId } });
    if (!dept) {
      res.status(404).json({ error: 'Ministry group not found in this church' });
      return;
    }
    const existing = await prisma.volunteerMembership.findFirst({
      where: { churchId, memberId: member.id, departmentId },
    });
    const membership = existing
      ? await prisma.volunteerMembership.update({
          where: { id: existing.id },
          data: { isActive: true },
        })
      : await prisma.volunteerMembership.create({
          data: {
            churchId,
            memberId: member.id,
            departmentId,
            role: 'Volunteer',
            isActive: true,
          },
        });
    res.status(201).json({ membership });
  } catch (err) {
    console.error('join ministry error:', err);
    res.status(500).json({ error: 'Failed to join ministry group' });
  }
});

// Member self-service: leave a ministry group
router.delete('/leave/:departmentId', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const departmentId = Number(req.params.departmentId);
    const member = await prisma.member.findFirst({ where: { userId: req.user!.userId } });
    if (!member || !churchId || !Number.isInteger(departmentId)) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    await prisma.volunteerMembership.deleteMany({
      where: { churchId, memberId: member.id, departmentId },
    });
    res.json({ left: true });
  } catch {
    res.status(500).json({ error: 'Failed to leave ministry group' });
  }
});

export default router;
