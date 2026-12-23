export const recipientFields = ['To', 'Cc', 'Bcc'] as const;
export type RecipientField = (typeof recipientFields)[number];
export type Recipients = Record<RecipientField, string[]>;

export function emailKey(address: string) {
  return address.trim().toLowerCase();
}

const addressPattern = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

export function parseAddresses(input: string) {
  if (/[\u0000-\u001f\u007f]/.test(input)) throw new Error('Enter email addresses on one line.');
  const addresses = input.split(/[,;]/).map(address => address.trim()).filter(Boolean);
  for (const address of addresses) {
    if (address.length > 254 || address.split('@')[0].length > 64 || !addressPattern.test(address)) {
      throw new Error(`Check the email address “${address}”.`);
    }
  }
  return [...new Map(addresses.map(address => [emailKey(address), address])).values()];
}

export function validateRecipients(recipients: Recipients) {
  const seen = new Set<string>();
  for (const field of recipientFields) {
    for (const value of recipients[field]) {
      const [address, extra] = parseAddresses(value);
      if (address !== value || extra) throw new Error('Check the recipient addresses.');
      const key = emailKey(value);
      if (seen.has(key)) throw new Error(`${value} appears in more than one recipient field.`);
      seen.add(key);
    }
  }
  if (!seen.size) throw new Error('Add at least one recipient.');
}
