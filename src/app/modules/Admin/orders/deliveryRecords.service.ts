/**
 * Proof-of-delivery photos and driver notes for the admin.
 *
 * The driver app writes proofs and issue reports onto the Delivery document; the
 * admin's own ProofPhoto / DriverNote collections hold anything entered from the
 * dashboard. The admin sees both, newest first.
 */
import { Delivery } from '../../Delivery/delivery.model';
import { DriverNote, ProofPhoto } from '../admin.model';

type Any = Record<string, any>;

const TINTS = ['#2e90fa', '#22d3ee', '#22c55e', '#f5a524', '#a78bfa', '#f04452'];
const tint = (key: string) => TINTS[[...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % TINTS.length];

/** Driver-app issue label → admin note type. */
const ISSUE_TYPE: Record<string, string> = {
  'damaged equipment': 'damage',
  'customer unavailable': 'unavailable',
  'wrong address': 'issue',
  'access blocked': 'issue',
};

const toTime = (v: unknown) => {
  const t = new Date(String(v ?? '')).getTime();
  return Number.isFinite(t) ? t : 0;
};
const isoOrRaw = (v: unknown) => {
  const t = toTime(v);
  return t ? new Date(t).toISOString() : String(v ?? '');
};
const addressLine = (a: Any | null | undefined) => [a?.line1, a?.city, a?.state].filter(Boolean).join(', ');
const stripId = ({ _id, ...rest }: Any) => (void _id, rest);

export const DeliveryRecordsService = {
  async listProofPhotos() {
    const [deliveries, manual] = await Promise.all([
      Delivery.find({ proofOfDelivery: { $ne: null } }).lean(),
      ProofPhoto.find().lean(),
    ]);
    const fromApp = deliveries.map((d) => {
      const proof = (d.proofOfDelivery ?? {}) as Any;
      return {
        id: `pod-${d.id}`,
        orderId: d.orderId,
        driverId: d.driverId ?? '',
        driver: d.driverName ?? 'Driver',
        contractor: d.company ?? d.contractorName ?? '',
        address: addressLine(d.address as Any) || d.jobSite || '',
        deliveredAt: isoOrRaw(proof.signedAt ?? proof.at ?? d.completedAt),
        signedBy: proof.recipientName ?? proof.signedBy ?? '',
        photos: Array.isArray(proof.photos) ? proof.photos : [],
        notes: proof.notes ?? '',
        color: tint(d.id),
        source: 'app',
      };
    });
    const seen = new Set(fromApp.map((p) => p.orderId));
    const rows = [...fromApp, ...manual.filter((p) => !seen.has(p.orderId)).map(stripId)];
    return rows.sort((a, b) => toTime(b.deliveredAt) - toTime(a.deliveredAt));
  },

  async listDriverNotes() {
    const [deliveries, manual] = await Promise.all([
      Delivery.find({ $or: [{ issue: { $ne: null } }, { 'proofOfDelivery.notes': { $nin: [null, ''] } }] }).lean(),
      DriverNote.find().lean(),
    ]);
    const fromApp: Any[] = [];
    for (const d of deliveries) {
      const issue = d.issue as Any | null;
      if (issue) {
        fromApp.push({
          id: `issue-${d.id}`,
          orderId: d.orderId,
          driverId: d.driverId ?? '',
          driver: d.driverName ?? 'Driver',
          type: ISSUE_TYPE[String(issue.type ?? '').toLowerCase()] ?? 'general',
          text: [issue.type, issue.notes].filter(Boolean).join(': '),
          at: isoOrRaw(issue.reportedAt),
          source: 'app',
        });
      }
      const proofNotes = (d.proofOfDelivery as Any | null)?.notes;
      if (proofNotes) {
        fromApp.push({
          id: `podnote-${d.id}`,
          orderId: d.orderId,
          driverId: d.driverId ?? '',
          driver: d.driverName ?? 'Driver',
          type: 'general',
          text: String(proofNotes),
          at: isoOrRaw((d.proofOfDelivery as Any).signedAt ?? d.completedAt),
          source: 'app',
        });
      }
    }
    const rows = [...fromApp, ...manual.map(stripId)];
    return rows.sort((a, b) => toTime(b.at) - toTime(a.at));
  },
};
