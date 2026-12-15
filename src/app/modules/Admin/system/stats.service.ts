/** Revenue / AOV / volume analytics for the admin dashboard, from real orders. */
import { Order } from '../../Order/order.model';

const WEEK = 7 * 24 * 60 * 60 * 1000;
const weekLabel = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const monthLabel = (d: Date) => d.toLocaleDateString('en-US', { month: 'short' });

export async function getStats() {
  const orders = await Order.find({}, { createdAt: 1, total: 1, items: 1, status: 1 }).lean();
  const now = Date.now();
  const parsed = orders
    .map((o) => ({
      t: new Date(o.createdAt ?? '').getTime(),
      total: Number(o.total) || 0,
      items: (o.items ?? []) as Record<string, any>[],
    }))
    .filter((o) => Number.isFinite(o.t));

  const weekly = Array.from({ length: 12 }, (_, k) => {
    const end = now - (11 - k) * WEEK;
    const bucket = parsed.filter((o) => o.t > end - WEEK && o.t <= end);
    const revenue = bucket.reduce((s, o) => s + o.total, 0);
    return {
      label: weekLabel(new Date(end)),
      revenue,
      orders: bucket.length,
      aov: bucket.length ? Math.round(revenue / bucket.length) : 0,
    };
  });

  const base = new Date();
  const monthly = Array.from({ length: 6 }, (_, k) => {
    const from = new Date(base.getFullYear(), base.getMonth() - (5 - k), 1);
    const to = new Date(base.getFullYear(), base.getMonth() - (5 - k) + 1, 1);
    const bucket = parsed.filter((o) => o.t >= from.getTime() && o.t < to.getTime());
    return { label: monthLabel(from), revenue: bucket.reduce((s, o) => s + o.total, 0) };
  });

  const counts = new Map<string, number>();
  for (const o of parsed)
    for (const it of o.items) {
      const name = String(it.name ?? 'Unknown');
      counts.set(name, (counts.get(name) ?? 0) + (Number(it.quantity) || 1));
    }
  const topSystems = [...counts.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const totalRevenue = parsed.reduce((s, o) => s + o.total, 0);
  return {
    summary: {
      totalRevenue,
      orders: orders.length,
      avgOrderValue: orders.length ? Math.round(totalRevenue / orders.length) : 0,
      completed: orders.filter((o) => ['Delivered', 'completed'].includes(o.status ?? '')).length,
    },
    revenue: {
      weekly: weekly.map((w) => ({ label: w.label, value: w.revenue })),
      monthly: monthly.map((m) => ({ label: m.label, value: m.revenue })),
    },
    aov: { weekly: weekly.map((w) => ({ label: w.label, value: w.aov })) },
    deliveryVolume: weekly.map((w) => ({ label: w.label, value: w.orders })),
    topSystems,
  };
}
