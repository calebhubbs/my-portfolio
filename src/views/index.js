/*
 *   Copyright (c) 2024
 *   All rights reserved.
 */
import { Link } from 'react-router-dom';
import PageMeta from '../components/PageMeta';

import SiteHeader from '../components/SiteHeader';
import { EMAIL, EXTERNAL_LINK_PROPS, GITHUB_URL, LINKEDIN_URL } from '../utils/links';

import { SPLITS, WORK } from '../data';
import CopyEmail from '../components/CopyEmail';

const LABEL_COLUMN_CLASS = 'md:w-[132px] md:flex-none md:text-right';
const LABELED_ROW_CLASS = 'flex flex-col gap-1 md:flex-row md:gap-7';
const WORK_TITLE_CLASS = "m-0 font-display [font-stretch:75%] font-bold text-[22px] text-ink";

export default function HomePage() {
  return (
    <>
      <PageMeta
        title="Engineering Projects and Career | Caleb Hubbs"
        description="Explore Caleb Hubbs’s work at YouVersion, from rebuilding Bible.com with Next.js to improving search visibility and building native payments in Flutter."
        path="/text/"
      />

      <SiteHeader />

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
          I joined YouVersion in 2022 after a business degree and a coding bootcamp. Since then,
          I’ve worked on everything from how quickly a verse loads to how people give in the Bible App.
        </p>
      </section>

      <section id="career" className="mt-16">
        <h2 className="head md:pl-40">Career</h2>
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
            <p className="flex-1">I wrote our guidelines for AI-assisted pull requests and set up automated checks to help reviewers catch mistakes. I use Cursor and Claude in my own work.</p>
          </div>
          <div className={LABELED_ROW_CLASS}>
            <p className={`meta font-semibold pt-[3px] text-ink ${LABEL_COLUMN_CLASS}`}>Standards</p>
            <p className="flex-1">I wrote the REST API standards for YouVersion’s web team and added checks for them in continuous integration. They cover pagination, errors, and scale.</p>
          </div>
          <div className={LABELED_ROW_CLASS}>
            <p className={`meta font-semibold pt-[3px] text-ink ${LABEL_COLUMN_CLASS}`}>People</p>
            <p className="flex-1">I’ve led hiring for our engineering internships and mentored interns who went on to join the team full time.</p>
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
                <a className="lnk" href="https://communitylegal-tx.org/" {...EXTERNAL_LINK_PROPS}>Community Legal</a>
              </p>
              <p className="mt-1">I donated a website rebuild to this Texas nonprofit, which offers free civil legal help to low-income families. I put the intake form online and still add pages as the team needs them.</p>
              <p className="meta mt-2 font-semibold text-ink">The Lighthouse score rose from 60 to 90+. The team recorded its highest number of intakes.</p>
            </div>
          </div>
          <div className={LABELED_ROW_CLASS}>
            <p className={`meta pt-px text-muted ${LABEL_COLUMN_CLASS}`}>In development</p>
            <div className="flex-1 min-w-0">
              <p className="meta font-semibold text-ink">Cruse</p>
              <p className="mt-1">I’m building a personal finance app to help people save, invest, and give. One challenge is distinguishing recurring charges from one-time purchases at the same merchant.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="md:pl-40 mt-20">
        <h2 className="head">Off the clock</h2>
        <p>I played college basketball for two years and never really lost that competitive side. Since then I've run the OKC Marathon, a 40.72-mile backyard ultra, and a half marathon, and I'm still chasing a Boston qualifier. When I'm not running, I'm reading, walking, or watching sports.</p>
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
          <CopyEmail className="meta min-h-[44px] px-4 rounded-full border border-rule bg-transparent text-ink cursor-pointer hover:border-muted" />
        </div>
        <div className="meta mt-7 flex flex-wrap gap-x-6 gap-y-2 text-ink">
          <a className="lnk" href={LINKEDIN_URL} {...EXTERNAL_LINK_PROPS}>LinkedIn</a>
          <a className="lnk" href={GITHUB_URL} {...EXTERNAL_LINK_PROPS}>GitHub</a>
        </div>
      </section>
    </>
  );
}
