import type { MailAttachment } from '../mail.types';
import {
  GENERIC_ILLUSTRATION_PNG,
  ILLUSTRATION_PNGS,
} from './illustrations.generated';

/**
 * Ilustraciones de los productos de un pedido, para el correo. Cada producto distinto viaja una sola
 * vez como imagen inline (cid); un producto sin ilustración propia, o que ya no existe, usa la
 * genérica. Las generan antua-web/scripts/illustration-assets.ts desde el mismo dibujo de la tienda.
 */
export function itemIllustrations(slugs: (string | null | undefined)[]): {
  /** cid de cada ítem, en el mismo orden. */
  cids: string[];
  attachments: MailAttachment[];
} {
  const attachments = new Map<string, MailAttachment>();
  const cids = slugs.map((slug) => {
    const own = slug ? ILLUSTRATION_PNGS[slug] : undefined;
    const key = own ? (slug as string) : 'generica';
    const cid = `ilustracion-${key}@antua`;
    if (!attachments.has(cid)) {
      attachments.set(cid, {
        cid,
        filename: `${key}.png`,
        contentType: 'image/png',
        content: Buffer.from(own ?? GENERIC_ILLUSTRATION_PNG, 'base64'),
      });
    }
    return cid;
  });
  return { cids, attachments: [...attachments.values()] };
}
