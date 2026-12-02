export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  /** Versión HTML (las plantillas de src/mail/templates escapan los datos de usuario). */
  html?: string;
  /** Imágenes que viajan dentro del correo y el HTML usa con `cid:` (nada remoto, ningún seguimiento). */
  attachments?: MailAttachment[];
}

/** Imagen inline: el HTML la referencia como `<img src="cid:<cid>">`. */
export interface MailAttachment {
  cid: string;
  filename: string;
  contentType: 'image/png';
  content: Buffer;
}

/** Cómo sale un correo: LogMailTransport (desarrollo) o SmtpMailTransport. Lo elige MailModule según MAIL_TRANSPORT. */
export interface MailTransport {
  send(message: MailMessage): Promise<void>;
}

export const MAIL_TRANSPORT = Symbol('MAIL_TRANSPORT');

/** Milisegundos antes del reintento (los tests lo bajan a 0). */
export const MAIL_RETRY_DELAY_MS = Symbol('MAIL_RETRY_DELAY_MS');
