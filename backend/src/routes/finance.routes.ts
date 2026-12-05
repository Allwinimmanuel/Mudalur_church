import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';

const router = Router();
const FINANCE_ROLES = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'] as const;

function getAuthChurchId(req: Request): number | undefined {
  return (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
}

// Offerings
router.get('/offerings', requireAuth, enforceTenantScope, requireRole(...FINANCE_ROLES), async (req: Request, res: Response) => {
  try {
    const authChurchId = getAuthChurchId(req);
    const { category, startDate, endDate } = req.query as Record<string, string>;
    const offerings = await prisma.offering.findMany({
      where: {
        ...(authChurchId != null ? { churchId: authChurchId } : {}),
        ...(category ? { category } : {}),
        ...(startDate || endDate
          ? {
              offeringDate: {
                ...(startDate ? { gte: new Date(startDate) } : {}),
                ...(endDate ? { lte: new Date(endDate) } : {}),
              },
            }
          : {}),
      },
      orderBy: { offeringDate: 'desc' },
    });
    res.json(offerings);
  } catch (err) {
    console.error('get offerings error:', err);
    res.status(500).json({ error: 'Failed to fetch offerings' });
  }
});

router.post('/offerings', requireAuth, enforceTenantScope, requireRole(...FINANCE_ROLES), async (req: Request, res: Response) => {
  try {
    const authChurchId = getAuthChurchId(req);
    if (req.body.churchId !== undefined && req.body.churchId !== null && authChurchId != null && Number(req.body.churchId) !== authChurchId) {
      res.status(403).json({ error: 'Cannot specify another churchId' });
      return;
    }
    if (req.user?.role !== 'SUPER_ADMIN' && authChurchId == null) {
      res.status(403).json({ error: 'Authorized church could not be resolved' });
      return;
    }
    const { amount, category, paymentMethod, offeringDate, notes } = req.body;
    if (!amount || !category || !paymentMethod || !offeringDate) {
      res.status(400).json({ error: 'amount, category, paymentMethod, and offeringDate are required' });
      return;
    }
    const offering = await prisma.offering.create({
      data: {
        churchId: authChurchId ?? null,
        amount: Number(amount),
        category: String(category).trim(),
        paymentMethod: String(paymentMethod).trim(),
        offeringDate: new Date(offeringDate),
        notes: notes ? String(notes).trim() : null,
      },
    });
    res.status(201).json(offering);
  } catch (err) {
    console.error('create offering error:', err);
    res.status(500).json({ error: 'Failed to record offering' });
  }
});

// Expenses
router.get('/expenses', requireAuth, enforceTenantScope, requireRole(...FINANCE_ROLES), async (req: Request, res: Response) => {
  try {
    const authChurchId = getAuthChurchId(req);
    const { category, search, includeArchived } = req.query as Record<string, string>;
    const expenses = await prisma.expense.findMany({
      where: {
        ...(authChurchId != null ? { churchId: authChurchId } : {}),
        ...(includeArchived === 'true' ? {} : { isArchived: false }),
        ...(category ? { category } : {}),
        ...(search ? { description: { contains: search } } : {}),
      },
      orderBy: { expenseDate: 'desc' },
    });
    res.json(expenses);
  } catch (err) {
    console.error('get expenses error:', err);
    res.status(500).json({ error: 'Failed to fetch expenses' });
  }
});

router.post('/expenses', requireAuth, enforceTenantScope, requireRole(...FINANCE_ROLES), async (req: Request, res: Response) => {
  try {
    const authChurchId = getAuthChurchId(req);
    if (req.body.churchId !== undefined && req.body.churchId !== null && authChurchId != null && Number(req.body.churchId) !== authChurchId) {
      res.status(403).json({ error: 'Cannot specify another churchId' });
      return;
    }
    if (req.user?.role !== 'SUPER_ADMIN' && authChurchId == null) {
      res.status(403).json({ error: 'Authorized church could not be resolved' });
      return;
    }
    const { category, description, amount, paymentMethod, expenseDate, notes } = req.body;
    if (!category || !description || !amount || !paymentMethod || !expenseDate) {
      res.status(400).json({ error: 'category, description, amount, paymentMethod, and expenseDate are required' });
      return;
    }
    const expense = await prisma.expense.create({
      data: {
        churchId: authChurchId ?? null,
        category: String(category).trim(),
        description: String(description).trim(),
        amount: Number(amount),
        paymentMethod: String(paymentMethod).trim(),
        expenseDate: new Date(expenseDate),
        notes: notes ? String(notes).trim() : null,
      },
    });
    res.status(201).json(expense);
  } catch (err) {
    console.error('create expense error:', err);
    res.status(500).json({ error: 'Failed to record expense' });
  }
});

router.put('/expenses/:id', requireAuth, enforceTenantScope, requireRole(...FINANCE_ROLES), async (req: Request, res: Response) => {
  try {
    const authChurchId = getAuthChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Expense not found' });
      return;
    }
    if (authChurchId != null && existing.churchId !== authChurchId) {
      res.status(403).json({ error: 'Cross-church access denied' });
      return;
    }
    const { category, description, amount, paymentMethod, expenseDate, notes, isArchived } = req.body;
    const updated = await prisma.expense.update({
      where: { id },
      data: {
        ...(category !== undefined ? { category: String(category).trim() } : {}),
        ...(description !== undefined ? { description: String(description).trim() } : {}),
        ...(amount !== undefined ? { amount: Number(amount) } : {}),
        ...(paymentMethod !== undefined ? { paymentMethod: String(paymentMethod).trim() } : {}),
        ...(expenseDate !== undefined ? { expenseDate: new Date(expenseDate) } : {}),
        ...(notes !== undefined ? { notes: notes ? String(notes).trim() : null } : {}),
        ...(isArchived !== undefined ? { isArchived: Boolean(isArchived) } : {}),
      },
    });
    res.json(updated);
  } catch (err) {
    console.error('update expense error:', err);
    res.status(500).json({ error: 'Failed to update expense' });
  }
});

router.patch('/expenses/:id/archive', requireAuth, enforceTenantScope, requireRole(...FINANCE_ROLES), async (req: Request, res: Response) => {
  try {
    const authChurchId = getAuthChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Expense not found' });
      return;
    }
    if (authChurchId != null && existing.churchId !== authChurchId) {
      res.status(403).json({ error: 'Cross-church access denied' });
      return;
    }
    const updated = await prisma.expense.update({ where: { id }, data: { isArchived: true } });
    res.json(updated);
  } catch (err) {
    console.error('archive expense error:', err);
    res.status(500).json({ error: 'Failed to archive expense' });
  }
});

// Financial Summary
router.get('/summary', requireAuth, enforceTenantScope, requireRole(...FINANCE_ROLES), async (req: Request, res: Response) => {
  try {
    const authChurchId = getAuthChurchId(req);
    const scope = authChurchId != null ? { churchId: authChurchId } : {};
    const [offerings, donations, expenses] = await Promise.all([
      prisma.offering.findMany({ where: scope }),
      prisma.donation.findMany({ where: scope }),
      prisma.expense.findMany({ where: { ...scope, isArchived: false } }),
    ]);

    const totalOfferings = offerings.reduce((sum, o) => sum + Number(o.amount), 0);
    const totalDonations = donations.reduce((sum, d) => sum + Number(d.amount), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const netBalance = totalOfferings + totalDonations - totalExpenses;

    res.json({
      totalOfferings,
      totalDonations,
      totalExpenses,
      netBalance,
      counts: { offerings: offerings.length, donations: donations.length, expenses: expenses.length },
    });
  } catch (err) {
    console.error('finance summary error:', err);
    res.status(500).json({ error: 'Failed to compute financial summary' });
  }
});

// CSV Export
router.get('/report/csv', requireAuth, enforceTenantScope, requireRole(...FINANCE_ROLES), async (req: Request, res: Response) => {
  try {
    const authChurchId = getAuthChurchId(req);
    const scope = authChurchId != null ? { churchId: authChurchId } : {};
    const [offerings, donations, expenses] = await Promise.all([
      prisma.offering.findMany({ where: scope }),
      prisma.donation.findMany({ where: scope }),
      prisma.expense.findMany({ where: { ...scope, isArchived: false } }),
    ]);

    const rows = [
      'Type,Date,Category,Description,PaymentMethod,Amount',
      ...offerings.map((o) => `Offering,${o.offeringDate.toISOString().slice(0, 10)},${o.category},,${o.paymentMethod},${o.amount}`),
      ...donations.map((d) => `Donation,${d.donationDate.toISOString().slice(0, 10)},${d.purpose},${d.donorName},${d.paymentMethod},${d.amount}`),
      ...expenses.map((e) => `Expense,${e.expenseDate.toISOString().slice(0, 10)},${e.category},${e.description},${e.paymentMethod},-${e.amount}`),
    ];
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="finance-report.csv"');
    res.send(rows.join('\n'));
  } catch (err) {
    console.error('finance csv error:', err);
    res.status(500).json({ error: 'Failed to export finance CSV' });
  }
});

export default router;
