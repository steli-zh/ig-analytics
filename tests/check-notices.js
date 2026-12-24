// Lists repeated texts that look like automatic notices, so missing wordings can be added to read-export.js.
import { readExport } from '../js/read-export.js';

const LOOKS_LIKE_NOTICE = /съобщени|реаги|реакци|харес|обаждан|разговор|прикачен|изпрати|message|reacted|liked|attachment|\bcall\b|video chat/i;
const status = document.querySelector('#status'), list = document.querySelector('#list');

document.querySelector('#file').addEventListener('change', async event => {
  list.replaceChildren();
  status.textContent = 'Reading…';
  try {
    const { chats } = await readExport([...event.target.files]);
    const counts = new Map();
    for (const { messages } of chats) for (const { type, text } of messages) {
      if (type !== 'text' || text.length > 90 || !LOOKS_LIKE_NOTICE.test(text)) continue;
      const key = text.trim().replace(/\p{Extended_Pictographic}[\uFE0F\u200D\p{Emoji_Modifier}\p{Extended_Pictographic}]*/gu, '(emoji)');
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const repeated = [...counts].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 30);
    status.textContent = repeated.length ? 'Repeated texts that may be notices:' : 'Nothing found. All good!';
    list.replaceChildren(...repeated.map(([text, n]) => {
      const li = document.createElement('li');
      li.textContent = `${text} (${n} times)`;
      return li;
    }));
  } catch (error) {
    console.error(error);
    status.textContent = error.message;
  }
});
