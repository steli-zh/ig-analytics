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

/**
 * Read one or more export zips.
 * Returns { chats, followers, following, profile, unreadable }.
 */
export async function readExport(zipFiles) {
  const data = { chats: [], followers: new Set(), following: new Set(), profile: {}, unreadable: [] };
  const chats = new Map();
  const seen = new Set();

  for (const file of zipFiles) {
    const zip = new ZipReader(new BlobReader(file)); // reads only the parts we ask for
    try {
      for (const entry of await zip.getEntries()) {
        const path = entry.filename;
        const kind = !entry.directory && kindOf(path);
        const id = `${path}|${entry.signature}`; // same path and checksum: same file uploaded twice
        if (!kind || seen.has(id)) continue;
        seen.add(id);

        let json;
        try { json = JSON.parse(await entry.getData(new TextWriter())); } catch { data.unreadable.push(path); continue; }

        if (kind === 'messages') addMessages(chats, path, json);
        else if (kind === 'profile') data.profile = readProfile(json);
        else for (const name of usernames(json)) data[kind].add(name);
      }
    } finally {
      await zip.close();
    }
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
function usernames(json) {
  const names = [];
  for (const item of firstList(json)) {
    if (Array.isArray(item?.string_list_data) && item.string_list_data.length) {
      for (const s of item.string_list_data) names.push(item.title || s.value || nameFromLink(s.href));
    } else if (Array.isArray(item?.label_values)) {
      const byLabel = item.label_values.find(v => /^username$/i.test(v?.label || ''));
      const link = item.label_values.find(v => v?.href)?.href;
      names.push(byLabel?.value || item.title || nameFromLink(link));
    } else if (item?.title) names.push(item.title);
  }
  return names.filter(Boolean).map(n => fixText(n).trim().toLowerCase());
}

function readProfile(json) {
  const fields = firstList(json)[0]?.string_map_data || {};
  const get = label => {
    const key = Object.keys(fields).find(k => k.toLowerCase() === label);
    return key ? fixText(fields[key].value) : undefined;
  };
  return { username: get('username'), name: get('name') };
}
