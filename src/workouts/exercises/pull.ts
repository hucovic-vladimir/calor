import type { Exercise } from "../exercise.ts";

export const PULL: Exercise[] = [
  // Row
  {
    id: "barbell-row", name: "Barbell row", movement: "row", muscles: ["back"], helpers: ["biceps"],
    needs: [["barbell", "plates"]], load: "barbell", level: 2, rank: 1, lift: true, hardOn: ["lowerBack"], usefulKg: 30,
    steps: [
      "Hold the bar just outside your legs and lean forwards from the hip, back straight.",
      "Pull the bar to your belly, elbows close to your body.",
      "Lower it slowly without standing up.",
    ],
  },
  {
    id: "seated-cable-row", name: "Seated cable row", movement: "row", muscles: ["back"], helpers: ["biceps"],
    needs: [["seated-row"], ["cable"]], load: "cable", level: 1, rank: 1, usefulKg: 15,
    steps: [
      "Sit with your knees slightly bent and your back straight.",
      "Pull the handle to your belly and squeeze your shoulder blades together.",
      "Let it go forwards slowly until your back is stretched, without rounding it.",
    ],
  },
  {
    id: "row-machine", name: "Row machine with chest pad", movement: "row", muscles: ["back"], helpers: ["biceps"],
    needs: [["row-machine"]], load: "machine", level: 1, rank: 1, usefulKg: 15,
    steps: [
      "Set the seat so that the handles are level with your lower chest, chest on the pad.",
      "Pull your elbows back and squeeze your shoulder blades together.",
      "Return slowly until your arms are straight.",
    ],
  },
  {
    id: "dumbbell-row", name: "One-arm dumbbell row", movement: "row", muscles: ["back"], helpers: ["biceps"],
    needs: [["dumbbells", "flat-bench"], ["dumbbells", "incline-bench"], ["dumbbells", "chair"]], load: "single", level: 1, rank: 1, usefulKg: 10, perSide: true,
    steps: [
      "Put one hand on a bench or chair and lean forwards, back straight.",
      "Pull the dumbbell to your hip, elbow close to your body.",
      "Lower it slowly until your arm is straight.",
    ],
  },
  {
    id: "chest-supported-row", name: "Dumbbell row lying on a bench", movement: "row", muscles: ["back"], helpers: ["biceps"],
    needs: [["dumbbells", "incline-bench"]], load: "pair", level: 1, rank: 2, usefulKg: 7,
    steps: [
      "Set the bench to about 30 degrees and lie on it face down with a dumbbell in each hand.",
      "Pull your elbows up beside your body and squeeze your shoulder blades together.",
      "Lower slowly until your arms are straight.",
    ],
  },
  {
    id: "bent-over-dumbbell-row", name: "Two-arm dumbbell row", movement: "row", muscles: ["back"], helpers: ["biceps"],
    needs: [["dumbbells"]], load: "pair", level: 1, rank: 2, hardOn: ["lowerBack"], usefulKg: 7,
    steps: [
      "Hold the dumbbells and lean forwards from the hip, knees slightly bent and back straight.",
      "Pull both weights to your sides.",
      "Lower them slowly without standing up.",
    ],
  },
  {
    id: "t-bar-row", name: "T-bar row", movement: "row", muscles: ["back"], helpers: ["biceps"],
    needs: [["t-bar"]], load: "machine", level: 1, rank: 2, usefulKg: 15,
    steps: [
      "Lie with your chest on the pad, or lean forwards with a straight back if there is none.",
      "Pull the handles towards your lower chest.",
      "Lower slowly until your arms are straight.",
    ],
  },
  {
    id: "landmine-row", name: "Landmine row", movement: "row", muscles: ["back"], helpers: ["biceps"],
    needs: [["landmine", "barbell", "plates"]], load: "plate", level: 2, rank: 2, hardOn: ["lowerBack"], usefulKg: 15,
    steps: [
      "Stand over the bar and lean forwards from the hip, back straight. Hold the bar near the plates.",
      "Pull it to your lower chest.",
      "Lower it slowly without standing up.",
    ],
  },
  {
    id: "smith-row", name: "Smith machine row", movement: "row", muscles: ["back"], helpers: ["biceps"],
    needs: [["smith"]], load: "machine", level: 1, rank: 3, hardOn: ["lowerBack"], usefulKg: 20,
    steps: [
      "Stand close to the bar and lean forwards from the hip, back straight.",
      "Pull the bar to your belly.",
      "Lower it slowly.",
    ],
  },
  {
    id: "kettlebell-row", name: "One-arm kettlebell row", movement: "row", muscles: ["back"], helpers: ["biceps"],
    needs: [["kettlebells"]], load: "kettlebell", level: 1, rank: 2, usefulKg: 10, perSide: true,
    steps: [
      "Take a long step forwards and rest one hand on your front thigh, back straight.",
      "Pull the kettlebell to your hip with the other arm.",
      "Lower it slowly until your arm is straight.",
    ],
  },
  {
    id: "inverted-row", name: "Row under a bar", movement: "row", muscles: ["back"], helpers: ["biceps", "core"],
    needs: [["low-bar"], ["barbell", "rack"], ["smith"]], load: "body", level: 1, rank: 2, range: [6, 15], harder: "feet-up-inverted-row",
    steps: [
      "Lie under a bar at about hip height and take it slightly wider than your shoulders.",
      "Keep your body in one line and pull your chest to the bar.",
      "Lower slowly. Bend your knees or use a higher bar if it's too hard.",
    ],
  },
  {
    id: "feet-up-inverted-row", name: "Row under a bar with raised feet", movement: "row", muscles: ["back"], helpers: ["biceps", "core"],
    needs: [["low-bar", "chair"], ["barbell", "rack", "flat-bench"], ["smith", "flat-bench"], ["low-bar", "box"]], load: "body", level: 2, rank: 3, range: [6, 15],
    steps: [
      "Hang under the bar with your feet on a chair or bench, body in one line.",
      "Pull your chest to the bar.",
      "Lower slowly until your arms are straight.",
    ],
  },
  {
    id: "suspension-row", name: "Row on straps or rings", movement: "row", muscles: ["back"], helpers: ["biceps", "core"],
    needs: [["suspension"], ["rings"]], load: "body", level: 1, rank: 2, range: [8, 20],
    steps: [
      "Hold the handles and lean back with straight arms, body in one line.",
      "Pull your chest to your hands and squeeze your shoulder blades together.",
      "Lower slowly. Walk your feet forwards to make it harder.",
    ],
  },
  {
    id: "band-row", name: "Seated band row", movement: "row", muscles: ["back"], helpers: ["biceps"],
    needs: [["long-bands"]], load: "band", level: 1, rank: 2, range: [10, 20],
    steps: [
      "Sit with straight legs and put the band around your feet, or fix it in front of you.",
      "Pull your hands to your belly and squeeze your shoulder blades together.",
      "Return slowly with a straight back.",
    ],
  },
  {
    id: "towel-row", name: "Lying towel row", movement: "row", muscles: ["back"], helpers: ["biceps"],
    needs: [[]], load: "body", level: 1, rank: 3, range: [10, 25],
    steps: [
      "Lie face down with your arms stretched out, holding a towel tightly as if to tear it apart.",
      "Lift your chest slightly and pull the towel to your upper chest, still pulling it apart.",
      "Stretch your arms out again slowly, without resting them on the floor.",
    ],
  },

  // Pulldown
  {
    id: "pull-up", name: "Pull-up", movement: "pulldown", muscles: ["back"], helpers: ["biceps"],
    needs: [["pull-up-bar"]], load: "body-plus", level: 3, rank: 1, range: [4, 12],
    steps: [
      "Hang from the bar with your palms facing away, slightly wider than your shoulders.",
      "Pull your elbows down until your chin is above the bar.",
      "Lower yourself slowly until your arms are straight. Hang weight on a belt once 12 reps are easy.",
    ],
  },
  {
    id: "chin-up", name: "Chin-up", movement: "pulldown", muscles: ["back", "biceps"], helpers: [],
    needs: [["pull-up-bar"], ["rings"]], load: "body-plus", level: 3, rank: 2, range: [4, 12],
    steps: [
      "Hang from the bar at shoulder width with your palms facing you.",
      "Pull yourself up until your chin is above the bar.",
      "Lower yourself slowly until your arms are straight.",
    ],
  },
  {
    id: "slow-pull-up", name: "Slow lowering from a pull-up bar", movement: "pulldown", muscles: ["back"], helpers: ["biceps"],
    needs: [["pull-up-bar", "chair"], ["pull-up-bar", "box"], ["pull-up-bar", "flat-bench"]], load: "body", level: 1, rank: 3, range: [3, 8], harder: "pull-up",
    steps: [
      "Step on a chair so that your chin is above the bar.",
      "Lift your feet and lower yourself as slowly as you can, about 5 seconds.",
      "Step back up for the next one.",
    ],
  },
  {
    id: "band-pull-up", name: "Pull-up with band help", movement: "pulldown", muscles: ["back"], helpers: ["biceps"],
    needs: [["pull-up-bar", "long-bands"]], load: "band", level: 2, rank: 2, range: [5, 12], harder: "pull-up",
    steps: [
      "Hang the band over the bar and put a knee or foot in it.",
      "Pull your elbows down until your chin is above the bar.",
      "Lower yourself slowly. Use a thinner band once 12 reps are easy.",
    ],
  },
  {
    id: "lat-pulldown", name: "Lat pulldown", movement: "pulldown", muscles: ["back"], helpers: ["biceps"],
    needs: [["lat-pulldown"], ["cable"], ["cable-crossover"]], load: "cable", level: 1, rank: 1, usefulKg: 15,
    steps: [
      "Sit with the pad firmly on your thighs, or kneel at a cable machine, and take the bar slightly wider than your shoulders.",
      "Pull it to your upper chest by bringing your elbows down. Lean back only a little.",
      "Let it up slowly until your arms are straight.",
    ],
  },
  {
    id: "close-pulldown", name: "Close-grip lat pulldown", movement: "pulldown", muscles: ["back"], helpers: ["biceps"],
    needs: [["lat-pulldown"]], load: "cable", level: 1, rank: 2, usefulKg: 15,
    steps: [
      "Use the narrow handle with your palms facing each other, or hold the bar at shoulder width.",
      "Pull it to your upper chest, elbows close to your body.",
      "Let it up slowly until your arms are straight.",
    ],
  },
  {
    id: "assisted-pull-up", name: "Assisted pull-up machine", movement: "pulldown", muscles: ["back"], helpers: ["biceps"],
    needs: [["assisted-pull-up"]], load: "body", level: 1, rank: 2, range: [6, 12], harder: "pull-up",
    steps: [
      "Kneel or stand on the platform. More weight on the stack means more help.",
      "Pull your elbows down until your chin is above the handles.",
      "Lower yourself slowly. Use less help once 12 reps are easy.",
    ],
  },
  {
    id: "band-pulldown", name: "Band pulldown", movement: "pulldown", muscles: ["back"], helpers: ["biceps"],
    needs: [["long-bands", "band-anchor"], ["long-bands", "pull-up-bar"]], load: "band", level: 1, rank: 2, range: [10, 20],
    steps: [
      "Fix the band above you and kneel or sit in front of it with your arms stretched up.",
      "Pull your elbows down beside your body.",
      "Return slowly until your arms are straight.",
    ],
  },

  // Pullover
  {
    id: "straight-arm-pulldown", name: "Straight-arm cable pulldown", movement: "pullover", muscles: ["back"], helpers: [],
    needs: [["cable"], ["cable-crossover"], ["lat-pulldown"]], load: "cable", level: 1, rank: 1, usefulKg: 5,
    steps: [
      "Stand in front of the high pulley and lean forwards slightly, arms almost straight.",
      "Pull the bar down in an arc to your thighs.",
      "Let it up slowly until your back is stretched.",
    ],
  },
  {
    id: "pullover-machine", name: "Pullover machine", movement: "pullover", muscles: ["back"], helpers: [],
    needs: [["pullover"]], load: "machine", level: 1, rank: 1, usefulKg: 10,
    steps: [
      "Set the seat so that your shoulders line up with the joint of the machine.",
      "Pull the bar or pads down in an arc to your belly.",
      "Return slowly until your back is stretched.",
    ],
  },
  {
    id: "dumbbell-pullover", name: "Dumbbell pullover", movement: "pullover", muscles: ["back"], helpers: ["chest"],
    needs: [["dumbbells", "flat-bench"], ["dumbbells", "incline-bench"]], load: "single", level: 1, rank: 2, hardOn: ["shoulders"], usefulKg: 8,
    steps: [
      "Lie on the bench and hold one dumbbell above your chest with both hands.",
      "Lower it behind your head in an arc, elbows slightly bent, until you feel a stretch.",
      "Bring it back above your chest.",
    ],
  },
  {
    id: "band-pullover", name: "Straight-arm band pulldown", movement: "pullover", muscles: ["back"], helpers: [],
    needs: [["long-bands", "band-anchor"], ["long-bands", "pull-up-bar"]], load: "band", level: 1, rank: 2, range: [12, 25],
    steps: [
      "Fix the band above you, step back and lean forwards slightly with straight arms.",
      "Pull your hands down in an arc to your thighs.",
      "Return slowly.",
    ],
  },
  {
    id: "prone-y-raise", name: "Lying arm lift", movement: "pullover", muscles: ["back"], helpers: ["shoulders"],
    needs: [[]], load: "body", level: 1, rank: 3, range: [10, 25],
    steps: [
      "Lie face down with your arms stretched out in a Y, thumbs up.",
      "Lift your arms and chest slightly by pulling your shoulder blades down and together.",
      "Hold for 2 seconds, then lower slowly.",
    ],
  },

  // Back of the shoulder
  {
    id: "face-pull", name: "Face pull", movement: "rear-shoulder", muscles: ["shoulders"], helpers: ["back"],
    needs: [["cable"], ["cable-crossover"]], load: "cable", level: 1, rank: 1, range: [12, 20],
    steps: [
      "Set the pulley at head height and hold the rope with both hands.",
      "Pull it towards your face, elbows high, and turn your hands back at the end.",
      "Return slowly.",
    ],
  },
  {
    id: "reverse-fly-machine", name: "Reverse fly machine", movement: "rear-shoulder", muscles: ["shoulders"], helpers: ["back"],
    needs: [["reverse-fly"]], load: "machine", level: 1, rank: 1, range: [12, 20],
    steps: [
      "Sit facing the pad with the handles at shoulder height.",
      "Open your arms out and back with slightly bent elbows.",
      "Return slowly.",
    ],
  },
  {
    id: "dumbbell-reverse-fly", name: "Dumbbell reverse fly", movement: "rear-shoulder", muscles: ["shoulders"], helpers: ["back"],
    needs: [["dumbbells"]], load: "pair", level: 1, rank: 2, range: [12, 20], usefulKg: 2,
    steps: [
      "Lean forwards from the hip with a light dumbbell in each hand, or lie face down on a bench.",
      "Lift your arms out to the sides with slightly bent elbows.",
      "Lower them slowly.",
    ],
  },
  {
    id: "band-pull-apart", name: "Band pull-apart", movement: "rear-shoulder", muscles: ["shoulders"], helpers: ["back"],
    needs: [["long-bands"]], load: "band", level: 1, rank: 2, range: [12, 25],
    steps: [
      "Hold the band in front of you at shoulder height with straight arms.",
      "Pull it apart until it touches your chest.",
      "Return slowly.",
    ],
  },
  {
    id: "prone-t-raise", name: "Lying side arm lift", movement: "rear-shoulder", muscles: ["shoulders"], helpers: ["back"],
    needs: [[]], load: "body", level: 1, rank: 3, range: [12, 25],
    steps: [
      "Lie face down with your arms out to the sides, thumbs up.",
      "Lift your arms as high as you can and squeeze your shoulder blades together.",
      "Hold for 2 seconds, then lower slowly.",
    ],
  },

  // Curl
  {
    id: "dumbbell-curl", name: "Dumbbell curl", movement: "curl", muscles: ["biceps"], helpers: [],
    needs: [["dumbbells"]], load: "pair", level: 1, rank: 1, usefulKg: 4,
    steps: [
      "Stand with a dumbbell in each hand, palms facing forwards, elbows beside your body.",
      "Bend your elbows and bring the weights up without swinging.",
      "Lower them slowly until your arms are straight.",
    ],
  },
  {
    id: "incline-curl", name: "Incline dumbbell curl", movement: "curl", muscles: ["biceps"], helpers: [],
    needs: [["dumbbells", "incline-bench"]], load: "pair", level: 1, rank: 1, usefulKg: 4,
    steps: [
      "Lie back on a bench at about 60 degrees with your arms hanging straight down.",
      "Curl the weights up without moving your upper arms forwards.",
      "Lower them slowly until your arms are straight.",
    ],
  },
  {
    id: "ez-bar-curl", name: "EZ bar curl", movement: "curl", muscles: ["biceps"], helpers: [],
    needs: [["ez-bar", "plates"]], load: "ez-bar", level: 1, rank: 1, usefulKg: 12,
    steps: [
      "Hold the bar on its slanted parts at about shoulder width, elbows beside your body.",
      "Curl it up without leaning back.",
      "Lower it slowly until your arms are straight.",
    ],
  },
  {
    id: "barbell-curl", name: "Barbell curl", movement: "curl", muscles: ["biceps"], helpers: [],
    needs: [["barbell", "plates"]], load: "barbell", level: 1, rank: 2, hardOn: ["wrists"], usefulKg: 15,
    steps: [
      "Hold the bar at shoulder width with your palms up, elbows beside your body.",
      "Curl it up without leaning back.",
      "Lower it slowly until your arms are straight.",
    ],
  },
  {
    id: "hammer-curl", name: "Hammer curl", movement: "curl", muscles: ["biceps"], helpers: [],
    needs: [["dumbbells"]], load: "pair", level: 1, rank: 2, usefulKg: 4,
    steps: [
      "Hold the dumbbells beside your body with your palms facing each other.",
      "Curl them up without turning your hands.",
      "Lower them slowly.",
    ],
  },
  {
    id: "preacher-curl", name: "Preacher curl", movement: "curl", muscles: ["biceps"], helpers: [],
    needs: [["preacher-bench", "ez-bar", "plates"]], load: "ez-bar", level: 1, rank: 2, usefulKg: 12,
    steps: [
      "Sit with the back of your upper arms flat on the pad.",
      "Curl the bar up until your forearms are almost upright.",
      "Lower it slowly until your arms are almost straight.",
    ],
  },
  {
    id: "cable-curl", name: "Cable curl", movement: "curl", muscles: ["biceps"], helpers: [],
    needs: [["cable"], ["cable-crossover"]], load: "cable", level: 1, rank: 1, usefulKg: 5,
    steps: [
      "Stand in front of the low pulley with your elbows beside your body.",
      "Curl the bar up without leaning back.",
      "Lower it slowly until your arms are straight.",
    ],
  },
  {
    id: "curl-machine", name: "Biceps curl machine", movement: "curl", muscles: ["biceps"], helpers: [],
    needs: [["biceps-machine"]], load: "machine", level: 1, rank: 2, usefulKg: 5,
    steps: [
      "Set the seat so that your elbows line up with the joint of the machine.",
      "Curl the handles up.",
      "Lower slowly until your arms are almost straight.",
    ],
  },
  {
    id: "kettlebell-curl", name: "Kettlebell curl", movement: "curl", muscles: ["biceps"], helpers: [],
    needs: [["kettlebells"]], load: "kettlebell", level: 1, rank: 3, usefulKg: 8,
    steps: [
      "Hold one kettlebell by the sides of its handle with both hands.",
      "Curl it up to your chest, elbows beside your body.",
      "Lower it slowly until your arms are straight.",
    ],
  },
  {
    id: "band-curl", name: "Band curl", movement: "curl", muscles: ["biceps"], helpers: [],
    needs: [["long-bands"]], load: "band", level: 1, rank: 2, range: [12, 25],
    steps: [
      "Stand on the band and hold an end in each hand, palms facing forwards.",
      "Curl your hands up, elbows beside your body.",
      "Lower them slowly.",
    ],
  },
  {
    id: "suspension-curl", name: "Suspended curl", movement: "curl", muscles: ["biceps"], helpers: [],
    needs: [["suspension"], ["rings"]], load: "body", level: 1, rank: 2, range: [8, 20],
    steps: [
      "Hold the handles with your palms up and lean back with straight arms, body in one line.",
      "Bend your elbows and bring your hands to your forehead. Your elbows stay high.",
      "Lower slowly. Walk your feet forwards to make it harder.",
    ],
  },
  {
    id: "towel-curl", name: "Towel curl against your leg", movement: "curl", muscles: ["biceps"], helpers: [],
    needs: [[]], load: "body", level: 1, rank: 3, range: [8, 20], perSide: true,
    steps: [
      "Stand with your back to a wall and hang one foot in a towel that you hold with both hands.",
      "Curl the towel up while your leg pushes down against it.",
      "Lower it slowly. Push harder with your leg to make it harder.",
    ],
  },
];
