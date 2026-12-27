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
  const { valley, district, ...groups } = await sequence.run(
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
  return { models, valley: { ...valley, ...district } };
}
