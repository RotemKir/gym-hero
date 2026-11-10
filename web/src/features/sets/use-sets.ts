import { useQuery } from '@tanstack/react-query';
import { fetchExercises, fetchSets, fetchSupersets } from './sets-api.ts';

export const setsKey = (activityId: string) => ['sets', activityId];
export const supersetsKey = (activityId: string) => ['supersets', activityId];
export const EXERCISES_KEY = ['exercises'];

export function useSets(activityId: string, isEnabled: boolean) {
  return useQuery({
    queryKey: setsKey(activityId),
    queryFn: () => fetchSets(activityId),
    enabled: isEnabled,
    retry: false,
  });
}

export function useSupersets(activityId: string, isEnabled: boolean) {
  return useQuery({
    queryKey: supersetsKey(activityId),
    queryFn: () => fetchSupersets(activityId),
    enabled: isEnabled,
    retry: false,
  });
}

export function useExercises() {
  return useQuery({ queryKey: EXERCISES_KEY, queryFn: fetchExercises, retry: false });
}
