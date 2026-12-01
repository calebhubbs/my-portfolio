import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

import SiteHeader from '../components/SiteHeader';
import { EXTERNAL_LINK_PROPS } from '../utils/links';

const FACTS = [
  { label: 'Role', value: 'Engineer, then tech lead' },
  { label: 'When', value: '2023 to 2026' },
  { label: 'Stack', value: 'Next.js App Router, TypeScript, React, pnpm' },
  { label: 'Live', value: <a className="lnk" href="https://www.bible.com" {...EXTERNAL_LINK_PROPS}>bible.com</a> },
];

const RESULTS = [
  { label: 'Server response time', value: '35% faster' },
  { label: 'CI runtime', value: '30% faster' },
  { label: 'CI compute cost', value: '40% lower' },
];

const RESULT_ROW = 'flex flex-wrap justify-between items-baseline gap-x-6 gap-y-1 border-t border-rule py-4';

export default function RebuildingBibleComPage() {
  return (
    <>
      <Helmet>
        <title>Rebuilding Bible.com - Caleb Hubbs</title>
        <meta name="description" content="Three years of moving Bible.com from a legacy codebase to Next.js, then to the App Router. Mobile Lighthouse 40 to 90+, server responses 35% faster." />
        <link rel="canonical" href="https://www.calebhubbs.com/work/rebuilding-bible-com" />
      </Helmet>

      <SiteHeader />

      <article>
        <header className="md:pl-40 pt-12 md:pt-[72px]">
          <h1 className="bib m-0 text-[56px] md:text-[84px] text-ink">Rebuilding Bible.com</h1>
          <p className="mt-7 text-[20px] md:text-[22px] leading-[1.45] text-ink">
            Three years of moving Bible.com from a legacy codebase to Next.js, then to the App Router.
          </p>
        </header>

        <dl className="mt-10 py-4">
          {FACTS.map(({ label, value }) => (
            <div key={label} className="flex flex-col md:flex-row md:gap-7 py-1">
              <dt className="meta text-muted md:w-[132px] md:flex-none md:text-right">{label}</dt>
              <dd className="meta m-0 text-ink">{value}</dd>
            </div>
          ))}
        </dl>

        <section className="md:pl-40 mt-12">
          <h2 className="head mb-4">Where it started</h2>
          <p>
            When I started on web, Bible.com still ran on a legacy JavaScript and Ruby codebase we
            called BDC. It was standing between us and the performance and SEO work we wanted to do,
            and on mobile it scored around 40 in Lighthouse.
          </p>
        </section>

        <section className="md:pl-40 mt-12">
          <h2 className="head mb-4">What I did</h2>
          <p>
            I moved Bible.com off the legacy stack to Next.js and TypeScript and retired the old
            codebase. With the old codebase gone, mobile Lighthouse went from 40 to 90+.
          </p>
          <p className="mt-4">
            Later I led the migration to the App Router with granular cache invalidation. A single
            verse, plan, or video can now update without rebuilding broad sections of the site.
          </p>
          <p className="mt-4">
            Along the way I redesigned the build cache, moved the repo to pnpm, and modernized our
            test and lint tooling, which made CI faster and cheaper.
          </p>
        </section>

        <section className="md:pl-40 mt-12">
          <h2 className="head mb-4">What changed</h2>
          <div className="border-b border-rule">
            <div className={RESULT_ROW}>
              <p className="meta text-muted">Mobile Lighthouse score</p>
              <p className="bib text-[34px] text-ink">
                <span className="text-muted">40</span>
                <span className="font-medium text-muted mx-2">to</span>
                90+
              </p>
            </div>
            {RESULTS.map(({ label, value }) => (
              <div key={label} className={RESULT_ROW}>
                <p className="meta text-muted">{label}</p>
                <p className="bib text-[34px] text-ink">{value}</p>
              </div>
            ))}
          </div>
          <p className="meta mt-4 text-muted">
            The Lighthouse work contributed to a lift of about 5% in organic app installs.
          </p>
        </section>
      </article>

      <nav aria-label="More work" className="md:pl-40 mt-20">
        <p className="meta border-t border-rule pt-6 text-ink">
          <Link className="lnk" to="/#work">All work</Link>
        </p>
      </nav>
    </>
  );
}
