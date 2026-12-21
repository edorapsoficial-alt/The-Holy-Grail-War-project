import type {
  TutorialActDefinition,
  TutorialShopGuideEntry,
  TutorialStepDefinition,
  TutorialStepId,
} from "./tutorialTypes";

export const TUTORIAL_COMPLETED_KEY = "hgw_tutorial_completed_v1";
export const TUTORIAL_COMPLETED_STEPS_KEY = "hgw_tutorial_completed_steps_v1";

const VALID_TUTORIAL_STEP_IDS = new Set<TutorialStepId>([
  "welcome_move",
  "sprint_layers_fov",
  "day_night_transit",
  "npcs_players_chat",
  "investigate_civilians",
  "notebook_fog_news",
  "master_servant_basics",
  "combat_zoc_checks",
  "deathstruck_survival",
  "seals_and_sleep",
  "shops_services",
  "shops_tactical",
  "shops_disguise_mobility",
  "church_and_contracts",
  "bounded_fields",
  "endgame_and_reconnect",
  "graduation",
]);

/**
 * Checks whether the player has already completed the Fuyuki Field Manual tutorial.
 */
export function hasCompletedTutorial(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.localStorage.getItem(TUTORIAL_COMPLETED_KEY) === "true";
  } catch {
    return false;
  }
}

/**
 * Marks the Fuyuki Field Manual tutorial as completed in localStorage.
 */
export function markTutorialCompleted(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(TUTORIAL_COMPLETED_KEY, "true");
  } catch {
    // Ignore storage quota or private-browsing restrictions.
  }
}

/**
 * Returns the set of individual tutorial step IDs completed by the player.
 */
export function getCompletedTutorialSteps(): Set<TutorialStepId> {
  if (typeof window === "undefined") {
    return new Set<TutorialStepId>();
  }
  try {
    const raw = window.localStorage.getItem(TUTORIAL_COMPLETED_STEPS_KEY);
    if (!raw) {
      return new Set<TutorialStepId>();
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return new Set<TutorialStepId>();
    }
    const valid = new Set<TutorialStepId>();
    for (const item of parsed) {
      if (typeof item === "string" && VALID_TUTORIAL_STEP_IDS.has(item as TutorialStepId)) {
        valid.add(item as TutorialStepId);
      }
    }
    return valid;
  } catch {
    return new Set<TutorialStepId>();
  }
}

/**
 * Persists a single tutorial step ID as completed in localStorage.
 */
export function markTutorialStepCompleted(stepId: TutorialStepId): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const completed = getCompletedTutorialSteps();
    completed.add(stepId);
    window.localStorage.setItem(
      TUTORIAL_COMPLETED_STEPS_KEY,
      JSON.stringify(Array.from(completed)),
    );
  } catch {
    // Ignore storage quota or private-browsing restrictions.
  }
}

/**
 * Clears both tutorial completion flags so the player can replay the guide.
 */
export function resetTutorialCompleted(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(TUTORIAL_COMPLETED_KEY);
    window.localStorage.removeItem(TUTORIAL_COMPLETED_STEPS_KEY);
  } catch {
    // Ignore storage quota or private-browsing restrictions.
  }
}

const ACT_I_TITLE = "Act I — Basics & Vision";
const ACT_II_TITLE = "Act II — Intel & Notebook";
const ACT_III_TITLE = "Act III — Master/Servant & Survival";
const ACT_IV_TITLE = "Act IV — City & Economy";
const ACT_V_TITLE = "Act V — Bounded Fields & Endgame";

/**
 * The 5 playable tutorial Acts, mapping directly to the 17 curriculum steps.
 */
export const TUTORIAL_ACTS: TutorialActDefinition[] = [
  {
    id: 1,
    shortTitle: ACT_I_TITLE,
    subtitle: "WEGO turns, 4 height layers, door-line FOV, transit & proximity chat",
    iconKind: "BASICS",
    stepIndices: [0, 1, 2, 3],
    rewardLabel: "4 Lessons · City Navigation",
  },
  {
    id: 2,
    shortTitle: ACT_II_TITLE,
    subtitle: "Investigating disguised rivals, Dossier nameplates & Fog of Knowledge",
    iconKind: "INTEL",
    stepIndices: [4, 5],
    rewardLabel: "2 Lessons · Field Intel",
  },
  {
    id: 3,
    shortTitle: ACT_III_TITLE,
    subtitle: "Spirit Form, Mana Transfer, Alt Skill Damage, Deathstruck & Seals",
    iconKind: "COMBAT",
    stepIndices: [6, 7, 8, 9],
    rewardLabel: "4 Lessons · Combat & Survival",
  },
  {
    id: 4,
    shortTitle: ACT_IV_TITLE,
    subtitle: "All 9 Fuyuki shops, disguise resets, mobility gear & Day 3+ contracts",
    iconKind: "ECONOMY",
    stepIndices: [10, 11, 12, 13],
    rewardLabel: "4 Lessons · 9 Venues",
  },
  {
    id: 5,
    shortTitle: ACT_V_TITLE,
    subtitle: "Lv1–Lv4 workshops, breach tactics, Days 10/12/14 & Reconnect",
    iconKind: "BOUNDED",
    stepIndices: [14, 15, 16],
    rewardLabel: "3 Lessons · Grail Endgame",
  },
];

/**
 * Returns the Act definition that owns a given 0-based step index.
 */
export function getTutorialActForStep(stepIndex: number): TutorialActDefinition {
  const clamped = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, stepIndex));
  const step = TUTORIAL_STEPS[clamped];
  if (step) {
    const found = TUTORIAL_ACTS.find((a) => a.id === step.act);
    if (found) return found;
  }
  return TUTORIAL_ACTS[0]!;
}

/**
 * Returns true if the given 0-based step index is the final lesson in its Act.
 */
export function isLastStepOfAct(stepIndex: number): boolean {
  const act = getTutorialActForStep(stepIndex);
  return act.stepIndices[act.stepIndices.length - 1] === stepIndex;
}

/**
 * Complete 17-step Fuyuki Field Manual curriculum.
 */
export const TUTORIAL_STEPS: readonly TutorialStepDefinition[] = [
  // =========================================================================
  // ACT I — BASICS & VISION (4 Lessons)
  // =========================================================================
  {
    id: "welcome_move",
    act: 1,
    actTitle: ACT_I_TITLE,
    stepNumber: 1,
    totalSteps: 17,
    lessonInAct: 1,
    totalLessonsInAct: 4,
    title: "WEGO Turns & Tactical Movement",
    subtitle: "Simultaneous 4-Phase Resolution and Movement Modes",
    summary:
      "The Holy Grail War runs on a simultaneous WEGO turn system. Every Master and Servant plans orders in secret, then all players resolve across four phases at once.",
    bulletPoints: [
      "WEGO 4-Phase Turn Order: Phase 1 (Prep & Items / Skills) → Phase 2 (Simultaneous Movement) → Phase 3 (Reaction Checks & Ambush Triggers) → Phase 4 (Combat Resolution & End-of-Turn Ticks).",
      "Exploration MOV vs Combat MOV: While roaming peacefully, your Master uses their higher Exploration MOV. Entering Combat Mode tightens movement to Combat MOV for tactical positioning.",
      "Move with WASD or click reachable highlighted tiles, then press Lock In / Ready Turn to resolve the turn.",
    ],
    clickChecklist: [
      {
        id: "move_tile",
        label: "Plan a movement path on the 3D map",
        actionHint: "Click the highlighted tile on the street or press WASD",
        mapTargetKind: "MOVE_TILE",
      },
      {
        id: "ready_turn",
        label: "Lock in your turn orders",
        actionHint: "Click Ready / Lock In Turn on the bottom HUD",
        hudTarget: "ready-btn",
      },
    ],
    hudTargets: ["ready-btn"],
    mapTargetKind: "MOVE_TILE",
    objectiveLabel: "Move to a nearby tile and lock in 1 turn.",
    objectiveKind: "MOVE_AND_READY",
    tip: "Rotate the 3D camera with [ and ] or right-drag to inspect alleyways and building entrances.",
    focusHint: "Canvas movement & Ready Turn button",
  },
  {
    id: "sprint_layers_fov",
    act: 1,
    actTitle: ACT_I_TITLE,
    stepNumber: 2,
    totalSteps: 17,
    lessonInAct: 2,
    totalLessonsInAct: 4,
    title: "Sprint, 4 Height Layers & Door-Line FOV",
    subtitle: "Verticality, Stamina Management, and Building Sightlines",
    summary:
      "Fuyuki City spans four vertical layers and enforces strict Door-Line FOV so building interiors remain concealed from street-level observers.",
    bulletPoints: [
      "Sprint & Stamina: Toggle Sprint to boost your Master's MOV for the turn at the cost of Stamina. Low Stamina leaves you vulnerable during chases.",
      "4 Height Layers (-1 / 0 / 1 / 2): Layer -1 is Underground Subway & Basements, Layer 0 is Street Level, Layer 1 is Upper Floors, and Layer 2 is Rooftops. Use Instant Stairs [E] (1/turn) on stairs or elevators to change layers immediately.",
      "Door-Line FOV: Closed walls block vision completely. You can only see inside a building when standing at or in direct line with its doorway—or when standing inside the same room.",
    ],
    clickChecklist: [
      {
        id: "toggle_sprint",
        label: "Toggle Sprint mode on the HUD",
        actionHint: "Click the Sprint button to boost MOV for this turn",
        hudTarget: "sprint-btn",
      },
      {
        id: "use_stairs",
        label: "Target nearby Stairs [E] to switch layers",
        actionHint: "Move onto or select the highlighted Stairs marker",
        mapTargetKind: "STAIRS",
      },
    ],
    hudTargets: ["sprint-btn"],
    mapTargetKind: "STAIRS",
    objectiveLabel: "Toggle Sprint or use [E] on stairs to change height layers.",
    objectiveKind: "STAIRS_OR_SPRINT",
    tip: "Rooftops (Layer 2) offer long sightlines for snipers and scouts, while Subway tunnels (Layer -1) let you cross districts unseen.",
    focusHint: "Sprint toggle & Stairs [E]",
  },
  {
    id: "day_night_transit",
    act: 1,
    actTitle: ACT_I_TITLE,
    stepNumber: 3,
    totalSteps: 17,
    lessonInAct: 3,
    totalLessonsInAct: 4,
    title: "24-Turn Clock, Secrecy & Public Transit",
    subtitle: "Daytime Secrecy Rule and Rapid Cross-City Travel",
    summary:
      "Each day in Fuyuki lasts 24 turns. Daylight brings civilian crowds and strict Magecraft secrecy, while night opens the city for open Servant warfare.",
    bulletPoints: [
      "Day/Night 24-Turn Clock: Every 24 turns completes a full cycle. Dawn (06:00) resets daily investigation lockouts, refreshes Deathstruck daily caps, and triggers Servant upkeep.",
      "Daytime Secrecy Rule: Materializing a Servant or casting overt Magecraft in a living civilian's line of sight breaks Secrecy. However, attacking with NO living civilian in LOS does NOT break Secrecy.",
      "Public Transit: During daytime hours, Masters can ride the Layer -1 Subway, City Bus Loop, and Harbor Ferry Docks to cross Fuyuki's 9 sectors rapidly.",
    ],
    clickChecklist: [
      {
        id: "check_clock",
        label: "Inspect the 24-turn Day/Night clock",
        actionHint: "Check the top bar clock & current day phase",
        hudTarget: "top-clock",
      },
      {
        id: "open_city_map",
        label: "Open the City Map overlay",
        actionHint: "Click the City Map button to view Fuyuki's 9 sectors & transit lines",
        hudTarget: "city-map-btn",
      },
    ],
    hudTargets: ["top-clock", "city-map-btn"],
    objectiveLabel: "Open the City Map to inspect Fuyuki's 9 sectors and transit lines.",
    objectiveKind: "OPEN_MAP",
    tip: "Plan your shopping and daytime travel before nightfall, when transit shuts down and ambushes spike.",
    focusHint: "Top Clock & City Map overlay",
  },
  {
    id: "npcs_players_chat",
    act: 1,
    actTitle: ACT_I_TITLE,
    stepNumber: 4,
    totalSteps: 17,
    lessonInAct: 4,
    totalLessonsInAct: 4,
    title: "180 Civilians, Rival Masters & Proximity Chat",
    subtitle: "Blending Into the Crowd and Local Communication",
    summary:
      "Fuyuki is populated by 180 handcrafted NPCs with daily schedules. Rival Masters wear civilian disguises and blend right into the crowd.",
    bulletPoints: [
      "Players are NEVER Shopkeepers: Every pedestrian looks like an ordinary citizen until investigated, but anyone stationed behind a shop counter is always a genuine NPC.",
      "Citizen ID Card: Inspect your Citizen ID Card to verify your own cover name, occupation, sector, and public standing.",
      "Proximity Chat ([5t] / [2t] & Indoor Isolation): Public speech carries 5 tiles ([5t]), whispers carry 2 tiles ([2t]), and building walls isolate indoor conversations so outsiders cannot eavesdrop.",
    ],
    clickChecklist: [
      {
        id: "open_id_card",
        label: "Open your Citizen ID Card",
        actionHint: "Click the ID Card button to inspect your cover identity",
        hudTarget: "id-card-btn",
      },
      {
        id: "send_prox_chat",
        label: "Send a Proximity Chat message",
        actionHint: "Type a message in the Proximity Chat box (use (text) to whisper)",
        hudTarget: "proximity-chat",
      },
    ],
    hudTargets: ["id-card-btn", "proximity-chat"],
    objectiveLabel: "Open your Citizen ID Card or send a Proximity Chat message.",
    objectiveKind: "OPEN_ID_OR_CHAT",
    tip: "Watch NPC movement patterns—a 'civilian' sprinting into an alley at midnight is almost certainly a rival Master.",
    focusHint: "Citizen ID Card & Proximity Chat",
  },

  // =========================================================================
  // ACT II — INTEL & NOTEBOOK (2 Lessons)
  // =========================================================================
  {
    id: "investigate_civilians",
    act: 2,
    actTitle: ACT_II_TITLE,
    stepNumber: 5,
    totalSteps: 17,
    lessonInAct: 1,
    totalLessonsInAct: 2,
    title: "Field Investigation, Life Probes & Dossiers",
    subtitle: "Uncovering Disguised Masters and Counter-Intel Warnings",
    summary:
      "Gathering intelligence on suspected Masters requires careful field work—and probing their magical signature carries real risk.",
    bulletPoints: [
      "Unified Investigate [V]: Combines People + Life. Your 1st attempt on any citizen always grants their full Civilian Dossier; repeat attempts advance Notebook intel on rival Players (neutral observation on NPCs) with no 1-day failure lockout. The stealth roll only determines if a rival Player receives \"You are being watched.\"",
      "Sense Magic [L] (10 Mana · 10t · 3t CD · 1d100 < MC): Emit a radial pulse to locate magical signatures—producing a 2t zone in LOS or a 4t zone out of LOS. Ryuunosuke emits only a faint signature and never pings.",
      "Marked Dossiers (Max 2) & Anytime Tracks [F]: Mark up to 2 inspected dossiers inside your Citizen ID Card. Tracks [F] is available Day & Night (15t radius) to reveal directional footprints and track marked targets.",
    ],
    clickChecklist: [
      {
        id: "target_suspect",
        label: "Locate a nearby civilian suspect",
        actionHint: "Click the highlighted Suspect on the 3D map",
        mapTargetKind: "NPC_SUSPECT",
      },
      {
        id: "use_inv_people",
        label: "Queue Investigate People [V] or Life [L]",
        actionHint: "Click Investigate People [V] or Investigate Life [L] on the HUD",
        hudTarget: "inv-people-btn",
      },
      {
        id: "use_inv_tracks",
        label: "Scan for footprints with [F] (optional)",
        actionHint: "Click Investigate Tracks [F] or lock in Ready Turn",
        hudTarget: "inv-tracks-btn",
      },
    ],
    hudTargets: ["inv-people-btn", "inv-life-btn", "inv-tracks-btn"],
    mapTargetKind: "NPC_SUSPECT",
    objectiveLabel: "Use Investigate [V], Sense Magic [L], or Tracks [F] on a nearby target or tile.",
    objectiveKind: "INVESTIGATE",
    tip: "High-MC Masters excel at Sense Magic [L], while Tracks [F] works both Day and Night (15t) and highlights up to 2 Marked Dossiers.",
    focusHint: "Investigation HUD ([V] / [L] / [F])",
  },
  {
    id: "notebook_fog_news",
    act: 2,
    actTitle: ACT_II_TITLE,
    stepNumber: 6,
    totalSteps: 17,
    lessonInAct: 2,
    totalLessonsInAct: 2,
    title: "Notebook Fog of Knowledge & Newspaper",
    subtitle: "Tracking Rival Identities and Base Locations",
    summary:
      "Your Investigation Notebook tracks everything you know—and everything you still don't—about the other six Masters and their Servants.",
    bulletPoints: [
      "Fog of Knowledge Tiers: Rival entries progress through HIDDEN (unknown), CLASS (Servant class or partial traits known), and REVEALED (true name, stats, and overhead nameplate exposed at 100% Intel).",
      "Base Discovery Thresholds: Reaching 70% Intel on a rival reveals their general Base sector; reaching 100% Base Intel pinpoints their exact hideout and unlocks Silent Breach.",
      "Morning Newspaper: Each dawn delivers the Fuyuki Morning Newspaper, summarizing yesterday's major incidents, casualties, and Secrecy breaches without spoiling Fog of Knowledge.",
    ],
    clickChecklist: [
      {
        id: "open_notebook",
        label: "Open the Investigation Notebook",
        actionHint: "Click the Notebook button on the HUD to inspect rival intel tiers",
        hudTarget: "notebook-btn",
      },
    ],
    hudTargets: ["notebook-btn"],
    objectiveLabel: "Open your Investigation Notebook to review rival intel tiers.",
    objectiveKind: "OPEN_NOTEBOOK",
    tip: "You can also buy targeted dossiers at the Informant Bar to push a rival past the 70% or 100% threshold.",
    focusHint: "Investigation Notebook",
  },

  // =========================================================================
  // ACT III — MASTER/SERVANT & SURVIVAL (4 Lessons)
  // =========================================================================
  {
    id: "master_servant_basics",
    act: 3,
    actTitle: ACT_III_TITLE,
    stepNumber: 7,
    totalSteps: 17,
    lessonInAct: 1,
    totalLessonsInAct: 4,
    title: "Master & Servant: Tether, Spirit Form & Mana",
    subtitle: "Managing Your Contracted Heroic Spirit",
    summary:
      "Your Servant is your primary weapon in the Holy Grail War, but keeping them materialized drains Mana and stretches your magical tether.",
    bulletPoints: [
      "Spirit Form vs Materialize (1t Lockout): Keep your Servant in Spirit Form to stay hidden and conserve Mana; Materialize them when you need combat presence. Dismissing or losing form incurs a 1-turn (1t) re-summon lockout.",
      "Tether Drain Affects BOTH Master & Servant: Materialized Servants cost daily upkeep. If your Servant moves beyond your safe Tether range, BOTH Master and Servant suffer continuous Mana/HP drain.",
      "Mana Transfer (10–50) & Leylines: Transfer 10 to 50 Mana directly from Master to Servant each turn, or position near Fuyuki's Leylines to accelerate Mana regeneration.",
    ],
    clickChecklist: [
      {
        id: "materialize_servant",
        label: "Materialize your Servant",
        actionHint: "Click Materialize on the Servant control panel",
        hudTarget: "materialize-btn",
      },
      {
        id: "queue_mana_transfer",
        label: "Queue a Mana Transfer (10–50)",
        actionHint: "Use the Mana Transfer control to send Mana to Artoria",
        hudTarget: "mana-transfer-btn",
      },
      {
        id: "ready_servant_turn",
        label: "Lock in Turn to resolve Mana Transfer",
        actionHint: "Click Ready / Lock In Turn",
        hudTarget: "ready-btn",
      },
    ],
    hudTargets: ["materialize-btn", "mana-transfer-btn", "ready-btn"],
    objectiveLabel: "Toggle Spirit Form / Materialize or perform a Mana Transfer.",
    objectiveKind: "SERVANT_AND_MANA",
    tip: "Never let your Master run out of Mana while your Servant is far away—tether drain cripples both of you in a single turn.",
    focusHint: "Servant Control & Mana Transfer",
  },
  {
    id: "combat_zoc_checks",
    act: 3,
    actTitle: ACT_III_TITLE,
    stepNumber: 8,
    totalSteps: 17,
    lessonInAct: 2,
    totalLessonsInAct: 4,
    title: "Combat Mode, ZoC & Alt Skill Tooltips",
    subtitle: "1d100 Reactive Checks and Live Skill Damage Preview",
    summary:
      "Once hostiles clash, Combat Mode engages. Positioning, Zone of Control, attribute-based reactive checks, and real-time skill scaling decide every clash.",
    bulletPoints: [
      "Combat-Only Zone of Control (ZoC): Enemies adjacent to your unit exert ZoC only during Combat Mode, restricting free disengagement and punishing careless movement.",
      "1d100 < Attribute Reactive Checks: Dodging ranged fire or resisting bindings rolls 1d100 strictly under your normalized Attribute (Master 1–100; Servant stat ÷ 10). Both sides see a clear notification.",
      "Simplified vs Hold [Alt] Detailed Tooltips + Live ⚔ Skill Damage: Skill cards show a clean summary by default; hold [Alt] to inspect full stat scaling, cooldowns, and real-time calculated ⚔ Skill Damage against your current target.",
    ],
    clickChecklist: [
      {
        id: "select_enemy_target",
        label: "Target the rival unit on the 3D map",
        actionHint: "Click the highlighted Enemy Target",
        mapTargetKind: "ENEMY_TARGET",
      },
      {
        id: "inspect_and_queue_skill",
        label: "Hold [Alt] over a skill & queue a strike",
        actionHint: "Inspect live ⚔ Skill Damage on the Skill Bar and queue Basic/Skill",
        hudTarget: "skill-bar",
      },
      {
        id: "resolve_combat_turn",
        label: "Resolve the Combat turn",
        actionHint: "Click Ready / Lock In Turn to execute Phase 4 combat",
        hudTarget: "ready-btn",
      },
    ],
    hudTargets: ["skill-bar", "ready-btn"],
    mapTargetKind: "ENEMY_TARGET",
    objectiveLabel: "Queue a Basic Strike or Combat Skill against a target.",
    objectiveKind: "COMBAT_STRIKE",
    tip: "Hold [Alt] before committing a Noble Phantasm or Skill to verify exact ⚔ Skill Damage after armor and shields.",
    focusHint: "Skill Bar [Alt] & Combat Target",
  },
  {
    id: "deathstruck_survival",
    act: 3,
    actTitle: ACT_III_TITLE,
    stepNumber: 9,
    totalSteps: 17,
    lessonInAct: 3,
    totalLessonsInAct: 4,
    title: "Deathstruck: Last-Chance Master Survival",
    subtitle: "3 Permanent Tokens, 1-Per-Day Cap, and 2-Turn Pacified Immunity",
    summary:
      "Masters possess a desperate survival safeguard called Deathstruck. Understanding its strict limits keeps you alive—and lets you finish off careless rivals.",
    bulletPoints: [
      "Masters ONLY (3 Permanent Tokens): Every Master starts with 3 permanent Deathstruck tokens (DS 3/3). Servants NEVER receive Deathstruck—lethal Servant damage eliminates them immediately.",
      "Max 1 Token Per Day (Resets at 06:00): You can trigger Deathstruck at most once per in-game day. Taking a second lethal blow on the same day kills your Master permanently.",
      "1 HP + 2-Turn DEATHSTRUCK Status: Triggering Deathstruck leaves you at 1 HP and applies DEATHSTRUCK for 2 full turns—you are immune to all damage AND unable to deal damage while escaping.",
    ],
    clickChecklist: [
      {
        id: "inspect_ds_badge",
        label: "Inspect your DS 3/3 Deathstruck badge",
        actionHint: "Check the Deathstruck badge on your Master HUD or trigger the live demo",
        hudTarget: "deathstruck-badge",
      },
    ],
    hudTargets: ["deathstruck-badge"],
    objectiveLabel: "Inspect the DS 3/3 badge or run the Deathstruck survival demo.",
    objectiveKind: "DEATHSTRUCK_DEMO",
    tip: "If an enemy Master triggers Deathstruck, track them for 2 turns while they cannot fight back—then strike as soon as immunity expires.",
    focusHint: "Deathstruck Badge (DS 3/3)",
  },
  {
    id: "seals_and_sleep",
    act: 3,
    actTitle: ACT_III_TITLE,
    stepNumber: 10,
    totalSteps: 17,
    lessonInAct: 4,
    totalLessonsInAct: 4,
    title: "Command Seals & Sleep Ambush Safety",
    subtitle: "Absolute Orders and Recovering Safely",
    summary:
      "Every Master begins the war with three irreplaceable Command Seals—and must eventually rest to recover Stamina and HP.",
    bulletPoints: [
      "3 Command Seals: Spend a Command Seal to force an absolute effect—emergency Servant teleportation, instant full restoration, or an empowered Noble Phantasm surge. Once spent, they are gone unless earned via Church contracts.",
      "Sleep & Recovery: Resting restores Master HP and Stamina, but leaves you exposed if you sleep in the open.",
      "Hotel & Bounded Field Ambush Safety: Always sleep inside a secured Hotel room or your own Bounded Field Base. Sleeping outdoors or in an unwarded building invites lethal night ambushes.",
    ],
    clickChecklist: [
      {
        id: "inspect_seals",
        label: "Inspect your 3 Command Seals",
        actionHint: "Click the Command Seals panel on the HUD",
        hudTarget: "seals-btn",
      },
      {
        id: "toggle_sleep",
        label: "Test Sleep / Rest controls inside the Hotel",
        actionHint: "Click the Sleep controls to enter safe rest stance",
        hudTarget: "sleep-controls",
      },
    ],
    hudTargets: ["seals-btn", "sleep-controls"],
    objectiveLabel: "Inspect your Command Seals panel or test Rest / Sleep options.",
    objectiveKind: "SEAL_OR_SLEEP",
    tip: "Save at least one Command Seal for an emergency escape—even the strongest Servant can walk into a fatal trap.",
    focusHint: "Command Seals & Rest controls",
  },

  // =========================================================================
  // ACT IV — CITY & ECONOMY (4 Lessons)
  // =========================================================================
  {
    id: "shops_services",
    act: 4,
    actTitle: ACT_IV_TITLE,
    stepNumber: 11,
    totalSteps: 17,
    lessonInAct: 1,
    totalLessonsInAct: 4,
    title: "Core Services: Diner, Informant Bar & Shrine",
    subtitle: "Recovery, Brokered Intel, and Servant Healing",
    summary:
      "Fuyuki's service venues keep both Master and Servant operational while feeding your Investigation Notebook.",
    bulletPoints: [
      "Diner / Café (Sector 1 — Commercial Center): High NPC traffic cover. Buy Quick Meals (+60 HP / +40 Stamina instant) or portable Takeout Snacks.",
      "Informant Bar (Sector 5 — Bohemian District): Low NPC traffic. Purchase Sector Rumors (reveals recent rival visits & Bounded Fields) and Target Dossiers (+15% Master/Servant intel).",
      "Shrine / Spiritual Clinic (Sector 7 — Park & Temple): Zero NPCs (high ambush risk). Restores Servant HP, Servant Mana, or performs a Full Restoration cleanse.",
    ],
    clickChecklist: [
      {
        id: "visit_service_shop",
        label: "Visit a Service Shop counter",
        actionHint: "Teleport to or step up to the Diner, Informant Bar, or Shrine counter",
        mapTargetKind: "SHOP_COUNTER",
      },
      {
        id: "check_bag_services",
        label: "Purchase an item and check your Bag",
        actionHint: "Buy a Quick Meal / Snack and open your Bag to verify inventory",
        hudTarget: "bag-btn",
      },
    ],
    hudTargets: ["bag-btn"],
    mapTargetKind: "SHOP_COUNTER",
    objectiveLabel: "Review or visit the Diner, Informant Bar, and Shrine guides.",
    objectiveKind: "VISIT_SHOPS",
    requiredShops: ["DINER", "INFORMANT_BAR", "SHRINE"],
    tip: "Because the Shrine has zero NPC traffic, scout the perimeter or bring your Servant before healing there.",
    focusHint: "Shop Guide: Services",
  },
  {
    id: "shops_tactical",
    act: 4,
    actTitle: ACT_IV_TITLE,
    stepNumber: 12,
    totalSteps: 17,
    lessonInAct: 2,
    totalLessonsInAct: 4,
    title: "Tactical Gear: Black Market, Florist & Jeweler",
    subtitle: "Weapons, Contraband, Bounded Kits, and Mana Jewels",
    summary:
      "When diplomacy fails, Fuyuki's specialized merchants supply firearms, traps, Bounded Field kits, and condensed Mana.",
    bulletPoints: [
      "Black Market (Sector 3 — Industrial District): Zero NPCs (high risk). Stocks 6 random contraband items per match (min. 2 weapons) from a 24-item vault, plus unlimited ammo refills.",
      "Florist / Alchemy (Sector 4 — Residential District): High NPC cover. Sells Bounded Field Kits (Lv2–Lv4, halving upgrade duration) and Portable Arcane Alarms.",
      "Arcane Jeweler (Sector 8 — Harbor / Docks): Low NPC traffic. Sells Mana Jewels (+120 portable Mana; discounted for Tokiomi Tohsaka) and offers a 50% Pawn Counter.",
    ],
    clickChecklist: [
      {
        id: "visit_tactical_shop",
        label: "Visit Black Market, Florist, or Jeweler",
        actionHint: "Teleport to or approach one of the 3 tactical shop counters",
        mapTargetKind: "SHOP_COUNTER",
      },
      {
        id: "check_bag_tactical",
        label: "Buy gear and verify in Bag",
        actionHint: "Purchase tactical gear or a Mana Jewel and inspect your Bag",
        hudTarget: "bag-btn",
      },
    ],
    hudTargets: ["bag-btn"],
    mapTargetKind: "SHOP_COUNTER",
    objectiveLabel: "Review or visit the Black Market, Florist, and Arcane Jeweler guides.",
    objectiveKind: "VISIT_SHOPS",
    requiredShops: ["BLACK_MARKET", "FLORIST", "JEWELER"],
    tip: "Every match randomizes the Black Market's 6-item stock—check it early so you know what weapons are in play.",
    focusHint: "Shop Guide: Tactical",
  },
  {
    id: "shops_disguise_mobility",
    act: 4,
    actTitle: ACT_IV_TITLE,
    stepNumber: 13,
    totalSteps: 17,
    lessonInAct: 3,
    totalLessonsInAct: 4,
    title: "Cover & Mobility: Boutique & Cycle Shop",
    subtitle: "Resetting Enemy Intel and Accelerating Map Traversal",
    summary:
      "Outmaneuvering rival Masters means controlling both how fast you move and how easily they can track your identity.",
    bulletPoints: [
      "Boutique / Salon (Sector 2 — Shopping Mall): High NPC cover. Offers Disguise Swap (once per match per player), changing your civilian attire and dropping maxed rival Master intel down to 65%. Global price rises +¥60 after each use.",
      "Cycle & Skate Shop (Sector 9 — School District): High NPC cover. Sells 48-turn (48t) Mobility Gear (Street Skateboard, Pro Inline Skates, Carbon Road Bicycle) and Sports Energy Drinks.",
      "Mobility Synergy: A Road Bicycle grants +4 Exploration MOV, +1 Combat MOV, and -50% Sprint Stamina cost for 48 turns.",
    ],
    clickChecklist: [
      {
        id: "visit_boutique_bike",
        label: "Visit Boutique or Cycle & Skate Shop",
        actionHint: "Teleport to the Boutique or Cycle Shop counter",
        mapTargetKind: "SHOP_COUNTER",
      },
      {
        id: "check_bag_mobility",
        label: "Equip Mobility Gear or swap Disguise",
        actionHint: "Buy Mobility Gear / Disguise Swap and inspect your Bag",
        hudTarget: "bag-btn",
      },
    ],
    hudTargets: ["bag-btn"],
    mapTargetKind: "SHOP_COUNTER",
    objectiveLabel: "Review or visit the Boutique and Cycle & Skate Shop guides.",
    objectiveKind: "VISIT_SHOPS",
    requiredShops: ["BOUTIQUE", "BIKE_SHOP"],
    tip: "If a rival hits 100% intel on you, a Boutique Disguise Swap can buy you precious turns to relocate.",
    focusHint: "Shop Guide: Disguise & Mobility",
  },
  {
    id: "church_and_contracts",
    act: 4,
    actTitle: ACT_IV_TITLE,
    stepNumber: 14,
    totalSteps: 17,
    lessonInAct: 4,
    totalLessonsInAct: 4,
    title: "The Church (Mediator) & Day 3+ Contracts",
    subtitle: "Neutral Sanctuary, Blessings, and 24-Hour Bounty Contracts",
    summary:
      "Perched on Church Hill (Sector 6), the Holy Church serves as Fuyuki's neutral ground where combat is disabled and Command Seal contracts are brokered.",
    bulletPoints: [
      "Neutral Zone (Combat Disabled): Neither Masters nor Servants may initiate attacks inside the Church sanctuary.",
      "Church Services: Purchase Protective Blessing (+10% Damage Resist for 4 turns + debuff cleanse). Kirei Kotomine can also replenish free consecrated Black Keys here.",
      "Day 3+ Church Seal Contracts: From Day 3 onward (day >= 3), going 24 hours (24 turns) without combat triggers a Church bounty contract—completing it rewards extra Command Seals or ¥ merit bonuses.",
    ],
    clickChecklist: [
      {
        id: "visit_church_counter",
        label: "Approach the Church Mediator counter",
        actionHint: "Stand at the Church counter in Sector 6",
        mapTargetKind: "SHOP_COUNTER",
      },
      {
        id: "open_contracts",
        label: "Open the Church Contracts panel",
        actionHint: "Click Contracts on the HUD to inspect active Day 3+ bounties",
        hudTarget: "contracts-btn",
      },
    ],
    hudTargets: ["contracts-btn"],
    mapTargetKind: "SHOP_COUNTER",
    objectiveLabel: "Review the Church (Mediator) and open the Contracts panel.",
    objectiveKind: "VISIT_SHOPS",
    requiredShops: ["CHURCH"],
    tip: "Use the Church as a safe meeting point for temporary alliances—just remember hostilities resume the moment you step outside.",
    focusHint: "Church Counter & Contracts Panel",
  },

  // =========================================================================
  // ACT V — BOUNDED FIELDS & ENDGAME (3 Lessons)
  // =========================================================================
  {
    id: "bounded_fields",
    act: 5,
    actTitle: ACT_V_TITLE,
    stepNumber: 15,
    totalSteps: 17,
    lessonInAct: 1,
    totalLessonsInAct: 3,
    title: "4-Level Bounded Fields & Breach Tactics",
    subtitle: "Fortifying Your Base and Infiltrating Rivals",
    summary:
      "A Master's Workshop is protected by a Bounded Field that scales from Level 1 to Level 4, emitting a detectable 10-turn aura when active.",
    bulletPoints: [
      "Lv1–Lv4 Bounded Fields & Passive Sense: Upgrading strengthens wards, passive Mana recovery, and ambush defense. Passive sense alerts owners when magi enter 7/8/10/12t (Lv1–4) and warns intruders at 5/6/7/8t (Lv1–4).",
      "Inspect [B]: Press [B] near a suspected building to scan its exterior for Bounded Field wards and concealed magical doors.",
      "Silent Breach vs Brute Force: Skilled infiltrators with 100% Base Intel can attempt a Silent Breach to slip inside without triggering alarms, whereas Brute Force shatters the barrier loudly and alerts the owner immediately.",
    ],
    clickChecklist: [
      {
        id: "locate_bounded_building",
        label: "Approach the rival Workshop building",
        actionHint: "Stand near the highlighted Bounded Field building",
        mapTargetKind: "BOUNDED_BUILDING",
      },
      {
        id: "scan_bounded_field",
        label: "Queue Inspect Bounded Field [B]",
        actionHint: "Click Inspect Field [B] on the Investigation HUD",
        hudTarget: "inv-field-btn",
      },
      {
        id: "resolve_bounded_scan",
        label: "Resolve the scan turn",
        actionHint: "Click Ready / Lock In Turn to reveal the rival Bounded Field",
        hudTarget: "ready-btn",
      },
    ],
    hudTargets: ["inv-field-btn", "ready-btn"],
    mapTargetKind: "BOUNDED_BUILDING",
    objectiveLabel: "Use Inspect [B] or open the Bounded Field management panel.",
    objectiveKind: "BOUNDED_SCAN",
    tip: "Bounded Field Kits from the Florist halve the channeling time required to upgrade your Base to Lv2, Lv3, or Lv4.",
    focusHint: "Inspect [B] & Bounded Field panel",
  },
  {
    id: "endgame_and_reconnect",
    act: 5,
    actTitle: ACT_V_TITLE,
    stepNumber: 16,
    totalSteps: 17,
    lessonInAct: 2,
    totalLessonsInAct: 3,
    title: "Endgame Escalation (Days 10/12/14) & Reconnect",
    subtitle: "Late-War Grail Pressure and Match Recovery",
    summary:
      "The Holy Grail War will not stall forever. From Day 10 onward, escalating pressure forces surviving Masters into a final showdown—and your session is always protected.",
    bulletPoints: [
      "Day 10 Escalation: The Grail's manifestation begins narrowing safe zones and revealing alive Master counts per sector.",
      "Day 12 & Day 14 Endgame: By Day 12, the Greater Grail Sector is revealed; Day 14 Night unleashes the Grail Storm, draining Masters outside the Grail Sector (Deathstruck can still save a Master once per day).",
      "Reconnect Token & Link: Your match issues a personal Reconnect Token and shareable Reconnect Link. If your browser closes or disconnects, paste your token or open your link to rejoin the exact turn without losing your seat.",
    ],
    clickChecklist: [
      {
        id: "preview_endgame_clock",
        label: "Preview Day 10 / 12 / 14 Escalation",
        actionHint: "Use the Endgame Preview buttons or inspect the top Clock",
        hudTarget: "top-clock",
      },
    ],
    hudTargets: ["top-clock"],
    objectiveLabel: "Preview Day 10 / 12 / 14 Escalation and acknowledge Reconnect.",
    objectiveKind: "ENDGAME_PREVIEW",
    tip: "Copy your Reconnect Link at the start of any multiplayer match so a sudden network drop never costs you the Grail.",
    focusHint: "Top Clock & Endgame Preview",
  },
  {
    id: "graduation",
    act: 5,
    actTitle: ACT_V_TITLE,
    stepNumber: 17,
    totalSteps: 17,
    lessonInAct: 3,
    totalLessonsInAct: 3,
    title: "War Readiness & Graduation",
    subtitle: "Enter the Holy Grail War",
    summary:
      "You now know how to navigate Fuyuki's 4 height layers, uncover disguised rivals, command your Servant, survive with Deathstruck, fortify Bounded Fields, and leverage all 9 city shops.",
    bulletPoints: [
      "Blend in by day, strike decisively by night, and never underestimate Fog of Knowledge.",
      "Keep your Master's Stamina, Mana, Deathstruck tokens, and Disguise cover healthy before committing to a Servant clash.",
      "You can reopen this Field Manual anytime from the top bar if you need a quick refresher on any shop or mechanic.",
    ],
    clickChecklist: [
      {
        id: "finish_manual",
        label: "Complete the Fuyuki Field Manual",
        actionHint: "Click Complete Tutorial to return to Fuyuki City",
      },
    ],
    hudTargets: [],
    objectiveLabel: "Complete the Field Manual and enter Fuyuki City.",
    objectiveKind: "GRADUATION",
    tip: "Good luck, Master. Only one pair claims the Holy Grail.",
    focusHint: "Finish Tutorial",
  },
];

/**
 * Concise reference directory for all 9 interactive Fuyuki City shops & venues.
 */
export const TUTORIAL_SHOP_GUIDES: readonly TutorialShopGuideEntry[] = [
  {
    shopType: "DINER",
    sectorId: 1,
    name: "Diner / Café",
    district: "Commercial Center",
    purpose: "High NPC traffic cover. Fast HP and Stamina recovery for your Master.",
    keyItems: ["Quick Meal (+60 HP / +40 Stamina)", "Takeout Snack (portable +50 HP / +35 Stamina)"],
  },
  {
    shopType: "BOUTIQUE",
    sectorId: 2,
    name: "Boutique / Salon",
    district: "Shopping Mall",
    purpose: "High NPC traffic cover. Reset rival Master intel by changing your civilian disguise.",
    keyItems: ["Disguise Swap (drops maxed Master intel to 65%, once per match)"],
  },
  {
    shopType: "BLACK_MARKET",
    sectorId: 3,
    name: "Black Market",
    district: "Industrial District",
    purpose: "Zero NPCs (high ambush risk). Randomized illicit weapons, tactical gear, and ammo.",
    keyItems: ["6 Random Contraband Goods (min. 2 Weapons)", "Unlimited Ammo Refills", "Investigate Person"],
  },
  {
    shopType: "FLORIST",
    sectorId: 4,
    name: "Florist / Alchemy",
    district: "Residential District",
    purpose: "High NPC traffic cover. Base fortification kits and perimeter trip-sensors.",
    keyItems: ["Bounded Field Kits (Lv. 2–4, halves upgrade time)", "Portable Arcane Alarm"],
  },
  {
    shopType: "INFORMANT_BAR",
    sectorId: 5,
    name: "Informant Bar",
    district: "Bohemian District",
    purpose: "Low NPC traffic. Brokered rumors and direct Notebook intelligence.",
    keyItems: ["Sector Rumor (last 6t visits & Bounded Fields)", "Target Dossier (+15% Intel)", "Investigate Person"],
  },
  {
    shopType: "CHURCH",
    sectorId: 6,
    name: "Church (Mediator)",
    district: "Church Hill",
    purpose: "Neutral Zone (combat disabled). Sanctuary blessings, Executor keys, and Day 3+ Seal contracts.",
    keyItems: ["Protective Blessing (+10% Damage Resist 4t)", "Day 3+ Church Seal Contracts", "Free Black Keys (Kirei)"],
  },
  {
    shopType: "SHRINE",
    sectorId: 7,
    name: "Shrine / Spiritual Clinic",
    district: "Park & Temple",
    purpose: "Zero NPCs (high ambush risk). Dedicated Servant healing, Mana, and debuff cleansing.",
    keyItems: ["Spiritual Purification (35% Servant HP)", "Ether Infusion (40% Servant Mana)", "Full Restoration"],
  },
  {
    shopType: "JEWELER",
    sectorId: 8,
    name: "Arcane Jeweler",
    district: "Harbor / Docks",
    purpose: "Low NPC traffic. Condensed portable Mana storage and 50% Pawn Counter.",
    keyItems: ["Mana Jewel (+120 portable Mana; Tohsaka discount)", "50% Pawn Counter"],
  },
  {
    shopType: "BIKE_SHOP",
    sectorId: 9,
    name: "Cycle & Skate Shop",
    district: "School District",
    purpose: "High NPC traffic cover. 10-turn Mobility Gear and Stamina tonics for rapid traversal.",
    keyItems: ["Street Skateboard", "Pro Inline Skates", "Carbon Road Bicycle", "Sports Energy Drink"],
  },
];
