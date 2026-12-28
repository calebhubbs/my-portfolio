import { useEffect, useState } from 'react';
import { EMAIL } from '../utils/links';

export default function CopyEmail({ className }) {
  const [label, setLabel] = useState('Copy email');

  useEffect(() => {
    if (label === 'Copy email') return;
    const timer = setTimeout(() => setLabel('Copy email'), 2000);
    return () => clearTimeout(timer);
  }, [label]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setLabel('Copied');
    } catch {
      setLabel("Couldn't copy");
    }
  }

  return (
    <button type="button" className={className} data-copy aria-live="polite" onClick={copy}>
      {label}
    </button>
  );
}
