import type { Exercise } from "../exercise.ts";

export const LEGS: Exercise[] = [
  // Squat
  {
    id: "barbell-squat", name: "Barbell squat", movement: "squat", muscles: ["quads", "glutes"], helpers: [],
    needs: [["barbell", "plates", "rack"]], load: "barbell", level: 2, rank: 1, lift: true, hardOn: ["lowerBack"], usefulKg: 40,
    steps: [
      "Set the bar at chest height. Step under it so it rests on your upper back, not your neck.",
      "Stand with your feet about shoulder width apart, toes slightly out, and brace your belly.",
      "Sit down between your hips until your thighs are at least level, knees in line with your toes.",
      "Push the floor away to stand up. Set the safety bars just below your lowest point.",
    ],
  },
  {
    id: "front-squat", name: "Front squat", movement: "squat", muscles: ["quads", "glutes"], helpers: ["core"],
    needs: [["barbell", "plates", "rack"]], load: "barbell", level: 3, rank: 2, hardOn: ["knees", "wrists"], usefulKg: 30,
    steps: [
      "Rest the bar on the front of your shoulders, elbows high, fingers loosely under it.",
      "Squat down with your chest up and your elbows pointing forwards.",
      "Stand up by driving your elbows and chest up first.",
    ],
  },
  {
    id: "smith-squat", name: "Smith machine squat", movement: "squat", muscles: ["quads", "glutes"], helpers: [],
    needs: [["smith"]], load: "machine", level: 1, rank: 2, usefulKg: 30,
    steps: [
      "Put the bar on your upper back and your feet slightly in front of you.",
      "Turn the bar to unlock it, then squat down until your thighs are level.",
      "Push through your whole foot to stand up. Turn the bar to lock it when you're done.",
    ],
  },
  {
    id: "leg-press", name: "Leg press", movement: "squat", muscles: ["quads", "glutes"], helpers: [],
    needs: [["leg-press"]], load: "machine", level: 1, rank: 1, usefulKg: 40,
    steps: [
      "Sit with your back and hips flat on the pad, feet shoulder width apart in the middle of the plate.",
      "Lower the weight until your knees are bent to about a right angle, without your hips lifting off.",
      "Push back up through your whole foot. Don't snap your knees straight at the top.",
    ],
  },
  {
    id: "hack-squat", name: "Hack squat machine", movement: "squat", muscles: ["quads", "glutes"], helpers: [],
    needs: [["hack-squat"]], load: "machine", level: 2, rank: 2, hardOn: ["knees"], usefulKg: 20,
    steps: [
      "Stand with your back flat on the pad and your feet in the middle of the plate.",
      "Release the handles and bend your knees until your thighs are level or lower.",
      "Push up through your whole foot, keeping your back on the pad.",
    ],
  },
  {
    id: "trap-bar-squat", name: "Trap bar deadlift", movement: "squat", muscles: ["quads", "glutes"], helpers: ["hamstrings"],
    needs: [["trap-bar", "plates"]], load: "trap-bar", level: 1, rank: 2, hardOn: ["lowerBack"], usefulKg: 45,
    steps: [
      "Stand in the middle of the bar. Bend your hips and knees and take the handles.",
      "Chest up, back straight, arms long. Take the slack out of the bar.",
      "Push the floor away until you stand tall, then lower it the same way.",
    ],
  },
  {
    id: "goblet-squat", name: "Goblet squat", movement: "squat", muscles: ["quads", "glutes"], helpers: ["core"],
    needs: [["dumbbells"]], load: "single", level: 1, rank: 1, usefulKg: 14, harder: "bulgarian-split-squat",
    steps: [
      "Hold one dumbbell upright against your chest with both hands.",
      "Sit down between your knees with your chest up, as deep as you can with flat heels.",
      "Push the floor away to stand up.",
    ],
  },
  {
    id: "kettlebell-goblet-squat", name: "Kettlebell goblet squat", movement: "squat", muscles: ["quads", "glutes"], helpers: ["core"],
    needs: [["kettlebells"]], load: "kettlebell", level: 1, rank: 2, usefulKg: 14, harder: "bulgarian-split-squat",
    steps: [
      "Hold the kettlebell by the sides of its handle in front of your chest.",
      "Sit down between your knees with your chest up, as deep as you can with flat heels.",
      "Push the floor away to stand up.",
    ],
  },
  {
    id: "dumbbell-squat", name: "Dumbbell squat", movement: "squat", muscles: ["quads", "glutes"], helpers: [],
    needs: [["dumbbells"]], load: "pair", level: 1, rank: 2, usefulKg: 12, harder: "bulgarian-split-squat",
    steps: [
      "Hold a dumbbell in each hand beside your legs.",
      "Squat down with your chest up until your thighs are about level.",
      "Push through your whole foot to stand up.",
    ],
  },
  {
    id: "box-squat", name: "Squat to a chair", movement: "squat", muscles: ["quads", "glutes"], helpers: [],
    needs: [["chair"], ["box"], ["flat-bench"], ["incline-bench"]], load: "body", level: 1, easy: true, rank: 3, range: [10, 25], harder: "bodyweight-squat",
    steps: [
      "Stand in front of a chair with your feet shoulder width apart, arms stretched out in front.",
      "Push your hips back and sit down slowly until you just touch the seat.",
      "Stand up again without swinging.",
    ],
  },
  {
    id: "bodyweight-squat", name: "Bodyweight squat", movement: "squat", muscles: ["quads", "glutes"], helpers: [],
    needs: [[]], load: "body", level: 1, rank: 3, range: [12, 30], harder: "pause-squat",
    steps: [
      "Stand with your feet shoulder width apart, arms stretched out in front.",
      "Sit down between your hips as deep as you can with flat heels.",
      "Stand up. Take about 3 seconds on the way down to make it harder.",
    ],
  },
  {
    id: "pause-squat", name: "Squat with a pause", movement: "squat", muscles: ["quads", "glutes"], helpers: [],
    needs: [[]], load: "body", level: 2, rank: 3, range: [10, 25], harder: "assisted-pistol-squat",
    steps: [
      "Squat down in about 3 seconds.",
      "Stay at the lowest point for 3 seconds without relaxing.",
      "Stand up quickly, but don't jump.",
    ],
  },
  {
    id: "assisted-pistol-squat", name: "One-leg squat with support", movement: "squat", muscles: ["quads", "glutes"], helpers: [],
    needs: [["chair"], ["suspension"], ["rack"], ["rings"]], load: "body", level: 3, rank: 2, hardOn: ["knees"], range: [5, 15], perSide: true,
    steps: [
      "Hold on to something firm in front of you and lift one foot off the floor.",
      "Sit down on the other leg as deep as you can control, heel flat.",
      "Stand up with as little help from your hands as possible.",
    ],
  },
  {
    id: "band-squat", name: "Band squat", movement: "squat", muscles: ["quads", "glutes"], helpers: [],
    needs: [["long-bands"]], load: "band", level: 1, rank: 2, harder: "band-split-squat",
    steps: [
      "Stand on the band with both feet and bring the other end up to your shoulders.",
      "Squat down with your chest up until your thighs are about level.",
      "Stand up against the pull of the band.",
    ],
  },
  {
    id: "landmine-squat", name: "Landmine squat", movement: "squat", muscles: ["quads", "glutes"], helpers: ["core"],
    needs: [["landmine", "barbell", "plates"]], load: "plate", level: 1, rank: 3, usefulKg: 15,
    steps: [
      "Hold the end of the bar with both hands in front of your chest.",
      "Lean into the bar slightly and squat down with flat heels.",
      "Push the floor away to stand up.",
    ],
  },
  {
    id: "sandbag-squat", name: "Sandbag squat", movement: "squat", muscles: ["quads", "glutes"], helpers: ["core"],
    needs: [["sandbag"]], load: "object", level: 1, rank: 3, usefulKg: 15, harder: "bulgarian-split-squat",
    steps: [
      "Hug the sandbag high against your chest.",
      "Squat down with your chest up and your heels flat.",
      "Stand up without letting the bag pull you forwards.",
    ],
  },

  // Lunge
  {
    id: "bulgarian-split-squat", name: "Bulgarian split squat", movement: "lunge", muscles: ["quads", "glutes"], helpers: [],
    needs: [["dumbbells", "flat-bench"], ["dumbbells", "incline-bench"], ["dumbbells", "chair"]], load: "pair", level: 2, rank: 1, hardOn: ["knees"], usefulKg: 4, perSide: true,
    steps: [
      "Stand a big step in front of a bench and put the top of your back foot on it.",
      "Lower your back knee straight down until your front thigh is about level.",
      "Push up through your front foot. Your back leg only helps you balance.",
    ],
  },
  {
    id: "dumbbell-reverse-lunge", name: "Dumbbell reverse lunge", movement: "lunge", muscles: ["quads", "glutes"], helpers: [],
    needs: [["dumbbells"]], load: "pair", level: 1, rank: 1, hardOn: ["knees"], usefulKg: 5, perSide: true, harder: "bulgarian-split-squat",
    steps: [
      "Stand with a dumbbell in each hand.",
      "Take a big step back and lower your back knee until it almost touches the floor.",
      "Push through your front foot to return. Do all reps on one leg, then change.",
    ],
  },
  {
    id: "walking-lunge", name: "Walking lunge", movement: "lunge", muscles: ["quads", "glutes"], helpers: [],
    needs: [["dumbbells"]], load: "pair", level: 2, rank: 2, hardOn: ["knees"], usefulKg: 5, perSide: true,
    steps: [
      "Hold a dumbbell in each hand and take a long step forwards.",
      "Lower your back knee until it almost touches the floor, body upright.",
      "Push through your front foot straight into the next step with the other leg.",
    ],
  },
  {
    id: "barbell-lunge", name: "Barbell reverse lunge", movement: "lunge", muscles: ["quads", "glutes"], helpers: [],
    needs: [["barbell", "plates", "rack"]], load: "barbell", level: 3, rank: 2, hardOn: ["knees"], usefulKg: 30, perSide: true,
    steps: [
      "Rest the bar on your upper back as for a squat and step away from the rack.",
      "Step back and lower your back knee until it almost touches the floor.",
      "Push through your front foot to return.",
    ],
  },
  {
    id: "smith-split-squat", name: "Smith machine split squat", movement: "lunge", muscles: ["quads", "glutes"], helpers: [],
    needs: [["smith"]], load: "machine", level: 1, rank: 2, hardOn: ["knees"], usefulKg: 10, perSide: true,
    steps: [
      "Stand under the bar with one foot well in front and one behind you.",
      "Lower your back knee straight down until it almost touches the floor.",
      "Push up through your front foot.",
    ],
  },
  {
    id: "step-up", name: "Dumbbell step-up", movement: "lunge", muscles: ["quads", "glutes"], helpers: [],
    needs: [["dumbbells", "box"], ["dumbbells", "flat-bench"]], load: "pair", level: 1, rank: 2, hardOn: ["knees"], usefulKg: 4, perSide: true, harder: "bulgarian-split-squat",
    steps: [
      "Put one whole foot on a stable box at about knee height.",
      "Stand up on it using only the upper leg. Don't push off from the floor.",
      "Lower yourself slowly on the same leg.",
    ],
  },
  {
    id: "bodyweight-step-up", name: "Step-up", movement: "lunge", muscles: ["quads", "glutes"], helpers: [],
    needs: [["box"], ["chair"]], load: "body", level: 1, rank: 3, hardOn: ["knees"], range: [8, 20], perSide: true, harder: "bodyweight-bulgarian-split-squat",
    steps: [
      "Put one whole foot on a stable step or a chair that can't slip.",
      "Stand up on it using only the upper leg. Don't push off from the floor.",
      "Lower yourself slowly on the same leg.",
    ],
  },
  {
    id: "bodyweight-reverse-lunge", name: "Reverse lunge", movement: "lunge", muscles: ["quads", "glutes"], helpers: [],
    needs: [[]], load: "body", level: 1, rank: 3, hardOn: ["knees"], range: [8, 20], perSide: true, harder: "bodyweight-bulgarian-split-squat",
    steps: [
      "Stand tall, hands on your hips.",
      "Take a big step back and lower your back knee until it almost touches the floor.",
      "Push through your front foot to return. Do all reps on one leg, then change.",
    ],
  },
  {
    id: "bodyweight-bulgarian-split-squat", name: "Bulgarian split squat, no weight", movement: "lunge", muscles: ["quads", "glutes"], helpers: [],
    needs: [["chair"], ["flat-bench"], ["incline-bench"], ["box"]], load: "body", level: 1, rank: 2, hardOn: ["knees"], range: [8, 20], perSide: true, harder: "assisted-pistol-squat",
    steps: [
      "Stand a big step in front of a chair and put the top of your back foot on it.",
      "Lower your back knee straight down until your front thigh is about level.",
      "Push up through your front foot. Your back leg only helps you balance.",
    ],
  },
  {
    id: "band-split-squat", name: "Band split squat", movement: "lunge", muscles: ["quads", "glutes"], helpers: [],
    needs: [["long-bands"]], load: "band", level: 1, rank: 2, hardOn: ["knees"], perSide: true,
    steps: [
      "Stand on the band with your front foot and hold the other end at your shoulders.",
      "With the other foot well behind you, lower your back knee almost to the floor.",
      "Push up through your front foot against the band.",
    ],
  },
  {
    id: "suspension-lunge", name: "Suspended split squat", movement: "lunge", muscles: ["quads", "glutes"], helpers: [],
    needs: [["suspension"], ["rings"]], load: "body", level: 2, rank: 2, hardOn: ["knees"], range: [8, 20], perSide: true,
    steps: [
      "Hang one foot in the loop behind you and stand on the other leg.",
      "Push the hanging leg back and lower its knee almost to the floor.",
      "Push up through your front foot.",
    ],
  },

  // Hinge
  {
    id: "romanian-deadlift", name: "Barbell Romanian deadlift", movement: "hinge", muscles: ["hamstrings", "glutes"], helpers: [],
    needs: [["barbell", "plates"]], load: "barbell", level: 2, rank: 1, hardOn: ["lowerBack"], usefulKg: 40,
    steps: [
      "Stand tall with the bar in your hands, knees slightly bent.",
      "Push your hips back and let the bar slide down your thighs, back straight.",
      "Stop when the back of your thighs is well stretched, usually just below the knees.",
      "Push your hips forwards to stand up.",
    ],
  },
  {
    id: "deadlift", name: "Deadlift", movement: "hinge", muscles: ["hamstrings", "glutes"], helpers: ["back", "quads"],
    needs: [["barbell", "plates"]], load: "barbell", level: 2, rank: 2, lift: true, hardOn: ["lowerBack"], usefulKg: 50,
    steps: [
      "Stand with the bar over the middle of your feet and take it just outside your legs.",
      "Bring your shins to the bar, lift your chest and straighten your back.",
      "Push the floor away and keep the bar close to your legs until you stand tall.",
      "Lower it by pushing your hips back first.",
    ],
  },
  {
    id: "dumbbell-romanian-deadlift", name: "Dumbbell Romanian deadlift", movement: "hinge", muscles: ["hamstrings", "glutes"], helpers: [],
    needs: [["dumbbells"]], load: "pair", level: 1, rank: 1, hardOn: ["lowerBack"], usefulKg: 10, harder: "single-leg-romanian-deadlift",
    steps: [
      "Stand with a dumbbell in each hand in front of your thighs, knees slightly bent.",
      "Push your hips back and lower the weights close to your legs, back straight.",
      "Stop when the back of your thighs is well stretched.",
      "Push your hips forwards to stand up.",
    ],
  },
  {
    id: "single-leg-romanian-deadlift", name: "One-leg Romanian deadlift", movement: "hinge", muscles: ["hamstrings", "glutes"], helpers: [],
    needs: [["dumbbells"]], load: "single", level: 2, rank: 2, usefulKg: 5, perSide: true,
    steps: [
      "Stand on one leg with the dumbbell in the opposite hand. Touch a wall for balance if you need to.",
      "Bend forwards from the hip while the other leg goes back, hips level.",
      "Stand up by pushing your hip forwards.",
    ],
  },
  {
    id: "smith-romanian-deadlift", name: "Smith machine Romanian deadlift", movement: "hinge", muscles: ["hamstrings", "glutes"], helpers: [],
    needs: [["smith"]], load: "machine", level: 1, rank: 2, hardOn: ["lowerBack"], usefulKg: 30,
    steps: [
      "Stand close to the bar with it in front of your thighs, knees slightly bent.",
      "Push your hips back and lower the bar with a straight back.",
      "Push your hips forwards to stand up.",
    ],
  },
  {
    id: "kettlebell-deadlift", name: "Kettlebell deadlift", movement: "hinge", muscles: ["hamstrings", "glutes"], helpers: [],
    needs: [["kettlebells"]], load: "kettlebell", level: 1, rank: 2, hardOn: ["lowerBack"], usefulKg: 20, harder: "kettlebell-swing",
    steps: [
      "Stand over the kettlebell with your feet slightly wider than your hips.",
      "Push your hips back, take the handle and straighten your back.",
      "Stand up by pushing your hips forwards, then lower it between your feet.",
    ],
  },
  {
    id: "kettlebell-swing", name: "Kettlebell swing", movement: "hinge", muscles: ["hamstrings", "glutes"], helpers: [],
    needs: [["kettlebells"]], load: "kettlebell", level: 2, rank: 3, hardOn: ["lowerBack"], usefulKg: 12, range: [12, 25],
    steps: [
      "Swing the kettlebell back between your legs by pushing your hips back.",
      "Snap your hips forwards so that it floats up to chest height. Your arms only guide it.",
      "Let it fall back between your legs and go straight into the next one.",
    ],
  },
  {
    id: "cable-pull-through", name: "Cable pull-through", movement: "hinge", muscles: ["hamstrings", "glutes"], helpers: [],
    needs: [["cable"], ["cable-crossover"]], load: "cable", level: 1, rank: 2, usefulKg: 10,
    steps: [
      "Stand with your back to the low pulley and hold the rope between your legs.",
      "Push your hips back and let the rope pull your hands through, back straight.",
      "Push your hips forwards until you stand tall.",
    ],
  },
  {
    id: "band-romanian-deadlift", name: "Band Romanian deadlift", movement: "hinge", muscles: ["hamstrings", "glutes"], helpers: [],
    needs: [["long-bands"]], load: "band", level: 1, rank: 2, hardOn: ["lowerBack"],
    steps: [
      "Stand on the band and hold both ends with straight arms.",
      "Push your hips back with a straight back until the back of your thighs is stretched.",
      "Push your hips forwards against the band to stand up.",
    ],
  },
  {
    id: "good-morning", name: "Good morning", movement: "hinge", muscles: ["hamstrings", "glutes"], helpers: [],
    needs: [["barbell", "plates", "rack"]], load: "barbell", level: 3, rank: 3, hardOn: ["lowerBack"], usefulKg: 25,
    steps: [
      "Rest a light bar on your upper back as for a squat.",
      "Push your hips back and lean forwards with a straight back.",
      "Stop before your back rounds, then push your hips forwards to stand up.",
    ],
  },
  {
    id: "back-extension", name: "Back extension", movement: "hinge", muscles: ["hamstrings", "glutes"], helpers: [],
    needs: [["back-extension"]], load: "body-plus", level: 1, rank: 2, hardOn: ["lowerBack"], range: [10, 20],
    steps: [
      "Set the pad just below your hip bones so that you can bend freely.",
      "Lower your upper body with a straight back.",
      "Squeeze your glutes to come up until your body is in one line, not further.",
    ],
  },
  {
    id: "bodyweight-single-leg-hinge", name: "One-leg hinge, no weight", movement: "hinge", muscles: ["hamstrings", "glutes"], helpers: [],
    needs: [[]], load: "body", level: 1, rank: 3, range: [10, 20], perSide: true,
    steps: [
      "Stand on one leg with the knee slightly bent, a hand on the wall if you need it.",
      "Bend forwards from the hip while the other leg goes back, until you're almost level.",
      "Push your hip forwards to stand up. Go slowly.",
    ],
  },

  // Hip thrust
  {
    id: "barbell-hip-thrust", name: "Barbell hip thrust", movement: "hip-thrust", muscles: ["glutes"], helpers: ["hamstrings"],
    needs: [["barbell", "plates", "flat-bench"], ["barbell", "plates", "incline-bench"]], load: "barbell", level: 1, rank: 1, usefulKg: 40,
    steps: [
      "Sit in front of a bench with the bar over your hips, and something soft around the bar.",
      "Lean your shoulder blades on the bench, feet flat and shins upright at the top.",
      "Push your hips up until your body is level, and squeeze your glutes.",
      "Lower your hips slowly without arching your back.",
    ],
  },
  {
    id: "hip-thrust-machine", name: "Hip thrust machine", movement: "hip-thrust", muscles: ["glutes"], helpers: ["hamstrings"],
    needs: [["hip-thrust-machine"]], load: "machine", level: 1, rank: 1, usefulKg: 20,
    steps: [
      "Sit against the pad and fasten the belt over your hips.",
      "Push your hips up until your body is level, and squeeze your glutes.",
      "Lower slowly until your glutes are stretched.",
    ],
  },
  {
    id: "dumbbell-hip-thrust", name: "Dumbbell hip thrust", movement: "hip-thrust", muscles: ["glutes"], helpers: ["hamstrings"],
    needs: [["dumbbells", "flat-bench"], ["dumbbells", "incline-bench"], ["dumbbells", "chair"]], load: "single", level: 1, rank: 2, usefulKg: 14, harder: "single-leg-hip-thrust",
    steps: [
      "Lean your shoulder blades on a bench or sofa and hold a dumbbell on your hips.",
      "Push your hips up until your body is level, and squeeze your glutes.",
      "Lower your hips slowly.",
    ],
  },
  {
    id: "single-leg-hip-thrust", name: "One-leg hip thrust", movement: "hip-thrust", muscles: ["glutes"], helpers: ["hamstrings"],
    needs: [["flat-bench"], ["incline-bench"], ["chair"], ["box"]], load: "body", level: 1, rank: 2, range: [8, 20], perSide: true,
    steps: [
      "Lean your shoulder blades on a bench or sofa with one foot on the floor and one in the air.",
      "Push your hips up through the heel on the floor until your body is level.",
      "Lower slowly, and keep your hips straight.",
    ],
  },
  {
    id: "glute-bridge", name: "One-leg glute bridge", movement: "hip-thrust", muscles: ["glutes"], helpers: ["hamstrings"],
    needs: [[]], load: "body", level: 1, rank: 3, range: [10, 25], perSide: true, harder: "single-leg-hip-thrust",
    steps: [
      "Lie on your back with one foot flat on the floor and the other leg in the air.",
      "Push your hips up through your heel until your body is in one line.",
      "Hold for a second, then lower slowly.",
    ],
  },
  {
    id: "band-hip-thrust", name: "Band hip thrust", movement: "hip-thrust", muscles: ["glutes"], helpers: ["hamstrings"],
    needs: [["long-bands", "flat-bench"], ["long-bands", "chair"], ["mini-bands", "chair"], ["mini-bands", "flat-bench"]], load: "band", level: 1, rank: 2, harder: "single-leg-hip-thrust",
    steps: [
      "Lean your shoulder blades on a bench or sofa. Put a long band over your hips and under your feet, or a short one above your knees.",
      "Push your hips up until your body is level, knees pushed out.",
      "Lower your hips slowly.",
    ],
  },
  {
    id: "cable-kickback", name: "Cable glute kickback", movement: "hip-thrust", muscles: ["glutes"], helpers: [],
    needs: [["cable"], ["cable-crossover"]], load: "cable", level: 1, rank: 3, range: [10, 20], perSide: true,
    steps: [
      "Fasten the low cable around one ankle and hold on to the frame.",
      "Push that leg straight back from the hip without arching your back.",
      "Return slowly.",
    ],
  },

  // Leg extension
  {
    id: "leg-extension", name: "Leg extension", movement: "leg-extension", muscles: ["quads"], helpers: [],
    needs: [["leg-extension"]], load: "machine", level: 1, rank: 1, hardOn: ["knees"], usefulKg: 10,
    steps: [
      "Set the back pad so that your knees line up with the joint of the machine.",
      "Straighten your legs until they're almost straight, and hold for a moment.",
      "Lower slowly as far as the machine allows.",
    ],
  },
  {
    id: "sissy-squat", name: "Leaning squat with support", movement: "leg-extension", muscles: ["quads"], helpers: [],
    needs: [["chair"], ["suspension"], ["rack"], ["rings"]], load: "body", level: 3, rank: 3, hardOn: ["knees"], range: [6, 20],
    steps: [
      "Hold on to something firm and come up on your toes.",
      "Bend your knees forwards while your body leans back in one line from knees to shoulders.",
      "Go only as deep as your knees feel fine, then push back up.",
    ],
  },
  {
    id: "band-leg-extension", name: "Band leg extension", movement: "leg-extension", muscles: ["quads"], helpers: [],
    needs: [["long-bands", "band-anchor", "chair"]], load: "band", level: 1, rank: 3, hardOn: ["knees"], range: [12, 25], perSide: true,
    steps: [
      "Sit on a chair with the band fixed low behind you and looped around one ankle.",
      "Straighten your knee against the band and hold for a moment.",
      "Return slowly.",
    ],
  },
  {
    id: "wall-sit", name: "Wall sit", movement: "leg-extension", muscles: ["quads"], helpers: ["glutes"],
    needs: [[]], load: "body", level: 1, rank: 3, range: [30, 75], held: true,
    steps: [
      "Lean your back against a wall and slide down until your thighs are about level.",
      "Keep your feet flat, knees above your ankles, and your hands off your legs.",
      "Hold, and keep breathing.",
    ],
  },

  // Leg curl
  {
    id: "seated-leg-curl", name: "Seated leg curl", movement: "leg-curl", muscles: ["hamstrings"], helpers: [],
    needs: [["seated-leg-curl"]], load: "machine", level: 1, rank: 1, usefulKg: 10,
    steps: [
      "Set the back pad so that your knees line up with the joint of the machine, and fix the thigh pad.",
      "Pull your heels down and back as far as you can.",
      "Return slowly until your legs are almost straight.",
    ],
  },
  {
    id: "lying-leg-curl", name: "Lying leg curl", movement: "leg-curl", muscles: ["hamstrings"], helpers: [],
    needs: [["lying-leg-curl"]], load: "machine", level: 1, rank: 1, usefulKg: 10,
    steps: [
      "Lie face down with your knees just past the edge of the pad.",
      "Pull your heels towards your glutes with your hips down on the pad.",
      "Lower slowly until your legs are almost straight.",
    ],
  },
  {
    id: "nordic-curl", name: "Nordic curl", movement: "leg-curl", muscles: ["hamstrings"], helpers: [],
    needs: [["foot-anchor"]], load: "body", level: 3, rank: 2, range: [3, 10],
    steps: [
      "Kneel on something soft with your feet held down firmly.",
      "Lean forwards slowly with your body straight from knees to shoulders.",
      "Catch yourself with your hands, then push off and pull yourself back up.",
    ],
  },
  {
    id: "slider-leg-curl", name: "Sliding leg curl", movement: "leg-curl", muscles: ["hamstrings"], helpers: ["glutes"],
    needs: [["sliders"]], load: "body", level: 1, rank: 2, range: [6, 15], harder: "nordic-curl",
    steps: [
      "Lie on your back with your heels on sliders or towels on a smooth floor, hips up.",
      "Slide your heels away slowly until your legs are almost straight, hips still up.",
      "Pull your heels back in.",
    ],
  },
  {
    id: "ball-leg-curl", name: "Exercise ball leg curl", movement: "leg-curl", muscles: ["hamstrings"], helpers: ["glutes"],
    needs: [["exercise-ball"]], load: "body", level: 1, rank: 2, range: [8, 20], harder: "nordic-curl",
    steps: [
      "Lie on your back with your heels on the ball and lift your hips.",
      "Pull the ball towards you with your heels, hips still up.",
      "Roll it away slowly.",
    ],
  },
  {
    id: "suspension-leg-curl", name: "Suspended leg curl", movement: "leg-curl", muscles: ["hamstrings"], helpers: ["glutes"],
    needs: [["suspension"]], load: "body", level: 2, rank: 2, range: [6, 15], harder: "nordic-curl",
    steps: [
      "Lie on your back with your heels in the loops and lift your hips.",
      "Pull your heels towards your glutes, hips still up.",
      "Straighten your legs slowly.",
    ],
  },
  {
    id: "band-leg-curl", name: "Band leg curl", movement: "leg-curl", muscles: ["hamstrings"], helpers: [],
    needs: [["long-bands", "band-anchor"]], load: "band", level: 1, rank: 2, range: [12, 25], perSide: true,
    steps: [
      "Fix the band low in front of you, lie face down and loop it around one ankle.",
      "Pull your heel towards your glutes with your hips on the floor.",
      "Return slowly.",
    ],
  },
  {
    id: "dumbbell-leg-curl", name: "Dumbbell leg curl", movement: "leg-curl", muscles: ["hamstrings"], helpers: [],
    needs: [["dumbbells", "flat-bench"]], load: "single", level: 2, rank: 3, usefulKg: 5,
    steps: [
      "Lie face down on a bench with your knees at the edge and hold a dumbbell between your feet.",
      "Bend your knees until your shins are upright.",
      "Lower slowly until your legs are almost straight.",
    ],
  },
  {
    id: "long-lever-bridge", name: "Bridge with long legs", movement: "leg-curl", muscles: ["hamstrings"], helpers: ["glutes"],
    needs: [[]], load: "body", level: 1, rank: 3, range: [20, 45], held: true, harder: "slider-leg-curl",
    steps: [
      "Lie on your back with your heels well away from you, knees only slightly bent.",
      "Push your heels into the floor and lift your hips.",
      "Hold, and feel it in the back of your thighs. Move your feet further away to make it harder.",
    ],
  },

  // Calves
  {
    id: "standing-calf-raise", name: "Standing calf raise", movement: "calf", muscles: ["calves"], helpers: [],
    needs: [["standing-calf"]], load: "machine", level: 1, rank: 1, usefulKg: 20,
    steps: [
      "Stand with the balls of your feet on the edge and your shoulders under the pads.",
      "Lower your heels until your calves are well stretched.",
      "Push up as high as you can with straight legs.",
    ],
  },
  {
    id: "seated-calf-raise", name: "Seated calf raise", movement: "calf", muscles: ["calves"], helpers: [],
    needs: [["seated-calf"]], load: "machine", level: 1, rank: 2, usefulKg: 10,
    steps: [
      "Sit with the balls of your feet on the edge and the pad on your thighs.",
      "Lower your heels until your calves are well stretched.",
      "Push up as high as you can.",
    ],
  },
  {
    id: "leg-press-calf-raise", name: "Calf raise on the leg press", movement: "calf", muscles: ["calves"], helpers: [],
    needs: [["leg-press"]], load: "machine", level: 1, rank: 2, usefulKg: 30,
    steps: [
      "Put only the balls of your feet on the lower edge of the plate, legs almost straight.",
      "Let your toes come towards you until your calves are stretched.",
      "Push the plate away with your toes. Leave the safety stop in place.",
    ],
  },
  {
    id: "smith-calf-raise", name: "Smith machine calf raise", movement: "calf", muscles: ["calves"], helpers: [],
    needs: [["smith"]], load: "machine", level: 1, rank: 2, usefulKg: 20,
    steps: [
      "Stand under the bar with the balls of your feet on a plate or step.",
      "Lower your heels until your calves are stretched.",
      "Push up as high as you can with straight legs.",
    ],
  },
  {
    id: "dumbbell-calf-raise", name: "One-leg calf raise with dumbbell", movement: "calf", muscles: ["calves"], helpers: [],
    needs: [["dumbbells"]], load: "single", level: 1, rank: 2, usefulKg: 4, perSide: true,
    steps: [
      "Stand on one foot with its ball on a step, or flat on the floor, and hold the dumbbell on that side.",
      "Hold on to a wall with the other hand and lower your heel as far as you can.",
      "Push up as high as you can.",
    ],
  },
  {
    id: "bodyweight-calf-raise", name: "One-leg calf raise", movement: "calf", muscles: ["calves"], helpers: [],
    needs: [[]], load: "body", level: 1, rank: 3, range: [10, 25], perSide: true,
    steps: [
      "Stand on one foot, with its ball on a stair if you have one, and a hand on the wall.",
      "Lower your heel as far as you can.",
      "Push up as high as you can and hold for a moment.",
    ],
  },

  // Side of the hip
  {
    id: "hip-abductor", name: "Hip abductor machine", movement: "hip-side", muscles: ["glutes"], helpers: [],
    needs: [["hip-abductor"]], load: "machine", level: 1, rank: 1, usefulKg: 15,
    steps: [
      "Sit with the pads on the outside of your knees.",
      "Push your knees apart as far as you can, without swinging.",
      "Let them come back slowly.",
    ],
  },
  {
    id: "band-side-walk", name: "Side steps with a band", movement: "hip-side", muscles: ["glutes"], helpers: [],
    needs: [["mini-bands"]], load: "band", level: 1, rank: 2, range: [12, 25], perSide: true,
    steps: [
      "Put the band around your legs above your knees and bend your knees slightly.",
      "Step to the side against the band without letting your knees fall in.",
      "Follow slowly with the other foot, keeping the band tight.",
    ],
  },
  {
    id: "side-lying-leg-raise", name: "Side-lying leg raise", movement: "hip-side", muscles: ["glutes"], helpers: [],
    needs: [[]], load: "body", level: 1, rank: 3, range: [12, 30], perSide: true,
    steps: [
      "Lie on your side with your legs straight and your top hip slightly forwards.",
      "Lift your top leg with your toes pointing forwards, not up.",
      "Lower it slowly without resting it.",
    ],
  },
];
