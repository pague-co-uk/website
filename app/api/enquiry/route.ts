import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { deliverEnquiry, readLimitedJson, smtpOptions, validateEnquiry } from '@/lib/enquiry';
export const dynamic = 'force-dynamic';
const attempts = new Map<string, {count:number; until:number}>();
export async function POST(request:NextRequest){
 // The request URL may contain an internal HTTP origin behind the production
 // reverse proxy. Compare the browser's Origin to trusted public origins instead
 // of trusting forwarded headers or the proxy's internal URL.
 const origin=request.headers.get('origin');
 const allowedOrigins=new Set(['https://pague.co.uk','https://www.pague.co.uk']);
 if(process.env.ENQUIRY_ALLOWED_ORIGIN)allowedOrigins.add(process.env.ENQUIRY_ALLOWED_ORIGIN);
 if(process.env.NODE_ENV!=='production'&&['localhost','127.0.0.1'].includes(request.nextUrl.hostname))allowedOrigins.add(request.nextUrl.origin);
 if(!origin||!allowedOrigins.has(origin))return NextResponse.json({error:'Invalid request origin.'},{status:403});
 const client=request.headers.get('x-real-ip')||'unknown';const now=Date.now();for(const [key,value] of attempts)if(value.until<now)attempts.delete(key);const current=attempts.get(client);if(current&&current.until>now&&current.count>=5)return NextResponse.json({error:'Too many enquiries. Please try again later.'},{status:429});attempts.set(client,{count:current&&current.until>now?current.count+1:1,until:current&&current.until>now?current.until:now+600000});
 if(Number(request.headers.get('content-length')||0)>12000)return NextResponse.json({error:'Enquiry is too large.'},{status:413});
 let data:Record<string,unknown>;try{data=await readLimitedJson(request)}catch(error){const tooLarge=error instanceof Error&&error.message==='too_large';return NextResponse.json({error:tooLarge?'Enquiry is too large.':'Invalid enquiry.'},{status:tooLarge?413:400})}
 if(typeof data.website==='string'&&data.website.trim())return NextResponse.json({ok:true});
 const details=validateEnquiry(data);if(!details)return NextResponse.json({error:'Please check your details and try again.'},{status:400});
 const config=smtpOptions(process.env);if(!config)return NextResponse.json({error:'Email delivery is not configured yet.'},{status:503});
 const {name,email,company,interest,message,kind,country,phone,businessUrl}=details;
 const delivered=await deliverEnquiry(async()=>{const transport=nodemailer.createTransport(config.transport);return transport.sendMail({from:config.from,to:'sales@pague.co.uk',replyTo:email,subject:`${kind==='onboarding'?'Onboarding request':'Website enquiry'}: ${interest}`,text:`Name: ${name}\nEmail: ${email}\nCompany: ${company||'Not provided'}\nInterest: ${interest}\n${kind==='onboarding'?`Country: ${country}\nPhone: ${phone}\nBusiness website: ${businessUrl||'Not provided'}\n`:''}\n${message}`})});
 return delivered?NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}}):NextResponse.json({error:'We could not send your enquiry right now.'},{status:502});
}
