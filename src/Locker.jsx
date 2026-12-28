import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CopyEmail from './components/CopyEmail';
import PageMeta from './components/PageMeta';
import basketball from './images/about/basketball1.jpg';
import running from './images/about/running1.jpg';
import team from './images/about/Image003.jpg';
import portrait from './images/me.jpg';
import { useLocker } from './locker.js';
import { WORK, SPLITS } from './data';
import { EMAIL, EXTERNAL_LINK_PROPS, GITHUB_URL, LINKEDIN_URL } from './utils/links';

const projects = [
  ...WORK,
  {
    title: 'Community Legal',
    when: 'Independent',
    summary:
      'I rebuilt the website and put the intake form online for a Texas nonprofit offering free civil legal help to low-income families.',
    result: 'Lighthouse improved from 60 to 90+. The team recorded its highest number of intakes.',
    path: 'https://communitylegal-tx.org/',
  },
  {
    title: 'Cruse',
    when: 'Independent',
    summary: 'I’m building a personal finance app to help people save, invest, and give.',
    result:
      'One challenge I’m working on is telling a subscription from a one-time purchase when both charges come from the same merchant.',
  },
];
const sections = ['Work', 'About', 'Career', 'Contact', 'Play'];
const altHome = {
  work: '/text/#work',
  career: '/text/#career',
  contact: '/text/#contact',
  about: '/about',
  play: '#play',
  running: '/about',
};
function Open({ id, launcher, children, ...props }) {
  const fallback = altHome[id] || projects[Number(id.slice(1))]?.path || '#' + id;
  return (
    <a id={launcher} href={fallback} data-open={id} {...props}>
      {children}
    </a>
  );
}
// Coordinates are percentages of the displayed artwork, independent of the page frame.
const objects = [
  ['p0', 'Bible.com', [4, 60, 25, 11], [3, 50, 44, 14]],
  ['p2', 'Bible App', [4, 71, 25, 9], [3, 64, 44, 12]],
  ['p6', 'Cruse', [4, 80, 25, 10], [3, 76, 44, 12]],
  ['about', 'About me', [38, 9, 13, 43], [31, 0, 22, 40]],
  ['career', 'Career', [83, 41, 14, 22], null],
  ['contact', 'Get in touch', [64, 49, 18, 14], null],
  ['running', '40.72 miles', [62, 70, 14, 16], [74, 42, 22, 21]],
  ['play', 'Shoot around', [61, 13, 33, 25], [55, 2, 43, 26]],
  ['play', 'Play basketball', [33, 66, 18, 21], [50, 62, 29, 27]],
];
function careerTitle(role) {
  return role.replace(/^(Staff|Senior|Associate) Software /, '$1 ');
}

// The paper is slightly skewed under the metal clip in the desktop artwork.
function CareerClipboard() {
  return (
    <svg className="clipboard" viewBox="0 0 160 190" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="clipboard-paper" x1="0" y1="0" x2=".34" y2="1">
          <stop stopColor="#c6a080" />
          <stop offset=".15" stopColor="#e1c1a3" />
          <stop offset="1" stopColor="#eed0ae" />
        </linearGradient>
      </defs>
      <g transform="matrix(1 .018 -.12 1 26 22)" fill="#302118">
        <rect width="103" height="138" fill="url(#clipboard-paper)" />
        <text x="7" y="21" fontSize="17" fontWeight="850">Career</text>
        {SPLITS.map(({ year, role, clipboardTitle }, i) => (
          <g key={year} transform={`translate(7 ${34 + i * 11})`} fontSize="7.3" fontWeight="650">
            <text fill="#71523e">{year}</text>
            <text x="21">{clipboardTitle || careerTitle(role)}</text>
            <path d="M0 3.5h89" stroke="#93684b" strokeWidth=".5" opacity=".48" />
          </g>
        ))}
        <g fill="none" stroke="#573e2e" strokeWidth="1.3" strokeLinecap="round">
          <circle cx="15" cy="119" r="3" />
          <circle cx="34" cy="104" r="3" />
          <circle cx="62" cy="104" r="3" />
          <circle cx="87" cy="117" r="3" />
          <path d="M20 119q13 7 28 3m-5 -3 6 3-5 4" />
          <path d="M29 123Q48 84 76 121" strokeDasharray="3 3" />
          <path d="M25 124l6 6m0-6-6 6m22-19 6 6m0-6-6 6m26 6 6 6m0-6-6 6" stroke="#a04b2b" />
        </g>
      </g>
    </svg>
  );
}

function Hotspot({ item: [id, name, wide, small] }) {
  const rect = (r, prefix) =>
    Object.fromEntries((r || wide).map((v, i) => ['--' + prefix + 'xywh'[i], v + '%']));
  return (
    <Open
      id={id}
      launcher={'object-' + name.toLowerCase().replaceAll(' ', '-')}
      aria-label={name}
      className={'hot ' + (!small ? 'wide' : '')}
      style={{ ...rect(wide, 'd'), ...rect(small, 'm') }}
    >
      {id === 'career' ? <CareerClipboard /> : <span>{name}</span>}
    </Open>
  );
}
function Stats() {
  return (
    <div className="stats">
      <div>
        <strong>40 → 90+</strong>Mobile Lighthouse
      </div>
      <div>
        <strong>35%</strong>Faster server responses
      </div>
    </div>
  );
}
function Project({ i }) {
  const p = projects[i];
  return (
    <>
      <small>
        {i < 5 ? 'YouVersion  /  ' : ''}
        {p.when}
      </small>
      <h2>{p.title}</h2>
      {i === 0 ? (
        <>
          <h3>What should happen when one verse changes?</h3>
          <p>
            I led the move to the Next.js App Router so we could refresh a single verse, plan, or
            video without rebuilding entire sections of the site.
          </p>
          <Stats />
        </>
      ) : (
        <>
          <p>{p.summary}</p>
          <p className="result">{p.result}</p>
        </>
      )}
      {p.path && (
        i === 0 ? (
          <Link className="action" to={p.path}>Read the case study →</Link>
        ) : (
          <a className="action" href={p.path} {...EXTERNAL_LINK_PROPS}>Visit Community Legal ↗</a>
        )
      )}
      <Open className="next" id={'p' + ((i + 1) % projects.length)}>
        Next &nbsp; / &nbsp; {projects[(i + 1) % projects.length].title} →
      </Open>
    </>
  );
}
function Panel({ id, image, children }) {
  return (
    <section hidden id={id} data-panel={id} data-art={image}>
      {children}
    </section>
  );
}
function Career() {
  return (
    <>
      <small>2018 — today</small>
      <h2>Career</h2>
      <div className="list">
        {SPLITS.map(({ year, role, org, summary }, i) => {
          const row = (
            <>
              <span>{year}</span>
              <b>
                {careerTitle(role)}
                <em>{org}</em>
              </b>
            </>
          );
          return i === 0 ? (
            <div className="row" key={year}>
              {row}
            </div>
          ) : (
            <details key={year}>
              <summary className="row">
                {row}
                <span>+</span>
              </summary>
              <p>{summary}</p>
            </details>
          );
        })}
      </div>
    </>
  );
}
// Native lazy loading fetches a full screen ahead on fast connections.
// Keep the portrait out of the locker's first transfer and reserve its space.
function StoryPortrait() {
  const frame = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!window.IntersectionObserver) {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNear(true);
        observer.disconnect();
      }
    }, { rootMargin: '40px' });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);
  const photo = <img src={portrait} width="256" height="223" alt="Caleb Hubbs" />;
  return (
    <div ref={frame} className="story-portrait">
      {near && photo}
      <noscript>{photo}</noscript>
    </div>
  );
}

function Story() {
  return (
    <section id="story" className="history" aria-labelledby="story-title">
      <div className="history-intro">
        <StoryPortrait />
        <small>About me</small>
        <h2 id="story-title">Off the court</h2>
        <p>
          In 2018, I cut down the nets with my teammates at Southern Nazarene. At the start of my
          junior year, I walked away from college basketball. I had a business degree to finish
          and no idea I’d end up writing code.
        </p>
        <p>
          These days I lead the engineering work on <Link to="/work/rebuilding-bible-com">Bible.com</Link>,
          mentor engineers, and run long distances. I ran 40.72 miles in 7 hours and 51 minutes at a backyard ultra.
        </p>
        <Link to="/about" className="action">Read my story <span>→</span></Link>
      </div>
      <div className="history-career">
        <h3>Career &amp; education</h3>
        <ol>
          {SPLITS.map(({ year, role, org, summary }) => (
            <li key={year}>
              <time dateTime={year}>{year}</time>
              <div>
                <strong>{role}</strong>
                <span>{org}</span>
                <p>{summary}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <footer>
        <Link to="/text/#work">All projects →</Link>
        <a href={'mailto:' + EMAIL}>Email me ↗</a>
        <a href="#locker">Back to top ↑</a>
      </footer>
    </section>
  );
}

export default function Locker() {
  const { room, open, close } = useLocker();
  return (
    <div className="locker" ref={room} onClick={open}>
      <PageMeta
        path="/"
        title="Caleb Hubbs - Staff Software Engineer & Tech Lead"
        description="Meet Caleb Hubbs, staff software engineer at YouVersion and tech lead for Bible.com. Explore his projects, career and path from college basketball to software."
      />
      <main>
        <div className="home" id="locker">
          <header className="intro">
            <div>
              <h1>Caleb Hubbs</h1>
              <p>
                I’m a staff software engineer at YouVersion and the tech lead for Bible.com. I used to play
                college basketball.
              </p>
              <Open id="work" launcher="explore" className="action">
                Explore my work <span>→</span>
              </Open>
            </div>
            <a href="#story" className="story-link">My story <span aria-hidden="true">↓</span></a>
            <Link className="reading" to="/text/">
              Text version
            </Link>
          </header>
          <nav aria-label="Primary">
            {sections.map((s) => (
              <Open key={s} launcher={'nav-' + s.toLowerCase()} id={s.toLowerCase()}>
                {s === 'Play' && (
                  <svg width="15" height="17" viewBox="0 0 15 17" aria-hidden="true">
                    <path
                      d="M2 2L13 8.5 2 15Z"
                      fill="none"
                      stroke="currentColor"
                      strokeLinejoin="round"
                      strokeWidth="1.8"
                    />
                  </svg>
                )}
                {s}
              </Open>
            ))}
          </nav>
          <div className="art">
            <picture>
              <source
                media="(max-width: 760px), (max-aspect-ratio: 11/10)"
                srcSet="/images/portrait-room.webp"
              />
              <img
                fetchpriority="high"
                alt="A walnut basketball locker holding my jersey, project boxes and race bib."
                src="/images/room.webp"
              />
            </picture>
            {objects.map((o) => (
              <Hotspot key={o[1]} item={o} />
            ))}
          </div>
        </div>
        <Story />
      </main>
      <dialog onCancel={close} id="detail" aria-labelledby="active-heading">
        <div className="spread">
          <div className="visual" style={{ '--room-image': 'url(/images/room.webp)' }}>
            <figure className="detail-print">
              <img alt="" id="detail-photo" />
              <figcaption>The YouVersion team</figcaption>
            </figure>
          </div>
          <div className="sheet">
            <div className="tools">
              <Open id="work" className="all">
                ← All work
              </Open>
              <a className="static-exit" href="/">← Locker room</a>
              <button onClick={close} data-close>
                Locker room <span>×</span>
              </button>
            </div>
            <Panel id="work" image="/images/work.webp">
              <small>Selected work</small>
              <h2>Projects</h2>
              <div className="list">
                {projects.map((p, i) => (
                  <Open key={p.title} id={'p' + i} className="row">
                    <span>0{i + 1}</span>
                    {p.title}
                    <span>→</span>
                  </Open>
                ))}
              </div>
            </Panel>
            {projects.map((p, i) => (
              <Panel key={p.title} id={'p' + i} image="/images/work.webp">
                <Project i={i} />
              </Panel>
            ))}
            <Panel id="about" image={basketball}>
              <small>My life so far</small>
              <h2>About me</h2>
              <h3>Showing up is the whole game.</h3>
              <p>
                In 2018, we cut down the nets after winning our conference. At the start of my
                junior year, I made one of the hardest decisions of my life. I quit college
                basketball.
              </p>
              <p>
                A semester in San Diego, a business degree, and a coding bootcamp later, I found my
                way to YouVersion.
              </p>
              <Link className="action" to="/about">
                Read my story →
              </Link>
              <Open id="running" className="next">
                The 40.72-mile run →
              </Open>
            </Panel>
            <Panel id="running" image={running}>
              <small>Backyard ultra</small>
              <h2>40.72 miles</h2>
              <h3>7 hours, 51 minutes.</h3>
              <p>
                After college basketball, I found another way to compete. I’ve run the OKC Marathon,
                a half marathon, and a backyard ultra. I’m still chasing a Boston qualifier.
              </p>
              <Link className="action" to="/about">
                Read my story →
              </Link>
              <Open className="next" id="about">
                Back to the championship →
              </Open>
            </Panel>
            <Panel id="career" image={team}>
              <Career />
            </Panel>
            <Panel id="contact" image={portrait}>
              <small>Contact</small>
              <h2>Get in touch</h2>
              <p>Email is the best way to reach me.</p>
              <a className="action email" href={'mailto:' + EMAIL}>
                {EMAIL}
              </a>
              <CopyEmail className="copy" />
              <div className="list">
                <a className="row" href={LINKEDIN_URL} {...EXTERNAL_LINK_PROPS}>
                  LinkedIn <span>↗</span>
                </a>
                <a className="row" href={GITHUB_URL} {...EXTERNAL_LINK_PROPS}>
                  GitHub <span>↗</span>
                </a>
              </div>
            </Panel>
          </div>
        </div>
      </dialog>
      <dialog onCancel={close} id="game" aria-label="Basketball shootaround">
        <div id="court"></div>
        <button onClick={close} data-close className="leave">
          ← Locker room
        </button>
      </dialog>
    </div>
  );
}
