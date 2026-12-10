import mongoose from 'mongoose';

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const LIFECYCLES = ['experimental', 'production', 'deprecated'];

const urlValidator = {
  validator: (value) => URL.canParse(value),
  message: (props) => `${props.path} must be a valid URL`,
};

const serviceSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
      match: SLUG_PATTERN,
    },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    description: { type: String, maxlength: 500 },
    tier: { type: Number, required: true, enum: [1, 2, 3] },
    ownerTeam: { type: String, required: true, trim: true },
    onCall: { type: String, trim: true },
    repoUrl: { type: String, trim: true, validate: urlValidator },
    runbookUrl: { type: String, trim: true, validate: urlValidator },
    lifecycle: { type: String, enum: LIFECYCLES, default: 'production' },
    tags: {
      type: [String],
      validate: {
        validator: (tags) => tags.length <= 10,
        message: 'tags can have at most 10 entries',
      },
    },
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

export const Service = mongoose.model('Service', serviceSchema);
