/*
 *   Copyright (c) 2024
 *   All rights reserved.
 */

import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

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

function Photo({ src, alt, caption, className = '', imgClassName = '' }) {
  return (
    <figure className={className}>
      <img src={src} alt={alt} loading="lazy" className={`w-full h-auto rounded-[3px] ${imgClassName}`} />
      <figcaption className="meta mt-3 text-muted">{caption}</figcaption>
    </figure>
  );
}

export default function AboutPage() {
  return (
    <>
      <Helmet>
        <title>My Life So Far - Caleb Hubbs</title>
        <meta name="description" content="From college basketball to coding bootcamp to tech lead at YouVersion. The story of how showing up became the whole game." />
        <link rel="canonical" href="https://www.calebhubbs.com/about" />
      </Helmet>

      <SiteHeader />

      <article>
        <header className="md:pl-40 relative pt-12 md:pt-[72px]">
          <img
            src={portrait}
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
              It started with how I grew up: in a loving household with my older brother Jake, who
              is now married to my wonderful sister-in-law, Katie, and they have three boys. Getting
              to be an uncle is one of the most fun and meaningful parts of my life. As a kid, I
              loved video games, technology, and being outside, whether that meant being on a
              baseball field or a basketball court.
            </p>
          </Story>
        </div>

        <Photo
          className="my-12"
          src={childhood}
          alt="The Hubbs family when Caleb and his older brother Jake were little"
          caption="The Hubbs family"
        />

        <Story>
          <p>
            Sports shaped a lot of my early life, especially basketball. It taught me discipline,
            competitiveness, and how to keep going when things got hard. For a long time, that was a
            huge part of how I understood myself.
          </p>
          <p>
            Then, at the start of my junior year of college, I made the biggest decision of my life
            up to that point: I quit college basketball.
          </p>
        </Story>

        <div className="my-12 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <Photo
            src={basketball1}
            alt="Cutting down the nets after the conference championship"
            caption="Cutting down the nets"
            imgClassName="aspect-[3/2] object-cover"
          />
          <Photo
            src={basketball2}
            alt="The Southern Nazarene men's basketball team with the 2018 Great American Conference trophy"
            caption="2018 Great American Conference champions"
            imgClassName="aspect-[3/2] object-cover"
          />
        </div>

        <Story>
          <p>
            Not long after that, I spent a semester studying in San Diego. That season changed me in
            a lot of ways. It reminded me that there is a lot to life, and that you actually have to
            live it. It also became a turning point in my faith. I heard a quote during that time
            that deeply changed the way I related to God:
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
          src={sanDiego}
          alt="Sunset over the Pacific from a hillside in San Diego"
          caption="A semester in San Diego that changed everything"
        />

        <Story>
          <p>
            With that clarity, I ended up graduating from Southern Nazarene with a bachelor's degree
            in business, and into COVID. Around that time, I kept coming back to something that had
            interested me for years: technology. I had always been curious about how applications
            were built, so I decided to attend a coding bootcamp. That decision ended up changing
            the direction of my life.
          </p>
          <p>
            From there, I landed at YouVersion, where I've now spent the last several years growing
            as an engineer and leader. I've had the chance to work on products used by millions of
            people every day, and one of the parts of my work I care most about is helping others
            grow. Mentoring, leading, and helping people reach their potential has become one of the
            most meaningful parts of my career.
          </p>
        </Story>

        <Photo
          className="my-12"
          src={youversion}
          alt="The YouVersion team at a Life.Church family reunion"
          caption="The YouVersion team"
        />

        <Story>
          <p>
            My life verse is{' '}
            <a className="lnk" href="https://www.bible.com/bible/111/MAT.25.35-36" {...EXTERNAL_LINK_PROPS}>Matthew 25:35-36</a>,
            my favorite Psalm is{' '}
            <a className="lnk" href="https://www.bible.com/bible/111/PSA.27" {...EXTERNAL_LINK_PROPS}>Psalm 27</a>,
            and one of my favorite quotes is <em>The Man in the Arena</em>. Each of them has shaped
            the way I want to live and who I want to become: someone marked by faith, courage,
            compassion, and a willingness to keep showing up.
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
            This current season of life feels like a season of rebuilding, gratitude, and faith. For
            a couple of years, I felt mentally stuck, and I'm learning again what it looks like to
            live the life God wants me to live: a life of faith, of stepping out, of trusting Him
            fully, and of believing that He cares for me and has good plans for me. I'm practicing
            gratitude more intentionally, rewiring my mind with better and more life-giving
            thoughts, and looking toward the future with hope.
          </p>
          <p>
            Running has become a big part of that season for me. I've run the OKC Marathon, a
            backyard ultra, and a half marathon, and I want to keep pushing further into endurance
            with goals like running a 50-miler and eventually a 100-miler. More than anything,
            running keeps reminding me of something I've seen throughout my whole life: showing up
            matters. Staying consistent matters. Keep going, even when it's slow. Keep going, even
            when life feels heavy.
          </p>
        </Story>

        <Photo
          className="md:pl-40 my-12"
          src={running1}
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
