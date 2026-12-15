import httpStatus from 'http-status';

import AppError from '../../errors/AppError';
import { nextId } from '../../utils/sequence';
import { AddressModel } from './address.model';

type Fields = Record<string, unknown> & { isDefault?: boolean };

export const AddressService = {
  async list(userId: string) {
    return (await AddressModel.find({ userId }).sort({ created: 1 })).map((a) => a.toJSON());
  },

  /** Create (no id) or update (id) — a single default per user is enforced. */
  async save(userId: string, fields: Fields, id?: string) {
    if (id && !(await AddressModel.exists({ id, userId }))) {
      throw new AppError(httpStatus.NOT_FOUND, 'Address not found');
    }
    const isFirst = !id && !(await AddressModel.exists({ userId }));
    if (fields.isDefault || isFirst) {
      await AddressModel.updateMany({ userId }, { $set: { isDefault: false } });
      fields.isDefault = true;
    }
    if (id) {
      const updated = await AddressModel.findOneAndUpdate(
        { id, userId },
        { $set: fields },
        { returnDocument: 'after' },
      );
      return updated!.toJSON();
    }
    const created = await AddressModel.create({ ...fields, userId, id: await nextId('addr-', 100) });
    return created.toJSON();
  },

  async remove(userId: string, id: string) {
    await AddressModel.deleteOne({ id, userId });
    return { id };
  },
};
