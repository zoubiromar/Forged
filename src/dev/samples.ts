import { CH, FK, IK, P, bodyLine, pose, stand } from "../anim/poses";
import type { AnimSpec } from "../anim/types";

const plankTop = bodyLine([-70, 17], 19.3);
const plankBot = bodyLine([-70, 17], 3.9);

export const SAMPLES: { name: string; anim: AnimSpec; primary: string[]; secondary: string[] }[] = [
  {
    name: "Bodyweight squat",
    primary: ["quads", "glutes"],
    secondary: ["hamstrings", "abs"],
    anim: {
      frames: [
        stand({ aN: FK(178, 176), aF: FK(178, 176) }),
        pose({ hip: [-22, 42], torso: 38, aN: FK(92, 88), aF: FK(92, 88), lN: IK(0, 7), lF: IK(0, 7) }),
      ],
      seq: [{ to: 1, dur: 1.4 }, { hold: 0.2 }, { to: 0, dur: 1.0, effort: true }, { hold: 0.5 }],
      trace: "hip",
    },
  },
  {
    name: "Push-up",
    primary: ["chest", "triceps"],
    secondary: ["frontDelts", "abs"],
    anim: {
      frames: [
        pose({ ...plankTop, aN: IK(56, 4, [-1, 0.4]), aF: IK(56, 4, [-1, 0.4]), lN: IK(-70, 17, P.down), lF: IK(-70, 17, P.down) }),
        pose({ ...plankBot, aN: IK(56, 4, [-1, 0.4]), aF: IK(56, 4, [-1, 0.4]), lN: IK(-70, 17, P.down), lF: IK(-70, 17, P.down) }),
      ],
      seq: [{ to: 1, dur: 1.2 }, { hold: 0.15 }, { to: 0, dur: 0.8, effort: true }, { hold: 0.4 }],
      trace: "neck",
    },
  },
  {
    name: "Pull-up",
    primary: ["lats", "upperBack"],
    secondary: ["biceps", "rearDelts", "forearms"],
    anim: {
      props: [{ kind: "tower", x: -26 }],
      frames: [
        pose({ hip: [2.1, 121.2], torso: -5, aN: IK(0, 226, [1, -1]), aF: IK(0, 226, [1, -1]), lN: FK(172, 200), lF: FK(176, 206) }),
        pose({ hip: [1.8, 162], torso: -12, aN: IK(0, 226, [1, -1]), aF: IK(0, 226, [1, -1]), lN: FK(170, 198), lF: FK(174, 204) }),
      ],
      seq: [{ to: 1, dur: 1.1, effort: true }, { hold: 0.3 }, { to: 0, dur: 1.6 }, { hold: 0.4 }],
      trace: "neck",
    },
  },
  {
    name: "Single-arm DB bench press",
    primary: ["chest"],
    secondary: ["triceps", "frontDelts"],
    anim: {
      props: [{ kind: "bench", x: 0, back: 0 }, { kind: "db", at: "aN", look: "face" }],
      frames: [
        pose({ hip: [12, 57.5], torso: -90, aN: IK(-34, 115, P.down), aF: CH(16, -40), lN: IK(52, 7, [0.4, 1]), lF: IK(56, 7, [0.4, 1]) }),
        pose({ hip: [12, 57.5], torso: -90, aN: IK(-30, 80, P.down, [0.62, 1]), aF: CH(16, -40), lN: IK(52, 7, [0.4, 1]), lF: IK(56, 7, [0.4, 1]) }),
      ],
      seq: [{ to: 1, dur: 1.6 }, { hold: 0.25 }, { to: 0, dur: 0.9, effort: true }, { hold: 0.4 }],
      trace: "gripN",
    },
  },
  {
    name: "Single-arm DB curl",
    primary: ["biceps"],
    secondary: ["forearms"],
    anim: {
      props: [{ kind: "db", at: "aN", look: "face" }],
      frames: [stand({ aN: FK(178, 176) }), stand({ aN: FK(172, 28) })],
      seq: [{ to: 1, dur: 0.9, effort: true }, { hold: 0.25 }, { to: 0, dur: 1.5 }, { hold: 0.35 }],
      trace: "gripN",
    },
  },
  {
    name: "Lateral raise",
    primary: ["sideDelts"],
    secondary: ["traps", "frontDelts"],
    anim: {
      view: "front",
      props: [{ kind: "db", at: "aN", look: "face" }],
      frames: [
        pose({ hip: [0, 93.4], lN: IK(-9, 7), lF: IK(9, 7), aN: FK(188, 182), aF: FK(168, 175) }),
        pose({ hip: [0, 93.4], lN: IK(-9, 7), lF: IK(9, 7), aN: FK(-88, -96), aF: FK(168, 175) }),
      ],
      seq: [{ to: 1, dur: 1.0, effort: true }, { hold: 0.3 }, { to: 0, dur: 1.5 }, { hold: 0.3 }],
      trace: "gripN",
    },
  },
  {
    name: "Vertical knee raise",
    primary: ["abs"],
    secondary: ["obliques", "frontDelts"],
    anim: {
      props: [{ kind: "tower", x: -6 }],
      frames: [
        pose({ hip: [0, 128.4], torso: 0, aN: IK(31, 146, [-1, -1]), aF: IK(31, 146, [-1, -1]), lN: FK(176, 182), lF: FK(178, 184) }),
        pose({ hip: [1, 129.5], torso: -6, aN: IK(31, 146, [-1, -1]), aF: IK(31, 146, [-1, -1]), lN: FK(84, 172), lF: FK(86, 174) }),
      ],
      seq: [{ to: 1, dur: 1.0, effort: true }, { hold: 0.35 }, { to: 0, dur: 1.4 }, { hold: 0.3 }],
      trace: "kneeN",
    },
  },
  {
    name: "Banded glute bridge",
    primary: ["glutes"],
    secondary: ["hamstrings", "abductors"],
    anim: {
      props: [{ kind: "band", type: "fabric", a: { j: "kneeN", to: "hipN", t: 0.2 }, b: { j: "kneeF", to: "hipF", t: 0.2 } }],
      frames: [
        pose({ hip: [0, 12.5], torso: -90, head: 0, aN: FK(94, 90), aF: FK(94, 90), lN: IK(36, 7, [0.2, 1]), lF: IK(38, 7, [0.2, 1]) }),
        pose({ hip: [2, 40], torso: -120, head: 30, aN: FK(122, 92), aF: FK(122, 92), lN: IK(36, 7, [0.2, 1]), lF: IK(38, 7, [0.2, 1]) }),
      ],
      seq: [{ to: 1, dur: 0.9, effort: true }, { hold: 0.6 }, { to: 0, dur: 1.2 }, { hold: 0.3 }],
      trace: "hip",
    },
  },
];
