import { Base64 } from 'js-base64';
import { createMimeMessage } from 'mimetext/browser';

import { readableHtml } from '../domain/html';
import { validateRecipients, type Recipients } from '../domain/recipients';

export const gmailRead = 'https://www.googleapis.com/auth/gmail.readonly';
export const gmailSend = 'https://www.googleapis.com/auth/gmail.send';

export class GmailError extends Error {
  constructor(message: string, readonly status?: number, readonly deliveryUncertain = false) {
    super(message);
  }
}

type Header = { name: string; value: string };
type Part = {
  mimeType?: string;
  filename?: string;
  headers?: Header[];
  body?: { data?: string; attachmentId?: string; size?: number };
  parts?: Part[];
};
type Message = { id: string; snippet?: string; internalDate?: string; payload?: Part };
export type MessageSummary = { id: string; from: string; subject: string; date?: number; snippet: string };
export type PreparedEmail = { recipients: Recipients; subject: string; html: string; plain: string };

function encodeBody(text: string) {
  return Base64.encode(text.replace(/\r?\n/g, '\r\n')).match(/.{1,76}/g)?.join('\r\n') ?? '';
}

export function encodeEmail(email: PreparedEmail, from: string) {
  validateRecipients(email.recipients);
  if (/[\u0000-\u001f\u007f]/.test(email.subject)) throw new Error('Check the email subject.');
  const message = createMimeMessage();
  message.setSender(from);
  if (email.recipients.To.length) message.setTo(email.recipients.To);
  if (email.recipients.Cc.length) message.setCc(email.recipients.Cc);
  if (email.recipients.Bcc.length) message.setBcc(email.recipients.Bcc);
  message.setSubject(email.subject);
  message.addMessage({ contentType: 'text/plain', data: encodeBody(email.plain), encoding: 'base64' });
  message.addMessage({ contentType: 'text/html', data: encodeBody(email.html), encoding: 'base64' });
  return Base64.encodeURI(message.asRaw());
}

const endpoint = 'https://gmail.googleapis.com/gmail/v1/users/me';

async function request<T>(token: string, route: string, signal?: AbortSignal, raw?: string): Promise<T> {
  const sending = raw !== undefined;
  const uncertain = () => new GmailError('Gmail did not confirm delivery. Check Sent before trying again.', undefined, true);
  let response: Response;
  try {
    response = await fetch(`${endpoint}${route}`, {
      method: sending ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(sending ? { 'Content-Type': 'application/json' } : {}),
      },
      body: sending ? JSON.stringify({ raw }) : undefined,
      signal,
    });
  } catch (error) {
    if (sending) throw uncertain();
    if (signal?.aborted) throw error;
    throw new GmailError('Could not reach Gmail. Check your connection and try again.');
  }
  if (!response.ok) {
    if (sending && response.status >= 500) throw uncertain();
    const text = response.status === 401 || response.status === 403
      ? 'Gmail access is unavailable. Reconnect Google and check the requested permissions.'
      : response.status === 429 ? 'Gmail is limiting requests. Try again shortly.'
        : response.status === 404 ? 'This message is no longer available.'
          : 'Gmail could not complete the request. Try again.';
    throw new GmailError(text, response.status);
  }
  try {
    return await response.json() as T;
  } catch {
    if (sending) throw uncertain();
    throw new GmailError('Gmail returned an unreadable response.');
  }
}

function header(message: Message, name: string) {
  return message.payload?.headers?.find(value => value.name.toLowerCase() === name)?.value;
}

function summarize(message: Message): MessageSummary {
  return {
    id: message.id,
    subject: header(message, 'subject') || '(No subject)',
    from: header(message, 'from') || 'Unknown sender',
    date: Number(message.internalDate) || undefined,
    snippet: readableHtml(message.snippet ?? ''),
  };
}

export async function listInbox(token: string, signal?: AbortSignal) {
  const list = await request<{ messages?: { id: string }[] }>(
    token, '/messages?labelIds=INBOX&maxResults=20', signal,
  );
  const rows: MessageSummary[] = [];
  const messages = list.messages ?? [];
  for (let index = 0; index < messages.length; index += 5) {
    const batch = await Promise.all(messages.slice(index, index + 5).map(async ({ id }) => {
      try {
        const message = await request<Message>(
          token, `/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`, signal,
        );
        return summarize(message);
      } catch (error) {
        if (error instanceof GmailError && error.status === 404) return null;
        throw error;
      }
    }));
    for (const row of batch) if (row) rows.push(row);
  }
  return rows;
}

function bodyParts(part: Part | undefined, depth = 0): Part[] {
  if (!part || depth > 30 || part.filename) return [];
  if (part.mimeType === 'text/plain' || part.mimeType === 'text/html') return [part];
  return (part.parts ?? []).flatMap(child => bodyParts(child, depth + 1));
}

export async function readMessage(token: string, id: string, signal?: AbortSignal) {
  const route = `/messages/${encodeURIComponent(id)}`;
  const message = await request<Message>(token, `${route}?format=full`, signal);
  const parts = bodyParts(message.payload);
  for (const mimeType of ['text/plain', 'text/html']) {
    const texts: string[] = [];
    for (const part of parts.filter(candidate => candidate.mimeType === mimeType).slice(0, 12)) {
      const content = part.body;
      let data = content?.data;
      if (!data && content?.attachmentId && (content.size ?? Infinity) <= 400_000) {
        const attachment = await request<{ data?: string }>(
          token, `${route}/attachments/${encodeURIComponent(content.attachmentId)}`, signal,
        );
        data = attachment.data;
      }
      if (!data) continue;
      const decoded = Base64.decode(data.slice(0, 540_000));
      const text = mimeType === 'text/html' ? readableHtml(decoded) : decoded.trim();
      if (text) texts.push(text);
    }
    if (texts.length) return { ...summarize(message), body: texts.join('\n\n') };
  }
  return { ...summarize(message), body: '' };
}

export async function sendEmail(token: string, from: string, email: PreparedEmail) {
  const raw = encodeEmail(email, from);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const result = await request<{ id?: string }>(token, '/messages/send', controller.signal, raw);
    if (!result.id) {
      throw new GmailError('Gmail did not confirm delivery. Check Sent before trying again.', undefined, true);
    }
    return result.id;
  } finally {
    clearTimeout(timeout);
  }
}
