export type PlannedWorkoutSlot = {
  startTime: string;
  durationMinutes: number;
};

export function readPlannedWorkoutSlot(startTime: string, duration: string): PlannedWorkoutSlot | undefined {
  const durationMinutes = Number(duration);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) ||
      !Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1440) {
    return undefined;
  }
  return {startTime, durationMinutes};
}

export function validPlannedWorkoutSlot(slot: unknown): boolean {
  if (slot === undefined) return true;
  if (!slot || typeof slot !== 'object') return false;
  const {startTime, durationMinutes} = slot as Partial<PlannedWorkoutSlot>;
  return typeof startTime === 'string' && typeof durationMinutes === 'number' &&
    readPlannedWorkoutSlot(startTime, String(durationMinutes)) !== undefined;
}
