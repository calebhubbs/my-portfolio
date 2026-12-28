import { StrictMode } from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

function renderAt(path) {
  window.history.pushState({}, '', path);
  render(<App />);
}

test('text version shows the name and the contact email', () => {
  renderAt('/text/');
  expect(screen.getByRole('heading', { level: 1, name: 'Caleb Hubbs' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'calebhubbs33@gmail.com' })).toHaveAttribute(
    'href',
    'mailto:calebhubbs33@gmail.com'
  );
});

test('only the written case study is linked from Selected work', () => {
  renderAt('/text/');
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

test('the locker releases the scroll lock on StrictMode cleanup and remount', () => {
  window.history.pushState({}, '', '/#work');
  // jsdom has no native modal behavior. The full dialog is exercised in Chromium.
  const prototype = Object.getPrototypeOf(document.createElement('dialog'));
  prototype.showModal = function () { this.open = true; };
  prototype.close = function () { this.open = false; };
  try {
    for (let i = 0; i < 2; i++) {
      const view = render(<StrictMode><App /></StrictMode>);
      expect(screen.getByRole('heading', { name: 'Projects' })).toHaveFocus();
      expect(document.body.style.overflow).toBe('hidden');
      view.unmount();
      expect(document.body.style.overflow).toBe('');
    }
  } finally {
    delete prototype.showModal;
    delete prototype.close;
  }
});
