// Terms guests must accept before seeing the wedding details or answering.
// BORRADOR: not legal advice. Have it reviewed before sending invitations.
//
// Changing the text materially? Bump TERMS_VERSION: every guest will be asked
// to accept again on their next visit.
export const TERMS_VERSION = '2026-12-08'

/** Who guests write to about their data. Fill in before going live. */
export const ORGANISER_CONTACT = 'el correo de contacto de los novios'

export type TermsSection = { title: string; body: string[] }

export function termsSections(weddingName: string): TermsSection[] {
  return [
    {
      title: 'Quién trata tus datos',
      body: [
        `Los organizadores de «${weddingName}» (los novios) son los responsables de los datos que se guardan en esta aplicación. Puedes escribirles a ${ORGANISER_CONTACT}.`,
      ],
    },
    {
      title: 'Qué datos guardamos y para qué',
      body: [
        'Tu nombre, tu correo y, si nos lo das, tu teléfono: para invitarte y comunicarnos contigo sobre la boda.',
        'Si asistes o no, y las alergias o dietas especiales que indiques: para organizar el evento y el menú. Las alergias son datos de salud; indícalas solo si quieres que las tengamos en cuenta.',
      ],
    },
    {
      title: 'Grupos y persona responsable',
      body: [
        'Los invitados se organizan en grupos (una familia, una pareja…). Cada grupo puede tener una persona responsable.',
        'La persona responsable de tu grupo puede ver el nombre, la respuesta de asistencia y las alergias o dieta de todas las personas del grupo, y puede responder en su nombre.',
        'Si eres la persona responsable de un grupo, te comprometes a usar esa información solo para la boda y a responder por los demás únicamente con su conocimiento.',
        'Si no quieres que la persona responsable vea tus datos, pide a los novios que te pongan en un grupo propio.',
      ],
    },
    {
      title: 'Quién más los ve',
      body: [
        'Solo los organizadores. Ningún otro invitado puede ver tus datos.',
        'La aplicación funciona con servicios de terceros que tratan los datos por cuenta de los organizadores: Supabase (base de datos y cuentas), Vercel (alojamiento de la web) y Resend (envío de correos).',
        'Los datos se guardan en servidores ubicados en Estados Unidos.',
      ],
    },
    {
      title: 'Cuánto tiempo',
      body: [
        'Borraremos los datos de los invitados como máximo tres meses después de la boda.',
        `Puedes pedir en cualquier momento ver, corregir o borrar tus datos escribiendo a ${ORGANISER_CONTACT}.`,
      ],
    },
  ]
}
