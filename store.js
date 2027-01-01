// What this browser remembers, in the extension's own storage. The phone site has a file with the same functions, so lib/practice works in both.
let kept = {}; const copy = v => v === undefined ? undefined : structuredClone(v);
export const ready = chrome.storage.local.get(null).then(all => { kept = all; });
chrome.storage.onChanged.addListener((c, area) => { if (area === 'local') for (const k in c) if ('newValue' in c[k]) kept[k] = c[k].newValue; else delete kept[k]; });
export const get = (key, or = null) => copy(kept[key]) ?? or;
export const set = (key, value) => { kept[key] = copy(value); chrome.storage.local.set({ [key]: value }).catch(() => {}); return true; };
export const remove = key => { delete kept[key]; chrome.storage.local.remove(key).catch(() => {}); };
export const all = kind => Object.keys(kept).filter(k => k.startsWith(kind)).map(k => [k, get(k)]).sort((a, b) => b[1].at - a[1].at); // newest first
export function keep(kind, id, value, most) { all(kind).filter(e => e[0] !== kind + id).slice(most - 1).forEach(e => remove(e[0])); set(kind + id, value); }
