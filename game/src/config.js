// Aurora Sheet Curling — sheet geometry and match constants, in metres.
// The sheet runs left to right: hack at x=0, the house (button) near the right end.
export const SHEET = {
  length: 39.5,          // playable length drawn on screen
  width: 4.75,           // real curling sheet width
  hackX: 1.2,            // where stones are delivered from
  hogLineX: 9.6,         // near hog line: a stone must fully cross it to stay in play
  teeX: 34.6,            // centre of the house (the button)
  backLineX: 36.45,
  houseRadius: 1.83,     // 12-foot ring
  stoneRadius: 0.26,     // stylised chunky stones so they read from above
};

export const TEAMS = [
  { id: 0, name: 'YOU', short: 'YOU', color: '#e23b3b', dark: '#8f1d1d', light: '#ffb3ab' },
  { id: 1, name: 'AURORA AI', short: 'AI', color: '#12b5a5', dark: '#06685e', light: '#a7f0e8' },
];

export const MATCH = {
  ends: 4,               // a snappy 4-end match
  stonesPerEnd: 8,       // per team, as in real curling
};

export const ICE = {
  friction: 0.115,       // m/s^2 deceleration on unswept ice
  sweptFriction: 0.55,   // sweeping multiplies friction by this
  curlAccel: 0.02,      // lateral acceleration from the turn, grows as the stone slows
  sweptCurl: 0.35,       // sweeping straightens the line
  restitution: 0.93,     // stone-on-stone bounce
  stopSpeed: 0.035,      // below this a stone is at rest
};

export const SHOT = {
  minSpeed: 1.7,        // softest delivery (a short guard)
  maxSpeed: 3.95,       // hardest takeout weight
  chargeSeconds: 1.6,    // hold to sweep the weight meter up and down
};
