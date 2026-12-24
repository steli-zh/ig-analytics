// Languages the website can name but not analyse. Only a few typical words each.
// Words shared with Bulgarian are fine: then the other words of the message decide.
// "letters" are letters that Bulgarian and English do not use.
export const others = {
  Russian: { letters: 'ыэё', words: `я ты он она мы вы они и в не на как так там но да с у а же бы что это меня тебя спасибо пожалуйста хорошо очень сейчас только если есть будет нет тоже
    привет почему потому когда где здесь был была были ничего просто может надо нужно завтра сегодня люблю конечно ещё
    ладно давай скучаю тебе мне` },
  Ukrainian: { letters: 'іїєґ', words: `я ти він вона ми ви і не на як так але та у в що це дякую мене тебе дуже зараз тільки якщо сьогодні добре привіт немає чому` },
  'Serbian or Croatian': { letters: 'јљњћђџčćšžđ', words: `šta što nije sam si kako gde gdje jesi hvala dobro ovo ono volim
    zašto sutra danas nisam hoću mogu samo ali ili kad idemo evo ajde brate` },
  Macedonian: { letters: 'ѓќѕ', words: `и не на да се си јас ти тој таа што сум ќе благодарам зошто сакам утре денес` },
  German: { letters: 'ß', words: `ich nicht und das ist du ein eine wir sie mit auf für auch wie was aber noch schon
    heute morgen danke bitte bin bist hast habe haben mir mich dich dir gut sehr kein keine warum wenn zum zur der die
    den gehen kommst kommen` },
  Spanish: { letters: 'ñ¿¡', words: `que no es el la los las un una por para con pero como qué está estoy muy bien gracias
    hola yo tú mi te si sí cuando donde también hoy mañana quiero tengo eres amor bueno porque nada todo` },
  French: { letters: 'œ', words: `je tu il elle nous vous est pas le la les un une des et que qui pour dans avec mais merci
    bonjour salut oui non très bien suis es ça va quoi demain aussi c'est j'ai t'es moi toi` },
  Italian: { letters: '', words: `che non è sono il la lo gli un una per con ma come grazie ciao sei bene molto anche questo
    oggi domani perché cosa ti mi si tutto quando dove voglio amore andiamo stasera` },
  Turkish: { letters: 'ğşı', words: `bir bu ne ben sen çok ve için değil var yok evet hayır nasıl nasılsın iyi teşekkür
    tamam şimdi bugün yarın seni beni merhaba neden` },
  Romanian: { letters: 'ățâ', words: `nu este sunt și si ce cum bine mulțumesc multumesc pentru cu un o da mai foarte azi
    maine mâine te iubesc salut acum unde` },
  Polish: { letters: 'łąęśźż', words: `nie jest jestem to co jak tak dziękuję się na że dobrze dzisiaj jutro cześć bardzo` },
};

// Languages known from their alphabet alone.
export const scripts = {
  Greek: /\p{Script=Greek}/u, Arabic: /\p{Script=Arabic}/u, Hebrew: /\p{Script=Hebrew}/u,
  Japanese: /[\p{Script=Hiragana}\p{Script=Katakana}]/u, Chinese: /\p{Script=Han}/u, Korean: /\p{Script=Hangul}/u,
  Hindi: /\p{Script=Devanagari}/u, Armenian: /\p{Script=Armenian}/u, Georgian: /\p{Script=Georgian}/u, Thai: /\p{Script=Thai}/u,
};
