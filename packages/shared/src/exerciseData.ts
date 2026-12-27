import exercisesData from "./data/exercises.json";
import { exercisesSchema, type Exercise } from "./exerciseSchema";

/** The exercise catalogue, validated against `exercisesSchema` at load time. */
export const exercises: Exercise[] = exercisesSchema.parse(exercisesData);

export const exerciseLookupById = new Map(
  exercises.map((exercise) => [exercise.id, exercise]),
);

export function findExerciseById(exerciseId: string) {
  return exerciseLookupById.get(exerciseId);
}
