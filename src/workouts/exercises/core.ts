import type { Exercise } from "../exercise.ts";

export const CORE: Exercise[] = [
  // Front
  {
    id: "cable-crunch", name: "Cable crunch", movement: "core-front", muscles: ["core"], helpers: [],
    needs: [["cable"], ["cable-crossover"], ["lat-pulldown"]], load: "cable", level: 1, rank: 1, range: [10, 20],
    steps: [
      "Kneel in front of the high pulley and hold the rope beside your head.",
      "Bend your upper body and bring your elbows towards your thighs, hips still.",
      "Come back up slowly.",
    ],
  },
  {
    id: "ab-machine", name: "Ab crunch machine", movement: "core-front", muscles: ["core"], helpers: [],
    needs: [["ab-machine"]], load: "machine", level: 1, rank: 1, range: [10, 20],
    steps: [
      "Sit with the pads against your chest or your hands on the handles.",
      "Bend your upper body forwards with your belly, not with your arms.",
      "Return slowly.",
    ],
  },
  {
    id: "hanging-knee-raise", name: "Hanging knee raise", movement: "core-front", muscles: ["core"], helpers: [],
    needs: [["pull-up-bar"], ["dip-bars"]], load: "body", level: 2, rank: 1, range: [8, 20], harder: "hanging-leg-raise",
    steps: [
      "Hang from a bar, or support yourself on dip bars.",
      "Pull your knees up towards your chest and curl your hips up at the end.",
      "Lower them slowly without swinging.",
    ],
  },
  {
    id: "hanging-leg-raise", name: "Hanging leg raise", movement: "core-front", muscles: ["core"], helpers: [],
    needs: [["pull-up-bar"]], load: "body", level: 3, rank: 2, range: [6, 15],
    steps: [
      "Hang from a bar with your legs straight.",
      "Lift your legs at least to hip height and curl your hips up at the end.",
      "Lower them slowly without swinging.",
    ],
  },
  {
    id: "ab-wheel-rollout", name: "Ab wheel rollout", movement: "core-front", muscles: ["core"], helpers: [],
    needs: [["ab-wheel"]], load: "body", level: 2, rank: 1, hardOn: ["lowerBack"], range: [5, 15],
    steps: [
      "Kneel on something soft and hold the wheel under your shoulders.",
      "Squeeze your glutes and roll forwards only as far as you can without arching your back.",
      "Pull yourself back with your belly.",
    ],
  },
  {
    id: "ball-crunch", name: "Crunch on an exercise ball", movement: "core-front", muscles: ["core"], helpers: [],
    needs: [["exercise-ball"]], load: "body", level: 1, rank: 2, range: [12, 25],
    steps: [
      "Lie with your lower back on the ball and your feet flat on the floor.",
      "Curl your upper body up with your belly.",
      "Lower slowly until your belly is stretched.",
    ],
  },
  {
    id: "weighted-sit-up", name: "Sit-up on a bench", movement: "core-front", muscles: ["core"], helpers: [],
    needs: [["ab-bench"]], load: "body-plus", level: 1, rank: 2, hardOn: ["lowerBack"], range: [10, 20],
    steps: [
      "Hook your feet in and lie back on the bench.",
      "Curl up starting with your head and chest, then the rest of your back.",
      "Lower slowly. Hold a weight on your chest once 20 reps are easy.",
    ],
  },
  {
    id: "medicine-ball-crunch", name: "Medicine ball crunch", movement: "core-front", muscles: ["core"], helpers: [],
    needs: [["medicine-ball"]], load: "object", level: 1, rank: 2, range: [12, 25],
    steps: [
      "Lie on your back with your knees bent and hold the ball above your chest with straight arms.",
      "Lift your shoulder blades and push the ball towards the ceiling.",
      "Lower slowly.",
    ],
  },
  {
    id: "ankle-weight-leg-raise", name: "Lying leg raise with ankle weights", movement: "core-front", muscles: ["core"], helpers: [],
    needs: [["ankle-weights"]], load: "object", level: 2, rank: 2, range: [8, 20],
    steps: [
      "Lie on your back with your lower back pressed to the floor.",
      "Lift your legs until they point up, and curl your hips up at the end.",
      "Lower them slowly, only as far as your lower back stays on the floor.",
    ],
  },
  {
    id: "reverse-crunch", name: "Reverse crunch", movement: "core-front", muscles: ["core"], helpers: [],
    needs: [[]], load: "body", level: 1, rank: 2, range: [10, 25],
    steps: [
      "Lie on your back with your knees bent above your hips.",
      "Curl your hips off the floor and bring your knees towards your chest.",
      "Lower slowly without swinging.",
    ],
  },
  {
    id: "plank", name: "Plank", movement: "core-front", muscles: ["core"], helpers: [],
    needs: [[]], load: "body", level: 1, rank: 2, range: [20, 60], held: true, harder: "ab-wheel-rollout",
    steps: [
      "Rest on your forearms and toes, elbows under your shoulders.",
      "Squeeze your glutes and belly so that your body is in one line.",
      "Hold, and keep breathing. Stop when your hips start to sag.",
    ],
  },
  {
    id: "dead-bug", name: "Dead bug", movement: "core-front", muscles: ["core"], helpers: [],
    needs: [[]], load: "body", level: 1, easy: true, rank: 3, range: [6, 15], perSide: true, harder: "plank",
    steps: [
      "Lie on your back with your arms up and your knees bent above your hips.",
      "Press your lower back to the floor and stretch out one arm and the opposite leg.",
      "Return and change sides. Your back stays on the floor all the time.",
    ],
  },

  // Side
  {
    id: "side-plank", name: "Side plank", movement: "core-side", muscles: ["core"], helpers: [],
    needs: [[]], load: "body", level: 1, rank: 1, range: [15, 45], held: true, perSide: true,
    steps: [
      "Lie on your side and rest on your forearm, elbow under your shoulder.",
      "Lift your hips until your body is in one line.",
      "Hold, then change sides. Bend your knees if it's too hard.",
    ],
  },
  {
    id: "pallof-press", name: "Cable press against turning", movement: "core-side", muscles: ["core"], helpers: [],
    needs: [["cable"], ["cable-crossover"]], load: "cable", level: 1, rank: 1, range: [10, 15], perSide: true,
    steps: [
      "Stand sideways to the pulley and hold the handle in front of your chest with both hands.",
      "Push it straight forwards without letting it turn you.",
      "Hold for 2 seconds, then bring it back.",
    ],
  },
  {
    id: "band-pallof-press", name: "Band press against turning", movement: "core-side", muscles: ["core"], helpers: [],
    needs: [["long-bands", "band-anchor"]], load: "band", level: 1, rank: 1, range: [10, 15], perSide: true,
    steps: [
      "Stand sideways to where the band is fixed and hold it in front of your chest.",
      "Push it straight forwards without letting it turn you.",
      "Hold for 2 seconds, then bring it back.",
    ],
  },
  {
    id: "suitcase-hold", name: "One-sided dumbbell carry", movement: "core-side", muscles: ["core"], helpers: [],
    needs: [["dumbbells"]], load: "single", level: 1, rank: 2, usefulKg: 12, range: [20, 45], held: true, perSide: true,
    steps: [
      "Hold a heavy dumbbell in one hand beside your leg.",
      "Walk slowly, or on the spot, without leaning to either side.",
      "Change hands after the time is up.",
    ],
  },
  {
    id: "kettlebell-carry", name: "One-sided kettlebell carry", movement: "core-side", muscles: ["core"], helpers: [],
    needs: [["kettlebells"]], load: "kettlebell", level: 1, rank: 2, usefulKg: 12, range: [20, 45], held: true, perSide: true,
    steps: [
      "Hold a heavy kettlebell in one hand beside your leg.",
      "Walk slowly, or on the spot, without leaning to either side.",
      "Change hands after the time is up.",
    ],
  },
];
