/*
 *   Copyright (c) 2024
 *   All rights reserved.
 */

import { Link } from 'react-router-dom';
import PageMeta from '../components/PageMeta';

import SiteHeader from '../components/SiteHeader';
import { EXTERNAL_LINK_PROPS } from '../utils/links';
import portrait from '../images/me.jpg';
import childhood from '../images/about/childhood.jpg';
import basketball1 from '../images/about/basketball1.jpg';
import basketball2 from '../images/about/basketball2.jpg';
import sanDiego from '../images/about/san-diego.jpg';
import youversion from '../images/about/Image003.jpg';
import running1 from '../images/about/running1.jpg';

function Story({ children }) {
  return <div className="md:pl-40 text-[20px] leading-[1.65] [&>p+p]:mt-5">{children}</div>;
}

function Photo({ src, width, height, alt, caption, className = '', imgClassName = '' }) {
  return (
    <figure className={className}>
      <img src={src} width={width} height={height} alt={alt} loading="lazy" className={`w-full h-auto rounded-[3px] ${imgClassName}`} />
      <figcaption className="meta mt-3 text-muted">{caption}</figcaption>
    </figure>
  );
}

export default function AboutPage() {
  return (
    <>
      <PageMeta
        title="About Caleb Hubbs | From College Basketball to YouVersion"
        description="Caleb Hubbs on leaving college basketball, finding his way to software engineering at YouVersion, and what faith and distance running have taught him."
        path="/about"
      />

      <SiteHeader />

      <article>
        <header className="md:pl-40 relative pt-12 md:pt-[72px]">
          <img
            src={portrait} width="256" height="223"
            alt="Caleb Hubbs"
            className="w-32 h-auto rounded-[3px] grayscale mb-6 md:mb-0 md:absolute md:left-0 md:top-[78px]"
          />
          <h1 className="bib m-0 text-[64px] md:text-[92px] text-ink">My life so far</h1>
          <p className="mt-7 text-[22px] md:text-[25px] leading-[1.45] text-ink">
            I've spent most of my life learning that showing up is the whole game.
          </p>
        </header>

        <div className="mt-10">
          <Story>
            <p>
              I grew up with my older brother, Jake. I loved video games and spent as much time
              as I could on a baseball field or basketball court. Jake and my sister-in-law, Katie,
              now have three boys. Being their uncle is one of my favorite parts of life.
            </p>
          </Story>
        </div>

        <Photo
          className="my-12"
          src={childhood} width="960" height="720"
          alt="The Hubbs family when Caleb and his older brother Jake were little"
          caption="The Hubbs family"
        />

        <Story>
          <p>
            For two seasons, I played basketball at Southern Nazarene University. In 2018,
            we won the Great American Conference championship. For a long time, being a
            basketball player was a big part of how I saw myself.
          </p>
          <p>
            At the start of my junior year, I quit. It was the hardest decision I’d made up
            to that point.
          </p>
        </Story>

        <div className="my-12 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <Photo
            src={basketball1} width="1280" height="858"
            alt="Cutting down the nets after the conference championship"
            caption="Cutting down the nets"
            imgClassName="sm:aspect-video object-cover object-top"
          />
          <Photo
            src={basketball2} width="1600" height="900"
            alt="The Southern Nazarene men's basketball team with the 2018 Great American Conference trophy"
            caption="2018 Great American Conference champions"
          />
        </div>

        <Story>
          <p>
            Soon after, I spent a semester in San Diego. With basketball behind me, I had
            room to think about who I was and what I believed. I still remember these words
            because they changed how I related to God.
          </p>
          <blockquote className="my-8 pl-7 border-l-2 border-rule italic text-[18px] leading-[1.65]">
            &ldquo;There are two truths about you. A truth about who you are, what you have done, and
            where you have been. And a higher truth of God that says, &lsquo;I know that truth. I
            want you to be open with that truth to me, and walk in freedom, and find out you are
            son, daughter, prince, princess. I want you to walk daily in that truth.&rsquo;&rdquo;
          </blockquote>
          <p>
            That changed something in me. It gave me a deeper understanding of grace, freedom,
            identity, and what it means to be fully known by God and still fully loved by Him.
          </p>
        </Story>

        <Photo
          className="my-12"
          src={sanDiego} width="1600" height="1200"
          alt="Sunset over the Pacific from a hillside in San Diego"
          caption="A semester in San Diego that changed everything"
        />

        <Story>
          <p>
            I graduated in 2020 with a business degree, right as the pandemic began.
            I’d always wondered how people built the apps I used. I decided to find out
            and enrolled in a coding bootcamp.
          </p>
          <p>
            In 2022 I joined YouVersion as an associate software engineer. Today I’m the
            tech lead for <Link className="lnk" to="/work/rebuilding-bible-com">Bible.com</Link>.
            One of the best parts of the job has been mentoring interns and watching them
            become full-time teammates.
          </p>
        </Story>

        <Photo
          className="my-12"
          src={youversion} width="1600" height="1066"
          alt="The YouVersion team at a Life.Church family reunion"
          caption="The YouVersion team"
        />

        <Story>
          <p>
            My life passage is{' '}
            <a className="lnk" href="https://www.bible.com/bible/111/MAT.25.35-36" {...EXTERNAL_LINK_PROPS}>Matthew 25:35-36</a>,
            my favorite psalm is{' '}
            <a className="lnk" href="https://www.bible.com/bible/111/PSA.27" {...EXTERNAL_LINK_PROPS}>Psalm 27</a>,
            and one of my favorite quotes is <em>The Man in the Arena</em>. Each of them has shaped
            how I want to live, with faith, courage, compassion, and a willingness to keep showing up.
          </p>
        </Story>

        <figure className="md:pl-40 my-12">
          <div className="border-y border-rule py-8">
            <blockquote className="m-0 text-[19px] leading-[1.7] text-ink">
              &ldquo;It is not the critic who counts; not the man who points out how the strong man
              stumbles, or where the doer of deeds could have done them better. The credit belongs
              to the man who is actually in the arena, whose face is marred by dust and sweat and
              blood; who strives valiantly; who errs, who comes short again and again, because there
              is no effort without error and shortcoming; but who does actually strive to do the
              deeds; who knows great enthusiasms, the great devotions; who spends himself in a worthy
              cause; who at the best knows in the end the triumph of high achievement, and who at
              the worst, if he fails, at least fails while daring greatly, so that his place shall
              never be with those cold and timid souls who neither know victory nor defeat.&rdquo;
            </blockquote>
            <figcaption className="meta mt-4 text-muted">Theodore Roosevelt, Paris, 1910</figcaption>
          </div>
        </figure>

        <Story>
          <p>
            For a couple of years, I felt stuck. Lately, I’ve been practicing gratitude and
            learning to trust God more fully, especially when I can’t see what comes next.
            I believe He cares for me and has good plans for me.
          </p>
          <p>
            Running has helped. I’ve finished the OKC Marathon, a half marathon, and a
            backyard ultra. I’d love to run 50 miles, then 100. For now, I’m learning to
            keep going on the slow days, too.
          </p>
        </Story>

        <Photo
          className="md:pl-40 my-12"
          src={running1} width="900" height="1600"
          alt="Caleb in a folding chair after a backyard ultra, with Strava stats showing 40.72 miles in 7 hours 51 minutes"
          caption="40.72 miles, 7 hours 51 minutes"
          imgClassName="max-w-[352px]"
        />

        <Story>
          <p>
            I truly believe that if you keep showing up, eventually the tide will turn. Not always on
            your timeline, and not always in the way you expected, but God is faithful. He is always
            at work.
          </p>
        </Story>

        <div className="md:pl-40 mt-16">
          <p className="meta border-t border-rule pt-6 text-ink">
            <Link className="lnk" to="/#work">See what I've been building</Link>
          </p>
        </div>
      </article>
    </>
  );
}
