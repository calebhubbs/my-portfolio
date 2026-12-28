import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

function openCourt(dialog) {
  const court = dialog.querySelector('#court');
  let disposed = false;
  let dispose;

  async function launch() {
    court.innerHTML = '<p class="hint" role="status">Opening the court…</p>';
    try {
      const { mount } = await import(/* webpackChunkName: "game" */ './game.js');
      if (!disposed) dispose = mount(court);
    } catch (error) {
      if (disposed) return;
      console.warn(error);
      court.innerHTML =
        '<p class="hint" role="alert">The court couldn’t load. Check your connection or enable WebGL. <button type="button" id="retry">Try again</button></p>';
      court.querySelector('button').onclick = launch;
    }
  }

  dialog.showModal();
  launch();
  return () => {
    disposed = true;
    dispose?.();
    court.replaceChildren();
    dialog.close();
  };
}

export function useLocker() {
  const room = useRef(null);
  const opener = useRef(null);
  const navigate = useNavigate();
  const navigation = useNavigationType();
  const { hash, search, state } = useLocation();
  const id = hash.slice(1);
  const launcher = state?.locker;

  function open(event) {
    const link = event.target.closest('[data-open]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || !room.current.querySelector('dialog').showModal) return;

    event.preventDefault();
    const inside = Boolean(link.closest('dialog'));
    if (!inside) opener.current = link;
    // Moving between panels keeps a single Back step to the original opener.
    navigate({ search, hash: '#' + link.dataset.open }, {
      replace: inside,
      state: { locker: inside ? launcher : link.id },
    });
  }

  function close(event) {
    event.preventDefault();
    if (launcher) navigate(-1);
    else navigate({ search, hash: '' }, { replace: true });
  }

  useEffect(() => {
    const root = room.current;
    const dialog = root.querySelector('#detail');
    const panel = [...dialog.querySelectorAll('[data-panel]')].find(p => p.dataset.panel === id);
    const game = root.querySelector('#game');
    // A pasted URL or reload alone must never fetch the game.
    const play = navigation === 'PUSH' && id === 'play' && opener.current?.dataset.open === 'play';
    if (!panel && !play) {
      opener.current?.focus({ preventScroll: true });
      opener.current = null;
      return;
    }
    if (!dialog.showModal) {
      const fallback = [...root.querySelectorAll('[data-open]')].find(a => a.dataset.open === id);
      window.location.replace(fallback && fallback.href !== window.location.href
        ? fallback.href : '/text/#work');
      return;
    }

    // Back from a reading page remounts the locker with fresh DOM nodes.
    if (panel && launcher && !opener.current) {
      opener.current = [...root.querySelectorAll('main [data-open]')].find(a => a.id === launcher);
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    let stop;
    if (play) {
      stop = openCourt(game);
    } else {
      const title = panel.querySelector('h2');
      title.id = 'active-heading';
      title.tabIndex = -1;
      panel.hidden = false;
      dialog.querySelector('.all').hidden = !id.startsWith('p');
      const art = dialog.querySelector('#detail-photo');
      art.closest('.visual').dataset.for = id;
      if (art.getAttribute('src') !== panel.dataset.art) art.src = panel.dataset.art;
      dialog.showModal();
      dialog.querySelector('.sheet').scrollTop = 0;
      dialog.querySelector('.spread').scrollTop = 0;
      title.focus({ preventScroll: true });
      stop = () => {
        dialog.close();
        panel.hidden = true;
        title.removeAttribute('id');
      };
    }
    return () => {
      stop();
      document.body.style.overflow = previous;
    };
  }, [id, navigation, launcher]);

  return { room, open, close };
}
