import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Check, Minus, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

const PLANS = [
  { id: 'bench',   name: 'Garden Bench',  sub: 'a wandering hot desk',        monthly: 95,  annual: 81,  members: 64, accent: '#6f7f57' },
  { id: 'shed',    name: 'Potting Shed',  sub: 'a desk to call your own',     monthly: 180, annual: 153, members: 47, accent: '#b65c38', featured: true },
  { id: 'green',   name: 'Greenhouse',    sub: 'a private studio for two',    monthly: 340, annual: 289, members: 22, accent: '#7c6651' },
  { id: 'orchard', name: 'Orchard House', sub: 'a team suite, four to eight', monthly: 720, annual: 612, members: 9,  accent: '#8a6d3b' },
];

const FEATURES = [
  { label: 'Access to the workrooms', values: ['Mon – Sat, 8 to 6', 'Every day, 7 to 9', 'Around the clock', 'Around the clock'] },
  { label: 'Guest passes, each month', values: ['1', '3', '6', '12'] },
  { label: 'Meeting parlour hours', values: ['2 hrs', '6 hrs', '14 hrs', '30 hrs'] },
  { label: 'Locker & cubby of one\u2019s own', values: [false, true, true, true] },
  { label: 'Post & parcel handling', values: [false, true, true, true] },
  { label: 'Registered business address', values: [false, false, true, true] },
  { label: 'Garden & glasshouse seating', values: [true, true, true, true] },
  { label: 'Print & bindery credits', values: ['40 pages', '120 pages', '300 pages', '800 pages'] },
  { label: 'The larder — tea, bread, preserves', values: [true, true, true, true] },
  { label: 'Quiet loft, by reservation', values: [false, true, true, true] },
  { label: 'Notice to leave', values: ['One week', 'A fortnight', 'One month', 'One month'] },
];

const MEMBERS = [
  { name: 'Maren Holloway',   trade: 'Letterpress printer',  company: 'Foxglove Letterpress',     plan: 'shed',    desk: 'S-04', rate: 180, joined: 'Mar 2021', seen: 'Today, 8:12',     standing: 'settled' },
  { name: 'Tobias Wren',      trade: 'Sound engineer',       company: 'Hedgerow Audio',           plan: 'green',   desk: 'G-02', rate: 340, joined: 'Jun 2020', seen: 'Today, 7:48',     standing: 'settled' },
  { name: 'Petra Lindqvist',  trade: 'Architect',            company: 'Mabel & Crane',            plan: 'orchard', desk: 'O-01', rate: 720, joined: 'Jan 2019', seen: 'Yesterday',       standing: 'settled' },
  { name: 'August Feld',      trade: 'Bookbinder',           company: 'Wrenfield Books',          plan: 'shed',    desk: 'S-11', rate: 180, joined: 'Sep 2022', seen: 'Today, 9:05',     standing: 'settled' },
  { name: 'Ines Marlowe',     trade: 'Ceramicist',           company: 'Old Mill Ceramics',        plan: 'bench',   desk: '—',    rate: 95,  joined: 'Feb 2024', seen: '3 days ago',      standing: 'trial' },
  { name: 'Casper Thorne',    trade: 'Copywriter',           company: 'Thistle & Thread',         plan: 'bench',   desk: '—',    rate: 95,  joined: 'Nov 2023', seen: 'Today, 10:31',    standing: 'settled' },
  { name: 'Ottilie Brandt',   trade: 'Illustrator',          company: 'Larkspur Studio',          plan: 'shed',    desk: 'S-07', rate: 180, joined: 'May 2021', seen: 'Yesterday',       standing: 'settled' },
  { name: 'Rufus Calloway',   trade: 'Furniture maker',      company: 'Calloway & Daughters',     plan: 'green',   desk: 'G-05', rate: 340, joined: 'Aug 2020', seen: 'Today, 8:44',     standing: 'notice'  },
  { name: 'Sylvie Anand',     trade: 'Pattern designer',     company: 'Bramblewick Textiles',     plan: 'shed',    desk: 'S-02', rate: 180, joined: 'Apr 2022', seen: '2 days ago',      standing: 'settled' },
  { name: 'Henrik Voss',      trade: 'Software, accounts',   company: 'Drystone Ledger Co.',      plan: 'orchard', desk: 'O-02', rate: 720, joined: 'Oct 2019', seen: 'Today, 7:30',     standing: 'settled' },
  { name: 'Clemmie Ashby',    trade: 'Florist & stylist',    company: 'Ashby Hedge & Bloom',      plan: 'bench',   desk: '—',    rate: 95,  joined: 'Jan 2025', seen: 'Today, 11:02',    standing: 'trial'   },
  { name: 'Dorian Pike',      trade: 'Photographer',         company: 'Pike & Plough',            plan: 'green',   desk: 'G-01', rate: 340, joined: 'Jul 2021', seen: 'Last Tuesday',    standing: 'lapsed'  },
  { name: 'Wilhelmina Cobb',  trade: 'Editor',               company: 'Cobb Quarterly',           plan: 'shed',    desk: 'S-09', rate: 180, joined: 'Dec 2020', seen: 'Yesterday',       standing: 'settled' },
  { name: 'Ezra Nightingale', trade: 'Luthier',              company: 'Nightingale Strings',      plan: 'green',   desk: 'G-08', rate: 340, joined: 'Mar 2023', seen: 'Today, 9:20',     standing: 'settled' },
  { name: 'Beatrix Mun',      trade: 'Weaver',               company: 'Mun Loomworks',            plan: 'bench',   desk: '—',    rate: 95,  joined: 'Jun 2024', seen: '4 days ago',      standing: 'settled' },
  { name: 'Laszlo Fern',      trade: 'Cartographer',         company: 'Fern & Field Maps',        plan: 'shed',    desk: 'S-15', rate: 180, joined: 'Feb 2022', seen: 'Today, 8:58',     standing: 'notice'  },
  { name: 'Greta Oyelaran',   trade: 'Pastry consultant',    company: 'The Crumb Counsel',        plan: 'bench',   desk: '—',    rate: 95,  joined: 'Sep 2023', seen: 'Yesterday',       standing: 'settled' },
  { name: 'Ambrose Tully',    trade: 'Typeface designer',    company: 'Tully Foundry',            plan: 'shed',    desk: 'S-01', rate: 180, joined: 'May 2019', seen: 'Today, 7:55',     standing: 'settled' },
];

const STANDING = {
  settled: { label: 'In good standing', dot: '#6f7f57', text: '#4d5a3b' },
  trial:   { label: 'On trial',         dot: '#c79a3c', text: '#8a6a22' },
  notice:  { label: 'Notice given',     dot: '#b65c38', text: '#94431f' },
  lapsed:  { label: 'Lapsed',           dot: '#9b8e7c', text: '#6f6354' },
};

const planById = (id) => PLANS.find((p) => p.id === id);

export default function App() {
  const [view, setView] = useState('ledger');
  const [query, setQuery] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [billing, setBilling] = useState('monthly');
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' });

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));

  const filtered = useMemo(() => {
    let rows = MEMBERS.filter((m) => {
      const q = query.toLowerCase();
      const matchesQ =
        !q || m.name.toLowerCase().includes(q) || m.company.toLowerCase().includes(q) || m.trade.toLowerCase().includes(q);
      const matchesPlan = planFilter === 'all' || m.plan === planFilter;
      return matchesQ && matchesPlan;
    });
    rows.sort((a, b) => {
      const dir = sort.dir === 'asc' ? 1 : -1;
      if (sort.key === 'rate') return (a.rate - b.rate) * dir;
      return a[sort.key].localeCompare(b[sort.key]) * dir;
    });
    return rows;
  }, [query, planFilter, sort]);

  const SortIcon = ({ col }) =>
    sort.key === col ? (
      sort.dir === 'asc' ? <ArrowUp size={11} strokeWidth={2.5} /> : <ArrowDown size={11} strokeWidth={2.5} />
    ) : (
      <ArrowUpDown size={11} strokeWidth={2} className="opacity-40" />
    );

  return (
    <div className="min-h-screen bg-[#f4eedd] text-[#352a1f]" style={{ fontFamily: "'Karla', sans-serif" }}>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;0,9..144,500;0,9..144,600;1,9..144,300;1,9..144,400;1,9..144,500;1,9..144,600&family=Karla:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap"
        rel="stylesheet"
      />
      <style
        dangerouslySetInnerHTML={{
          __html: `
        ::selection { background: #d8c79a; color: #352a1f; }
        body { background: #f4eedd; }
        .serif { font-family: 'Fraunces', serif; }
        .stitch { background-image: linear-gradient(to right, #b6a784 50%, transparent 50%); background-size: 7px 1px; background-repeat: repeat-x; background-position: bottom; }
        .row-line { box-shadow: inset 0 -1px 0 #e3d9c0; }
        .ornament { letter-spacing: 0.4em; color: #a4946f; }
        ::-webkit-scrollbar { width: 10px; height: 10px; }
        ::-webkit-scrollbar-track { background: #efe7d2; }
        ::-webkit-scrollbar-thumb { background: #c9bb98; border: 2px solid #efe7d2; }
        ::-webkit-scrollbar-thumb:hover { background: #b3a37c; }
        input::placeholder { color: #9a8d72; font-style: italic; }
      `,
        }}
      />

      {/* ── Top rail ─────────────────────────────────── */}
      <header className="border-b-2 border-[#352a1f] bg-[#f8f3e4]">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between px-6 py-2.5">
          <div className="flex items-baseline gap-3">
            <span className="serif text-[17px] font-semibold tracking-tight">Bramble &amp; Loom</span>
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#7a6c52]">Country Workrooms · Est. 2017</span>
          </div>
          <div className="flex items-center gap-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5e5340]">
            <span>Quarter day · 25 March</span>
            <span className="hidden sm:inline">142 in residence</span>
            <span className="bg-[#352a1f] px-2.5 py-1 text-[#f4eedd]">Steward: M. Alcott</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-6 pb-16">
        {/* ── Type-only hero ─────────────────────────── */}
        <section className="border-b border-[#cdbf9d] pb-5 pt-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="ornament mb-2 text-[12px]">❦ &nbsp;✿ &nbsp;❧</p>
              <h1 className="serif text-[clamp(38px,5.2vw,64px)] font-light leading-[0.98] tracking-[-0.01em]">
                The member <em className="font-medium">ledger</em>,
                <br />
                kept by hand &amp; by <em className="font-medium text-[#b65c38]">heart</em>.
              </h1>
              <p className="mt-3 max-w-[52ch] text-[13.5px] leading-relaxed text-[#5e5340]">
                Every tenancy at Bramble &amp; Loom is recorded here — who sits where, what they pay each season,
                and which of our four plans suits their craft. Compare the tariffs before you offer a desk.
              </p>
            </div>

            {/* View switcher */}
            <div className="flex border-2 border-[#352a1f] bg-[#f8f3e4]">
              {[
                { id: 'ledger', label: 'The Ledger', note: 'contacts' },
                { id: 'tariff', label: 'The Tariff', note: 'pricing' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setView(t.id)}
                  className={`relative px-6 py-3 text-left transition-colors duration-200 ${
                    view === t.id ? 'bg-[#352a1f] text-[#f4eedd]' : 'hover:bg-[#ece3cb]'
                  }`}
                >
                  <span className="serif block text-[16px] font-medium leading-none">{t.label}</span>
                  <span className={`mt-1 block text-[10px] uppercase tracking-[0.18em] ${view === t.id ? 'text-[#cdbf9d]' : 'text-[#8a7c60]'}`}>
                    {t.note}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ── Views ─────────────────────────────────── */}
        <AnimatePresence mode="wait">
          {view === 'ledger' ? (
            <motion.section
              key="ledger"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setPlanFilter('all')}
                    className={`border px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors ${
                      planFilter === 'all'
                        ? 'border-[#352a1f] bg-[#352a1f] text-[#f4eedd]'
                        : 'border-[#c2b491] bg-[#f8f3e4] text-[#5e5340] hover:border-[#352a1f]'
                    }`}
                  >
                    All hands · {MEMBERS.length}
                  </button>
                  {PLANS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setPlanFilter(planFilter === p.id ? 'all' : p.id)}
                      className={`border px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors ${
                        planFilter === p.id
                          ? 'border-[#352a1f] bg-[#352a1f] text-[#f4eedd]'
                          : 'border-[#c2b491] bg-[#f8f3e4] text-[#5e5340] hover:border-[#352a1f]'
                      }`}
                    >
                      <span className="mr-1.5 inline-block h-[7px] w-[7px]" style={{ background: p.accent }} />
                      {p.name} · {MEMBERS.filter((m) => m.plan === p.id).length}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a7c60]" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Find a name, trade, or workshop…"
                    className="w-[280px] border border-[#c2b491] bg-[#fbf7ea] py-2 pl-9 pr-3 text-[13px] outline-none transition-colors focus:border-[#352a1f]"
                  />
                </div>
              </div>

              {/* Table */}
              <div className="border-2 border-[#352a1f] bg-[#fbf7ea]">
                <div className="grid grid-cols-[2fr_1.7fr_1.15fr_0.65fr_0.85fr_0.85fr_1fr_1.1fr] items-center bg-[#352a1f] px-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[#e9dfc4]">
                  <button onClick={() => toggleSort('name')} className="flex items-center gap-1.5 py-2.5 text-left hover:text-white">
                    Member <SortIcon col="name" />
                  </button>
                  <button onClick={() => toggleSort('company')} className="flex items-center gap-1.5 py-2.5 text-left hover:text-white">
                    Workshop <SortIcon col="company" />
                  </button>
                  <span className="py-2.5">Plan</span>
                  <span className="py-2.5">Desk</span>
                  <button onClick={() => toggleSort('rate')} className="flex items-center gap-1.5 py-2.5 text-right hover:text-white">
                    Monthly <SortIcon col="rate" />
                  </button>
                  <span className="py-2.5">Joined</span>
                  <span className="py-2.5">Last seen</span>
                  <span className="py-2.5 text-right">Standing</span>
                </div>

                {filtered.map((m, i) => {
                  const plan = planById(m.plan);
                  const st = STANDING[m.standing];
                  return (
                    <div
                      key={m.name}
                      className={`row-line group grid grid-cols-[2fr_1.7fr_1.15fr_0.65fr_0.85fr_0.85fr_1fr_1.1fr] items-center px-4 transition-colors duration-150 hover:bg-[#f1e8cf] ${
                        i % 2 ? 'bg-[#f7f1de]' : ''
                      }`}
                    >
                      <div className="flex items-baseline gap-2 py-[9px]">
                        <span className="serif text-[14.5px] font-semibold leading-tight group-hover:text-[#94431f]">{m.name}</span>
                        <span className="hidden text-[11px] italic text-[#8a7c60] xl:inline">{m.trade}</span>
                      </div>
                      <span className="truncate pr-3 text-[12.5px] text-[#4a3f30]">{m.company}</span>
                      <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em]" style={{ color: plan.accent }}>
                        <span className="h-[7px] w-[7px]" style={{ background: plan.accent }} />
                        {plan.name}
                      </span>
                      <span className="serif text-[13px] text-[#4a3f30]">{m.desk}</span>
                      <span className="serif text-right text-[14px] font-medium">£{m.rate}</span>
                      <span className="text-[12px] text-[#6f6354]">{m.joined}</span>
                      <span className="text-[12px] text-[#6f6354]">{m.seen}</span>
                      <span className="flex items-center justify-end gap-1.5 text-[11px] font-semibold" style={{ color: st.text }}>
                        <span className="h-[7px] w-[7px] rounded-full" style={{ background: st.dot }} />
                        {st.label}
                      </span>
                    </div>
                  );
                })}

                {filtered.length === 0 && (
                  <div className="px-4 py-10 text-center">
                    <p className="serif text-[18px] italic text-[#8a7c60]">No one by that name has taken a desk here — yet.</p>
                  </div>
                )}

                {/* Footer tally */}
                <div className="stitch flex flex-wrap items-center justify-between gap-2 bg-[#efe7d0] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6f6354]">
                  <span>
                    Showing {filtered.length} of {MEMBERS.length} entries
                  </span>
                  <span className="serif normal-case italic tracking-normal text-[12.5px]">
                    Combined monthly rents: £{filtered.reduce((s, m) => s + m.rate, 0).toLocaleString()} — entered in the spring book
                  </span>
                </div>
              </div>
            </motion.section>
          ) : (
            <motion.section
              key="tariff"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Billing toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[#7a6c52]">
                  Four tenancies, priced for the season ✿ all rents include rates &amp; firewood
                </p>
                <div className="flex border border-[#352a1f] text-[11px] font-bold uppercase tracking-[0.14em]">
                  {['monthly', 'annual'].map((b) => (
                    <button
                      key={b}
                      onClick={() => setBilling(b)}
                      className={`px-4 py-2 transition-colors ${billing === b ? 'bg-[#352a1f] text-[#f4eedd]' : 'bg-[#f8f3e4] hover:bg-[#ece3cb]'}`}
                    >
                      {b === 'monthly' ? 'By the month' : 'By the year · −15%'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto border-2 border-[#352a1f] bg-[#fbf7ea]">
                <div className="min-w-[920px]">
                  {/* Plan headers */}
                  <div className="grid grid-cols-[1.5fr_repeat(4,1fr)]">
                    <div className="flex flex-col justify-end border-b-2 border-r border-[#352a1f] border-r-[#d8cdab] bg-[#efe7d0] p-4">
                      <p className="serif text-[20px] font-medium leading-tight">The Tariff</p>
                      <p className="mt-1 text-[11px] italic text-[#7a6c52]">spring &amp; summer terms, 2025</p>
                    </div>
                    {PLANS.map((p, idx) => (
                      <div
                        key={p.id}
                        className={`relative border-b-2 border-[#352a1f] p-4 ${idx < 3 ? 'border-r border-r-[#d8cdab]' : ''} ${
                          p.featured ? 'bg-[#352a1f] text-[#f4eedd]' : ''
                        }`}
                      >
                        {p.featured && (
                          <span className="absolute right-3 top-3 bg-[#b65c38] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-[#f8f3e4]">
                            Most taken
                          </span>
                        )}
                        <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: p.featured ? '#cdbf9d' : p.accent }}>
                          Plan {['I', 'II', 'III', 'IV'][idx]}
                        </p>
                        <p className="serif mt-1 text-[21px] font-semibold leading-none">{p.name}</p>
                        <p className={`mt-1.5 text-[11.5px] italic ${p.featured ? 'text-[#cdbf9d]' : 'text-[#7a6c52]'}`}>{p.sub}</p>
                        <div className="mt-4 flex items-baseline gap-1">
                          <AnimatePresence mode="wait">
                            <motion.span
                              key={billing + p.id}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              transition={{ duration: 0.22 }}
                              className="serif text-[34px] font-medium leading-none"
                            >
                              £{billing === 'monthly' ? p.monthly : p.annual}
                            </motion.span>
                          </AnimatePresence>
                          <span className={`text-[11px] ${p.featured ? 'text-[#cdbf9d]' : 'text-[#7a6c52]'}`}>/ mo</span>
                        </div>
                        <p className={`mt-1 text-[10.5px] ${p.featured ? 'text-[#b3a988]' : 'text-[#8a7c60]'}`}>
                          {billing === 'annual' ? `billed £${p.annual * 12} yearly` : `or £${p.annual}/mo paid yearly`}
                        </p>
                        <button
                          className={`mt-4 w-full border px-3 py-2 text-[11px] font-bold uppercase tracking-[0.14em] transition-colors ${
                            p.featured
                              ? 'border-[#f4eedd] bg-[#f4eedd] text-[#352a1f] hover:bg-[#e3d8b8]'
                              : 'border-[#352a1f] hover:bg-[#352a1f] hover:text-[#f4eedd]'
                          }`}
                        >
                          Offer this plan
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Feature rows */}
                  {FEATURES.map((f, ri) => (
                    <div key={f.label} className={`grid grid-cols-[1.5fr_repeat(4,1fr)] ${ri % 2 ? 'bg-[#f7f1de]' : ''}`}>
                      <div className="row-line border-r border-r-[#d8cdab] px-4 py-[9px] text-[12.5px] font-semibold text-[#4a3f30]">
                        {f.label}
                      </div>
                      {f.values.map((v, ci) => (
                        <div
                          key={ci}
                          className={`row-line flex items-center px-4 py-[9px] text-[12.5px] ${ci < 3 ? 'border-r border-r-[#d8cdab]' : ''} ${
                            PLANS[ci].featured ? 'bg-[#efe5c9]' : ''
                          }`}
                        >
                          {v === true ? (
                            <Check size={15} strokeWidth={3} style={{ color: PLANS[ci].accent }} />
                          ) : v === false ? (
                            <Minus size={14} className="text-[#b9ab8a]" />
                          ) : (
                            <span className="serif text-[13px]">{v}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}

                  {/* Members on plan */}
                  <div className="grid grid-cols-[1.5fr_repeat(4,1fr)] bg-[#efe7d0]">
                    <div className="border-r border-r-[#d8cdab] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.16em] text-[#6f6354]">
                      Currently on this plan
                    </div>
                    {PLANS.map((p, ci) => (
                      <div key={p.id} className={`flex items-baseline gap-2 px-4 py-3 ${ci < 3 ? 'border-r border-r-[#d8cdab]' : ''}`}>
                        <span className="serif text-[18px] font-semibold" style={{ color: p.accent }}>
                          {p.members}
                        </span>
                        <span className="text-[11px] text-[#7a6c52]">members</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <p className="ornament mt-5 text-center text-[12px]">❧ &nbsp;✿ &nbsp;❦</p>
              <p className="mx-auto mt-2 max-w-[64ch] text-center text-[12px] italic leading-relaxed text-[#7a6c52]">
                All tenancies begin on a Monday and include a place at the long table for Friday lunch. Rents are reviewed at
                Michaelmas; existing members keep their rate for a full year from signing. Ask the steward about the apprentice
                concession — half rent for makers under twenty-three.
              </p>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* ── Footer ───────────────────────────────────── */}
      <footer className="border-t-2 border-[#352a1f] bg-[#f8f3e4]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-2 px-6 py-3 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#7a6c52]">
          <span>Bramble &amp; Loom · The Old Granary, Lower Aldwick</span>
          <span className="serif normal-case italic tracking-normal text-[12px]">“Measure twice, rent once.”</span>
          <span>Ledger v.12 · kept since 2017</span>
        </div>
      </footer>
    </div>
  );
}