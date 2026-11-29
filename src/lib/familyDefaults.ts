export const FAMILY_QUESTION = '¿Qué es algo que te da ilusión aprender, hacer o volver a vivir?';
export const FAMILY_REFLECTION = '¿Quieres compartir el porqué y cómo planeas hacerlo en 2027, y cómo podemos apoyarte?';
export const FAMILY_ANSWER_SECONDS = 180;

export function categoryLabel(category: string) {
  return ({ mixed: 'Variadas', perception: 'Percepción', connection: 'Conexión', reflection: 'Reflexión' } as Record<string, string>)[category] || 'Variadas';
}
