// Who Killed Nephi? — TV room server
// Run locally with: node nephi-mystery-server.js
// Or deploy to Render (see README) so players can join over the internet —
// no shared WiFi required. Works either way with zero npm dependencies.
//
// Supports multiple simultaneous game rooms, each identified by a short room
// code (like a Jackbox/Kahoot game PIN). The host creates a room, puts the
// room code on the TV, and players join with that code from anywhere.

const http = require('http');
const os = require('os');
const crypto = require('crypto');

const PORT = process.env.PORT || 3838;

/* =================== GAME DATA =================== */
const QUESTIONS = [
  { id:'q1', round:1, prompt:"Where were you when the final toast was poured?" },
  { id:'q2', round:1, prompt:"Did you have any conflict with Nephi recently?" },
  { id:'q3', round:2, prompt:"What do you know about how the wine was served that night?" },
  { id:'q4', round:2, prompt:"Is there anything about that night you haven't told us yet?" },
  { id:'q5', round:3, prompt:"Someone says they saw you near the wine table — true or false?" },
  { id:'q6', round:3, prompt:"If you're innocent, who looks the most suspicious to you?" },
  { id:'q7', round:4, prompt:"Walk us through your whole evening, start to finish." },
  { id:'q8', round:4, prompt:"Give us one good reason to trust you." }
];

const SUSPECTS = [
  { name:"Laman",
    bio:"Nephi's eldest brother. Was passed over for leadership in favor of his younger brother. Has never hidden his bitterness.",
    motive:"Believes he was robbed of his birthright. Has said, more than once, that he wished Nephi had never been born.",
    alibi:"Claims he left the feast early and went straight to his tent.",
    lie:"“I never argued with Nephi that night.” (He actually did — loudly, about the leadership.)",
    talkingPoints:["You all know how I feel about Nephi. That doesn't make me a killer.","Ask Lemuel — he was with me most of the night.","I have no reason to hide anything. I've said my piece about Nephi for years, in public."],
    finalLine:"A guard recalls Laman lingering near the wine table alone for several minutes, right before the toast — and that Laman poured Nephi's cup himself “as a gesture of goodwill.”",
    answers:{
      q1:{innocent:"I'd already left the feast and gone back to my tent. Ask the guard — he saw me go.", killer:"I stayed later than usual, honestly — mingling around, same as everyone. Nothing worth mentioning."},
      q2:{innocent:"Everyone knows how I feel about his leadership. I've said it for years, in public. That's old news, not a secret.", killer:"Everyone knows how I feel about his leadership. I've said it for years, in public. Nothing new there."},
      q3:{innocent:"I didn't pour anything. I was gone before the real drinking even started.", killer:"Not really paying attention, honestly — there was a lot going on by that point in the night."},
      q4:{innocent:"I never argued with Nephi that night.", killer:"I never argued with Nephi that night."},
      q5:{innocent:"False. I was already back at my tent by then.", killer:"I might've walked past it at some point. Feasts get blurry — I couldn't swear to exactly where I was every minute."},
      q6:{innocent:"Ask Zoram — he touched every cup that night, not me.", killer:"Ask Zoram — he touched every cup that night, not me."},
      q7:{innocent:"I came, had a cup, said my piece about the leadership like always, and left early. Simple as that.", killer:"I came, had a cup, said my piece like always. Truth is, I didn't leave as early as I first said — I lingered by the wine table for a good while, and I even poured Nephi's final cup myself, just to be neighborly. Then I finally headed back to my tent."},
      q8:{innocent:"I've never hidden how I feel about anything. If I wanted Nephi gone, you'd already know.", killer:"I've never hidden how I feel about anything. Ask anyone — I say what I think. That's not exactly the profile of someone hiding a secret... is it?"}
    }
  },
  { name:"Lemuel",
    bio:"Laman's younger brother, and constant companion. Rarely acts without Laman's lead.",
    motive:"Loyalty to Laman above all else — if Laman wanted Nephi gone, Lemuel would help without asking questions.",
    alibi:"Says he was with Laman the entire night.",
    lie:"“Laman and I were never apart.” (There was a stretch of about ten minutes where he lost track of Laman near the wine table.)",
    talkingPoints:["I do what my brother asks. That's not a crime.","I didn't pour anyone's wine. I don't even remember touching the jug.","Ask around — plenty of people wandered off during the feast, not just us."],
    finalLine:"A servant recalls Lemuel asking unusual questions earlier that day about which herbs were poisonous — claiming it was “for medicine.”",
    answers:{
      q1:{innocent:"Right next to Laman, same as the whole night. Ask him.", killer:"Mostly next to Laman, same as always. Feasts run together after a while, so I couldn't tell you the exact moment."},
      q2:{innocent:"Me and Nephi? No, we've never really talked much. My issues are... well, that's Laman's business, not mine.", killer:"Me and Nephi? No, we've never really talked much. Whatever issues there are, that's Laman's business, not mine."},
      q3:{innocent:"Nothing, really. I was falling asleep before the toast even happened.", killer:"Nothing much, honestly — I wasn't really paying attention to that side of things."},
      q4:{innocent:"Laman and I were never apart.", killer:"Laman and I were never apart."},
      q5:{innocent:"Could've been. I was drifting off by then, honestly not sure where I was standing.", killer:"Maybe. I really can't say for certain — I was pretty out of it by that point in the night."},
      q6:{innocent:"Honestly? Zoram was near every cup that night. Worth asking him.", killer:"Honestly? Zoram was near every cup that night. Worth asking him."},
      q7:{innocent:"Feast, stood with Laman, got tired, fell asleep somewhere before the toast. That's really it.", killer:"Feast, stood with Laman mostly... though there was a stretch where I lost track of him for a bit, wandering near the tables. And — might as well say it — earlier that day I asked around about which herbs were poisonous. Told myself it was for medicine. Probably sounds worse than it was."},
      q8:{innocent:"I don't act without my brother telling me to. And he didn't tell me to do anything like that.", killer:"I don't act without my brother telling me to. And nobody told me to do anything like that."}
    }
  },
  { name:"Zoram",
    bio:"Once Laban's servant back in Jerusalem, now bonded to Nephi's household. Loyal, but never quite treated as an equal by the family.",
    motive:"Years of being seen as “the servant” rather than family, despite his loyalty. Wants status and recognition he feels he's been denied.",
    alibi:"Says he was serving wine and food all night and never stopped moving.",
    lie:"“I poured wine for everyone the same way, from the same jug.” (He actually poured Nephi's cup separately, from a smaller jug he brought himself.)",
    talkingPoints:["I've served this family faithfully since Jerusalem. Why would I turn on them now?","I touched every cup that night — that doesn't prove anything.","If I wanted status, I'd have left long ago. I stayed because I believe in this family."],
    finalLine:"The smaller jug Zoram used for Nephi's cup is missing the next morning — and traces of a bitter herb are found where it once sat.",
    answers:{
      q1:{innocent:"Wherever the feast needed me — I was serving the whole night, never really stopped.", killer:"Right by the wine table, same as always — that's my job, after all."},
      q2:{innocent:"None at all. I've served this family faithfully since Jerusalem. Why would I have a problem with Nephi?", killer:"None at all — though after this many years serving, sometimes you wonder if it'll ever be more than that."},
      q3:{innocent:"I poured Nephi's cup from a smaller jug I bring myself — a nicer vintage, as an honor. I've done that at every feast for years.", killer:"I poured wine for everyone the same way, from the same jug."},
      q4:{innocent:"Not that I can think of — I mentioned the smaller jug I use for Nephi's cup already. That's honestly all there is to it.", killer:"I poured wine for everyone the same way, from the same jug."},
      q5:{innocent:"True — I'm always near the wine table. That's where my job is.", killer:"True — I'm always near the wine table. That's where my job is."},
      q6:{innocent:"I don't like to accuse anyone. But King Noah did approach Nephi's table directly — that stood out to me.", killer:"I don't like to accuse anyone. But King Noah did approach Nephi's table directly — that stood out to me."},
      q7:{innocent:"I served the whole night, table to table, never sat down once. Same as every feast I've worked.", killer:"I served the whole night, table to table — including pouring Nephi's cup myself, from my own smaller jug, like I always do for him, as an honor. I know I said otherwise earlier. Guess I just didn't think it mattered."},
      q8:{innocent:"I've had every chance to leave this family and never did. That should tell you everything.", killer:"I've had every chance to leave this family and never did. Why would I turn on them now, after all this time?"}
    }
  },
  { name:"King Noah",
    bio:"A self-indulgent, power-hungry king, invited as a guest of “peace” despite his reputation. Known to have ordered the execution of the prophet Abinadi.",
    motive:"Wants Nephi's influence and the sacred plates for himself — sees Nephi's authority as a threat to his own ambitions.",
    alibi:"Claims he spent the night drinking with his own attendants, away from the main table.",
    lie:"“I never went near Nephi's table all night.” (He actually approached Nephi directly, offering a toast “to peace between our peoples.”)",
    talkingPoints:["I have my own kingdom. Why would I risk everything to kill a man at a feast?","You've all heard the stories about me — that doesn't make every accusation true.","Abinadi was a rebel who threatened my throne. Nephi was a guest. Different situation entirely."],
    finalLine:"A cupbearer recalls Noah personally requesting to be the one to hand Nephi his cup during the toast, “as an honored guest.”",
    answers:{
      q1:{innocent:"With my own attendants, off to the side. Ask them — I could barely stand by the end of the night.", killer:"With my own attendants, off to the side, same as always. I could barely stand by the end of the night, if I'm honest."},
      q2:{innocent:"None. Whatever you've heard about me and Abinadi, that's a different matter entirely. Nephi was simply my host.", killer:"None. Abinadi was a rebel who threatened my throne — Nephi was a guest. Completely different situation."},
      q3:{innocent:"Not much — I was well into my cups by then myself.", killer:"Not much — I was well into my cups by then. I did raise a glass along with everyone else when the toast came around, but so did half the room."},
      q4:{innocent:"I never went near Nephi's table all night.", killer:"I never went near Nephi's table all night."},
      q5:{innocent:"Unlikely — my attendants had to help me back to my tent, I was in no state to be near anything.", killer:"Only briefly, to offer my toast. Nothing more than that."},
      q6:{innocent:"I'd look at the servant — Zoram, is it? He's the one who actually touches every cup.", killer:"I'd look at the servant — Zoram, is it? He's the one who actually touches every cup."},
      q7:{innocent:"I drank with my own people most of the night, offered a toast to peace, and was carried back to my tent. Not my finest evening, but hardly a scheming one.", killer:"I drank with my own people most of the night. Truth is, I did step over to Nephi's table during the final toast — I asked to be the one who handed him his cup, actually, as a gesture of goodwill. Then I went back to my attendants."},
      q8:{innocent:"I have my own kingdom. I didn't need to risk everything over one dinner.", killer:"I have my own kingdom. Why would I risk everything I have over one dinner?"}
    }
  },
  { name:"Amalickiah",
    bio:"A smooth-talking, ambitious guest with a reputation for maneuvering his way into power by any means necessary.",
    motive:"Sees an opportunity — with Nephi gone, the settlement's leadership would be thrown into chaos, chaos he could exploit.",
    alibi:"Claims he spent the night charming other guests, making political connections.",
    lie:"“I only spoke with Nephi once, briefly, to offer congratulations.” (He actually had a long, tense private conversation with Nephi earlier that day.)",
    talkingPoints:["I make friends everywhere I go. That's simply who I am.","Ambition isn't murder. I've never needed to kill for what I want.","Ask anyone — I was mingling with half the guests that night. I could not have poisoned one cup unnoticed."],
    finalLine:"Someone recalls Amalickiah asking pointed questions earlier that day about “what happens to a settlement if its leader suddenly dies.”",
    answers:{
      q1:{innocent:"On the far side of the hall, deep in conversation with some of the other leaders. Plenty of people can vouch for that.", killer:"Mingling, mostly — moving around the room. Hard to pin down one exact spot, honestly."},
      q2:{innocent:"None worth mentioning. We spoke briefly — I congratulated him on the temple, that was the whole of it.", killer:"None worth mentioning."},
      q3:{innocent:"Not much. I was on the other side of the hall when the toast was poured.", killer:"Not much, really — I was working the room, same as always. Nothing stood out to me."},
      q4:{innocent:"I only spoke with Nephi once, briefly, to offer congratulations.", killer:"I only spoke with Nephi once, briefly, to offer congratulations."},
      q5:{innocent:"False. I was across the hall the entire time, with several witnesses.", killer:"I was around, here and there — I do move a lot at these things. Ask anyone, I could've been anywhere."},
      q6:{innocent:"Amlici's been quietly gathering people unhappy with the current leadership for weeks. I'd start there.", killer:"Amlici's been quietly gathering people unhappy with the current leadership for weeks. I'd start there."},
      q7:{innocent:"I spent the night making connections, like I always do — talking, laughing, working the room. Ordinary night for me.", killer:"I spent the night making connections, working the room, same as always. Though I'll admit it now — earlier that day I was asking around about what happens to a settlement if its leader suddenly dies. Purely political curiosity... though I understand how that sounds, given everything."},
      q8:{innocent:"Ambition isn't murder. I've never needed to kill for what I want — I talk my way there.", killer:"Ambition isn't murder. I've never needed to kill for what I want."}
    }
  },
  { name:"Amlici",
    bio:"A guest with his own ambitions toward leadership, known for stirring up dissent among those unhappy with the current order.",
    motive:"Believes the people would rally behind him if Nephi were removed — has been quietly building support for weeks.",
    alibi:"Claims he was deep in conversation with a group of sympathizers the entire night.",
    lie:"“I've never spoken against Nephi's leadership.” (He has, repeatedly, in private gatherings.)",
    talkingPoints:["I believe in a different kind of leadership. That's a political opinion, not a motive for murder.","I was surrounded by witnesses all night — ask them.","If I wanted to challenge Nephi, I'd do it openly, not with poison."],
    finalLine:"One of Amlici's own sympathizers admits, reluctantly, that Amlici left the group “for a few minutes” right around the time of the toast, and returned looking flustered.",
    answers:{
      q1:{innocent:"With my group the whole night — we never really broke apart. Ask any of them.", killer:"With my group the whole night, mostly. Feasts blur together after a while, so I couldn't swear to every single minute."},
      q2:{innocent:"I believe in a different kind of leadership, sure. That's a political opinion, not a personal grudge against Nephi.", killer:"I believe in a different kind of leadership, sure. That's a political opinion, not a personal grudge."},
      q3:{innocent:"Nothing — I never went near the wine table. I was with my group the entire time.", killer:"Nothing much, honestly. I wasn't really watching that side of the room."},
      q4:{innocent:"I've never spoken against Nephi's leadership.", killer:"I've never spoken against Nephi's leadership."},
      q5:{innocent:"False. My group can confirm I never left our circle, not even to refill my own cup.", killer:"I mean, maybe for a minute. It's hard to say for sure — I wasn't really keeping track."},
      q6:{innocent:"The Gadianton guest, honestly — nobody even knows who invited them. That's strange, if you ask me.", killer:"The Gadianton guest, honestly — nobody even knows who invited them. That's strange, if you ask me."},
      q7:{innocent:"I spent the night with my circle, talking about how things could be run differently. Never left, never wandered.", killer:"I spent most of the night with my circle — though I did step out for a few minutes, right around the time of the final toast. Needed some air, I told myself. Came back looking a little flustered, if people are being honest about it — long night, I suppose."},
      q8:{innocent:"If I wanted to challenge Nephi, I'd do it openly, in front of everyone — not with poison in the dark.", killer:"If I wanted to challenge Nephi, I'd do it openly, in front of everyone — not with poison in the dark."}
    }
  },
  { name:"The Gadianton Guest",
    bio:"A quiet, unassuming guest few people know well — invited by someone else, keeps to the edges of the room.",
    motive:"No personal grudge against Nephi — this suspect is a hired hand, potentially working for someone else in the room.",
    alibi:"Claims to have barely interacted with anyone, “just here as someone's guest.”",
    lie:"“I don't know anyone else in this room.” (Actually has a private arrangement with one of the other suspects.)",
    talkingPoints:["I barely know Nephi. I was invited as a plus-one, nothing more.","I kept to myself all night. Ask anyone — I'm not exactly memorable.","Whatever you're implying, I have no history with this family."],
    finalLine:"A servant recalls this guest slipping something into a pouch near the wine table, moments before the toast — and quietly speaking with one of the other suspects beforehand.",
    answers:{
      q1:{innocent:"Off to the side, mostly. I left fairly early, actually — feasts like this aren't really my scene.", killer:"Near the edges of the room, like always. I don't stand out much, so I couldn't really tell you anything specific."},
      q2:{innocent:"None. I barely know Nephi. I was invited as someone's plus-one, nothing more.", killer:"None. I barely know Nephi."},
      q3:{innocent:"Nothing — I never went near it. I kept to myself the whole time.", killer:"Not much, honestly — I kept to myself for most of it, over by the edges."},
      q4:{innocent:"I don't know anyone else in this room.", killer:"I don't know anyone else in this room."},
      q5:{innocent:"False. I left before most of the toasts even started.", killer:"Maybe, briefly. I really don't stand out, so it's hard to say what people remember seeing."},
      q6:{innocent:"I really couldn't say — I don't know most people here well enough to guess.", killer:"I really couldn't say — I don't know most people here well enough to guess."},
      q7:{innocent:"I came, stood off to the side, spoke to almost no one, and left before it really got going. Forgettable night, honestly.", killer:"I came, stood off to the side mostly. Though — I did pass right by the wine table at one point and slipped something into my pouch. Just a keepsake, I promise. And yes, I did have a quiet word with one of you beforehand. It's not what it looks like."},
      q8:{innocent:"I have no history with this family. Whatever you're implying, I simply don't have a reason.", killer:"I have no history with this family. Whatever you're implying, I simply don't have a reason."}
    }
  }
];

// Extra roles for players beyond the 7 suspects. Witnesses are unique (max 4);
// remaining players become Allies, each paired with one in-play suspect.
const WITNESS_TEMPLATES = [
  { title:"The Physician",
    textFn: () => "You examined Nephi's body this morning. The poison was a bitter root, ground into a fine powder — something anyone with basic knowledge of herbs could have obtained. Share this with the group whenever you think it'll help most (maybe right before Round 2 begins)." },
  { title:"The Feast Servant",
    textFn: (ctx) => `You were near the wine table serving drinks most of the night. If someone directly asks you "who was near the wine table right before the toast?" — you can honestly answer: <b>${ctx.killerName}</b> lingered there, alone, for several minutes. You didn't see anything poured — just that they were there. It's up to you how and when you share this.` },
  { title:"The Gate Guard",
    textFn: () => "You watched the entrance most of the night. Laman left early, well before the final toast. A couple of other guests stepped out briefly around toast-time and came back only a few minutes later — in the dark, you honestly couldn't say for certain who. Share this if asked about comings and goings that night." },
  { title:"The King's Scribe",
    textFn: (ctx) => `Earlier that day, you overheard a tense, hushed conversation between <b>${ctx.pairA}</b> and <b>${ctx.pairB}</b>. You couldn't make out most of it, but you caught the words "not tonight" and "no one will know." Share this if asked whether you heard anything unusual that day.` }
];

const PUBLIC_HISTORY = [
  "Laman & Nephi: Long-standing conflict since leaving Jerusalem. Laman was passed over for leadership when Nephi was chosen instead. Has openly resented Nephi for years.",
  "Lemuel & Laman: Inseparable. Lemuel rarely acts or speaks without Laman nearby.",
  "Zoram & the family: Originally Laban's servant back in Jerusalem, sworn to serve Nephi's family. Loyal on the surface, but has spent years being treated as \"the servant\" rather than an equal.",
  "King Noah: Invited as a gesture of peace despite his reputation — the same king who ordered the prophet Abinadi's execution.",
  "Amalickiah: Not originally from this settlement — a guest known for making fast friends and faster promises.",
  "Amlici: Has been quietly gathering sympathizers dissatisfied with the current leadership for weeks.",
  "The Gadianton Guest: Almost nobody at the feast actually knows this person — they came as someone else's \"plus one.\""
];

const OPENING_STORY = [
  "The night began with celebration. After years of labor, the temple among the Nephites was finally complete, and Nephi called the people together for a feast of thanksgiving. Torches lit the hall. Musicians played. Cup after cup of wine was poured as toasts were offered — to the temple, to the covenant, to peace between old rivals gathered under one roof.",
  "As the night wore on, Nephi rose for the final toast of the evening. He lifted his cup high and blessed the people gathered — family, allies, and a few uneasy guests alike — for their unity in building something sacred together. He drank deeply, set the cup down, and the feast wound toward its close as guests drifted off to their tents.",
  "By morning, a servant found him still in his chair, the cup resting in his hand, his body cold. The physician was called at once. The verdict came quickly: poison, hidden in that final cup.",
  "The temple gates have been sealed. No one leaves until the killer among you is found."
];

/* =================== ROOM STATE =================== */
function freshRoomState(){
  return {
    createdAt: Date.now(),
    players: [],            // {id, name}
    started: false,
    includeTwist: false,
    screen: 'lobby',         // lobby, rules, story, round, voting, arrestResult, finalVote, finalReveal
    round: 1,
    rosterById: {},           // id -> {name, role:{...}}
    suspectNames: [],         // in-play suspect character names, in order
    killerCharacterName: '',
    mastermindCharacterName: '',
    votes: {},                 // round -> { playerId: suspectName }
    arrestedName: '', arrestedCorrect: false, arrestedFinalLine:'', arrestedMotive:'',
    solved: false
  };
}

const ROOMS = new Map(); // code -> room state

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, avoids confusion
function genRoomCode(){
  let code;
  do {
    code = '';
    for(let i=0;i<4;i++) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  } while(ROOMS.has(code));
  return code;
}
function createRoom(){
  const code = genRoomCode();
  ROOMS.set(code, freshRoomState());
  return code;
}

/* =================== HELPERS =================== */
function shuffle(arr){ const a=arr.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function genId(){ return crypto.randomBytes(6).toString('hex'); }
function getLanIp(){
  const ifaces = os.networkInterfaces();
  for(const name of Object.keys(ifaces)){
    for(const iface of ifaces[name]){
      if(iface.family==='IPv4' && !iface.internal) return iface.address;
    }
  }
  return 'localhost';
}
function baseUrlFromReq(req){
  const proto = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers['host'] || ('localhost:' + PORT);
  return proto + '://' + host;
}

function finalizeRoster(S){
  const shuffledPlayers = shuffle(S.players);
  const numSuspects = Math.min(7, shuffledPlayers.length);
  const shuffledSuspectDefs = shuffle(SUSPECTS).slice(0, numSuspects);
  const killerIdx = Math.floor(Math.random()*numSuspects);
  let mastermindIdx = -1;
  if(S.includeTwist && numSuspects>1){
    do { mastermindIdx = Math.floor(Math.random()*numSuspects); } while(mastermindIdx===killerIdx);
  }

  const rosterById = {};
  const suspectNames = [];
  for(let i=0;i<numSuspects;i++){
    const player = shuffledPlayers[i];
    const def = shuffledSuspectDefs[i];
    const isKiller = i===killerIdx;
    const isMastermind = i===mastermindIdx;
    const resolvedQuestions = QUESTIONS.map(q => ({
      id:q.id, round:q.round, prompt:q.prompt,
      answer: isKiller ? def.answers[q.id].killer : def.answers[q.id].innocent
    }));
    rosterById[player.id] = {
      name: player.name,
      role: {
        type:'suspect', character:def.name, bio:def.bio, motive:def.motive, alibi:def.alibi, lie:def.lie,
        talkingPoints:def.talkingPoints, isKiller, isMastermind,
        killerCharacterNameForMastermind: isMastermind ? shuffledSuspectDefs[killerIdx].name : null,
        questions: resolvedQuestions
      }
    };
    suspectNames.push(def.name);
  }
  // Extra players beyond the 7 suspects: first up to 7 get Ally roles, one paired
  // to each in-play suspect (so 7 suspects + 7 allies = 14 players is the priority
  // combo). Once every suspect has an ally, the next up to 4 players get unique
  // Witness roles. Any players beyond that combined cap fall back to a generic
  // Investigator role.
  const extraPlayers = shuffledPlayers.slice(numSuspects);
  const ctx = { killerName: shuffledSuspectDefs[killerIdx].name, pairA: '', pairB: '' };
  const pairPick = shuffle(shuffledSuspectDefs).slice(0,2);
  ctx.pairA = pairPick[0] ? pairPick[0].name : shuffledSuspectDefs[0].name;
  ctx.pairB = pairPick[1] ? pairPick[1].name : shuffledSuspectDefs[Math.min(1,numSuspects-1)].name;

  const numAllies = Math.min(numSuspects, extraPlayers.length);
  const allySuspectPool = shuffle(shuffledSuspectDefs).slice(0, numAllies);
  for(let i=0;i<numAllies;i++){
    const player = extraPlayers[i];
    const suspectDef = allySuspectPool[i];
    rosterById[player.id] = {
      name: player.name,
      role: { type:'ally', suspectCharacterName: suspectDef.name, suspectAlibi: suspectDef.alibi,
        questions: QUESTIONS.map(q=>({id:q.id, round:q.round, prompt:q.prompt})) }
    };
  }

  const witnessCandidates = extraPlayers.slice(numAllies);
  const numWitnesses = Math.min(WITNESS_TEMPLATES.length, witnessCandidates.length);
  witnessCandidates.forEach((player, i) => {
    if(i < numWitnesses){
      const tmpl = WITNESS_TEMPLATES[i];
      rosterById[player.id] = {
        name: player.name,
        role: { type:'witness', title: tmpl.title, text: tmpl.textFn(ctx),
          questions: QUESTIONS.map(q=>({id:q.id, round:q.round, prompt:q.prompt})) }
      };
    } else {
      rosterById[player.id] = {
        name: player.name,
        role: { type:'investigator', questions: QUESTIONS.map(q=>({id:q.id, round:q.round, prompt:q.prompt})) }
      };
    }
  });

  S.rosterById = rosterById;
  S.suspectNames = suspectNames;
  S.killerCharacterName = shuffledSuspectDefs[killerIdx].name;
  S.mastermindCharacterName = mastermindIdx>=0 ? shuffledSuspectDefs[mastermindIdx].name : '';
  S.killerFinalLine = shuffledSuspectDefs[killerIdx].finalLine;
  S.killerMotive = shuffledSuspectDefs[killerIdx].motive;
  S.suspectFinalData = {};
  shuffledSuspectDefs.forEach(d => { S.suspectFinalData[d.name] = { finalLine:d.finalLine, motive:d.motive }; });
}

function tallyAndArrest(S){
  const roundVotes = S.votes[S.round] || {};
  const counts = {};
  S.suspectNames.forEach(n => counts[n]=0);
  Object.values(roundVotes).forEach(name => { if(counts[name]!==undefined) counts[name]++; });
  let topCount = -1;
  S.suspectNames.forEach(n => { if(counts[n] > topCount){ topCount = counts[n]; } });
  const tied = S.suspectNames.filter(n => counts[n]===topCount);
  const top = tied[Math.floor(Math.random()*tied.length)];

  const data = S.suspectFinalData[top];
  S.arrestedName = top;
  S.arrestedCorrect = (top === S.killerCharacterName);
  S.arrestedFinalLine = data.finalLine;
  S.arrestedMotive = data.motive;
  if(S.arrestedCorrect) S.solved = true;
  S.screen = 'arrestResult';
}

function publicState(S, baseUrl){
  return {
    started: S.started,
    includeTwist: S.includeTwist,
    screen: S.screen,
    round: S.round,
    players: S.players.map(p=>({name:p.name})),
    suspectNames: S.suspectNames,
    votesCastCount: S.started ? Object.keys(S.votes[S.round]||{}).length : 0,
    totalPlayers: S.players.length,
    arrestedName: S.arrestedName,
    arrestedCorrect: S.arrestedCorrect,
    arrestedFinalLine: S.arrestedFinalLine,
    arrestedMotive: S.arrestedMotive,
    solved: S.solved,
    killerCharacterName: S.screen==='finalReveal' ? S.killerCharacterName : undefined,
    killerFinalLine: S.screen==='finalReveal' ? S.killerFinalLine : undefined,
    killerMotive: S.screen==='finalReveal' ? S.killerMotive : undefined,
    mastermindCharacterName: S.screen==='finalReveal' ? S.mastermindCharacterName : undefined,
    joinUrl: `${baseUrl}/join`,
    publicHistory: PUBLIC_HISTORY,
    openingStory: OPENING_STORY,
    questions: QUESTIONS
  };
}

/* =================== HTTP HELPERS =================== */
function sendJSON(res, obj, status){ res.writeHead(status||200, {'Content-Type':'application/json'}); res.end(JSON.stringify(obj)); }
function sendHTML(res, html, status){ res.writeHead(status||200, {'Content-Type':'text/html; charset=utf-8'}); res.end(html); }
function readJSON(req){
  return new Promise((resolve) => {
    let body='';
    req.on('data', c => body+=c);
    req.on('end', () => { try{ resolve(body?JSON.parse(body):{}); } catch(e){ resolve({}); } });
    req.on('error', () => resolve({}));
  });
}
function normalizeCode(c){ return (c||'').toString().trim().toUpperCase(); }

/* =================== SHARED CSS =================== */
const CSS = `
  :root{ --parchment:#f4e9d8; --parchment-dark:#e8d9bd; --ink:#3b2b1a; --ink-soft:#5c4831; --gold:#a9782f; --gold-dark:#8a5f21; --maroon:#7a2e2e; --green:#3f5c3f; --shadow: 0 6px 18px rgba(59,43,26,0.25); }
  *{box-sizing:border-box;}
  body{ margin:0; font-family: Georgia, 'Times New Roman', serif; background: radial-gradient(ellipse at top, #4a1414, #1a0d0d); color: var(--ink); min-height:100vh;}
  #app{ max-width: 960px; margin: 0 auto; padding: 20px 18px 60px; }
  .card{ background: var(--parchment); border: 2px solid var(--gold); border-radius: 14px; padding: 24px 28px; box-shadow: var(--shadow); margin-bottom: 20px;}
  h1{ text-align:center; color: var(--parchment); font-size: 2rem; letter-spacing: 1px; margin: 10px 0 4px; text-shadow: 0 2px 6px rgba(0,0,0,0.6);}
  h2.subtitle{ text-align:center; color: var(--parchment-dark); font-weight: normal; font-style: italic; margin-top:0; margin-bottom: 20px; font-size: 1rem;}
  h2{ color: var(--gold-dark); border-bottom: 2px solid var(--gold); padding-bottom:8px; margin-top:0;}
  h3{ color: var(--maroon); margin-bottom:6px;}
  p{ line-height:1.6; } ul{ line-height:1.7; }
  .btn{ display:inline-block; background: linear-gradient(180deg, var(--gold), var(--gold-dark)); color:#fff; border:none; padding: 13px 22px; border-radius: 9px; font-size: 1.02rem; font-family: inherit; cursor:pointer; box-shadow: 0 3px 0 rgba(0,0,0,0.25); margin: 6px 8px 6px 0;}
  .btn:hover{ filter: brightness(1.07);} .btn:disabled{opacity:0.5;cursor:not-allowed;}
  .btn.secondary{ background: linear-gradient(180deg, #7d7a72, #5c5952);}
  .btn.danger{ background: linear-gradient(180deg, var(--maroon), #5c2222);}
  input[type=text]{ font-family: inherit; font-size: 1.1rem; padding: 12px; border-radius: 8px; border: 1px solid var(--gold-dark); width: 100%; background: #fffdf7;}
  input.code-input{ text-transform:uppercase; letter-spacing:6px; font-size:1.6rem; text-align:center; font-weight:bold; }
  .checkrow{ display:flex; align-items:center; gap:10px; margin-top:14px;} .checkrow input{width:auto;}
  .badge{ display:inline-block; font-weight:bold; letter-spacing:0.5px; text-transform:uppercase; font-size:0.72rem; padding: 3px 10px; border-radius: 20px; margin-bottom:8px;}
  .badge.suspect{ background: var(--gold-dark); color:#fff;} .badge.investigator{ background: var(--green); color:#fff;} .badge.secret{background:var(--ink);color:var(--parchment);}
  .badge.witness{ background: var(--maroon); color:#fff;} .badge.ally{ background: var(--gold); color:#fff;}
  .role-grid{ display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:14px; margin-top:8px;}
  .role-card{ background:#fffaf0; border:2px solid var(--gold-dark); border-radius:10px; padding:14px 16px;}
  .role-card p{ margin:6px 0 0; font-size:0.95rem;}
  .question-box{ background:#fffaf0; border:2px solid var(--gold-dark); border-radius:10px; padding:14px 18px; margin: 10px 0; font-size:1.05rem;}
  .answer{ background:#fff; border-left:4px solid var(--gold-dark); border-radius:6px; padding:10px 14px; margin:8px 0;}
  .secret-box{ background:#fff8ea; border-left:5px solid var(--maroon); border-radius:6px; padding:14px 16px; margin-top:14px;}
  .timer{ font-size: 2.4rem; text-align:center; color: var(--maroon); font-weight:bold; margin: 6px 0 14px;}
  .center{text-align:center;} .muted{color:#7a6a52; font-size:0.92rem;}
  .host-link{ color: var(--gold-dark); text-decoration:underline; font-weight:bold; }
  .landing-grid{ display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start; }
  @media (max-width: 640px){ .landing-grid{ grid-template-columns: 1fr; } }
  .roster-list{ columns:2; column-gap:30px;} .roster-list div{padding:3px 0;}
  .vote-grid{ display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .vote-grid .btn{ width:100%; margin:0; }
  #topbar{ max-width:960px; margin:0 auto; padding:14px 18px 0; text-align:right; }
  .roomcode{ font-size:2.4rem; letter-spacing:10px; text-align:center; font-weight:bold; color:var(--maroon); }
`;

/* =================== HOST PAGE =================== */
const HOST_HTML = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Who Killed Nephi? — Host</title><style>${CSS}</style></head><body>
<div id="topbar"><button id="endRoomBtn" class="btn secondary" style="display:none;" onclick="endRoom()">End Room</button></div>
<div id="app"><div class="card center"><p>Loading...</p></div></div>
<script>
let roomCode = new URLSearchParams(location.search).get('code');
let pub = null;

const RULES_TEXT = [
  "The setup: Last night, Nephi was poisoned during the closing toast of the temple feast. One person in this room is secretly the killer — chosen at random, fresh each game. Everyone else got their own private role on their phone.",
  "How it works: Over 4 rounds, this screen will ask two questions per round. Suspects answer in character from their own phone — they already know exactly what to say. Then you get 5 minutes to discuss, press each other, and compare stories.",
  "The twist: After every round, the whole group votes on their own phones for who they think did it. Whoever gets the most votes is arrested on the spot. If they're actually the killer — case closed early! If they're innocent, they're cleared and the investigation continues into the next round.",
  "If nobody's caught after Round 4, there's one final vote, and the truth comes out no matter what."
];

const ROLE_INFO = [
  { label:"Suspect", badgeClass:"suspect",
    desc:"One of the characters in the story. You get a full bio, motive, alibi, and a ready-made answer for every question — just read them out in character. One random suspect is secretly the killer." },
  { label:"Witness", badgeClass:"witness",
    desc:"You saw or heard one real clue from that night. It's entirely up to you if, when, and how you share it during discussion." },
  { label:"Ally", badgeClass:"ally",
    desc:"You're paired with one suspect and know their claimed alibi. Help defend them if they're accused — but like a lawyer, you don't actually know if your suspect is guilty." },
  { label:"Investigator", badgeClass:"investigator",
    desc:"No secret character to play. Question the suspects, weigh the clues, and vote each round like everyone else." }
];

let uiState = 'loading'; // loading | noRoom | roomGone | ready
let lastSignature = null;

async function refresh(){
  if(!roomCode){ uiState='noRoom'; pub=null; paint(); return; }
  let r;
  try { r = await fetch('/api/state?code=' + encodeURIComponent(roomCode)); }
  catch(e){ return; } // transient network hiccup — keep showing last good screen, retry next tick
  if(r.status === 404){ uiState='roomGone'; pub=null; paint(); return; }
  uiState = 'ready';
  pub = await r.json();
  paint();
}
setInterval(refresh, 1500);

// Only touch the DOM when something actually changed — repainting identical
// content every 1.5s (the poll interval) caused visible flicker.
function paint(){
  updateTopbar();
  const sig = uiState + '|' + (pub ? JSON.stringify(pub) : '');
  if(sig === lastSignature) return;
  lastSignature = sig;
  render();
}

function updateTopbar(){
  const btn = document.getElementById('endRoomBtn');
  if(btn) btn.style.display = (roomCode && uiState !== 'noRoom') ? 'inline-block' : 'none';
}

async function endRoom(){
  if(roomCode){
    await fetch('/api/endRoom', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({code:roomCode}) });
  }
  roomCode = null; pub = null; uiState = 'noRoom'; lastSignature = null;
  history.replaceState(null, '', location.pathname);
  paint();
}

function render(){
  if(uiState==='noRoom'){ renderNoRoom(); return; }
  if(uiState==='roomGone'){ renderRoomGone(); return; }
  if(!pub){ return; }
  if(!pub.started){ renderLobby(); return; }
  const map = { rules: renderRules, story: renderStory, round: renderRound, voting: renderVoting, arrestResult: renderArrestResult, finalVote: renderFinalVote, finalReveal: renderFinalReveal };
  (map[pub.screen] || renderLobby)();
}

function renderNoRoom(){
  document.getElementById('app').innerHTML = \`
    <h1>Who Killed Nephi?</h1>
    <h2 class="subtitle">Host a game night</h2>
    <div class="card center">
      <p>Create a room to get a short code your players can type in to join — from anywhere with internet, no shared WiFi needed.</p>
      <button class="btn" onclick="createRoom()">Create New Room</button>
    </div>
  \`;
}
async function createRoom(){
  const r = await fetch('/api/rooms', { method:'POST' });
  const d = await r.json();
  roomCode = d.code;
  history.replaceState(null, '', location.pathname + '?code=' + roomCode);
  await refresh();
}

function renderRoomGone(){
  document.getElementById('app').innerHTML = \`
    <h1>Who Killed Nephi?</h1>
    <div class="card center">
      <p>This room isn't active anymore (the server may have restarted). Start a fresh one below — you'll get a new code.</p>
      <button class="btn" onclick="roomCode=null; history.replaceState(null,'',location.pathname); createRoom();">Create New Room</button>
    </div>
  \`;
}

function renderLobby(){
  document.getElementById('app').innerHTML = \`
    <h1>Who Killed Nephi?</h1>
    <h2 class="subtitle">Join on your phone</h2>
    <div class="card center">
      <p class="roomcode">\${roomCode}</p>
      <p class="muted">Go to \${pub.joinUrl} and enter the code above.</p>
    </div>
    <div class="card">
      <h2>Players joined (\${pub.players.length})</h2>
      <div class="roster-list">\${pub.players.map(p=>'<div>• '+escapeHtml(p.name)+'</div>').join('') || '<p class="muted">Waiting for players...</p>'}</div>
      <div class="checkrow"><input type="checkbox" id="twistBox"><label for="twistBox">Include the "Mastermind" twist</label></div>
      <div class="center" style="margin-top:18px;">
        <button class="btn" \${pub.players.length<1?'disabled':''} onclick="startGame()">Start Game</button>
      </div>
    </div>
  \`;
}
async function startGame(){
  const includeTwist = document.getElementById('twistBox').checked;
  await fetch('/api/start', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({code:roomCode, includeTwist}) });
  await refresh();
}

function renderRules(){
  document.getElementById('app').innerHTML = \`
    <h1>Who Killed Nephi?</h1>
    <h2 class="subtitle">Slide 1 — The Rules</h2>
    <div class="card">\${RULES_TEXT.map(t=>'<p>'+t+'</p>').join('')}</div>
    <div class="card">
      <h2>Roles you might get</h2>
      <p>Check your phone once the game starts — it'll tell you exactly which one you have and what to do.</p>
      <div class="role-grid">\${ROLE_INFO.map(r=>\`
        <div class="role-card">
          <span class="badge \${r.badgeClass}">\${r.label}</span>
          <p>\${r.desc}</p>
        </div>\`).join('')}
      </div>
    </div>
    <div class="card center"><button class="btn" onclick="advance('story')">Continue to Slide 2 — The Story</button></div>
  \`;
}

function renderStory(){
  document.getElementById('app').innerHTML = \`
    <h1>Who Killed Nephi?</h1>
    <h2 class="subtitle">Slide 2 — The Crime</h2>
    <div class="card">\${pub.openingStory.map(p=>'<p>'+p+'</p>').join('')}</div>
    <div class="card center"><button class="btn" onclick="advance('round')">Continue to Round 1</button></div>
  \`;
}
async function advance(screen){
  await fetch('/api/advance', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({code:roomCode, screen}) });
  await refresh();
}

function renderRound(){
  const qs = pub.questions.filter(q=>q.round===pub.round);
  document.getElementById('app').innerHTML = \`
    <h1>Who Killed Nephi?</h1>
    <h2 class="subtitle">Round \${pub.round} of 4</h2>
    <div class="card">\${qs.map(q=>'<div class="question-box"><b>Q:</b> '+q.prompt+'</div>').join('')}
      <p class="muted">Suspects answer these live from their own phones. Read each question aloud and let them respond in character.</p>
    </div>
    <div class="card center">
      <div id="timerDisplay" class="timer">5:00</div>
      <button class="btn secondary" onclick="startTimer(300)">Start 5-min Discussion Timer</button><br>
      <button class="btn" onclick="beginVoting()">Time to Vote</button>
    </div>
  \`;
}
async function beginVoting(){
  await fetch('/api/beginVoting', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({code:roomCode}) });
  await refresh();
}

function renderVoting(){
  document.getElementById('app').innerHTML = \`
    <h1>Who Killed Nephi?</h1>
    <h2 class="subtitle">Round \${pub.round} Vote</h2>
    <div class="card center">
      <p>Everyone is voting now on their own phone for who they think did it.</p>
      <p style="font-size:1.4rem;"><b>\${pub.votesCastCount} / \${pub.totalPlayers}</b> votes cast</p>
      <button class="btn danger" onclick="doArrest()">Tally Votes &amp; Arrest</button>
    </div>
  \`;
}
async function doArrest(){
  await fetch('/api/arrest', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({code:roomCode}) });
  await refresh();
}

function renderArrestResult(){
  const correct = pub.arrestedCorrect;
  document.getElementById('app').innerHTML = \`
    <h1>Who Killed Nephi?</h1>
    <div class="card center">
      <h2 style="border:none;">\${pub.arrestedName} is arrested!</h2>
      \${correct ? \`
        <p style="font-size:1.2rem;"><b>They confess — it's true.</b></p>
        <p>\${pub.arrestedFinalLine}</p>
        <p><b>Motive:</b> \${pub.arrestedMotive}</p>
        <p>Case closed after Round \${pub.round}. Justice has been served.</p>
      \` : \`
        <p style="font-size:1.2rem;"><b>But they're innocent.</b></p>
        <p>\${pub.arrestedName}'s story checks out after further questioning. They're released, a little rattled, and the real killer is still out there.</p>
      \`}
    </div>
    <div class="card center">
      \${correct
        ? '<button class="btn" onclick="resetGame()">Play Again</button>'
        : (pub.round < 4
            ? '<button class="btn" onclick="continueRound()">Continue to Round '+(pub.round+1)+'</button>'
            : '<button class="btn" onclick="advance(\\'finalVote\\')">Final Vote</button>')
      }
    </div>
  \`;
}
async function continueRound(){
  await fetch('/api/continueRound', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({code:roomCode}) });
  await refresh();
}
async function resetGame(){
  await fetch('/api/reset', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({code:roomCode}) });
  await refresh();
}

function renderFinalVote(){
  document.getElementById('app').innerHTML = \`
    <h1>Who Killed Nephi?</h1>
    <h2 class="subtitle">Final Vote</h2>
    <div class="card">
      <p>All 4 rounds are complete. One last vote on your phones, no more chances — who did it?</p>
      <div class="roster-list">\${pub.suspectNames.map(n=>'<div>• '+n+'</div>').join('')}</div>
    </div>
    <div class="card center"><button class="btn danger" onclick="advance('finalReveal')">Reveal the Killer</button></div>
  \`;
}

function renderFinalReveal(){
  document.getElementById('app').innerHTML = \`
    <h1>Who Killed Nephi?</h1>
    <div class="card center">
      <h2 style="border:none;">The killer was...</h2>
      <h1 style="color:var(--maroon); text-shadow:none;">\${pub.killerCharacterName}</h1>
    </div>
    <div class="card">
      <p>\${pub.killerFinalLine}</p>
      <p><b>Motive:</b> \${pub.killerMotive}</p>
      \${pub.mastermindCharacterName ? '<p style="margin-top:14px;"><b>But the poison wasn\\'t their idea.</b> They were asked to do it by '+pub.mastermindCharacterName+'.</p>' : ''}
    </div>
    <div class="card center"><button class="btn" onclick="resetGame()">Play Again</button></div>
  \`;
}

let timerHandle=null, timerSeconds=0;
function startTimer(seconds){
  clearInterval(timerHandle); timerSeconds=seconds;
  function tick(){
    const d = document.getElementById('timerDisplay');
    const m = Math.floor(timerSeconds/60), s = timerSeconds%60;
    if(d) d.textContent = m+':'+String(s).padStart(2,'0');
    if(timerSeconds<=0){ clearInterval(timerHandle); if(d) d.textContent='Time!'; return; }
    timerSeconds--;
  }
  tick(); timerHandle = setInterval(tick, 1000);
}
function escapeHtml(s){ return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

refresh();
</script>
</body></html>`;

/* =================== JOIN PAGE =================== */
const JOIN_HTML = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Who Killed Nephi? — Join</title><style>${CSS}</style></head><body>
<div id="topbar"><button id="leaveBtn" class="btn secondary" style="display:none;" onclick="doLeave()">Leave Room</button></div>
<div id="app"><div class="card center"><p>Loading...</p></div></div>
<script>
const urlParams = new URLSearchParams(location.search);
let roomCode = urlParams.get('code');
let myId = urlParams.get('id');
let me = null, pub = null, myVote = null, lastVoteRound = null;

async function refresh(){
  if(!roomCode || !myId){ uiState='joinForm'; paint(); return; }
  let r1;
  try { r1 = await fetch('/api/state?code=' + encodeURIComponent(roomCode)); }
  catch(e){ return; } // transient network hiccup — keep showing last good screen, retry next tick
  if(r1.status === 404){ uiState='roomGone'; paint(); return; }
  pub = await r1.json();
  let r2;
  try { r2 = await fetch('/api/me?code=' + encodeURIComponent(roomCode) + '&id=' + encodeURIComponent(myId)); }
  catch(e){ return; }
  me = await r2.json();
  uiState = 'ready';
  paint();
}
setInterval(refresh, 1500);

let uiState = 'loading'; // loading | joinForm | roomGone | ready
let lastSignature = null;

// Only touch the DOM when something actually changed — repainting identical
// content every 1.5s (the poll interval) caused visible flicker and wiped out
// whatever the player was mid-typing into the join form.
function paint(){
  updateTopbar();
  const sig = uiState + '|' + JSON.stringify(pub) + '|' + JSON.stringify(me) + '|' + myVote + '|' + lastVoteRound;
  if(sig === lastSignature) return;
  lastSignature = sig;
  render();
}

function updateTopbar(){
  const btn = document.getElementById('leaveBtn');
  if(btn) btn.style.display = (roomCode && myId && uiState==='ready') ? 'inline-block' : 'none';
}

async function doLeave(){
  if(roomCode && myId){
    try { await fetch('/api/leave', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({code:roomCode, id:myId}) }); }
    catch(e){ /* best effort — leave locally either way */ }
  }
  roomCode = null; myId = null; me = null; pub = null; myVote = null; lastVoteRound = null;
  uiState = 'joinForm'; lastSignature = null;
  history.replaceState(null, '', location.pathname);
  paint();
}

function roomGone(){
  roomCode = null; myId = null;
  history.replaceState(null, '', location.pathname);
  document.getElementById('app').innerHTML = '<div class="card center"><p>That game room has ended. Ask the host for a new code.</p></div>';
  setTimeout(() => { uiState='joinForm'; lastSignature=null; paint(); }, 1800);
}

function render(){
  if(uiState==='roomGone'){ roomGone(); return; }
  if(uiState==='joinForm' || !roomCode || !myId || (me && me.found===false)){ renderJoinForm(); return; }
  if(!me){ document.getElementById('app').innerHTML = '<div class="card center"><p>Loading...</p></div>'; return; }
  if(!pub || !pub.started || !me.ready){ renderWaiting(); return; }
  renderGame();
}

function renderJoinForm(){
  document.getElementById('app').innerHTML = \`
    <h1>Who Killed Nephi?</h1>
    <h2 class="subtitle">Join an investigation, or start a new one</h2>
    <div class="landing-grid">
      <div class="card">
        <h2>Join a Game</h2>
        <label style="font-weight:bold; display:block; margin-bottom:8px;">Room code</label>
        <input type="text" id="codeInput" class="code-input" placeholder="ABCD" maxlength="4" value="\${roomCode||''}">
        <label style="font-weight:bold; display:block; margin:16px 0 8px;">Your name</label>
        <input type="text" id="nameInput" placeholder="Enter your name" maxlength="30">
        <div class="center" style="margin-top:18px;"><button class="btn" onclick="doJoin()">Join</button></div>
        <p id="joinError" class="muted"></p>
      </div>
      <div class="card">
        <h2>Host a Game</h2>
        <p class="muted">Setting up the TV or the big screen? Create a room here and you'll get a short code everyone else can type in to join.</p>
        <div class="center" style="margin-top:18px;"><button class="btn secondary" onclick="doCreateRoom()">Create a Game</button></div>
        <p id="createError" class="muted"></p>
      </div>
    </div>
  \`;
}
async function doCreateRoom(){
  const r = await fetch('/api/rooms', { method:'POST' });
  const d = await r.json();
  if(!d.code){ document.getElementById('createError').textContent = 'Could not create a room. Try again.'; return; }
  location.href = '/host?code=' + d.code;
}
async function doJoin(){
  const code = document.getElementById('codeInput').value.trim().toUpperCase();
  const name = document.getElementById('nameInput').value.trim();
  if(!code){ document.getElementById('joinError').textContent = 'Please enter the room code.'; return; }
  if(!name){ document.getElementById('joinError').textContent = 'Please enter a name.'; return; }
  const r = await fetch('/api/join', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({code, name}) });
  const d = await r.json();
  if(!d.id){ document.getElementById('joinError').textContent = d.error || 'Could not join.'; return; }
  roomCode = code; myId = d.id;
  history.replaceState(null, '', location.pathname + '?code=' + roomCode + '&id=' + myId);
  await refresh();
}

function renderWaiting(){
  document.getElementById('app').innerHTML = \`
    <h1>Who Killed Nephi?</h1>
    <div class="card center">
      <p style="font-size:1.2rem;">You're in as <b>\${me ? me.name : ''}</b>!</p>
      <p class="muted">Waiting for the host to start the game...</p>
    </div>
  \`;
}

function renderGame(){
  const role = me.role;
  let html = '<h1>Who Killed Nephi?</h1>';

  if(role.type === 'suspect'){
    html += \`<div class="card">
      <span class="badge suspect">You are: \${role.character}</span>
      <p>\${role.bio}</p>
      <div class="secret-box">
        <b>Private motive:</b> \${role.motive}<br><br>
        <b>Your alibi:</b> \${role.alibi}<br><br>
        <b>Your one lie (always say this if asked):</b> \${role.lie}
      </div>
      <div class="secret-box">
        <b>Talking points:</b>
        <ul>\${role.talkingPoints.map(t=>'<li>'+t+'</li>').join('')}</ul>
      </div>
      \${role.isKiller ? '<div class="secret-box"><span class="badge secret">You are the killer</span><br>Stick to your answers below and stay calm.</div>' : ''}
      \${role.isMastermind ? '<div class="secret-box"><span class="badge secret">You are the Mastermind</span><br>You secretly asked '+role.killerCharacterNameForMastermind+' to do it. Deny everything.</div>' : ''}
    </div>\`;
    html += '<div class="card"><h2>Your answers, round by round</h2>';
    for(let r=1;r<=4;r++){
      html += '<h3>Round '+r+'</h3>';
      role.questions.filter(q=>q.round===r).forEach(q=>{
        html += '<div class="answer"><b>'+q.prompt+'</b><br>'+q.answer+'</div>';
      });
    }
    html += '</div>';
  } else if(role.type === 'witness'){
    html += \`<div class="card">
      <span class="badge investigator">You are: \${role.title}</span>
      <div class="secret-box">\${role.text}</div>
      <p class="muted">You're not a suspect — you have real information the group doesn't. Decide when (or if) to share it.</p>
    </div>\`;
    html += '<div class="card"><h2>Questions each round</h2>';
    for(let r=1;r<=4;r++){
      html += '<h3>Round '+r+'</h3>';
      role.questions.filter(q=>q.round===r).forEach(q=>{ html += '<div class="question-box">'+q.prompt+'</div>'; });
    }
    html += '</div>';
  } else if(role.type === 'ally'){
    html += \`<div class="card">
      <span class="badge investigator">You are: Ally to \${role.suspectCharacterName}</span>
      <div class="secret-box">You are aligned with <b>\${role.suspectCharacterName}</b>. You believe in their innocence. Help them gather clues about others, and speak up if someone accuses them unfairly — but you genuinely don't know for certain if they did it.<br><br><b>Their claimed alibi:</b> \${role.suspectAlibi}</div>
    </div>\`;
    html += '<div class="card"><h2>Questions each round</h2>';
    for(let r=1;r<=4;r++){
      html += '<h3>Round '+r+'</h3>';
      role.questions.filter(q=>q.round===r).forEach(q=>{ html += '<div class="question-box">'+q.prompt+'</div>'; });
    }
    html += '</div>';
  } else {
    html += \`<div class="card">
      <span class="badge investigator">You are an Investigator</span>
      <p>You don't have a secret character — question the suspects, compare their stories, and vote each round on who you think the killer is.</p>
    </div>\`;
    html += '<div class="card"><h2>Questions each round</h2>';
    for(let r=1;r<=4;r++){
      html += '<h3>Round '+r+'</h3>';
      role.questions.filter(q=>q.round===r).forEach(q=>{ html += '<div class="question-box">'+q.prompt+'</div>'; });
    }
    html += '</div>';
  }

  if(pub.screen === 'voting'){
    if(lastVoteRound !== pub.round) { myVote = null; lastVoteRound = pub.round; }
    if(myVote){
      html += '<div class="card center"><p style="font-size:1.1rem;">Vote submitted for <b>'+myVote+'</b>. Waiting for the host...</p></div>';
    } else {
      html += '<div class="card"><h2>Cast your vote — Round '+pub.round+'</h2><div class="vote-grid">' +
        pub.suspectNames.map(n=>'<button class="btn" onclick="castVote(\\''+n.replace(/'/g,"\\\\'")+'\\')">'+n+'</button>').join('') +
        '</div></div>';
    }
  }

  document.getElementById('app').innerHTML = html;
}

async function castVote(name){
  myVote = name;
  render();
  await fetch('/api/vote', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({code:roomCode, id:myId, suspectName:name}) });
}

refresh();
</script>
</body></html>`;

/* =================== ROUTES =================== */
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const path = u.pathname;

  try {
    if(req.method==='GET' && path==='/host'){ return sendHTML(res, HOST_HTML); }
    if(req.method==='GET' && (path==='/' || path==='/join')){ return sendHTML(res, JOIN_HTML); }

    if(req.method==='POST' && path==='/api/rooms'){
      const code = createRoom();
      return sendJSON(res, { code });
    }

    if(req.method==='GET' && path==='/api/state'){
      const code = normalizeCode(u.searchParams.get('code'));
      const S = ROOMS.get(code);
      if(!S) return sendJSON(res, { error:'Room not found' }, 404);
      return sendJSON(res, publicState(S, baseUrlFromReq(req)));
    }

    if(req.method==='GET' && path==='/api/me'){
      const code = normalizeCode(u.searchParams.get('code'));
      const id = u.searchParams.get('id');
      const S = ROOMS.get(code);
      if(!S) return sendJSON(res, { found:false });
      const entry = S.rosterById[id];
      const player = S.players.find(p=>p.id===id);
      if(!player) return sendJSON(res, { found:false });
      if(!entry) return sendJSON(res, { found:true, ready:false, name:player.name });
      return sendJSON(res, { found:true, ready:true, name:entry.name, role:entry.role });
    }

    if(req.method==='POST' && path==='/api/join'){
      const body = await readJSON(req);
      const code = normalizeCode(body.code);
      const S = ROOMS.get(code);
      if(!S) return sendJSON(res, { error:'Room not found. Check the code and try again.' }, 404);
      if(S.started) return sendJSON(res, { error:'Game already started.' }, 400);
      const name = (body.name||'').toString().trim().slice(0,30) || 'Player';
      const id = genId();
      S.players.push({ id, name });
      return sendJSON(res, { id });
    }

    if(req.method==='POST' && path==='/api/start'){
      const body = await readJSON(req);
      const S = ROOMS.get(normalizeCode(body.code));
      if(!S) return sendJSON(res, { error:'Room not found' }, 404);
      if(S.players.length < 1) return sendJSON(res, { error:'Need at least 1 player.' }, 400);
      S.includeTwist = !!body.includeTwist;
      finalizeRoster(S);
      S.started = true;
      S.screen = 'rules';
      S.round = 1;
      return sendJSON(res, { ok:true });
    }

    if(req.method==='POST' && path==='/api/advance'){
      const body = await readJSON(req);
      const S = ROOMS.get(normalizeCode(body.code));
      if(!S) return sendJSON(res, { error:'Room not found' }, 404);
      if(['story','round','finalVote','finalReveal'].includes(body.screen)){ S.screen = body.screen; }
      return sendJSON(res, { ok:true });
    }

    if(req.method==='POST' && path==='/api/beginVoting'){
      const body = await readJSON(req);
      const S = ROOMS.get(normalizeCode(body.code));
      if(!S) return sendJSON(res, { error:'Room not found' }, 404);
      S.votes[S.round] = {};
      S.screen = 'voting';
      return sendJSON(res, { ok:true });
    }

    if(req.method==='POST' && path==='/api/vote'){
      const body = await readJSON(req);
      const S = ROOMS.get(normalizeCode(body.code));
      if(!S) return sendJSON(res, { error:'Room not found' }, 404);
      if(S.screen==='voting' && body.id && body.suspectName){
        if(!S.votes[S.round]) S.votes[S.round] = {};
        S.votes[S.round][body.id] = body.suspectName;
      }
      return sendJSON(res, { ok:true });
    }

    if(req.method==='POST' && path==='/api/arrest'){
      const body = await readJSON(req);
      const S = ROOMS.get(normalizeCode(body.code));
      if(!S) return sendJSON(res, { error:'Room not found' }, 404);
      tallyAndArrest(S);
      return sendJSON(res, { ok:true });
    }

    if(req.method==='POST' && path==='/api/continueRound'){
      const body = await readJSON(req);
      const S = ROOMS.get(normalizeCode(body.code));
      if(!S) return sendJSON(res, { error:'Room not found' }, 404);
      if(!S.solved){
        if(S.round < 4){ S.round++; S.screen = 'round'; }
        else { S.screen = 'finalVote'; }
      }
      return sendJSON(res, { ok:true });
    }

    if(req.method==='POST' && path==='/api/reset'){
      const body = await readJSON(req);
      const code = normalizeCode(body.code);
      if(!ROOMS.has(code)) return sendJSON(res, { error:'Room not found' }, 404);
      ROOMS.set(code, freshRoomState());
      return sendJSON(res, { ok:true });
    }

    // A player leaving before the game has started actually removes their seat
    // (so the host's lobby count is accurate). Once the game has started, roles
    // are already locked in — removing a suspect would break vote tallies — so
    // this just quietly no-ops server-side; the player's own page still clears
    // itself and drops them back to the join screen.
    if(req.method==='POST' && path==='/api/leave'){
      const body = await readJSON(req);
      const S = ROOMS.get(normalizeCode(body.code));
      if(S && !S.started){
        S.players = S.players.filter(p => p.id !== body.id);
      }
      return sendJSON(res, { ok:true });
    }

    // Host ends the room entirely (different from Play Again, which resets but
    // keeps the same code/link alive for a rematch).
    if(req.method==='POST' && path==='/api/endRoom'){
      const body = await readJSON(req);
      ROOMS.delete(normalizeCode(body.code));
      return sendJSON(res, { ok:true });
    }

    sendJSON(res, { error:'Not found' }, 404);
  } catch(e){
    sendJSON(res, { error: e.message }, 500);
  }
});

// Occasionally clean up long-abandoned, never-started rooms so memory doesn't grow
// unbounded on a long-running deployment (e.g. Render).
setInterval(() => {
  const cutoff = Date.now() - 6 * 60 * 60 * 1000; // 6 hours
  for (const [code, S] of ROOMS.entries()){
    if(!S.started && S.createdAt < cutoff) ROOMS.delete(code);
  }
}, 30 * 60 * 1000).unref();

server.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLanIp();
  console.log('');
  console.log('  Who Killed Nephi? — server running');
  console.log('  --------------------------------------');
  console.log('  Local network — Host page:  http://' + lanIp + ':' + PORT + '/host');
  console.log('  Local network — Join page:  http://' + lanIp + ':' + PORT + '/join');
  console.log('');
  console.log('  If deployed to Render (or similar), use the public https:// URL');
  console.log('  Render gives you instead — players can join from anywhere, no');
  console.log('  shared WiFi required. Just visit <your-url>/host to begin.');
  console.log('');
});
