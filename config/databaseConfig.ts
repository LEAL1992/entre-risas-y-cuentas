/**
 * Configuración preparada para futura integración con base de datos real
 * (Supabase o Firebase). Las credenciales deben suministrarse exclusivamente
 * mediante variables de entorno VITE_* y nunca almacenarse en el código fuente.
 */

export type DatabaseProvider = 'mock' | 'supabase' | 'firebase';

export interface SupabaseConnectionConfig {
  url: string;
  anonKey: string;
  schema: string;
}

export interface FirebaseConnectionConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  appId: string;
}

export interface DatabaseEnvironmentConfig {
  provider: DatabaseProvider;
  maxTestUsers: number;
  supabase: SupabaseConnectionConfig;
  firebase: FirebaseConnectionConfig;
}

function readPublicEnv(key: string, fallback = ''): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  return (env?.[key] ?? fallback).trim();
}

function resolveProvider(): DatabaseProvider {
  const raw = readPublicEnv('VITE_DB_PROVIDER', 'mock').toLowerCase();
  if (raw === 'supabase' || raw === 'firebase') {
    return raw;
  }
  return 'mock';
}

function resolveMaxTestUsers(): number {
  const raw = Number(readPublicEnv('VITE_MAX_USERS_LIMIT', '15'));
  if (Number.isFinite(raw) && raw >= 3 && raw <= 1000) {
    return Math.floor(raw);
  }
  return 15;
}

export const databaseConfig: DatabaseEnvironmentConfig = {
  provider: resolveProvider(),
  maxTestUsers: resolveMaxTestUsers(),
  supabase: {
    url: readPublicEnv('VITE_SUPABASE_URL'),
    anonKey: readPublicEnv('VITE_SUPABASE_ANON_KEY'),
    schema: readPublicEnv('VITE_SUPABASE_SCHEMA', 'public'),
  },
  firebase: {
    apiKey: readPublicEnv('VITE_FIREBASE_API_KEY'),
    authDomain: readPublicEnv('VITE_FIREBASE_AUTH_DOMAIN'),
    projectId: readPublicEnv('VITE_FIREBASE_PROJECT_ID'),
    storageBucket: readPublicEnv('VITE_FIREBASE_STORAGE_BUCKET'),
    appId: readPublicEnv('VITE_FIREBASE_APP_ID'),
  },
};

export function isExternalDatabaseReady(config: DatabaseEnvironmentConfig = databaseConfig): boolean {
  if (config.provider === 'supabase') {
    return Boolean(config.supabase.url && config.supabase.anonKey);
  }
  if (config.provider === 'firebase') {
    return Boolean(config.firebase.apiKey && config.firebase.projectId);
  }
  return false;
}

export interface AcademicRepositoryTables {
  users: string;
  courses: string;
  tasks: string;
  submissions: string;
  gradebook: string;
  announcements: string;
  forums: string;
  quizzes: string;
  quizAttempts: string;
  teacherEvaluations: string;
  platformRatings: string;
}

export const ACADEMIC_COLLECTION_MAP: AcademicRepositoryTables = {
  users: 'institutional_users',
  courses: 'technical_courses',
  tasks: 'course_tasks',
  submissions: 'student_submissions',
  gradebook: 'academic_gradebook',
  announcements: 'foundation_announcements',
  forums: 'academic_forums',
  quizzes: 'course_quizzes',
  quizAttempts: 'quiz_attempts',
  teacherEvaluations: 'exclusive_teacher_evaluations',
  platformRatings: 'platform_ratings',
};
