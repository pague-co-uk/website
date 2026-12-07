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

export function formatEnquiry(details: NonNullable<ReturnType<typeof validateEnquiry>>) {
  const {name,email,company,interest,message,kind,country,phone,businessUrl}=details;
  const onboarding=kind==='onboarding';
  const subject=`Pague ${onboarding?'onboarding request':'sales enquiry'} — ${interest}`;
  const fields=[['Name',name],['Email',email],['Company',company||'Not provided'],['Interest',interest],...(onboarding?[['Country',country],['Phone',phone],['Business website',businessUrl||'Not provided']]:[])];
  const escape=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
  const rows=fields.map(([label,value])=>`<tr><td style="padding:12px 16px;border-bottom:1px solid #f1e2e8;color:#776873;font-size:13px;width:35%;vertical-align:top">${escape(label)}</td><td style="padding:12px 16px;border-bottom:1px solid #f1e2e8;color:#333039;font-size:14px;overflow-wrap:anywhere">${escape(value)}</td></tr>`).join('');
  const text=`${onboarding?'New onboarding request':'New sales enquiry'}\n\n${fields.map(([label,value])=>`${label}: ${value}`).join('\n')}\n\nMessage:\n${message}`;
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title></head><body style="margin:0;padding:0;background:#fff3f7;font-family:Arial,Helvetica,sans-serif;color:#333039"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fff3f7"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border:1px solid #f3dce5;border-radius:12px"><tr><td style="padding:26px 28px;border-bottom:3px solid #f69bc0"><img src="https://pague.co.uk/logo-rose.png" width="140" alt="Pague" style="display:block;width:140px;height:auto;border:0"></td></tr><tr><td style="padding:28px"><p style="margin:0 0 10px;color:#a21e5b;font-size:11px;font-weight:bold;letter-spacing:1.4px;text-transform:uppercase">${onboarding?'Onboarding':'Sales enquiry'}</p><h1 style="margin:0 0 10px;font-size:24px;line-height:1.25;color:#333039">${onboarding?'A new business wants to get started':'A new enquiry has arrived'}</h1><p style="margin:0 0 24px;color:#706a70;font-size:14px;line-height:1.6">Reply to this email to get back to the prospective customer.</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #f3dce5;border-radius:8px">${rows}</table><h2 style="margin:26px 0 10px;font-size:15px;color:#333039">Message</h2><div style="padding:16px;background:#fff6f9;border-radius:8px;color:#433941;font-size:14px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere">${escape(message)}</div></td></tr><tr><td style="padding:18px 28px;border-top:1px solid #f3dce5;color:#8a7c83;font-size:12px">Sent from the Pague website · pague.co.uk</td></tr></table></td></tr></table></body></html>`;
  return {subject,text,html};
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
