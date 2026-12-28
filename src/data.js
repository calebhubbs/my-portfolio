// Career timeline. "Splits" is a running term: the time logged at each mile marker.
export const SPLITS = [
  {
    year: '2026',
    role: 'Staff Software Engineer',
    org: 'YouVersion',
    summary: 'Tech lead for Bible.com, from the Next.js front end to the services behind it.',
  },
  {
    year: '2024',
    role: 'Senior Software Engineer',
    org: 'YouVersion',
    summary: 'Tech lead for Generosity. Owned giving from the APIs to the Android app and the web.',
  },
  {
    year: '2023',
    role: 'Software Engineer',
    org: 'YouVersion',
    summary:
      'Moved Bible.com to Next.js and TypeScript. Built giving into the web and the Bible App.',
  },
  {
    year: '2022',
    role: 'Associate Software Engineer',
    org: 'YouVersion',
    summary: 'Joined after a coding bootcamp. Worked on Flutter services for 10M+ daily users.',
  },
  {
    year: '2020',
    role: 'B.A. Business Administration',
    clipboardTitle: 'B.A. Business',
    org: 'Southern Nazarene University',
    summary: "Dean's Scholar and student mentor. Graduated into COVID, then learned to code.",
  },
  {
    year: '2018',
    role: 'Great American Conference champions',
    clipboardTitle: 'GAC Champions',
    org: "SNU men's basketball",
    summary:
      'Two seasons of college basketball. It taught me discipline and how to keep going when things got hard.',
  },
];

// Only entries with a written case study get a `path`; the rest show without a link.
export const WORK = [
  {
    when: '2023 to 2026',
    title: 'Rebuilding Bible.com',
    path: '/work/rebuilding-bible-com',
    summary: 'From a legacy JavaScript and Ruby codebase to Next.js, then to the App Router.',
    result: 'Mobile Lighthouse 40 to 90+, server responses 35% faster',
  },
  {
    when: '2026',
    title: 'Getting Bible.com indexed',
    summary: 'Technical SEO across a site with chapters, plans, and videos in many languages.',
    result: '23M to 280M indexed pages in five months',
  },
  {
    when: '2023 to 2026',
    title: 'Native giving in the Bible App',
    summary:
      'Native Flutter checkout with Stripe, PayPal, and Google Pay, replacing a WebView flow.',
    result: 'Conversion doubled, 2.35% to 4.69%',
  },
  {
    when: '2026',
    title: 'A design system for Bible.com',
    summary:
      'Architected the design system, then shipped a new rail navigation and video hub on it.',
    result: 'Verse of the Day views up 27%, video engagement up 81%',
  },
  {
    when: 'November 2025',
    title: 'Beyond a Billion load test',
    summary:
      'Load testing autoscaling and giving infrastructure before the Beyond a Billion livestream.',
    result: 'Validated for 2M+ concurrent viewers, zero incidents',
  },
];
