// Shared by the locker, career timeline and text edition.
export const SPLITS = [
  {
    year: '2026',
    role: 'Staff Software Engineer',
    org: 'YouVersion',
    summary: 'I lead the team’s technical work on Bible.com, from the Next.js front end to the services behind it.',
  },
  {
    year: '2024',
    role: 'Senior Software Engineer',
    org: 'YouVersion',
    summary: 'As tech lead for Generosity, I was responsible for giving across our APIs, Android app, and website.',
  },
  {
    year: '2023',
    role: 'Software Engineer',
    org: 'YouVersion',
    summary:
      'I moved Bible.com to Next.js and TypeScript and built giving features for the web and the Bible App.',
  },
  {
    year: '2022',
    role: 'Associate Software Engineer',
    org: 'YouVersion',
    summary: 'After coding bootcamp, I joined YouVersion and worked on Flutter services for 10M+ daily users.',
  },
  {
    year: '2020',
    role: 'B.A. in Business Administration',
    clipboardTitle: 'B.A. Business',
    org: 'Southern Nazarene University',
    summary: "I studied business from 2016 to 2020, was a Dean’s Scholar, and mentored other students.",
  },
  {
    year: '2018',
    role: 'Great American Conference champions',
    clipboardTitle: 'GAC Champions',
    org: "SNU men's basketball",
    summary:
      'I played two seasons at Southern Nazarene. In 2018, we won the conference championship.',
  },
];

// Only entries with a written case study get a `path`; the rest show without a link.
export const WORK = [
  {
    when: '2023 to 2026',
    title: 'Rebuilding Bible.com',
    path: '/work/rebuilding-bible-com',
    summary: 'I moved Bible.com from JavaScript and Ruby to Next.js and TypeScript, then led the switch to the App Router.',
    result: 'Mobile Lighthouse score rose from 40 to 90+. Server responses were 35% faster.',
  },
  {
    when: '2026',
    title: 'Getting Bible.com indexed',
    summary: 'I led technical SEO for Bible.com so search engines could find chapters, reading plans, and videos across languages.',
    result: 'Indexed pages grew from 23M to 280M in five months.',
  },
  {
    when: '2023 to 2026',
    title: 'Native giving in the Bible App',
    summary:
      'I replaced an embedded web checkout with a native Flutter flow for Stripe, PayPal, and Google Pay.',
    result: 'Checkout conversion nearly doubled, from 2.35% to 4.69%.',
  },
  {
    when: '2026',
    title: 'A design system for Bible.com',
    summary:
      'I designed the system we used to build a new navigation sidebar and video hub.',
    result: 'Verse of the Day views rose 27% and video engagement rose 81%.',
  },
  {
    when: 'November 2025',
    title: 'Beyond a Billion load test',
    summary:
      'Before the livestream, I tested how our servers scaled under load and whether people could still give during peak traffic.',
    result: 'Validated for 2M+ concurrent viewers. The livestream ran without incidents.',
  },
];
