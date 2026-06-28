// js/app.js
// Wires the UI to the database and the Storage API. The persistent-storage
// status is the headline signal: if iOS reports "persisted", eviction is far
// less likely.

(() => {
  const $ = (id) => document.getElementById(id);

  function fmtDate(ms) {
    if (!ms) return '—';
    const d = new Date(ms);
    return d.toLocaleString();
  }

  function fmtBytes(bytes) {
    if (bytes == null) return '—';
    const units = ['B', 'KB', 'MB', 'GB'];
    let v = bytes;
    let u = 0;
    while (v >= 1024 && u < units.length - 1) {
      v /= 1024;
      u++;
    }
    return `${v.toFixed(1)} ${units[u]}`;
  }

  function fmtAge(ms) {
    if (!ms) return '—';
    const seconds = Math.floor((Date.now() - ms) / 1000);
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  }

  async function refreshPersist() {
    const card = $('persist-card');
    if (!navigator.storage || !navigator.storage.persisted) {
      $('persist-status').textContent = 'Not supported';
      $('persist-detail').textContent =
        'This browser does not expose the persistent-storage API.';
      $('request-persist').disabled = true;
      return;
    }
    const persisted = await navigator.storage.persisted();
    $('persist-status').textContent = persisted ? 'Granted' : 'Not granted';
    card.classList.toggle('good', persisted);
    card.classList.toggle('warn', !persisted);
    $('persist-detail').textContent = persisted
      ? 'The browser has marked this data persistent. Eviction is unlikely.'
      : 'Data is best-effort and may be evicted under storage pressure. Try requesting it, then add this app to your home screen.';
  }

  async function refreshQuota() {
    if (!navigator.storage || !navigator.storage.estimate) {
      $('usage').textContent = 'n/a';
      $('quota').textContent = 'n/a';
      return;
    }
    const est = await navigator.storage.estimate();
    $('usage').textContent = fmtBytes(est.usage);
    $('quota').textContent = fmtBytes(est.quota);
  }

  async function refreshStats() {
    const [n, firstWritten, lastWritten, recent] = await Promise.all([
      DB.count(),
      DB.meta('firstWritten'),
      DB.meta('lastWritten'),
      DB.recent(8),
    ]);

    $('count').textContent = n.toLocaleString();
    $('first-written').textContent = fmtDate(firstWritten);
    $('last-written').textContent = fmtDate(lastWritten);
    $('age').textContent = fmtAge(firstWritten);

    const list = $('entry-list');
    list.innerHTML = '';
    if (recent.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No entries yet.';
      list.appendChild(li);
    } else {
      for (const e of recent) {
        const li = document.createElement('li');
        li.textContent = `#${e.id} · ${fmtDate(e.createdAt)}`;
        list.appendChild(li);
      }
    }

    await refreshQuota();
  }

  function showEnv() {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    $('env').textContent = standalone
      ? 'Running as an installed app (home screen). Good — this is the durable mode.'
      : 'Running in the browser. Add to your home screen to test durable mode.';
  }

  async function init() {
    showEnv();
    await refreshPersist();
    await refreshStats();

    $('request-persist').addEventListener('click', async () => {
      if (navigator.storage && navigator.storage.persist) {
        await navigator.storage.persist();
        await refreshPersist();
      }
    });

    $('add-one').addEventListener('click', async () => {
      await DB.addEntries(1);
      await refreshStats();
    });

    $('add-many').addEventListener('click', async () => {
      await DB.addEntries(500);
      await refreshStats();
    });

    $('reload').addEventListener('click', refreshStats);

    $('clear').addEventListener('click', async () => {
      if (confirm('Delete all test data?')) {
        await DB.clear();
        await refreshStats();
      }
    });
  }

  init();
})();
