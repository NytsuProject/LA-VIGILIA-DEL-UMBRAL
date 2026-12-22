/** URLs relativas a la base de Vite, para que el build funcione en cualquier subruta. */
export const assetUrl = (path: string): string => `${import.meta.env.BASE_URL}assets/${encodeURI(path)}`;

// NFC: un archivo creado en macOS puede guardar la ñ de 'tañido' descompuesta.
export const imageKey = (path: string): string => path.split('/').pop()!.replace(/\.[a-z0-9]+$/i, '').normalize('NFC');
