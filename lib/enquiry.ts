import { randomUUID } from 'node:crypto';

export function smtpOptions(env: NodeJS.ProcessEnv) {
  const host = env.SMTP_HOST, from = env.SMTP_FROM;
  const port = Number(env.SMTP_PORT || 587), user = env.SMTP_USER, pass = env.SMTP_PASSWORD;
  if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535 || Boolean(user) !== Boolean(pass)) return null;
  const secure = env.SMTP_SECURE === 'true';
  return { from, transport: { host, port, secure, requireTLS: !secure, ...(env.SMTP_EHLO_NAME ? { name: env.SMTP_EHLO_NAME } : {}), ...(user && pass ? { auth: { user, pass } } : {}), connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 } };
}

export function validateEnquiry(data: Record<string, unknown>) {
  const field = (key: string) => typeof data[key] === 'string' ? (data[key] as string).trim() : '';
  const name=field('name'), email=field('email'), company=field('company'), interest=field('interest'), message=field('message'), kind=field('kind'), country=field('country'), phone=field('phone'), businessUrl=field('businessUrl');
  if (!['enquiry','onboarding'].includes(kind) || (kind === 'onboarding' && (!company || !country || !phone)) || country.length > 100 || phone.length > 40 || businessUrl.length > 300 || /[\r\n]/.test(country+phone+businessUrl) || !name || name.length > 100 || /[\r\n]/.test(name) || !email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || company.length > 120 || /[\r\n]/.test(company) || !['Payments','SMS','Checkout','Partnerships','Other'].includes(interest) || !message || message.length > 4000) return null;
  return {name,email,company,interest,message,kind,country,phone,businessUrl};
}

export function logDeliveryFailure(error: unknown) {
  const e = error && typeof error === 'object' ? error as Record<string, unknown> : {};
  // Allow only known machine-readable fields; SMTP responses can contain personal data.
  const safe = (value: unknown) => typeof value === 'string' && /^[A-Z0-9_]{1,32}$/.test(value) ? value : undefined;
  const requestId = randomUUID();
  console.error(JSON.stringify({event:'enquiry_delivery_failed',requestId,code:safe(e.code),responseCode:typeof e.responseCode === 'number' && Number.isInteger(e.responseCode) && e.responseCode >= 100 && e.responseCode <= 599 ? e.responseCode : undefined,command:safe(e.command)}));
  return requestId;
}

export async function deliverEnquiry(send: () => Promise<{accepted: unknown[]}>) {
  try {
    const result=await send();
    if (!result.accepted.length) throw new Error('Recipient not accepted');
    return true;
  } catch (error) {
    logDeliveryFailure(error);
    return false;
  }
}

export async function readLimitedJson(request: Request, limit = 12000): Promise<Record<string, unknown>> {
  const reader=request.body?.getReader();
  if (!reader) throw new Error('invalid');
  const chunks: Uint8Array[]=[]; let size=0;
  while (true) {
    const {done,value}=await reader.read(); if(done) break;
    size+=value.byteLength; if(size>limit){await reader.cancel();throw new Error('too_large');} chunks.push(value);
  }
  const bytes=new Uint8Array(size); let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  const data:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('invalid');
  return data as Record<string, unknown>;
}
