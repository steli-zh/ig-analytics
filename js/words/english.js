// English words. Add or remove words freely: small letters, with spaces between them.

// Too common to be interesting. Also hidden from "Favourite words" and the game.
export const common = `
  a about after again all already also always am an and any are aren't around as at away back be because been before
  being but by can can't cause come could couldn't cuz did didn't do does doesn't doing don't done dont down even ever
  every for from get gets getting go goes going gonna good got gotta had has have haven't having he he'd he'll he's
  hello her here here's hers hey hi him his how how's i i'd i'll i'm i've idk if im in into is isn't it it'll it's its
  just kinda know let let's like lol made make many maybe me mean mine more most much must my need never no nope not
  nothing now of off oh ok okay omg on one only or other our out over own please pls quite really right said same say
  see she she'd she'll she's should shouldn't since so some something still such sure take than thanks thank that
  that's thats the their them then there there's these they they'll they're thing things think this those though too
  tho to u until up ur us very wanna want was wasn't way we we'll we're we've well went were weren't what what's when
  where where's which while who who's whole why will with won't would wouldn't ya yea yeah yep yes yet you you'd
  you'll you're you've your yours`;

// Everyday words, so a message can be recognised as English. Endings like -s, -ed and -ing are found by themselves.
export const everyday = `
  able actually ago ahead alone almost along although amazing angry another answer anyone anything anyway anywhere
  apartment apologize appreciate area argue argument arrive ask asleep awake away awesome awful baby bad bag bath
  beach beautiful bed beer believe best bet better big bill birthday bit black blame blue book bored boring boss both
  bother box boy boyfriend bread break breakfast bring brother brown bus business busy buy cake call calm car card care
  careful cat change chat cheap check chicken child children chocolate city class clean close clothes coffee cold
  college color company complete computer congrats congratulations control cook cool cost country couple course crazy
  cry cute dad damn dance dark date day dead deal dear decide definitely deserve die different difficult dinner dog
  door dream dress drink drive drunk dude during early easy eat either else email end enjoy enough entire evening
  event everyone everything everywhere exactly exam excited excuse expensive explain eye face fact fair fall family
  far fast fault favorite favourite feel feeling few fight figure film final finally find fine finish fire first fish
  flight flower follow food foot forget forgive forgot free fresh friday friend front fuck full fun funny future
  game gave gift girl girlfriend glad god great green ground group grow guess guy hair half hand hang happen happy
  hard hate head headache health hear heard heart heavy help high hilarious hold holiday home honest honestly hope
  horrible hospital hot hotel hour house however hug huge hundred hungry hurry hurt husband ice idea ignore imagine
  important insane inside instead interesting invite jealous job join joke july june keep kid kill kind kiss kitchen
  knew laptop large last late later laugh lazy learn least leave left leg less letter lie life light line link listen
  little live lonely long look lose lost loud love lovely low lucky lunch mad man march market married matter maybe
  meal meet meeting mess message met midnight might milk mind minute miss mistake mom moment monday money month mood
  morning mother mountain mouth move movie mum music must myself name near nervous new news next nice night nobody
  normal nose note number office often old once open order outside paper parents park part party pass past pay people
  perfect perhaps person phone photo pick picture pizza place plan plane play please plus point police poor post
  prefer present pretty price private probably problem project promise proud pub pull push put question quick quiet
  rain ran read ready real realize reason red relax remember reply rest restaurant ride ring road room run sad safe
  sandwich saturday save saw scared school sea season second seem seen sell send sent series serious seriously shall
  share shirt shit shoes shop short show shower shut sick side sign silly simple sing sister sit sleep sleepy slow
  small smart smell smile snow song soon sorry sound speak special spend sport spring stay step stop store story
  straight strange street stress strong stuck study stuff stupid sugar summer sun sunday super support supposed
  sweet swim table talk tall taste tea teacher team tell terrible test text thinking thought thousand through
  throw thursday ticket tight till time tired today together told tomorrow tonight took top totally touch town train
  travel treat trip trouble true trust truth try tuesday turn twice type ugly under understand understood unless until
  update use useful usual usually video visit voice wait wake walk wall warm wash waste watch water wear weather
  wedding wednesday week weekend weird welcome wet white whatever wife win wind window wine winter wish without
  woman women wonder wonderful word wore work world worry worse worst worth wow write wrong year yellow yesterday young
  yourself zero
  b4 gr8 l8r m8 2nite 4ever thx ty np nvm brb btw imo tbh ikr wtf smh gonna wanna gotta lemme dunno ain't y'all bro
  babe honey sweetheart darling selfie weekend online offline laptop`;

// How a question can start when the "?" is left out. Phrases, separated by commas.
export const questionStarts = `what's, whats, what is, what are, what do, what did, what does, what time, what about, what happened,
  where's, wheres, where is, where are, where do, where did, where were, when's, when is, when are, when do, when did, when will,
  why, how's, hows, how is, how are, how was, how do, how did, how much, how many, how about, how come, how long,
  who's, who is, who are, who did, who was, do you, do u, did you, did u, are you, are u, are we, r u, were you, can you, can u, can i, can we,
  could you, would you, will you, have you, should i, should we, shall we, is it, is he, is she, is there, wanna, wyd, hbu, wbu`;
// Small words that can come before it: "so what do", "hey are you".
export const beforeQuestion = 'so and but ok okay hey hi btw lol wait well then';

/* ---------- phrases for the deeper trends, separated by commas ---------- */
// Without apostrophes: "dont worry" also finds "don't worry".
export const warmth = {
  affection: `love you, love u, luv you, luv u, love ya, ily, ilysm, ilu, miss you, miss u, missed you, missed u, adore you, in love with you, hugs, hug you,
    kisses, kiss you, xoxo, xx, thinking of you, thinking about you, cant wait to see you, cant wait to see u, happy with you, cant live without you, glad i have you`,
  thanks: 'thank you, thank u, thanks, thankss, thanx, thanku, thx, thnx, tnx, tks, ty, tysm, appreciate it, appreciate you, appreciate that, so grateful',
  praise: 'proud of you, proud of u, well done, good job, great job, nice work, great work, congrats, congratulations, bravo, good for you, love your, looking good',
  apologies: 'sorry, soz, sry, srry, sowwy, i apologize, i apologise, my apologies, my bad, my fault, my mistake, forgive me',
  support: `here for you, here for u, you got this, u got this, youve got this, will be ok, will be okay, will be fine, will be alright, itll be ok, itll be okay,
    itll be fine, itll be alright, gonna be ok, gonna be okay, gonna be fine, dont worry, no worries, take care, good luck, fingers crossed, believe in you, stay strong,
    hang in there, get well, feel better, feeling better, can i help, let me help, how are you feeling, you can do it, u can do it`,
  plans: `lets go, lets meet, lets do, lets get, lets eat, lets watch, lets have, wanna go, wanna come, wanna meet, wanna hang, wanna watch, wanna grab, want to go, want to come,
    want to meet, shall we, see you at, see you tomorrow, see you tonight, see you on, see u at, see u tomorrow, see u tonight, see u on, meet up, meet at, are you free,
    r u free, u free, pick you up, pick u up, hang out, what time should, should we go, come over`,
};
// A compliment is one of these after "you are", "you're", "you look": "you are so sweet".
export const praiseWords = `beautiful gorgeous pretty cute sweet amazing awesome smart clever funny hilarious kind adorable wonderful incredible brilliant talented
  lovely hot handsome perfect great best stunning strong cool sweetest cutest smartest kindest nice`;
export const praiseBetween = 'so very really such a an the absolutely too super always just seriously truly my';
export const afterPraise = 'today tonight and in at with when as to friend person girl guy boy human woman man sister brother ever babe baby bro omg haha';
export const nicknames = `babe baby bae honey hun sweetheart sweetie sweety darling dear love cutie beautiful gorgeous handsome sunshine angel princess prince queen king
  bestie buddy bro sis dude mate boo bb`;
export const nicknameBefore = `hi hey hello heyy morning night thanks thank you u yes no yeah ok okay sorry bye well what welcome afternoon evening`;
export const nicknameAfter = 'how where when why what are do did can come wanna';
export const nicknameMy = 'my dear';
export const negators = `not no never without dont doesnt didnt isnt wasnt arent werent cant cannot couldnt wont wouldnt shouldnt aint hardly`;
export const negationStops = 'how that but because just only';
export const sarcasm = 'yeah right, as if, thanks for nothing, thanks a lot for nothing, sure jan, very funny, oh great, wow thanks';

/* ---------- friction ---------- */
export const friction = {
  insults: 'hate you, hate u, shut up!, just shut up, shut up already, stfu, fuck you, fuck u, fuck off, get lost, screw you, gtfo, sick of you, go to hell, cant stand you',
  blame: 'your fault, ur fault, because of you, because of u, you started, you made me, look what you did, you ruined, you ruin, blame you',
  absolutes: 'you always, u always, you never, u never, always you, every time you, every single time you',
  pressure: `answer me, reply to me, answer the phone, answer your phone, pick up your phone, pick up the phone, you better, u better, last chance!, or else!, reply now,
    call me now, right now or, or its over, or we are done, im still waiting, stop ignoring me`,
  guilt: `after everything i, after all i, if you loved me, if you really loved me, if you cared, if you really cared, you dont care, u dont care, you dont even care, you dont love me,
    i guess i dont matter, i guess im not important, nobody cares about me, no one cares about me, you made me cry`,
  asking: `who are you with, who were you with, who r u with, where were you, where have you been, who is he!, who is she!, whos he!, whos she!, who is that guy, who is that girl, why are you online,
    who are you texting, who are you talking to, who texted you, send me your location, send me ur location, send your location, share your location, show me your phone, give me your password`,
};
export const insultWords = `stupid dumb idiot moron pathetic liar selfish disgusting ugly fat lazy useless worthless loser annoying rude mean toxic jerk asshole bitch dumbass
  horrible awful terrible`;
export const insultNouns = 'idiot moron liar loser jerk asshole bitch dumbass';
export const insultWith = 'you u such a';
export const kindWords = `impress disappoint fail won laugh smile happy help helped right know best proud support love good great better feel special beautiful amazing safe there`;
export const reported = 'told tell tells said says say saying';
export const playful = 'jk kidding joking joke lmao lmfao rofl xd xdd';

/* ---------- topics ---------- */
// The names must be the same as in bulgarian.js. One form of each word is enough: "movie" also finds "movies".
export const topics = {
  Work: 'work job boss office salary colleague coworker project client meeting contract company shift interview internship business',
  'School and exams': 'school university uni college exam test teacher professor lesson lecture homework class semester grade study essay thesis math',
  Food: 'food lunch dinner breakfast coffee pizza burger salad soup cheese milk bread chocolate cake icecream restaurant cook recipe meat chicken fruit sushi hungry potato egg',
  Travel: 'sea beach mountain vacation holiday trip travel flight plane ticket hotel airport suitcase passport abroad airbnb hostel visa booking',
  Health: 'sick hospital doctor medicine pill fever flu cough dentist tooth pain virus pharmacy surgery antibiotics headache',
  Money: 'money bank loan credit bill rent cash budget tax savings expensive euro dollar',
  'Films and series': 'movie film series episode cinema actor actress season trailer director netflix',
  Music: 'music song concert album singer guitar piano dj festival playlist spotify band',
  Sport: 'sport gym workout training match football soccer volleyball basketball tennis team running swimming yoga goal coach',
  Games: 'game gamer playstation xbox minecraft fortnite level server gaming',
  Family: 'mom mum mother dad father brother sister grandma grandpa aunt uncle cousin family parents daughter son',
  Pets: 'dog cat puppy kitten vet leash breed hamster parrot',
  'Clothes and shopping': 'clothes dress shoes jeans shirt jacket bag shop store mall shopping sale size order delivery skirt sneakers',
  'Going out': 'party bar club disco beer wine vodka cocktail whiskey birthday drunk alcohol hangover',
  Weather: 'weather rain snow sunny cold heat wind storm cloudy fog degrees forecast',
  'Cars and transport': 'car driver parking train bus metro subway taxi tram traffic fuel tire crash driving',
  Technology: 'phone laptop computer app internet password charger battery software printer headphones update wifi',
  'Books and news': 'book novel author library news election politics newspaper article protest',
};
export const notTopics = `caring today tomorrow yesterday tonight morning evening night later soon late early monday tuesday wednesday thursday friday saturday sunday january february march april
  may june july august september october november december week month year minute hour day days time times something someone anything everything nothing people thing things stuff way
  really literally actually probably maybe basically honestly totally pretty super nice good great bad fine right sure
  want need know think say tell ask see look watch go going come coming make take get give find put leave start finish sleep wake call hear listen remember forget
  understand talk feel wait send write read try help let keep home place`;
