import type { Exercise } from "../exercise.ts";

export const PUSH: Exercise[] = [
  // Flat press
  {
    id: "bench-press", name: "Barbell bench press", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders"],
    needs: [["barbell", "plates", "rack", "flat-bench"], ["barbell", "plates", "rack", "incline-bench"]], load: "barbell", level: 2, rank: 1, lift: true, hardOn: ["shoulders"], usefulKg: 30,
    steps: [
      "Lie with your eyes under the bar, feet flat, shoulder blades pulled together and down.",
      "Take the bar slightly wider than your shoulders and lift it out above your chest.",
      "Lower it to the lower part of your chest, elbows at about 45 degrees to your body.",
      "Push it back up. Use the safety bars, or have someone beside you.",
    ],
  },
  {
    id: "dumbbell-bench-press", name: "Dumbbell bench press", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders"],
    needs: [["dumbbells", "flat-bench"], ["dumbbells", "incline-bench"]], load: "pair", level: 1, rank: 1, usefulKg: 8, harder: "feet-up-push-up",
    steps: [
      "Lie on the bench with a dumbbell in each hand above your chest, shoulder blades pulled together.",
      "Lower the weights beside your chest, elbows at about 45 degrees to your body.",
      "Push them up and slightly together.",
    ],
  },
  {
    id: "chest-press-machine", name: "Chest press machine", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders"],
    needs: [["chest-press"]], load: "machine", level: 1, rank: 1, usefulKg: 10,
    steps: [
      "Set the seat so that the handles are level with the middle of your chest.",
      "Push the handles forwards with your shoulder blades on the pad.",
      "Return slowly until your chest is stretched.",
    ],
  },
  {
    id: "smith-bench-press", name: "Smith machine bench press", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders"],
    needs: [["smith", "flat-bench"], ["smith", "incline-bench"]], load: "machine", level: 1, rank: 2, hardOn: ["shoulders"], usefulKg: 20,
    steps: [
      "Put the bench so that the bar comes down to the lower part of your chest.",
      "Turn the bar to unlock it and lower it, elbows at about 45 degrees to your body.",
      "Push it up. Turn the bar to lock it when you're done.",
    ],
  },
  {
    id: "push-up", name: "Push-up", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders", "core"],
    needs: [[]], load: "body", level: 2, rank: 2, hardOn: ["wrists"], range: [6, 20], harder: "feet-up-push-up",
    steps: [
      "Put your hands slightly wider than your shoulders, body in one line from head to heels.",
      "Lower your chest almost to the floor, elbows at about 45 degrees to your body.",
      "Push back up without letting your hips sag.",
    ],
  },
  {
    id: "raised-push-up", name: "Push-up with raised hands", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders"],
    needs: [["chair"], ["box"], ["flat-bench"], ["incline-bench"], ["rack"]], load: "body", level: 1, easy: true, rank: 3, range: [8, 20], harder: "push-up",
    steps: [
      "Put your hands on a firm edge, such as a table, a bench or a sofa. The higher it is, the easier.",
      "Keep your body in one line and lower your chest to the edge.",
      "Push back up. Use a lower edge once this gets easy.",
    ],
  },
  {
    id: "handle-push-up", name: "Push-up on handles", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders", "core"],
    needs: [["push-up-handles"]], load: "body", level: 2, rank: 2, range: [6, 20], harder: "feet-up-push-up",
    steps: [
      "Hold the handles slightly wider than your shoulders with straight wrists, body in one line.",
      "Lower your chest as deep between the handles as feels good.",
      "Push back up without letting your hips sag.",
    ],
  },
  {
    id: "feet-up-push-up", name: "Push-up with raised feet", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders", "core"],
    needs: [["chair"], ["box"], ["flat-bench"], ["incline-bench"]], load: "body", level: 2, rank: 2, hardOn: ["wrists"], range: [6, 20],
    steps: [
      "Put your feet on a chair or bench and your hands on the floor.",
      "Keep your body in one line and lower your chest almost to the floor.",
      "Push back up. Put your feet higher to make it harder.",
    ],
  },
  {
    id: "vest-push-up", name: "Push-up with a weight vest", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders", "core"],
    needs: [["weight-vest"]], load: "body-plus", level: 2, rank: 2, hardOn: ["wrists"], range: [6, 20],
    steps: [
      "Fasten the vest tightly so that it doesn't shift.",
      "Lower your chest almost to the floor with your body in one line.",
      "Push back up without letting your hips sag.",
    ],
  },
  {
    id: "dumbbell-floor-press", name: "Dumbbell floor press", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders"],
    needs: [["dumbbells"]], load: "pair", level: 1, rank: 2, usefulKg: 8, harder: "feet-up-push-up",
    steps: [
      "Lie on the floor with your knees bent and a dumbbell in each hand above your chest.",
      "Lower the weights until your upper arms touch the floor.",
      "Wait a moment, then push them up again.",
    ],
  },
  {
    id: "cable-chest-press", name: "Cable chest press", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders"],
    needs: [["cable-crossover"]], load: "cable", level: 1, rank: 2, usefulKg: 5,
    steps: [
      "Stand between the cables with the handles at chest height and one foot in front.",
      "Push your hands forwards and together.",
      "Return slowly until your chest is stretched.",
    ],
  },
  {
    id: "band-chest-press", name: "Band chest press", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders"],
    needs: [["long-bands"]], load: "band", level: 1, rank: 2, harder: "band-push-up",
    steps: [
      "Put the band around your back under your arms and hold an end in each hand.",
      "Push your hands forwards and together until your arms are straight.",
      "Return slowly.",
    ],
  },
  {
    id: "band-push-up", name: "Push-up with a band", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders", "core"],
    needs: [["long-bands"]], load: "band", level: 2, rank: 2, hardOn: ["wrists"], range: [6, 20],
    steps: [
      "Put the band across your shoulder blades and hold both ends under your hands.",
      "Lower your chest almost to the floor with your body in one line.",
      "Push up against the band.",
    ],
  },
  {
    id: "ring-push-up", name: "Push-up on rings or straps", movement: "press-flat", muscles: ["chest"], helpers: ["triceps", "shoulders", "core"],
    needs: [["rings"], ["suspension"]], load: "body", level: 2, rank: 2, range: [5, 15],
    steps: [
      "Hang the handles low and take them with straight arms, body in one line.",
      "Lower your chest between your hands while keeping the handles steady.",
      "Push back up and turn your palms slightly forwards.",
    ],
  },
  {
    id: "dip", name: "Dip", movement: "press-flat", muscles: ["chest", "triceps"], helpers: ["shoulders"],
    needs: [["dip-bars"]], load: "body-plus", level: 2, rank: 2, hardOn: ["shoulders"], range: [5, 12],
    steps: [
      "Support yourself on the bars with straight arms and lean slightly forwards.",
      "Lower yourself until your upper arms are about level with the floor, not deeper.",
      "Push back up. Hang weight on a belt once 12 reps are easy.",
    ],
  },
  {
    id: "assisted-dip", name: "Assisted dip machine", movement: "press-flat", muscles: ["chest", "triceps"], helpers: ["shoulders"],
    needs: [["assisted-pull-up"]], load: "body", level: 1, rank: 3, hardOn: ["shoulders"], range: [6, 12], harder: "dip",
    steps: [
      "Kneel or stand on the platform. More weight on the stack means more help.",
      "Lower yourself until your upper arms are about level with the floor.",
      "Push back up. Use less help once 12 reps are easy.",
    ],
  },

  // Incline press
  {
    id: "incline-dumbbell-press", name: "Incline dumbbell press", movement: "press-incline", muscles: ["chest"], helpers: ["shoulders", "triceps"],
    needs: [["dumbbells", "incline-bench"]], load: "pair", level: 1, rank: 1, usefulKg: 7, harder: "feet-up-push-up",
    steps: [
      "Set the bench to about 30 degrees and hold the dumbbells above your shoulders.",
      "Lower them beside your upper chest, elbows at about 45 degrees to your body.",
      "Push them up and slightly together.",
    ],
  },
  {
    id: "incline-bench-press", name: "Incline barbell press", movement: "press-incline", muscles: ["chest"], helpers: ["shoulders", "triceps"],
    needs: [["barbell", "plates", "rack", "incline-bench"]], load: "barbell", level: 2, rank: 1, hardOn: ["shoulders"], usefulKg: 25,
    steps: [
      "Set the bench to about 30 degrees inside the rack.",
      "Lower the bar to your upper chest, just below your collarbones.",
      "Push it up above your shoulders. Use the safety bars.",
    ],
  },
  {
    id: "incline-press-machine", name: "Incline chest press machine", movement: "press-incline", muscles: ["chest"], helpers: ["shoulders", "triceps"],
    needs: [["incline-press"]], load: "machine", level: 1, rank: 1, usefulKg: 10,
    steps: [
      "Set the seat so that the handles are level with your upper chest.",
      "Push up and forwards with your shoulder blades on the pad.",
      "Return slowly until your chest is stretched.",
    ],
  },
  {
    id: "smith-incline-press", name: "Smith machine incline press", movement: "press-incline", muscles: ["chest"], helpers: ["shoulders", "triceps"],
    needs: [["smith", "incline-bench"]], load: "machine", level: 1, rank: 2, hardOn: ["shoulders"], usefulKg: 20,
    steps: [
      "Set the bench to about 30 degrees so that the bar comes down to your upper chest.",
      "Unlock the bar and lower it slowly.",
      "Push it up and lock it when you're done.",
    ],
  },
  {
    id: "landmine-press", name: "Landmine press", movement: "press-incline", muscles: ["chest"], helpers: ["shoulders", "triceps"],
    needs: [["landmine", "barbell", "plates"]], load: "plate", level: 1, rank: 2, usefulKg: 5, perSide: true,
    steps: [
      "Hold the end of the bar at your shoulder with one hand, feet hip width apart.",
      "Push it up and forwards until your arm is straight, without bending to the side.",
      "Lower it slowly to your shoulder.",
    ],
  },
  {
    id: "band-incline-press", name: "Band incline press", movement: "press-incline", muscles: ["chest"], helpers: ["shoulders", "triceps"],
    needs: [["long-bands"]], load: "band", level: 1, rank: 2,
    steps: [
      "Stand on the band with your back foot and hold an end in each hand at your shoulders.",
      "Push your hands up and forwards at an angle until your arms are straight.",
      "Return slowly.",
    ],
  },

  // Overhead press
  {
    id: "overhead-press", name: "Barbell overhead press", movement: "press-overhead", muscles: ["shoulders"], helpers: ["triceps"],
    needs: [["barbell", "plates", "rack"]], load: "barbell", level: 2, rank: 1, lift: true, hardOn: ["shoulders"], usefulKg: 20,
    steps: [
      "Stand with the bar on the front of your shoulders, hands just outside them.",
      "Squeeze your glutes and push the bar straight up, moving your head back a little as it passes.",
      "Finish with the bar above the middle of your feet, then lower it slowly.",
    ],
  },
  {
    id: "dumbbell-shoulder-press", name: "Dumbbell shoulder press", movement: "press-overhead", muscles: ["shoulders"], helpers: ["triceps"],
    needs: [["dumbbells"]], load: "pair", level: 1, rank: 1, hardOn: ["shoulders"], usefulKg: 5, harder: "pike-push-up",
    steps: [
      "Sit or stand with a dumbbell in each hand at shoulder height, elbows slightly in front of you.",
      "Push them up until your arms are straight, without arching your back.",
      "Lower them slowly to your shoulders.",
    ],
  },
  {
    id: "shoulder-press-machine", name: "Shoulder press machine", movement: "press-overhead", muscles: ["shoulders"], helpers: ["triceps"],
    needs: [["shoulder-press"]], load: "machine", level: 1, rank: 1, hardOn: ["shoulders"], usefulKg: 5,
    steps: [
      "Set the seat so that the handles are level with your shoulders.",
      "Push up until your arms are almost straight, back on the pad.",
      "Lower slowly.",
    ],
  },
  {
    id: "arnold-press", name: "Arnold press", movement: "press-overhead", muscles: ["shoulders"], helpers: ["triceps"],
    needs: [["dumbbells"]], load: "pair", level: 2, rank: 2, hardOn: ["shoulders"], usefulKg: 5,
    steps: [
      "Hold the dumbbells in front of your shoulders with your palms facing you.",
      "Turn your palms forwards while you push the weights up.",
      "Turn them back on the way down.",
    ],
  },
  {
    id: "kettlebell-press", name: "One-arm kettlebell press", movement: "press-overhead", muscles: ["shoulders"], helpers: ["triceps", "core"],
    needs: [["kettlebells"]], load: "kettlebell", level: 2, rank: 2, hardOn: ["shoulders"], usefulKg: 6, perSide: true,
    steps: [
      "Hold the kettlebell at your shoulder with a straight wrist, the ball resting on your forearm.",
      "Push it up until your arm is straight, without bending to the side.",
      "Lower it slowly to your shoulder.",
    ],
  },
  {
    id: "pike-push-up", name: "Pike push-up", movement: "press-overhead", muscles: ["shoulders"], helpers: ["triceps"],
    needs: [[]], load: "body", level: 2, rank: 3, hardOn: ["shoulders", "wrists"], range: [5, 15], harder: "feet-up-pike-push-up",
    steps: [
      "Start in a push-up position and walk your feet in until your hips are high.",
      "Lower the top of your head towards the floor slightly in front of your hands.",
      "Push back up, hips still high.",
    ],
  },
  {
    id: "feet-up-pike-push-up", name: "Pike push-up with raised feet", movement: "press-overhead", muscles: ["shoulders"], helpers: ["triceps"],
    needs: [["chair"], ["box"], ["flat-bench"]], load: "body", level: 3, rank: 3, hardOn: ["shoulders", "wrists"], range: [4, 12],
    steps: [
      "Put your feet on a chair or box and your hips above your shoulders.",
      "Lower the top of your head towards the floor slightly in front of your hands.",
      "Push back up without letting your hips drop.",
    ],
  },
  {
    id: "band-shoulder-press", name: "Band shoulder press", movement: "press-overhead", muscles: ["shoulders"], helpers: ["triceps"],
    needs: [["long-bands"]], load: "band", level: 1, rank: 2, hardOn: ["shoulders"],
    steps: [
      "Stand on the band and hold an end in each hand at shoulder height.",
      "Push up until your arms are straight, without arching your back.",
      "Lower slowly.",
    ],
  },

  // Chest fly
  {
    id: "chest-fly-machine", name: "Chest fly machine", movement: "fly", muscles: ["chest"], helpers: [],
    needs: [["chest-fly"]], load: "machine", level: 1, rank: 1, usefulKg: 10,
    steps: [
      "Set the seat so that your hands are level with the middle of your chest.",
      "Bring the handles together in front of you with slightly bent elbows.",
      "Let them go back slowly until your chest is stretched.",
    ],
  },
  {
    id: "cable-fly", name: "Cable fly", movement: "fly", muscles: ["chest"], helpers: [],
    needs: [["cable-crossover"]], load: "cable", level: 1, rank: 1, usefulKg: 2.5,
    steps: [
      "Stand between the cables with one foot in front, arms out to the sides and slightly bent.",
      "Bring your hands together in front of your chest in a wide arc.",
      "Return slowly until your chest is stretched.",
    ],
  },
  {
    id: "dumbbell-fly", name: "Dumbbell fly", movement: "fly", muscles: ["chest"], helpers: [],
    needs: [["dumbbells", "flat-bench"], ["dumbbells", "incline-bench"]], load: "pair", level: 1, rank: 2, hardOn: ["shoulders"], usefulKg: 4,
    steps: [
      "Lie on the bench with the dumbbells above your chest, elbows slightly bent.",
      "Open your arms in a wide arc until your chest is stretched, not lower than the bench.",
      "Bring the weights back together the same way.",
    ],
  },
  {
    id: "band-fly", name: "Band fly", movement: "fly", muscles: ["chest"], helpers: [],
    needs: [["long-bands", "band-anchor"]], load: "band", level: 1, rank: 2, range: [12, 25],
    steps: [
      "Fix the band behind you at chest height and hold an end in each hand.",
      "Bring your hands together in front of your chest in a wide arc.",
      "Return slowly until your chest is stretched.",
    ],
  },

  // Lateral raise
  {
    id: "dumbbell-lateral-raise", name: "Dumbbell lateral raise", movement: "lateral-raise", muscles: ["shoulders"], helpers: [],
    needs: [["dumbbells"]], load: "pair", level: 1, rank: 1, usefulKg: 2, range: [10, 20],
    steps: [
      "Stand with a dumbbell in each hand, leaning forwards very slightly.",
      "Lift your arms out to the sides, elbows slightly bent, up to shoulder height.",
      "Lower them slowly. If you have to swing, the weight is too heavy.",
    ],
  },
  {
    id: "cable-lateral-raise", name: "Cable lateral raise", movement: "lateral-raise", muscles: ["shoulders"], helpers: [],
    needs: [["cable"], ["cable-crossover"]], load: "cable", level: 1, rank: 1, range: [10, 20], perSide: true,
    steps: [
      "Stand sideways to the low pulley and hold the handle in the hand further away.",
      "Lift your arm out to the side up to shoulder height.",
      "Lower it slowly across your body.",
    ],
  },
  {
    id: "lateral-raise-machine", name: "Lateral raise machine", movement: "lateral-raise", muscles: ["shoulders"], helpers: [],
    needs: [["lateral-raise"]], load: "machine", level: 1, rank: 1, range: [10, 20],
    steps: [
      "Sit with the pads on the outside of your arms, just above your elbows.",
      "Push your elbows out and up to shoulder height.",
      "Lower slowly.",
    ],
  },
  {
    id: "band-lateral-raise", name: "Band lateral raise", movement: "lateral-raise", muscles: ["shoulders"], helpers: [],
    needs: [["long-bands"]], load: "band", level: 1, rank: 2, range: [10, 25],
    steps: [
      "Stand on the band and hold an end in each hand beside your legs.",
      "Lift your arms out to the sides up to shoulder height.",
      "Lower them slowly.",
    ],
  },
  {
    id: "plate-lateral-raise", name: "One-arm plate raise", movement: "lateral-raise", muscles: ["shoulders"], helpers: [],
    needs: [["plates"]], load: "plate", level: 1, rank: 3, usefulKg: 2, range: [10, 20], perSide: true,
    steps: [
      "Hold a small plate in one hand beside your leg.",
      "Lift your arm out to the side, elbow slightly bent, up to shoulder height.",
      "Lower it slowly.",
    ],
  },

  // Triceps
  {
    id: "rope-pushdown", name: "Cable triceps pushdown", movement: "triceps", muscles: ["triceps"], helpers: [],
    needs: [["cable"], ["cable-crossover"], ["lat-pulldown"]], load: "cable", level: 1, rank: 1, usefulKg: 5,
    steps: [
      "Stand in front of the high pulley with your elbows beside your body.",
      "Push the bar or rope down until your arms are straight.",
      "Let it come up slowly without moving your elbows.",
    ],
  },
  {
    id: "overhead-cable-extension", name: "Overhead cable triceps extension", movement: "triceps", muscles: ["triceps"], helpers: [],
    needs: [["cable"], ["cable-crossover"]], load: "cable", level: 1, rank: 1, usefulKg: 5,
    steps: [
      "Stand with your back to the pulley and hold the rope behind your head, elbows pointing forwards.",
      "Straighten your arms up and forwards.",
      "Bend them slowly until your triceps are stretched.",
    ],
  },
  {
    id: "dumbbell-overhead-extension", name: "Dumbbell overhead triceps extension", movement: "triceps", muscles: ["triceps"], helpers: [],
    needs: [["dumbbells"]], load: "single", level: 1, rank: 1, usefulKg: 5,
    steps: [
      "Sit or stand and hold one dumbbell above your head with both hands.",
      "Lower it behind your head by bending your elbows, which stay close to your head.",
      "Straighten your arms again.",
    ],
  },
  {
    id: "skull-crusher", name: "Lying triceps extension", movement: "triceps", muscles: ["triceps"], helpers: [],
    needs: [["ez-bar", "plates", "flat-bench"], ["ez-bar", "plates", "incline-bench"]], load: "ez-bar", level: 2, rank: 1, usefulKg: 12,
    steps: [
      "Lie on the bench and hold the bar above your shoulders with straight arms.",
      "Bend only your elbows and lower the bar to just behind your head.",
      "Straighten your arms again.",
    ],
  },
  {
    id: "dumbbell-skull-crusher", name: "Lying dumbbell triceps extension", movement: "triceps", muscles: ["triceps"], helpers: [],
    needs: [["dumbbells"]], load: "pair", level: 1, rank: 2, usefulKg: 4,
    steps: [
      "Lie on a bench or the floor with the dumbbells above your shoulders, palms facing each other.",
      "Bend only your elbows and lower the weights beside your head.",
      "Straighten your arms again.",
    ],
  },
  {
    id: "close-grip-bench-press", name: "Close-grip bench press", movement: "triceps", muscles: ["triceps"], helpers: ["chest", "shoulders"],
    needs: [["barbell", "plates", "rack", "flat-bench"], ["barbell", "plates", "rack", "incline-bench"]], load: "barbell", level: 2, rank: 2, usefulKg: 30,
    steps: [
      "Lie as for a bench press, but hold the bar at shoulder width.",
      "Lower it to your lower chest with your elbows close to your body.",
      "Push it up. Use the safety bars.",
    ],
  },
  {
    id: "triceps-machine", name: "Triceps machine", movement: "triceps", muscles: ["triceps"], helpers: [],
    needs: [["triceps-machine"]], load: "machine", level: 1, rank: 2, usefulKg: 5,
    steps: [
      "Set the seat so that your elbows are supported or close to your body.",
      "Push until your arms are straight.",
      "Return slowly.",
    ],
  },
  {
    id: "band-pushdown", name: "Band triceps pushdown", movement: "triceps", muscles: ["triceps"], helpers: [],
    needs: [["long-bands", "band-anchor"], ["long-bands", "pull-up-bar"]], load: "band", level: 1, rank: 2, range: [12, 25],
    steps: [
      "Fix the band above your head and hold it with your elbows beside your body.",
      "Push your hands down until your arms are straight.",
      "Return slowly without moving your elbows.",
    ],
  },
  {
    id: "band-overhead-extension", name: "Band overhead triceps extension", movement: "triceps", muscles: ["triceps"], helpers: [],
    needs: [["long-bands"]], load: "band", level: 1, rank: 2, range: [12, 25],
    steps: [
      "Stand on one end of the band and hold the other behind your head, elbows up.",
      "Straighten your arms above your head.",
      "Bend them slowly.",
    ],
  },
  {
    id: "close-push-up", name: "Close push-up", movement: "triceps", muscles: ["triceps"], helpers: ["chest", "shoulders"],
    needs: [[]], load: "body", level: 1, rank: 3, hardOn: ["wrists"], range: [6, 20],
    steps: [
      "Put your hands at shoulder width or slightly closer, body in one line.",
      "Lower your chest with your elbows close to your body.",
      "Push back up. Put your hands on a table or your knees on the floor if it's too hard.",
    ],
  },
  {
    id: "chair-dip", name: "Chair dip", movement: "triceps", muscles: ["triceps"], helpers: ["chest", "shoulders"],
    needs: [["chair"], ["flat-bench"], ["box"]], load: "body", level: 1, rank: 3, hardOn: ["shoulders", "wrists"], range: [8, 20],
    steps: [
      "Put your hands on the edge of a firm chair behind you and your feet in front.",
      "Lower your hips close to the chair until your elbows are at about a right angle, not deeper.",
      "Push back up. Straighten your legs to make it harder.",
    ],
  },
  {
    id: "suspension-triceps", name: "Suspended triceps extension", movement: "triceps", muscles: ["triceps"], helpers: ["core"],
    needs: [["suspension"], ["rings"]], load: "body", level: 2, rank: 2, range: [8, 20],
    steps: [
      "Lean into the handles with straight arms in front of your forehead, body in one line.",
      "Bend only your elbows until your hands are beside your head.",
      "Straighten your arms. Walk your feet back to make it harder.",
    ],
  },
];
