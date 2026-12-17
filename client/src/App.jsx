
import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams
} from 'react-router-dom';
import {
  CalendarDays,
  LogOut,
  Menu as MenuIcon,
  X,
  Cpu,
  Search
} from 'lucide-react';
import api from './api';

const C = createContext(null);
const useAuth = () => useContext(C);
const msg = e => e.response?.data?.message || e.message || 'Something went wrong.';

function Protected({ roles, children }) {
  const { user } = useAuth();

  return !user
    ? <SignIn />
    : !roles.includes(user.role)
      ? <section className="panel"><h2>Access denied</h2><p>Your account does not have permission to view this page.</p></section>
      : children;
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user'));
    } catch {
      return null;
    }
  });

  const [mobile, setMobile] = useState(false);

  const login = d => {
    localStorage.setItem('token', d.token);
    localStorage.setItem('user', JSON.stringify(d.user));
    setUser(d.user);
  };

  const logout = () => {
    localStorage.clear();
    setUser(null);
  };

  return (
    <C.Provider value={{ user, login, logout }}>
      <header>
        <Link className="brand" to="/">
          <span className="brand-icon"><Cpu /></span>
          <span>
            TECH<span className="accent">FEST</span>
            <small>UNIVERSITY TECHNOLOGY FESTIVAL</small>
          </span>
        </Link>

        <button className="mobile" onClick={() => setMobile(!mobile)}>
          {mobile ? <X /> : <MenuIcon />}
        </button>

        <nav className={mobile ? 'show' : ''}>
          <NavLink to="/">Home</NavLink>
          <NavLink to="/events">Events</NavLink>

          {user && (
            <>
              <NavLink to={
                user.role === 'participant' ? '/participant'
                : user.role === 'organizer' ? '/organizer'
                : user.role === 'admin' ? '/admin'
                : '/judge'
              }>Dashboard</NavLink>

              {user.role === 'participant' && <NavLink to="/profile">My Profile</NavLink>}
              {user.role === 'organizer' && <NavLink to="/manage-events">Manage Events</NavLink>}
              {user.role === 'admin' && <NavLink to="/users">Users</NavLink>}
            </>
          )}

          {user ? (
            <button className="linkbtn" onClick={logout}>
              <LogOut size={16} /> Sign Out
            </button>
          ) : (
            <>
              <NavLink to="/signin">Sign In</NavLink>
              <NavLink className="nav-cta" to="/register">Register</NavLink>
            </>
          )}
        </nav>
      </header>

      <main onClick={() => mobile && setMobile(false)}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/:code" element={<Details />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/register" element={<Register />} />
          <Route path="/participant" element={<Protected roles={['participant']}><Participant /></Protected>} />
          <Route path="/profile" element={<Protected roles={['participant']}><Profile /></Protected>} />
          <Route path="/organizer" element={<Protected roles={['organizer']}><Organizer /></Protected>} />
          <Route path="/manage-events" element={<Protected roles={['organizer']}><Manage /></Protected>} />
          <Route path="/admin" element={<Protected roles={['admin']}><Admin /></Protected>} />
          <Route path="/users" element={<Protected roles={['admin']}><Users /></Protected>} />
          <Route path="/judge" element={<Protected roles={['judge']}><Judge /></Protected>} />
          <Route path="*" element={<section className="panel"><h2>Page not found</h2><Link to="/">Return Home</Link></section>} />
        </Routes>
      </main>

      <footer>
        © {new Date().getFullYear()} University Technology Festival
        <span>Build • Innovate • Compete</span>
      </footer>
    </C.Provider>
  );
}

function Page({ eyebrow, title, children }) {
  return (
    <section className="page">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {children}
    </section>
  );
}

function Error({ value }) {
  return value ? <p className="error">{value}</p> : null;
}

function Home() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/home')
      .then(r => setData(r.data))
      .catch(e => setError(msg(e)));
  }, []);

  const getFestivalDates = () => {
    if (!data?.festival?.firstDate) return [];

    const [year, month, day] = data.festival.firstDate.split('-').map(Number);
    const first = new Date(Date.UTC(year, month - 1, day));

    return [0, 1, 2].map(n => {
      const date = new Date(first);
      date.setUTCDate(date.getUTCDate() + n);

      return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC'
      });
    });
  };

  const formatPKT = value => {
    if (!value) return 'Not configured';

    return new Date(value).toLocaleString('en-GB', {
      timeZone: 'Asia/Karachi',
      dateStyle: 'medium',
      timeStyle: 'short'
    }) + ' PKT';
  };

  return (
    <>
      <section className="hero">
        <div className="hero-grid"></div>

        <div className="hero-content">
          <p className="eyebrow">THREE DAYS. ONE COMMUNITY. INFINITE IDEAS.</p>
          <h1>{data?.festival?.title || 'University Technology Festival'}</h1>
          <p className="lead">Discover ideas. Build the future. Compete with the brightest minds.</p>

          <div className="actions">
            <Link className="btn primary" to="/events">Browse Events</Link>
            <Link className="btn ghost" to="/register">Register</Link>
            <Link className="textlink" to="/signin">Sign In →</Link>
          </div>
        </div>

        <div className="hero-mark">
          <Cpu size={150} />
          <span>UT<span>F</span></span>
        </div>
      </section>

      <div className="stats">
        <Stat label="Festival dates" value={getFestivalDates().join(' – ') || 'Not configured'} />
        <Stat label="Festival clock (Pakistan time)" value={formatPKT(data?.festival?.clock)} />
        <Stat label="Published events" value={data?.publishedCount ?? '—'} />
        <Stat label="Profile ID" value={data?.profileId || 'Not available'} />
      </div>

      {error && <p className="error">{error}</p>}

      <Page eyebrow="DON'T MISS OUT" title="Next registration deadlines">
        <div className="cards">
          {(data?.deadlines || []).map(e => (
            <Link className="card" to={`/events/${e.code}`} key={e.code}>
              <span className="tag">{e.code}</span>
              <h3>{e.title}</h3>
              <p>Closes {formatPKT(e.closing)}</p>
              <b>View event ↗</b>
            </Link>
          ))}

          {!data?.deadlines?.length && (
            <p className="muted">No upcoming registration deadlines yet.</p>
          )}
        </div>
      </Page>
    </>
  );
}

function Stat({ label, value }) {
  return <div><small>{label}</small><strong>{value}</strong></div>;
}

function Events() {
  const [filters, S] = useState({
    q: '',
    format: '',
    state: '',
    sort: 'default',
    page: 1
  });

  const [data, D] = useState({ items: [], total: 0, pages: 1 });
  const [err, E] = useState('');

  const load = () => {
    api.get('/events', { params: filters })
      .then(r => D(r.data))
      .catch(e => E(msg(e)));
  };

  useEffect(() => {
    load();
  }, [filters]);

  const set = (k, v) => S(s => ({ ...s, [k]: v, page: 1 }));

  return (
    <Page eyebrow="EXPLORE THE PROGRAM" title="Events">
      <div className="filters">
        <label className="search">
          <Search />
          <input
            placeholder="Search event title..."
            value={filters.q}
            onChange={e => set('q', e.target.value)}
          />
        </label>

        <select value={filters.format} onChange={e => set('format', e.target.value)}>
          <option value="">All formats</option>
          <option>Workshop</option>
          <option>Competition</option>
        </select>

        <select value={filters.state} onChange={e => set('state', e.target.value)}>
          <option value="">All states</option>
          <option>Upcoming</option>
          <option>Open</option>
          <option>Closed</option>
        </select>

        <select value={filters.sort} onChange={e => set('sort', e.target.value)}>
          <option value="default">Default order</option>
          <option value="fee-asc">Fee: low to high</option>
          <option value="fee-desc">Fee: high to low</option>
          <option value="closing-asc">Closing: earliest</option>
          <option value="closing-desc">Closing: latest</option>
        </select>

        <button className="btn outline" onClick={() => S({
          q: '',
          format: '',
          state: '',
          sort: 'default',
          page: 1
        })}>
          Clear Filters
        </button>
      </div>

      <p className="muted">{data.total} matching event(s)</p>
      <Error value={err} />

      <div className="event-list">
        {data.items.map(e => (
          <article className="event-row" key={e._id}>
            <div>
              <span className="tag">{e.code}</span>

              <h3>
                <a
                  href={`/events/${e.code}`}
                  style={{ cursor: 'pointer' }}
                >
                  {e.title}
                </a>
              </h3>

              <p>{e.format} · Closes {new Date(e.closing).toLocaleString()}</p>
            </div>

            <div className="event-meta">
              <b>PKR {e.fee}</b>
              <span className={`state ${e.state.toLowerCase()}`}>{e.state}</span>
            </div>
          </article>
        ))}
      </div>

      {!data.items.length && <div className="empty">No events match these filters.</div>}

      <div className="pagination">
        <button disabled={filters.page <= 1} onClick={() => S(s => ({ ...s, page: s.page - 1 }))}>
          Previous
        </button>
        <span>Page {filters.page} of {data.pages}</span>
        <button disabled={filters.page >= data.pages} onClick={() => S(s => ({ ...s, page: s.page + 1 }))}>
          Next
        </button>
      </div>
    </Page>
  );
}

function Details() {
  const { code } = useParams();
  const [e, E] = useState(null);
  const [err, S] = useState('');

  useEffect(() => {
    api.get(`/events/${code}`)
      .then(r => E(r.data))
      .catch(x => S(msg(x)));
  }, [code]);

  return (
    <Page eyebrow={`EVENT ${code}`} title={e?.title || 'Event Details'}>
      {e ? (
        <div className="panel">
          <span className="state">{e.state}</span>
          <p>{e.description}</p>

          <div className="detail-grid">
            {[
              ['Event code', e.code],
              ['Format', e.format],
              ['Capacity', e.capacity],
              ['Entry fee', `PKR ${e.fee}`],
              ['Opens', new Date(e.opening).toLocaleString()],
              ['Closes', new Date(e.closing).toLocaleString()],
              ['Organizer', e.organizer],
              ['Registration state', e.state]
            ].map(x => <Stat key={x[0]} label={x[0]} value={x[1]} />)}
          </div>
        </div>
      ) : <Error value={err || 'Loading event...'} />}
    </Page>
  );
}

function SignIn() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [form, F] = useState({ email: '', password: '' });
  const [err, E] = useState('');

  const submit = async e => {
    e.preventDefault();

    try {
      const { data } = await api.post('/auth/login', form);
      login(data);

      nav(
        data.user.role === 'admin' ? '/admin'
        : data.user.role === 'organizer' ? '/organizer'
        : data.user.role === 'judge' ? '/judge'
        : '/participant'
      );
    } catch (x) {
      E(msg(x));
    }
  };

  return (
    <Page eyebrow="WELCOME BACK" title="Sign In">
      <form className="form panel" onSubmit={submit}>
        <Field label="Email" value={form.email} set={v => F({ ...form, email: v })} />
        <Field label="Password" type="password" value={form.password} set={v => F({ ...form, password: v })} />
        <Error value={err} />
        <button className="btn primary">Sign In</button>
        <p className="muted">New participant? <Link to="/register">Register here</Link>.</p>
      </form>
    </Page>
  );
}

function Register() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [f, F] = useState({
    name: '',
    email: '',
    password: '',
    university: '',
    division: 'A'
  });
  const [err, E] = useState('');

  const submit = async e => {
    e.preventDefault();

    try {
      const { data } = await api.post('/auth/register', f);
      login(data);
      nav('/participant');
    } catch (x) {
      E(msg(x));
    }
  };

  return (
    <Page eyebrow="JOIN THE FESTIVAL" title="Register">
      <form className="form panel" onSubmit={submit}>
        <Field label="Name" value={f.name} set={v => F({ ...f, name: v })} />
        <Field label="Email" value={f.email} set={v => F({ ...f, email: v })} />
        <Field label="Password (minimum 8 characters)" type="password" value={f.password} set={v => F({ ...f, password: v })} />
        <Field label="University" value={f.university} set={v => F({ ...f, university: v })} />

        <label>Academic division
          <select value={f.division} onChange={e => F({ ...f, division: e.target.value })}>
            <option>A</option><option>B</option><option>C</option>
          </select>
        </label>

        <Error value={err} />
        <button className="btn primary">Register</button>
      </form>
    </Page>
  );
}

function Field({ label, value, set, type = 'text', disabled = false }) {
  return (
    <label>
      {label}
      <input
        required
        type={type}
        value={value}
        disabled={disabled}
        onChange={e => set(e.target.value)}
      />
    </label>
  );
}

function Participant() {
  const [d, D] = useState(null);

  useEffect(() => {
    api.get('/dashboard/participant').then(r => D(r.data));
  }, []);

  return (
    <Page eyebrow="PARTICIPANT AREA" title="Participant Dashboard">
      <div className="panel">
        <h3>Welcome, {d?.user?.name}</h3>
        <p>{d?.user?.university} · Division {d?.user?.division}</p>
        <Link className="btn outline" to="/profile">My Profile</Link>
      </div>

      <h2>Open events</h2>
      <div className="cards">
        {d?.openEvents?.map(e => (
          <Link className="card" to={`/events/${e.code}`} key={e._id}>
            <h3>{e.title}</h3>
            <p>{e.code} · PKR {e.fee}</p>
          </Link>
        ))}
      </div>
    </Page>
  );
}

function Profile() {
  const { user } = useAuth();
  const [f, F] = useState({
    name: user?.name || '',
    university: user?.university || ''
  });
  const [note, N] = useState('');

  return (
    <Page eyebrow="YOUR ACCOUNT" title="My Profile">
      <form className="form panel" onSubmit={async e => {
        e.preventDefault();
        try {
          await api.patch('/me', f);
          N('Profile saved.');
        } catch (x) {
          N(msg(x));
        }
      }}>
        <Field label="Name" value={f.name} set={v => F({ ...f, name: v })} />
        <Field label="University" value={f.university} set={v => F({ ...f, university: v })} />
        <p>Email: {user?.email}</p>
        <p>Division: {user?.division}</p>
        <button className="btn primary">Save</button>
        <p>{note}</p>
      </form>
    </Page>
  );
}

function Organizer() {
  const [d, D] = useState(null);

  useEffect(() => {
    api.get('/dashboard/organizer').then(r => D(r.data));
  }, []);

  return (
    <Page eyebrow="ORGANIZER AREA" title="Organizer Dashboard">
      <div className="stats">
        {Object.entries(d?.counts || {}).map(([k, v]) => (
          <Stat key={k} label={k} value={v} />
        ))}
      </div>
      <Link className="btn primary" to="/manage-events">Manage Events</Link>
    </Page>
  );
}

function Manage() {
  const [events, E] = useState([]);
  const [err, R] = useState('');
  const [editing, S] = useState(null);
  const [search, setSearch] = useState('');

  const blank = {
    code: '',
    title: '',
    description: '',
    format: 'Workshop',
    capacity: 1,
    fee: 0,
    opening: '',
    closing: ''
  };

  const [f, F] = useState(blank);

  const load = () => api.get('/my/events')
    .then(r => E(r.data))
    .catch(x => R(msg(x)));

  useEffect(() => {
    load();
  }, []);

  const toPKT = value => {
    const date = new Date(value);
    return new Date(date.getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 16);
  };

  const fromPKT = value => new Date(`${value}:00+05:00`).toISOString();

  const save = async e => {
    e.preventDefault();

    try {
      if (editing && f.published && f.state !== 'Upcoming') {
        await api.patch(`/events/${editing}`, {
          title: f.title,
          description: f.description
        });
      } else {
        if (!['Workshop', 'Competition'].includes(f.format)) {
          throw new Error('Please select a valid event format.');
        }

        const data = {
          ...f,
          format: f.format,
          opening: fromPKT(f.opening),
          closing: fromPKT(f.closing),
          capacity: Number(f.capacity),
          fee: Number(f.fee)
        };

        if (editing) await api.patch(`/events/${editing}`, data);
        else await api.post('/events', data);
      }

      S(null);
      F({ ...blank });
      R('Saved successfully.');
      await load();
    } catch (x) {
      R(msg(x));
    }
  };

  const edit = e => {
    S(e._id);
    F({
      ...blank,
      ...e,
      format: e.format,
      opening: toPKT(e.opening),
      closing: toPKT(e.closing)
    });
  };

  const action = async (id, a) => {
    try {
      await api.post(`/events/${id}/${a}`);
      await load();
      R('Updated.');
    } catch (x) {
      R(msg(x));
    }
  };

  const filteredEvents = events.filter(e => {
    const term = search.trim().toLowerCase();
    return e.code.toLowerCase().includes(term) || e.title.toLowerCase().includes(term);
  });

  return (
    <Page eyebrow="YOUR PROGRAM" title="Manage Events">
      <Error value={err} />

      <form className="panel form" onSubmit={save}>
        <h3>{editing ? 'Edit Event' : 'Create Event'}</h3>

        {[
          ['code', 'Event code'],
          ['title', 'Title'],
          ['description', 'Description'],
          ['capacity', 'Capacity'],
          ['fee', 'Entry fee PKR']
        ].map(([k, l]) => (
          <Field
            key={k}
            label={l}
            type={['capacity', 'fee'].includes(k) ? 'number' : 'text'}
            value={f[k]}
            set={v => F({ ...f, [k]: v })}
            disabled={k === 'code' && editing}
          />
        ))}

        <label>Format
          <select value={f.format} onChange={e => F({ ...f, format: e.target.value })}>
            <option value="Workshop">Workshop</option>
            <option value="Competition">Competition</option>
          </select>
        </label>

        <Field label="Opening (Pakistan time)" value={f.opening} set={v => F({ ...f, opening: v })} />
        <Field label="Closing (Pakistan time)" value={f.closing} set={v => F({ ...f, closing: v })} />

        <button className="btn primary" type="submit">Save</button>

        <button type="button" className="btn outline" onClick={() => {
          S(null);
          F({ ...blank });
        }}>Cancel</button>
      </form>

      <h2>Your Events</h2>

      <label className="search">
        <Search />
        <input
          type="text"
          placeholder="Search by event title or code..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </label>

      <p className="muted">{filteredEvents.length} matching event(s)</p>

      <div className="event-list">
        {filteredEvents.map(e => (
          <article className="event-row" key={e._id}>
            <div>
              <span className="tag">{e.code}</span>
              <h3>{e.title}</h3>
              <p>{e.format} · {e.state} · PKR {e.fee}</p>
            </div>

            <div className="actions">
              <button type="button" onClick={() => edit(e)}>Edit</button>

              {e.published ? (
                <button type="button" onClick={() => action(e._id, 'unpublish')}>Unpublish</button>
              ) : (
                <button type="button" onClick={() => action(e._id, 'publish')}>Publish</button>
              )}
            </div>
          </article>
        ))}

        {filteredEvents.length === 0 && <div className="empty">No events match your search.</div>}
      </div>
    </Page>
  );
}

function Admin() {
  const [d, D] = useState(null);
  const [f, F] = useState({ title: '', firstDate: '', clock: '' });
  const [note, N] = useState('');

  const toPakistanInput = utc => {
    const date = new Date(utc);
    const pakistan = new Date(date.getTime() + 5 * 60 * 60 * 1000);
    return pakistan.toISOString().slice(0, 16);
  };

  const toUTC = value => {
    const [date, time] = value.split('T');
    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);

    return new Date(Date.UTC(year, month - 1, day, hour - 5, minute)).toISOString();
  };

  const load = () => api.get('/dashboard/admin').then(r => {
    D(r.data);
    F({
      title: r.data.festival.title,
      firstDate: r.data.festival.firstDate,
      clock: toPakistanInput(r.data.festival.clock)
    });
  });

  useEffect(() => {
    load();
  }, []);

  const save = async e => {
    e.preventDefault();

    try {
      await api.put('/festival', { ...f, clock: toUTC(f.clock) });
      N('Festival settings saved.');
      load();
    } catch (x) {
      N(msg(x));
    }
  };

  const advance = async () => {
    try {
      await api.post('/festival/advance', { clock: toUTC(f.clock) });
      N('Festival clock advanced.');
      load();
    } catch (x) {
      N(msg(x));
    }
  };

  return (
    <Page eyebrow="ADMINISTRATION" title="Admin Dashboard">
      <h2>Account totals by role</h2>
      <div className="stats">
        {Object.entries(d?.roles || {}).map(([k, v]) => <Stat key={k} label={k} value={v} />)}
      </div>

      <h2>Festival event totals by state</h2>
      <div className="stats">
        {Object.entries(d?.states || {}).map(([k, v]) => <Stat key={k} label={k} value={v} />)}
      </div>

      <form className="form panel" onSubmit={save}>
        <h2>Festival Setup</h2>

        <Field label="Festival title" value={f.title} set={v => F({ ...f, title: v })} />
        <Field label="First date" type="date" value={f.firstDate} set={v => F({ ...f, firstDate: v })} />
        <Field label="Festival clock (Pakistan time)" type="datetime-local" value={f.clock} set={v => F({ ...f, clock: v })} />

        <button className="btn primary">Save Configuration</button>

        <button type="button" className="btn outline" onClick={advance}>Advance Clock</button>

        <p>{note}</p>
        <p className="muted">Dates lock after the first event is published. Clock can only move forward.</p>
      </form>

      <Link className="btn outline" to="/users">Manage Users</Link>
    </Page>
  );
}

function Users() {
  const [users, U] = useState([]);
  const [q, Q] = useState('');
  const [role, R] = useState('');
  const [f, F] = useState({
    name: '',
    email: '',
    password: '',
    role: 'organizer'
  });
  const [note, N] = useState('');

  const load = () => api.get('/users', { params: { q, role } }).then(r => U(r.data));

  useEffect(() => {
    load();
  }, [q, role]);

  const create = async e => {
    e.preventDefault();

    try {
      await api.post('/users', f);
      N('User created.');
      F({ name: '', email: '', password: '', role: 'organizer' });
      load();
    } catch (x) {
      N(msg(x));
    }
  };

  return (
    <Page eyebrow="ACCOUNT ADMINISTRATION" title="Users">
      <div className="filters">
        <input placeholder="Search name or email" value={q} onChange={e => Q(e.target.value)} />

        <select value={role} onChange={e => R(e.target.value)}>
          <option value="">All roles</option>
          {['participant', 'organizer', 'admin', 'judge'].map(x => <option key={x}>{x}</option>)}
        </select>
      </div>

      <div className="event-list">
        {users.map(u => (
          <article className="event-row" key={u._id}>
            <div><h3>{u.name}</h3><p>{u.email}</p></div>
            <span className="tag">{u.role}</span>
          </article>
        ))}
      </div>

      <form className="form panel" onSubmit={create}>
        <h2>Create User</h2>

        <Field label="Name" value={f.name} set={v => F({ ...f, name: v })} />
        <Field label="Email" value={f.email} set={v => F({ ...f, email: v })} />
        <Field label="Temporary password (8+ characters)" type="password" value={f.password} set={v => F({ ...f, password: v })} />

        <label>Role
          <select value={f.role} onChange={e => F({ ...f, role: e.target.value })}>
            <option value="organizer">Organizer</option>
            <option value="judge">Judge</option>
          </select>
        </label>

        <button className="btn primary">Create User</button>
        <p>{note}</p>
      </form>
    </Page>
  );
}

function Judge() {
  const { user } = useAuth();

  return (
    <Page eyebrow="JUDGE ACCOUNT" title="Account Identity">
      <div className="panel">
        <h2>{user?.name}</h2>
        <p>{user?.email}</p>
        <span className="tag">Judge</span>
        <p>Judge access is limited to viewing your own account identity.</p>
      </div>
    </Page>
  );
}
