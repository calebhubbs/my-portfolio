/*
 *   Copyright (c) 2024
 *   All rights reserved.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

import SiteHeader from '../components/SiteHeader';
import { EMAIL, EXTERNAL_LINK_PROPS, GITHUB_URL, LINKEDIN_URL } from '../utils/links';

// Career timeline. "Splits" is a running term: the time logged at each mile marker.
const SPLITS = [
  { year: '2026', role: 'Staff Software Engineer', org: 'YouVersion', summary: 'Tech lead for Bible.com, from the Next.js front end to the services behind it.' },
  { year: '2024', role: 'Senior Software Engineer', org: 'YouVersion', summary: 'Tech lead for Generosity. Owned giving from the APIs to the Android app and the web.' },
  { year: '2023', role: 'Software Engineer', org: 'YouVersion', summary: 'Moved Bible.com to Next.js and TypeScript. Built giving into the web and the Bible App.' },
  { year: '2022', role: 'Associate Software Engineer', org: 'YouVersion', summary: 'Joined after a coding bootcamp. Worked on Flutter services for 10M+ daily users.' },
  { year: '2020', role: 'B.A. Business Administration', org: 'Southern Nazarene University', summary: "Dean's Scholar and student mentor. Graduated into COVID, then learned to code." },
  { year: '2018', role: 'Great American Conference champions', org: "SNU men's basketball", summary: 'Two seasons of college basketball. It taught me discipline and how to keep going when things got hard.' },
];

// Only entries with a written case study get a `path`; the rest show without a link.
const WORK = [
  { when: '2023 to 2026', title: 'Rebuilding Bible.com', path: '/work/rebuilding-bible-com', summary: 'From a legacy JavaScript and Ruby codebase to Next.js, then to the App Router.', result: 'Mobile Lighthouse 40 to 90+, server responses 35% faster' },
  { when: '2026', title: 'Getting Bible.com indexed', summary: 'Technical SEO across a site with chapters, plans, and videos in many languages.', result: '23M to 280M indexed pages in five months' },
  { when: '2023 to 2026', title: 'Native giving in the Bible App', summary: 'Native Flutter checkout with Stripe, PayPal, and Google Pay, replacing a WebView flow.', result: 'Conversion doubled, 2.35% to 4.69%' },
  { when: '2026', title: 'A design system for Bible.com', summary: 'Architected the design system, then shipped a new rail navigation and video hub on it.', result: 'Verse of the Day views up 27%, video engagement up 81%' },
  { when: 'November 2025', title: 'Beyond a Billion load test', summary: 'Load testing autoscaling and giving infrastructure before the Beyond a Billion livestream.', result: 'Validated for 2M+ concurrent viewers, zero incidents' },
];

const LABEL_COLUMN_CLASS = 'md:w-[132px] md:flex-none md:text-right';
const LABELED_ROW_CLASS = 'flex flex-col gap-1 md:flex-row md:gap-7';
const WORK_TITLE_CLASS = "m-0 font-display [font-stretch:75%] font-bold text-[22px] text-ink";

const COPY_LABELS = { idle: 'Copy email', copied: 'Copied', failed: "Couldn't copy" };

export default function HomePage() {
  const [copyState, setCopyState] = useState('idle');

  const copyEmail = () => {
    // Wrapped so a missing clipboard API (plain http) also lands in the catch.
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(EMAIL))
      .then(() => setCopyState('copied'), () => setCopyState('failed'))
      .then(() => setTimeout(() => setCopyState('idle'), 2000));
  };

  return (
    <>
      <Helmet>
        <title>Caleb Hubbs - Staff Software Engineer & Tech Lead</title>
        <meta name="description" content="Staff software engineer at YouVersion and tech lead for Bible.com. I build reliable, fast websites and apps for teams in Oklahoma, Texas, or remotely anywhere." />
        <link rel="canonical" href="https://www.calebhubbs.com/" />
      </Helmet>

      <SiteHeader showName={false} />

      <section className="md:pl-40 pt-12 md:pt-16">
        <h1 className="bib m-0 text-[clamp(56px,20vw,128px)] whitespace-nowrap text-ink">Caleb Hubbs</h1>
        <p className="mt-6 md:mt-7 text-[20px] md:text-[24px] leading-[1.45] text-ink">
          I'm a staff software engineer at{' '}
          <a className="lnk" href="https://www.youversion.com" {...EXTERNAL_LINK_PROPS}>YouVersion</a>{' '}
          and the tech lead for{' '}
          <a className="lnk" href="https://www.bible.com" {...EXTERNAL_LINK_PROPS}>Bible.com</a>.
          About 20 million people use Bible.com each month, and 54 million use the Bible App.
        </p>
        <p className="mt-5">
          I joined in 2022 as an associate engineer, coming from a business degree and a coding
          bootcamp. Most of what I build is technology for good: apps and websites that actually
          help the people using them.
        </p>
      </section>

      <section className="mt-16">
        <h2 className="head md:pl-40">Splits</h2>
        {SPLITS.map(({ year, role, org, summary }) => (
          // Phone: a 68px year column inside a ruled row. Desktop: the year hangs in the gutter.
          <div
            key={year}
            className="group grid grid-cols-[68px_minmax(0,1fr)] gap-x-4 border-t border-rule py-4 last:border-b md:flex md:gap-7 md:border-0 md:py-0"
          >
            <p className={`bib text-[28px] pt-[2px] md:text-[30px] md:pt-[18px] text-ink ${LABEL_COLUMN_CLASS}`}>{year}</p>
            <div className="md:flex-1 md:min-w-0 md:border-t md:border-rule md:py-4 md:group-last:border-b">
              <p className="meta font-semibold text-ink">
                {role}<span className="font-medium text-muted">, {org}</span>
              </p>
              <p className="mt-1 text-[16px] md:text-[17px] leading-[1.5]">{summary}</p>
            </div>
          </div>
        ))}
      </section>

      <section id="work" className="mt-16 md:mt-20">
        <h2 className="head md:pl-40">Selected work</h2>
        {WORK.map(({ when, title, path, summary, result }) => (
          <div
            key={title}
            className="group border-t border-rule py-[18px] last:border-b md:flex md:gap-7 md:border-0 md:py-0"
          >
            <p className={`meta text-muted md:pt-6 ${LABEL_COLUMN_CLASS}`}>{when}</p>
            <div className="mt-[2px] md:mt-0 md:flex-1 md:min-w-0 md:border-t md:border-rule md:py-5 md:group-last:border-b">
              <h3 className={WORK_TITLE_CLASS}>{path ? <Link className="lnk" to={path}>{title}</Link> : title}</h3>
              <p className="mt-1.5 text-[16px] md:text-[17px] leading-[1.5]">{summary}</p>
              <p className="meta mt-2 font-semibold text-ink">{result}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="mt-20">
        <h2 className="head md:pl-40">How I work</h2>
        <div className="flex flex-col gap-6">
          <div className={LABELED_ROW_CLASS}>
            <p className={`meta font-semibold pt-[3px] text-ink ${LABEL_COLUMN_CLASS}`}>With AI</p>
            <p className="flex-1">I wrote our guardrails for AI-assisted pull requests and set up agentic verification so reviews move faster. Most of my own implementation now goes through agents in Cursor and Claude.</p>
          </div>
          <div className={LABELED_ROW_CLASS}>
            <p className={`meta font-semibold pt-[3px] text-ink ${LABEL_COLUMN_CLASS}`}>Standards</p>
            <p className="flex-1">I wrote the REST API standards for YouVersion's web chapter (pagination, error states, scale) and enforce them in CI.</p>
          </div>
          <div className={LABELED_ROW_CLASS}>
            <p className={`meta font-semibold pt-[3px] text-ink ${LABEL_COLUMN_CLASS}`}>People</p>
            <p className="flex-1">I've run our engineering internship hiring and mentored interns through to full-time roles.</p>
          </div>
        </div>
      </section>

      <section className="mt-20">
        <h2 className="head md:pl-40">On the side</h2>
        <div className="flex flex-col gap-6">
          <div className={LABELED_ROW_CLASS}>
            <p className={`meta pt-px text-muted ${LABEL_COLUMN_CLASS}`}>In-kind donation</p>
            <div className="flex-1 min-w-0">
              <p className="meta font-semibold text-ink">
                <a className="lnk" href="https://cclegalaid.org/" {...EXTERNAL_LINK_PROPS}>Community Legal</a>
              </p>
              <p className="mt-1">Rebuilt the website in Elementor for a faith-based Texas nonprofit that offers free civil legal help to low-income families, and put their intake form online. I still add pages as they need them.</p>
              <p className="meta mt-2 font-semibold text-ink">Lighthouse 60 to 90+, most intakes in the organization's history</p>
            </div>
          </div>
          <div className={LABELED_ROW_CLASS}>
            <p className={`meta pt-px text-muted ${LABEL_COLUMN_CLASS}`}>Launching soon</p>
            <div className="flex-1 min-w-0">
              <p className="meta font-semibold text-ink">Cruse</p>
              <p className="mt-1">A personal finance app I'm building to help people save, invest, and give.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="md:pl-40 mt-20">
        <h2 className="head">Off the clock</h2>
        <p>I played college basketball for two years and never really lost that competitive side. Since then I've run the OKC Marathon, a 40-mile backyard ultra, and a half marathon, and I'm still chasing a Boston qualifier. When I'm not running, I'm reading, walking, or watching sports.</p>
        <p className="mt-4">
          The longer version is on the <Link className="lnk" to="/about">About page</Link>. My runs are on{' '}
          <a className="lnk" href="https://strava.app.link/YKLYVXF7G1b" {...EXTERNAL_LINK_PROPS}>Strava</a>.
        </p>
      </section>

      <section id="contact" className="md:pl-40 mt-20">
        <h2 className="head">Get in touch</h2>
        <p>Email is the best way to reach me.</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <a
            className="bib text-[clamp(28px,9vw,42px)] text-ink underline decoration-rule decoration-2 underline-offset-[.18em] hover:decoration-current"
            href={`mailto:${EMAIL}`}
          >
            {EMAIL}
          </a>
          <button
            type="button"
            onClick={copyEmail}
            aria-live="polite"
            className="meta min-h-[44px] px-4 rounded-full border border-rule bg-transparent text-ink cursor-pointer hover:border-muted"
          >
            {COPY_LABELS[copyState]}
          </button>
        </div>
        <div className="meta mt-7 flex flex-wrap gap-x-6 gap-y-2 text-ink">
          <a className="lnk" href={LINKEDIN_URL} {...EXTERNAL_LINK_PROPS}>LinkedIn</a>
          <a className="lnk" href={GITHUB_URL} {...EXTERNAL_LINK_PROPS}>GitHub</a>
        </div>
      </section>
    </>
  );
}
