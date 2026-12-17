
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    unique: true
  },
  password: { type: String, required: true },
  university: { type: String, default: '' },
  division: { type: String, enum: ['A', 'B', 'C'], default: 'A' },
  role: {
    type: String,
    enum: ['participant', 'organizer', 'admin', 'judge'],
    default: 'participant'
  }
}, { timestamps: true });

const eventSchema = new mongoose.Schema({
  code: {
    type: String,
    required: true,
    uppercase: true,
    trim: true,
    unique: true,
    immutable: true,
    match: /^[A-Z0-9]+$/
  },
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  format: {
    type: String,
    enum: ['Workshop', 'Competition'],
    required: true
  },
  capacity: {
    type: Number,
    required: true,
    min: 1,
    max: 24,
    validate: Number.isInteger
  },
  fee: {
    type: Number,
    required: true,
    min: 0,
    max: 4500,
    validate: Number.isInteger
  },
  opening: { type: Date, required: true },
  closing: { type: Date, required: true },
  published: { type: Boolean, default: false },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, { timestamps: true });

eventSchema.pre('validate', function () {
  if (this.opening && this.closing &&
      this.opening >= this.closing) {
    this.invalidate('closing', 'Closing must be after opening.');
  }
});

const festivalSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  firstDate: {
    type: String,
    required: true,
    match: /^\d{4}-\d{2}-\d{2}$/
  },
  clock: {
    type: Date,
    required: true,
    validate: {
      validator: function (value) {
        return value.getUTCSeconds() === 0 &&
          value.getUTCMilliseconds() === 0;
      },
      message: 'Festival clock must use one-minute precision.'
    }
  },
  datesLocked: {
    type: Boolean,
    default: false
  }
}, { timestamps: true });


export const User = mongoose.model('User', userSchema);
export const Event = mongoose.model('Event', eventSchema);
export const Festival = mongoose.model('Festival', festivalSchema);
