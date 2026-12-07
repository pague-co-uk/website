import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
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
 if(Number(request.headers.get('content-length')||0)>12000)return NextResponse.json({error:'Enquiry is too large.'},{status:413});
 let data:Record<string,unknown>;try{data=await request.json();if(!data||typeof data!=='object'||Array.isArray(data))throw Error()}catch{return NextResponse.json({error:'Invalid enquiry.'},{status:400})}
 const field=(key:string)=>typeof data[key]==='string'?(data[key] as string).trim():'';
 const name=field('name'),email=field('email'),company=field('company'),interest=field('interest'),message=field('message'),kind=field('kind'),country=field('country'),phone=field('phone'),businessUrl=field('businessUrl');
 if(field('website'))return NextResponse.json({ok:true});
 if(!['enquiry','onboarding'].includes(kind)||(kind==='onboarding'&&(!company||!country||!phone))||country.length>100||phone.length>40||businessUrl.length>300||/[\r\n]/.test(country+phone+businessUrl)||!name||name.length>100||/[\r\n]/.test(name)||!email||email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||company.length>120||/[\r\n]/.test(company)||!['Payments','SMS','Checkout','Partnerships','Other'].includes(interest)||!message||message.length>4000)return NextResponse.json({error:'Please check your details and try again.'},{status:400});
 const host=process.env.SMTP_HOST,port=Number(process.env.SMTP_PORT||587),user=process.env.SMTP_USER,pass=process.env.SMTP_PASSWORD,from=process.env.SMTP_FROM;
 if(!host||!from||!Number.isInteger(port)||port<1||port>65535||(!!user!==!!pass))return NextResponse.json({error:'Email delivery is not configured yet.'},{status:503});
 const client=request.headers.get('x-real-ip')||'unknown';const now=Date.now();for(const [key,value] of attempts)if(value.until<now)attempts.delete(key);const current=attempts.get(client);if(current&&current.until>now&&current.count>=5)return NextResponse.json({error:'Too many enquiries. Please try again later.'},{status:429});attempts.set(client,{count:current&&current.until>now?current.count+1:1,until:current&&current.until>now?current.until:now+600000});
 try{const transport=nodemailer.createTransport({host,port,secure:process.env.SMTP_SECURE==='true',...(user&&pass?{auth:{user,pass}}:{}),connectionTimeout:10000,socketTimeout:15000});await transport.sendMail({from,to:'sales@pague.co.uk',replyTo:email,subject:`${kind==='onboarding'?'Onboarding request':'Website enquiry'}: ${interest}`,text:`Name: ${name}\nEmail: ${email}\nCompany: ${company||'Not provided'}\nInterest: ${interest}\n${kind==='onboarding'?`Country: ${country}\nPhone: ${phone}\nBusiness website: ${businessUrl||'Not provided'}\n`:''}\n${message}`});return NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}})}catch{return NextResponse.json({error:'We could not send your enquiry right now.'},{status:502})}
}
