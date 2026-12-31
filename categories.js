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
// The clip shown in the middle of the award show, after this many awards.
// Without a video, the show skips it. Raise VERSION in game.js when this changes.
globalThis.JAVLA_MOMENT = { after: 3, video: "", seconds: 0 };
