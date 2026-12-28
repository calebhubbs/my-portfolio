import { Link } from 'react-router-dom';
import PageMeta from '../components/PageMeta';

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
      <PageMeta
        title="Rebuilding Bible.com with Next.js | Caleb Hubbs"
        description="How Caleb Hubbs moved Bible.com from Ruby and JavaScript to Next.js, improved its mobile Lighthouse score from 40 to 90+, and sped up server responses by 35%."
        article
        path="/work/rebuilding-bible-com"
      />

      <SiteHeader />

      <article>
        <header className="md:pl-40 pt-12 md:pt-[72px]">
          <h1 className="bib m-0 text-[56px] md:text-[84px] text-ink">Rebuilding Bible.com</h1>
          <p className="mt-7 text-[20px] md:text-[22px] leading-[1.45] text-ink">
            What should happen when one verse changes? On Bible.com, the answer used to involve rebuilding entire sections of the site.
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
            When I joined the web team, Bible.com ran on JavaScript and Ruby. On mobile, its
            Lighthouse performance score hovered around 40. The old codebase made it hard to
            speed up page loads and improve how search engines found our content.
          </p>
        </section>

        <section className="md:pl-40 mt-12">
          <h2 className="head mb-4">What I did</h2>
          <p>
            I moved Bible.com to Next.js and TypeScript. By the time we retired the old
            codebase, the mobile Lighthouse score had reached 90+.
          </p>
          <p className="mt-4">
            I then led the move to the Next.js App Router. We changed how the site caches
            content so we can refresh a single verse, reading plan, or video and leave the
            rest of the site alone.
          </p>
          <p className="mt-4">
            I also redesigned the build cache, switched the project to pnpm, and updated
            our test and lint tools. That cut the time and cost of running continuous
            integration (CI) on each change.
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
            The performance improvements contributed to an increase of about 5% in organic app installs.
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
