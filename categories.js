// The awards. The lobby and the practice game both use this list, in this order.
// prop: the golden trophy (controller, chair, cow, crown, stopwatch, duo, laugh, barbell or star).
// penalty: what the winner has to do on stage. pair: the winner brings a partner up.
globalThis.JAVLA_AWARDS = [
  { name: "\u201cOne More Game\u201d Liar", description: "It was never one more game.", prop: "controller" },
  { name: "AFK Champion", description: "In the call, but not in the room.", prop: "chair" },
  { name: "Ghass", description: "Touched the most grass.", prop: "cow", penalty: "moo like a cow" },
  { name: "Player of the Year", description: "The big one.", prop: "crown" },
  { name: "Clutch of the Year", description: "Won it when it mattered.", prop: "stopwatch" },
  { name: "Best Duo", description: "The winner drags their partner on stage.", prop: "duo", pair: true },
  { name: "Funniest Person in the Server", description: "Everyone else is just loud.", prop: "laugh" },
  { name: "Carry of the Year", description: "Their back must hurt.", prop: "barbell" }
];
// Whoever wins an award while they are in debt gets one of these at random, and nobody gets the same one
// twice until they run out. do: finishes "Ana has to ...". says: what their character says. act: how it
// moves (shout, down or beg).
globalThis.JAVLA_PUNISHMENTS = [
  { do: "bark like a dog for 10 seconds", says: "Woof! Woof! Woof!", act: "shout" },
  { do: "crow like a rooster", says: "Kukhuri kaaaa!", act: "shout" },
  { do: "meow until somebody gives in and laughs", says: "Meow. Meow? Meow!", act: "beg" },
  { do: "do 10 push-ups and count them out loud", says: "One\u2026 two\u2026 three\u2026", act: "down" },
  { do: "sing a line of Resham Firiri", says: "Resham firiri, resham firiri!", act: "shout" },
  { do: "neigh like a horse that just lost", says: "Neeeeeigh!", act: "shout" },
  { do: "do their best evil laugh", says: "Muahahahaha!", act: "shout" },
  { do: "say something nice about everyone here", says: "You're all beautiful. Sadly.", act: "beg" },
  { do: "beg the bank for a loan, with tears", says: "Please, just 5000 more!", act: "beg" },
  { do: "shout \u201cI am broke\u201d in three different voices", says: "I am broke! I am broke. I AM BROKE!", act: "shout" },
  { do: "make monkey noises for 10 seconds", says: "Ooh ooh aah aah!", act: "shout" },
  { do: "give their best Tarzan scream", says: "Aaah-aah-aaaah!", act: "shout" },
  { do: "beatbox for 10 seconds", says: "Boots and cats and boots and cats.", act: "down" },
  { do: "talk like a baby until the next award", says: "Goo goo ga ga!", act: "beg" },
  { do: "read out their own debt like a news anchor", says: "Breaking news: I have no money.", act: "shout" },
  { do: "only whisper until the next award", says: "(whispering) thank you\u2026", act: "beg" }
];
// The clip shown in the middle of the award show, after this many awards.
// Without a video, the show skips it. Raise VERSION in game.js when this changes.
globalThis.JAVLA_MOMENT = { after: 3, video: "", seconds: 0 };
