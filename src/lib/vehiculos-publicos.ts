// Filtro común para todo lo que ve el público: solo vehículos activos y con al menos una foto.
// `imagenes` es un string JSON; un vehículo sin fotos queda como '[]' (o '' en cargas viejas).
// Los que no tienen fotos siguen en el admin y en la API del bot, pero no se muestran en la web
// hasta que se les suban fotos.
export const SIN_FOTOS = ['', '[]']

export const PUBLICO_CON_FOTOS = {
  activo: true,
  imagenes: { notIn: SIN_FOTOS },
}

export function tieneFotos(imagenes: string | null | undefined): boolean {
  try {
    const imgs = JSON.parse(imagenes || '[]')
    return Array.isArray(imgs) && imgs.length > 0
  } catch {
    return false
  }
}
