
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Event } from './models.js';
import { auth, allow, safeUser } from './middleware.js';
import {
  eventState,
  getFestival,
  validateEvent,
  checkWorkshopOverlap
} from './policy.js';

const r = Router();

const tokenFor = u =>
  jwt.sign(
    { id: u._id },
    process.env.JWT_SECRET,
    { expiresIn: '12h' }
  );

const fail = (res, e) =>
  res.status(400).json({ message: e.message || 'Request failed.' });


// LOGIN
r.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email?.trim() || !password) {
      throw Error('Enter your email and password.');
    }

    const u = await User.findOne({
      email: email.trim().toLowerCase()
    });

    if (!u || !(await bcrypt.compare(password, u.password))) {
      throw Error('Invalid email or password.');
    }

    res.json({
      token: tokenFor(u),
      user: safeUser(u)
    });

  } catch (e) {
    fail(res, e);
  }
});


// REGISTER PARTICIPANT
r.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password, university, division } = req.body;

    if (
      !name?.trim() ||
      !email?.trim() ||
      !password ||
      password.length < 8 ||
      !university?.trim() ||
      !['A', 'B', 'C'].includes(division)
    ) {
      throw Error('Enter all fields; password must be at least 8 characters.');
    }

    if (await User.findOne({ email: email.trim().toLowerCase() })) {
      throw Error('Email is already registered.');
    }

    const u = await User.create({
      name,
      email: email.trim().toLowerCase(),
      password: await bcrypt.hash(password, 12),
      university,
      division,
      role: 'participant'
    });

    res.status(201).json({
      token: tokenFor(u),
      user: safeUser(u)
    });

  } catch (e) {
    fail(res, e);
  }
});


// GET FESTIVAL
r.get('/festival', async (req, res) => {
  try {
    const f = await getFestival();
    res.json(f);
  } catch (e) {
    fail(res, e);
  }
});


// UPDATE FESTIVAL SETTINGS
r.put('/festival', auth, allow('admin'), async (req, res) => {
  try {
    const f = await getFestival();

    const title = String(req.body.title || '').trim();
    const firstDate = String(req.body.firstDate || '');
    const clock = new Date(req.body.clock);

    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(firstDate)) {
      throw Error('Enter a valid festival title and first date.');
    }

    const dateParts = firstDate.split('-').map(Number);

    const checkDate = new Date(Date.UTC(
      dateParts[0],
      dateParts[1] - 1,
      dateParts[2]
    ));

    if (
      checkDate.getUTCFullYear() !== dateParts[0] ||
      checkDate.getUTCMonth() !== dateParts[1] - 1 ||
      checkDate.getUTCDate() !== dateParts[2]
    ) {
      throw Error('Enter a valid calendar date.');
    }

    if (
      isNaN(clock) ||
      clock.getUTCSeconds() !== 0 ||
      clock.getUTCMilliseconds() !== 0
    ) {
      throw Error('Festival clock must use one-minute precision.');
    }

    const hasPublishedEvent = await Event.exists({ published: true });

    if (hasPublishedEvent) {
      f.datesLocked = true;
    }

    if (f.datesLocked && firstDate !== f.firstDate) {
      await f.save();
      throw Error('Festival dates are locked after the first event publication.');
    }

    if (f.clock && clock < f.clock) {
      throw Error('Festival clock can only advance.');
    }

    if (f.firstDate && firstDate !== f.firstDate) {
      const first = new Date(`${firstDate}T00:00:00+05:00`);
      const ev = await Event.find();

      if (ev.some(e =>
        !(new Date(e.opening) < new Date(e.closing) &&
          new Date(e.closing) < first)
      )) {
        throw Error('Date change would invalidate existing events.');
      }
    }

    f.title = title;
    f.firstDate = firstDate;
    f.clock = clock;

    await f.save();
    res.json(f);

  } catch (e) {
    fail(res, e);
  }
});


// ADVANCE FESTIVAL CLOCK
r.post('/festival/advance', auth, allow('admin'), async (req, res) => {
  try {
    const f = await getFestival();
    const d = new Date(req.body.clock);

    if (
      isNaN(d) ||
      d.getUTCSeconds() !== 0 ||
      d.getUTCMilliseconds() !== 0
    ) {
      throw Error('Enter a valid time with one-minute precision.');
    }

    if (d <= f.clock) {
      throw Error('Choose a later date and time.');
    }

    f.clock = d;
    await f.save();

    res.json(f);

  } catch (e) {
    fail(res, e);
  }
});


// PUBLIC EVENTS
r.get('/events', async (req, res) => {
  const f = await getFestival();
  const q = String(req.query.q || '').trim();

  const filter = { published: true };

  if (req.query.format) {
    filter.format = req.query.format;
  }

  const all = await Event.find(filter).populate('owner', 'name');

  let items = all
    .filter(e => !q || e.title.toLowerCase().includes(q.toLowerCase()))
    .map(e => ({
      ...e.toObject(),
      state: eventState(e, f.clock),
      organizer: e.owner?.name || 'Organizer'
    }));

  if (req.query.state) {
    items = items.filter(e => e.state === req.query.state);
  }

  const sort = req.query.sort || 'default';

  if (sort === 'fee-asc' || sort === 'fee-desc') {
    items.sort((a, b) =>
      (sort === 'fee-asc' ? a.fee - b.fee : b.fee - a.fee) ||
      a.code.localeCompare(b.code)
    );
  } else if (sort === 'closing-asc' || sort === 'closing-desc') {
    items.sort((a, b) =>
      (sort === 'closing-asc'
        ? +new Date(a.closing) - +new Date(b.closing)
        : +new Date(b.closing) - +new Date(a.closing)) ||
      a.code.localeCompare(b.code)
    );
  } else {
    items.sort((a, b) =>
      ({ Upcoming: 0, Open: 1, Closed: 2 }[a.state] -
        { Upcoming: 0, Open: 1, Closed: 2 }[b.state]) ||
      (+new Date(a.closing) - +new Date(b.closing)) ||
      a.code.localeCompare(b.code)
    );
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const total = items.length;

  res.json({
    items: items.slice((page - 1) * 6, page * 6),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / 6))
  });
});


// EVENT DETAILS
r.get('/events/:code', async (req, res) => {
  const f = await getFestival();

  const e = await Event.findOne({
    code: req.params.code.toUpperCase(),
    published: true
  }).populate('owner', 'name');

  if (!e) {
    return res.status(404).json({ message: 'Event not found.' });
  }

  res.json({
    ...e.toObject(),
    state: eventState(e, f.clock),
    organizer: e.owner?.name || 'Organizer'
  });
});


// ORGANIZER EVENTS
r.get('/my/events', auth, allow('organizer', 'admin'), async (req, res) => {
  const f = await getFestival();

  const filter = req.user.role === 'admin'
    ? {}
    : { owner: req.user._id };

  const docs = await Event.find(filter).populate('owner', 'name');

  res.json(
    docs.map(e => ({
      ...e.toObject(),
      state: eventState(e, f.clock)
    }))
  );
});


// CREATE EVENT
r.post('/events', auth, allow('organizer'), async (req, res) => {
  try {
    const data = await validateEvent(req.body);

    if (await Event.findOne({ code: data.code })) {
      throw Error('Event code already exists.');
    }

    const e = await Event.create({
      ...data,
      owner: req.user._id,
      published: false
    });

    res.status(201).json(e);

  } catch (e) {
    fail(res, e);
  }
});


// EDIT EVENT
r.patch('/events/:id', auth, allow('organizer'), async (req, res) => {
  try {
    const e = await Event.findById(req.params.id);

    if (!e) {
      throw Error('Event not found.');
    }

    if (String(e.owner) !== String(req.user._id)) {
      throw Error('Only the event owner may edit it.');
    }

    const f = await getFestival();
    const state = eventState(e, f.clock);

    let data;

    if (e.published && state !== 'Upcoming') {
      if (Object.keys(req.body).some(k =>
        !['title', 'description'].includes(k)
      )) {
        throw Error('After opening, only title and description can be edited.');
      }

      data = {
        title: String(req.body.title || '').trim(),
        description: String(req.body.description || '').trim()
      };

      if (!data.title || !data.description) {
        throw Error('Title and description are required.');
      }

    } else {
      data = await validateEvent({
        ...req.body,
        code: e.code
      }, e);
    }

    if (e.published) {
      await checkWorkshopOverlap(
        { ...e.toObject(), ...data },
        e._id
      );
    }

    Object.assign(e, data);
    await e.save();

    res.json(e);

  } catch (e) {
    fail(res, e);
  }
});


// PUBLISH EVENT
r.post('/events/:id/publish', auth, allow('organizer'), async (req, res) => {
  try {
    const e = await Event.findById(req.params.id);

    if (!e || String(e.owner) !== String(req.user._id)) {
      throw Error('Only the event owner may publish this event.');
    }

    const f = await getFestival();

    if (f.clock >= e.opening) {
      throw Error('Publication is allowed only before opening.');
    }

    await checkWorkshopOverlap(e.toObject(), e._id);

    e.published = true;
    await e.save();

    f.datesLocked = true;
    await f.save();

    res.json(e);

  } catch (e) {
    fail(res, e);
  }
});


// UNPUBLISH EVENT
r.post('/events/:id/unpublish', auth, allow('organizer'), async (req, res) => {
  try {
    const e = await Event.findById(req.params.id);

    if (!e || String(e.owner) !== String(req.user._id)) {
      throw Error('Only the event owner may unpublish this event.');
    }

    const f = await getFestival();

    if (f.clock >= e.opening) {
      throw Error('Unpublication is allowed only before opening.');
    }

    e.published = false;
    await e.save();

    res.json(e);

  } catch (e) {
    fail(res, e);
  }
});


// HOME

r.get('/home', async (req, res) => {
  try {
    const f = await getFestival();

    const published = await Event.find({
      published: true
    }).populate('owner', 'name');

    const deadlines = published
      .filter(e => new Date(e.closing) > new Date(f.clock))
      .sort((a, b) =>
        new Date(a.closing) - new Date(b.closing) ||
        a.code.localeCompare(b.code)
      )
      .slice(0, 3);

    res.json({
      festival: {
        title: f.title,
        firstDate: f.firstDate,
        clock: f.clock
      },
      profileId: f._id.toString(),
      publishedCount: published.length,
      deadlines: deadlines.map(e => ({
        code: e.code,
        title: e.title,
        closing: e.closing
      }))
    });

  } catch (error) {
    res.status(500).json({
      message: error.message || 'Could not load festival information.'
    });
  }
});

// UPDATE PARTICIPANT PROFILE
r.patch('/me', auth, allow('participant'), async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const university = String(req.body.university || '').trim();

    if (!name || !university) {
      throw Error('Name and university are required.');
    }

    req.user.name = name;
    req.user.university = university;

    await req.user.save();

    res.json({
      message: 'Profile updated successfully.',
      user: safeUser(req.user)
    });

  } catch (e) {
    fail(res, e);
  }
});



// PARTICIPANT DASHBOARD
r.get('/dashboard/participant', auth, allow('participant'), async (req, res) => {
  const f = await getFestival();
  const open = await Event.find({ published: true });

  res.json({
    user: req.user,
    openEvents: open
      .filter(e => eventState(e, f.clock) === 'Open')
      .map(e => ({
        ...e.toObject(),
        state: 'Open'
      }))
  });
});


// ORGANIZER DASHBOARD
r.get('/dashboard/organizer', auth, allow('organizer'), async (req, res) => {
  const f = await getFestival();
  const es = await Event.find({ owner: req.user._id });

  const counts = {
    Draft: 0,
    Upcoming: 0,
    Open: 0,
    Closed: 0
  };

  es.forEach(e => counts[eventState(e, f.clock)]++);

  res.json({
    counts,
    events: es.map(e => ({
      ...e.toObject(),
      state: eventState(e, f.clock)
    }))
  });
});


// ADMIN DASHBOARD
r.get('/dashboard/admin', auth, allow('admin'), async (req, res) => {
  const f = await getFestival();
  const users = await User.find();
  const events = await Event.find();

  const roles = {
    participant: 0,
    organizer: 0,
    admin: 0,
    judge: 0
  };

  users.forEach(u => roles[u.role]++);

  const states = {
    Draft: 0,
    Upcoming: 0,
    Open: 0,
    Closed: 0
  };

  events.forEach(e => states[eventState(e, f.clock)]++);

  res.json({
    roles,
    states,
    festival: f
  });
});


// MANAGE USERS
r.get('/users', auth, allow('admin'), async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const role = req.query.role || '';

  const us = await User.find()
    .select('-password')
    .sort({ name: 1 });

  res.json(
    us.filter(u =>
      (!q ||
        u.name.toLowerCase().includes(q) ||
        u.email.includes(q)) &&
      (!role || u.role === role)
    )
  );
});


// CREATE ORGANIZER OR JUDGE
r.post('/users', auth, allow('admin'), async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (
      !name?.trim() ||
      !email?.trim() ||
      !password ||
      password.length < 8 ||
      !['organizer', 'judge'].includes(role)
    ) {
      throw Error(
        'Enter name, email, password (8+ characters), and Organizer or Judge role.'
      );
    }

    const normalized = email.trim().toLowerCase();

    if (await User.findOne({ email: normalized })) {
      throw Error('Email is already used by another role.');
    }

    const u = await User.create({
      name,
      email: normalized,
      password: await bcrypt.hash(password, 12),
      role
    });

    res.status(201).json(safeUser(u));

  } catch (e) {
    fail(res, e);
  }
});

export default r;
