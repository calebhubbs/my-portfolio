import { render, screen } from '@testing-library/react';
import App from './App';

function renderAt(path) {
  window.history.pushState({}, '', path);
  render(<App />);
}

test('home shows the name and the contact email', () => {
  renderAt('/');
  expect(screen.getByRole('heading', { level: 1, name: 'Caleb Hubbs' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'calebhubbs33@gmail.com' })).toHaveAttribute(
    'href',
    'mailto:calebhubbs33@gmail.com'
  );
});

test('only the written case study is linked from Selected work', () => {
  renderAt('/');
  expect(screen.getByRole('link', { name: 'Rebuilding Bible.com' })).toHaveAttribute(
    'href',
    '/work/rebuilding-bible-com'
  );
  expect(screen.queryByRole('link', { name: 'Getting Bible.com indexed' })).not.toBeInTheDocument();
});

test('about page renders', () => {
  renderAt('/about');
  expect(screen.getByRole('heading', { level: 1, name: 'My life so far' })).toBeInTheDocument();
});

test('case study page renders', () => {
  renderAt('/work/rebuilding-bible-com');
  expect(screen.getByRole('heading', { level: 1, name: 'Rebuilding Bible.com' })).toBeInTheDocument();
});
