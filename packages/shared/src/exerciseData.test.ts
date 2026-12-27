import { describe, expect, it } from "vitest";
import {
  exerciseLookupById,
  exercises,
  findExerciseById,
} from "./exerciseData";

describe("exerciseData", () => {
  it("loads a non-empty exercise catalogue", () => {
    expect(exercises.length).toBeGreaterThan(0);
  });

  it("builds an exercise lookup by id", () => {
    const firstExercise = exercises[0];

    expect(firstExercise).toBeDefined();
    expect(findExerciseById(firstExercise.id)).toEqual(firstExercise);
    expect(exerciseLookupById.get(firstExercise.id)).toEqual(firstExercise);
  });
});
