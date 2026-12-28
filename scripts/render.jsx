import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { HelmetProvider } from 'react-helmet-async';
import { PortfolioRoutes } from '../src/App';

export function render(path, template) {
  const context = {};
  const content = renderToString(
    <HelmetProvider context={context}>
      <StaticRouter location={path}>
        <PortfolioRoutes />
      </StaticRouter>
    </HelmetProvider>
  );
  const { title, meta, link, script } = context.helmet;
  return template
    .replace('</head>', () => title + meta + link + script + '</head>')
    .replace('<div id="root"></div>', () => '<div id="root">' + content + '</div>');
}
