// Reads Instagram export zips in the browser. Photos and videos are never opened.
import { ZipReader, BlobReader, TextWriter, configure } from '../vendor/zip.js/zip.min.js';
import { fixText } from './text.js';

configure({ useWebWorkers: false });

/* ---------- which files we need ---------- */
const NEEDED = {
  messages: /messages\/(inbox|message_requests|archived_threads|filtered_threads|e2ee_cutover)\/([^/]+)\/message_(\d+)\.json$/i,
  followers: /(^|\/)followers(_\d+)?\.json$/i,
  following: /(^|\/)following(_\d+)?\.json$/i,
  profile: /(^|\/)personal_information\.json$/i,
};
const kindOf = path => Object.keys(NEEDED).find(kind => NEEDED[kind].test(path));

/** A problem the player can fix. The message is shown on the page as it is. */
export class ExportError extends Error {}

/**
 * Read one or more export zips. onProgress gets a number from 0 to 1.
 * Returns { chats, followers, following, profile, unreadable }, or throws an ExportError.
 * followers and following are Maps: username -> follow date in ms, or null when unknown.
 * An export with only chats, or only followers, is fine.
 */
export async function readExport(zipFiles, onProgress = () => {}) {
  const zips = [];
  try {
    const { entries, htmlFiles } = await findNeededFiles(zipFiles, zips);
    const data = await readFiles(entries, onProgress);
    if (!data.chats.length && !data.followers.size && !data.following.size)
      throw new ExportError(whyNothingFound(htmlFiles, data.unreadable));
    return data;
  } finally {
    for (const zip of zips) await zip.close();
  }
}

async function findNeededFiles(zipFiles, zips) {
  const entries = [];
  const seen = new Set();
  let htmlFiles = 0;
  for (const file of zipFiles) {
    if (!/\.zip$/i.test(file.name) && !/zip/i.test(file.type))
      throw new ExportError(`"${file.name}" is not a zip file. Choose the .zip you downloaded from Instagram.`);
    const zip = new ZipReader(new BlobReader(file)); // reads only the parts we ask for
    zips.push(zip);
    let all;
    try { all = await zip.getEntries(); } catch (error) {
      console.error(error);
      throw new ExportError(`"${file.name}" could not be opened. The download may be incomplete. Download it again and retry.`);
    }
    for (const entry of all) {
      const path = entry.filename;
      if (/(messages\/.*message_\d+|\/followers(_\d+)?|\/following(_\d+)?)\.html$/i.test(path)) htmlFiles++;
      const id = `${path}|${entry.signature}`; // same path and checksum: same file uploaded twice
      if (entry.directory || !kindOf(path) || seen.has(id)) continue;
      seen.add(id);
      entries.push(entry);
    }
  }
  return { entries, htmlFiles };
}

function whyNothingFound(htmlFiles, unreadable) {
  if (htmlFiles) return 'This export is in HTML format, but this website needs JSON. Ask Instagram for a new export and choose JSON as the format.';
  if (unreadable.length) return 'The files in this export are damaged. Download the export again and retry.';
  return 'There are no chats or followers in this export. If Instagram gave you several zips, choose all of them together. If not, ask for a new export that includes Messages, or Followers and following.';
}

async function readFiles(entries, onProgress) {
  const data = { chats: [], followers: new Map(), following: new Map(), profile: {}, unreadable: [] };
  const chats = new Map();
  for (const [i, entry] of entries.entries()) {
    const path = entry.filename;
    const kind = kindOf(path);
    try {
      const json = JSON.parse(await entry.getData(new TextWriter()));
      if (kind === 'messages') addMessages(chats, path, json);
      else if (kind === 'profile') data.profile = readProfile(json);
      else for (const { name, ms } of accounts(json)) data[kind].set(name, ms ?? data[kind].get(name) ?? null);
    } catch (error) {
      console.error(path, error);
      data.unreadable.push(path);
    }
    onProgress((i + 1) / entries.length);
  }
  for (const chat of chats.values()) data.chats.push(finishChat(chat));
  data.chats.sort((a, b) => b.messages.length - a.messages.length);
  return data;
}

/* ---------- chats ---------- */
function addMessages(chats, path, json) {
  const [, folder, name, number] = path.match(NEEDED.messages);
  const id = `${folder.toLowerCase()}/${name}`;
  if (!chats.has(id)) chats.set(id, { id, title: '', people: new Set(), parts: [] });
  const chat = chats.get(id);
  if (json.title) chat.title = fixText(json.title);
  for (const p of json.participants || []) if (p?.name) chat.people.add(fixText(p.name));
  const messages = (json.messages || []).filter(m => m?.timestamp_ms).map(cleanMessage);
  chat.parts.push({ number: Number(number), messages });
}

function finishChat({ id, title, people, parts }) {
  // Files and messages arrive newest first. Turn both around, then sort by time.
  parts.sort((a, b) => b.number - a.number);
  const messages = parts.flatMap(p => p.messages.reverse())
    .filter(m => COUNTED.has(m.type))
    .sort((a, b) => a.ms - b.ms);
  const names = [...people];
  return { id, title: title || names.join(', ') || 'Untitled chat', people: names, isGroup: names.length > 2, messages };
}

function cleanMessage(raw) {
  const type = messageType(raw);
  const content = fixText(raw.content) || '';
  return {
    ms: raw.timestamp_ms,
    sender: fixText(raw.sender_name) || 'Unknown',
    type,
    text: COUNTED.has(type) && !ATTACHMENT.test(content) ? content : '', // a shared link can carry typed text
  };
}

/* ---------- what counts as a message ---------- */
const COUNTED = new Set(['text', 'photo', 'video', 'audio', 'gif', 'sticker', 'share']);

// These match the WHOLE message, so a normal text that mentions a call still counts as text.
const ATTACHMENT = /^.{1,60} sent an attachment\.?$/i;
const UNSENT = /^.{1,60} unsent a message\.?$/i;
const CALL = /^(.{1,60} (started|missed) (an? |your )?(audio|video) (call|chat)|(audio|video) (call|chat) ended|call ended)\.?$/i;
const REACTION = [
  /^(liked a message|reacted .{1,30} to your message)\.?$/i,
  // Bulgarian wording is a guess until it is checked against a real export (step 3).
  /^(хареса|харесва|харесано) (ваше |твое )?съобщение(то)?( ви| ти)?\.?$/i,
  /^(реагира|реакция) .{0,40}(на|към) (ваше |твое )?съобщение(то)?( ви| ти)?\.?$/i,
];

export function messageType(raw) {
  const text = (fixText(raw.content) || '').trim();
  if (raw.is_unsent || UNSENT.test(text)) return 'unsent';
  if (raw.call_duration != null || CALL.test(text)) return 'call';
  if (REACTION.some(rx => rx.test(text))) return 'reaction notice';
  if (raw.photos?.length) return 'photo';
  if (raw.videos?.length) return 'video';
  if (raw.audio_files?.length) return 'audio';
  if (raw.gifs?.length) return 'gif';
  if (raw.sticker) return 'sticker';
  if (raw.share || ATTACHMENT.test(text)) return 'share';
  return text ? 'text' : 'empty';
}

/* ---------- followers and profile ---------- */
const firstList = json => (Array.isArray(json) ? json : Object.values(json || {}).find(Array.isArray) || []);
const nameFromLink = link => String(link || '').split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop();

// Instagram has used several shapes: the name is in "title", in "value", or only in the link.
function accounts(json) {
  const list = [];
  const add = (name, seconds) => {
    if (name) list.push({ name: fixText(name).trim().toLowerCase(), ms: seconds ? seconds * 1000 : null });
  };
  for (const item of firstList(json)) {
    if (Array.isArray(item?.string_list_data) && item.string_list_data.length) {
      for (const s of item.string_list_data) add(item.title || s.value || nameFromLink(s.href), s.timestamp);
    } else if (Array.isArray(item?.label_values)) {
      const byLabel = item.label_values.find(v => /^username$/i.test(v?.label || ''));
      const link = item.label_values.find(v => v?.href)?.href;
      add(byLabel?.value || item.title || nameFromLink(link), item.timestamp);
    } else add(item?.title, item?.timestamp);
  }
  return list;
}

function readProfile(json) {
  const fields = firstList(json)[0]?.string_map_data || {};
  const get = label => {
    const key = Object.keys(fields).find(k => k.toLowerCase() === label);
    return key ? fixText(fields[key].value) : undefined;
  };
  return { username: get('username'), name: get('name') };
}
