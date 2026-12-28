import { Helmet } from 'react-helmet-async';
import { EMAIL, GITHUB_URL, LINKEDIN_URL } from '../utils/links';
import portrait from '../images/me.jpg';

const site = 'https://www.calebhubbs.com';
const person = {
  '@type': 'Person',
  '@id': site + '/#caleb',
  name: 'Caleb Hubbs',
  url: site + '/',
  image: site + portrait,
  email: 'mailto:' + EMAIL,
  jobTitle: 'Staff Software Engineer',
  worksFor: { '@type': 'Organization', name: 'YouVersion', url: 'https://www.youversion.com/' },
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'Southern Nazarene University' },
  homeLocation: { '@type': 'City', name: 'Oklahoma City, Oklahoma' },
  sameAs: [LINKEDIN_URL, GITHUB_URL],
  knowsAbout: ['Web performance', 'Technical SEO', 'Next.js', 'React', 'TypeScript', 'Flutter', 'Payments', 'Design systems'],
};

export default function PageMeta({ title, description, path, article = false }) {
  const url = site + path;
  const schema = {
    '@context': 'https://schema.org',
    '@type': article ? 'TechArticle' : 'ProfilePage',
    '@id': url + '#page',
    url,
    name: title,
    description,
    inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', '@id': site + '/#website', url: site + '/', name: 'Caleb Hubbs' },
    ...(article
      ? { headline: 'Rebuilding Bible.com', author: person, image: site + '/og.png' }
      : { mainEntity: person }),
  };
  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta property="og:type" content={article ? 'article' : 'profile'} />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <script type="application/ld+json">{JSON.stringify(schema).replace(/</g, '\\u003c')}</script>
    </Helmet>
  );
}
