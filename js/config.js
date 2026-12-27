const STORAGE_KEY = "fitness_pwa_db_v1";

const VAPID_PUBLIC_KEY = "BMjY1fsJLQPDeF5iNu8REyaXmjKqVD2EqrxzXwR3DwcP55T9rP-imrDpitQ5PCpxtrD4pKeSCYDzizVV933I_JE";
const PUSH_WORKER_URL = "https://winter-base-d35e.seppe-vdbroek.workers.dev";
const SUPABASE_URL = "https://dztuxwvkprwnvqjddumn.supabase.co";
const SUPABASE_KEY = "sb_publishable_XWKbJtuW_DSNQs5ZPBlUDA_v3Q0KHRD";

const THEMES = [
  { id: "light", label: "Groen (licht)", barColor: "#f3f6ef" },
  { id: "dark", label: "Groen (donker)", barColor: "#12160f" },
  { id: "stealth", label: "Zwart / Grijs", barColor: "#0f0f10" },
  { id: "blue", label: "Blauw", barColor: "#0c1420" },
  { id: "ember", label: "Ember (oranje)", barColor: "#141110" }
];

const MONSTER_FLAVORS = [
  { id: "white", name: "Ultra White", caffeineMg: 150, sugarG: 0, kcal: 11, ml: 500 },
  { id: "original", name: "Original Green", caffeineMg: 160, sugarG: 55, kcal: 237, ml: 500 },
  { id: "mango", name: "Mango Loco", caffeineMg: 160, sugarG: 55, kcal: 237, ml: 500 },
  { id: "rosa", name: "Ultra Rosa", caffeineMg: 150, sugarG: 0, kcal: 11, ml: 500 },
  { id: "paradise", name: "Ultra Paradise", caffeineMg: 150, sugarG: 0, kcal: 11, ml: 500 },
  { id: "peachy", name: "Ultra Peachy Keen", caffeineMg: 150, sugarG: 0, kcal: 11, ml: 500 }
];

const defaultDb = {
  theme: "light",
  darkMode: false,
  creatineTarget: 5,
  caffeineLimitMg: 400,
  calorieGoal: 2400,
  idealWeightKg: 75,
  activities: [
    { id: 1, name: "Pompen", unit: "reps", goal: 50, increments: [10, 20, 25] },
    { id: 2, name: "Squats", unit: "reps", goal: 40, increments: [10, 15, 20] }
  ],
  reminders: {
    creatineEnabled: false, creatineTime: "09:00",
    activitiesEnabled: false, activitiesTime: "19:00"
  },
  days: {},
  monsterFlavors: structuredClone(MONSTER_FLAVORS),
  foodLibrary: [],
  customMeals: []
};

const MEAL_CATEGORIES = ["Ontbijt", "Lunch", "Avond", "Snack"];
