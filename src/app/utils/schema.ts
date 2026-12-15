/**
 * Shared Mongoose schema options.
 *
 * Every document carries the app's own string `id`. Mongo's `_id`, and the
 * internal `created`/`modified` timestamps used for sorting, are stripped from
 * JSON so API responses keep the exact shape the clients were built against.
 */
type Ret = Record<string, unknown>;

export const schemaOptions = (...hidden: string[]) => ({
  versionKey: false as const,
  timestamps: { createdAt: 'created' as const, updatedAt: 'modified' as const },
  toJSON: {
    transform(_doc: unknown, ret: Ret) {
      delete ret._id;
      delete ret.created;
      delete ret.modified;
      for (const key of hidden) delete ret[key];
      return ret;
    },
  },
});

/** Same stripping for `.lean()` / aggregate results. */
export const clean = <T extends Ret>(doc: T, ...hidden: string[]): T => {
  const { _id, created, modified, ...rest } = doc;
  void _id;
  void created;
  void modified;
  for (const key of hidden) delete (rest as Ret)[key];
  return rest as T;
};
