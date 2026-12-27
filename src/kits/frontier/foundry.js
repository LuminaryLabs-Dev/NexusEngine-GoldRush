import { district } from "./district.js";
import { createEngine } from "nexusengine/engine";
import { defineRuntimeKit } from "nexusengine/runtime-kit";
import { roster, shape, finish } from "./models.js";
import { layout } from "./valley.js";
const op = (id, inputs, outputs, execute) => ({
  id: "rush." + id,
  version: "1",
  pure: true,
  inputs,
  outputs,
  execute,
});
export function createFrontier() {
  return createEngine({
    kits: [
      defineRuntimeKit({
        id: "goldrush.foundry",
        operations: [
          op("tailor", { cast: "array" }, { riders: "array" }, ({ cast }) => ({
            riders: cast
              .filter((a) => a.family === "ranger" || a.family === "bandit")
              .map(({ family, seed, v }) => ({
                seed,
                id: family + "-" + v,
                bandit: family === "bandit",
                skin: [
                  0xbe7954, 0x935636, 0xd8986f, 0x794329, 0xbf7852, 0xac6845,
                ][v],
                beard: [
                  0x4a2a1c, 0x241d18, 0x995f38, 0x211611, 0x614339, 0x372519,
                ][v],
                coat:
                  family === "bandit"
                    ? 0x502921
                    : [
                        0x264450, 0x564633, 0x474c32, 0x403541, 0x685336,
                        0x314b4c,
                      ][v],
                hat: [
                  0x714228, 0x3a322a, 0x844f25, 0x322521, 0x98734d, 0x483727,
                ][v],
                jaw: 0.92 + (seed % 17) / 100,
                brim: 0.237 + (seed % 6) * 0.005,
              })),
          })),
          op(
            "district",
            { seed: "number", world: "object" },
            { district: "object" },
            district,
          ),
          op(
            "roster",
            { seed: "number", families: "array", count: "number" },
            { models: "array" },
            roster,
          ),
          op(
            "layout",
            { seed: "number", groups: "array" },
            { world: "object" },
            (args) => ({ world: layout(args) }),
          ),
          op("shape", { recipe: "object" }, { parts: "array" }, shape),
          op(
            "finish",
            { recipe: "object", parts: "array" },
            { model: "object" },
            finish,
          ),
        ],
      }),
    ],
  });
}
export async function buildFrontier(engine, source, modelSource, seed = 1879) {
  const sequence = engine.n.sequence;
  const { valley, district, riders, ...groups } = await sequence.run(
    JSON.parse(source),
    {
      seed,
    },
  );
  const factory = sequence.prepare(JSON.parse(modelSource));
  const models = new Map();
  for (const recipe of Object.values(groups).flat()) {
    const { model } = await factory.run({ recipe });
    models.set(model.id, model);
  }
  return { models, riders, valley: { ...valley, ...district } };
}
