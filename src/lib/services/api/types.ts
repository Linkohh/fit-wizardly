export interface NormalizedExercise {
  id: string;
  name: string;
  targetMuscles: string[];
  equipment?: string[];
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
  description?: string;
  safetyInfo?: string;
  source: 'wger' | 'catalog' | 'api-ninjas';
}

export interface WgerExerciseResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: WgerExercise[];
}

export interface WgerExercise {
  id: number;
  name?: string;
  description?: string;
  muscles: WgerMuscle[];
  muscles_secondary: WgerMuscle[];
  equipment: WgerEquipment[];
  translations?: WgerTranslation[];
}

export interface WgerTranslation {
  language: number;
  name: string;
  description: string;
}

export interface WgerMuscle {
  id: number;
  name: string;
  name_en?: string;
}

export interface WgerEquipment {
  id: number;
  name: string;
}

export interface ExerciseApiAdapter {
  /**
   * Resolves with matches ([] when there are none) and REJECTS when the request
   * itself fails, so callers can tell "nothing found" from "could not ask".
   */
  search(query: string, signal?: AbortSignal): Promise<NormalizedExercise[]>;
  getName(): 'wger' | 'api-ninjas';
}
