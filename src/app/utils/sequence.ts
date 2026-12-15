/**
 * Atomic, human-friendly id series (MH-1060, Q-2090, addr-100 …).
 *
 * One `$inc` on a counter document per id: no full-collection scan, and two
 * concurrent requests can never be handed the same number.
 */
import { Schema, model } from 'mongoose';

const counterSchema = new Schema(
  { _id: { type: String, required: true }, seq: { type: Number, required: true } },
  { versionKey: false },
);
const Counter = model('Counter', counterSchema);

export async function nextSequence(name: string, start: number): Promise<number> {
  // Seed the counter at start-1 if it does not exist yet (no-op otherwise).
  await Counter.updateOne({ _id: name }, { $setOnInsert: { seq: start - 1 } }, { upsert: true });
  const doc = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { returnDocument: 'after' },
  ).lean();
  return doc!.seq;
}

export const nextId = async (prefix: string, start: number) =>
  `${prefix}${await nextSequence(prefix, start)}`;
