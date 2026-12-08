/**
 * Preload bridge (plan step WS6-T2).
 *
 * CommonJS on purpose: a sandboxed preload (`sandbox: true`) does not run ES modules, and the sandbox
 * is worth more than the module syntax.
 *
 * The surface is a list of named calls, never a raw `ipcRenderer` handle. Every argument is validated
 * again in the main process (Electron security guide, item 17), so a mistake here stays a mistake
 * here and cannot become a path traversal or a process spawn.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('shell', {
  version: process.versions.electron,
  platform: process.platform,

  projects: {
    list: () => ipcRenderer.invoke('shell:projects-list'),
    read: (slug) => ipcRenderer.invoke('shell:project-read', slug),
    /** kind is 'brief' or 'script'; main validates and rebuilds the text form. */
    write: (payload) => ipcRenderer.invoke('shell:project-write', payload),
    asset: (url) => ipcRenderer.invoke('shell:project-asset', url),
    /** A project's own media, addressed inside the project instead of the repository. */
    media: (payload) => ipcRenderer.invoke('shell:project-media', payload),
  },

  sources: {
    fetch: (payload) => ipcRenderer.invoke('shell:source-fetch', payload),
  },

  monitor: {
    state: () => ipcRenderer.invoke('shell:monitor-state'),
  },
  privacy: {
    get: () => ipcRenderer.invoke('shell:privacy-get'),
    set: (payload) => ipcRenderer.invoke('shell:privacy-set', payload),
  },
  purge: {
    run: (payload) => ipcRenderer.invoke('shell:purge-run', payload),
  },
  export: {
    run: (payload) => ipcRenderer.invoke('shell:export-run', payload),
  },
  artifacts: {
    list: (slug) => ipcRenderer.invoke('shell:artifacts-list', slug),
  },

  jobs: {
    start: (payload) => ipcRenderer.invoke('shell:jobs-start', payload),
    stop: (slug) => ipcRenderer.invoke('shell:jobs-stop', slug),
    on: (handler) => {
      const listener = (_event, payload) => handler(payload);

      ipcRenderer.on('shell:job-event', listener);

      return () => ipcRenderer.removeListener('shell:job-event', listener);
    },
  },

  /** JSON reader for the engine: returns parsed data, never a path or a file handle. */
  readJson: (url) => ipcRenderer.invoke('shell:read-json', url),

  themes: () => ipcRenderer.invoke('shell:themes'),
});
