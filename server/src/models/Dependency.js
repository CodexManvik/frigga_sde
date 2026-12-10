import mongoose from 'mongoose';

// An edge meaning "`from` calls / needs `to`".
const dependencySchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    to: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      validate: {
        validator(value) {
          return !this.from || !value || !this.from.equals(value);
        },
        message: 'A service cannot depend on itself',
      },
    },
    type: { type: String, required: true, enum: ['sync', 'async', 'datastore'] },
    critical: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (doc, ret) => {
        delete ret._id;
        return ret;
      },
    },
  },
);

// At most one edge per (from, to) pair.
dependencySchema.index({ from: 1, to: 1 }, { unique: true });

export const Dependency = mongoose.model('Dependency', dependencySchema);
