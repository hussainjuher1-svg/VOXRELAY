import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {confirmationLink} from './mail.mjs';
import {chromium} from '../../.cache/readiness/browser/node_modules/playwright/index.mjs';
const origin='http://localhost:5173';
let ready=false;
for(let i=0;i<60;i++){try{if((await fetch(origin)).ok){ready=true;break;}}catch{/* server starting */}await new Promise(r=>setTimeout(r,1000));}
assert.ok(ready,'Frontend startup timeout');
const browser=await chromium.launch();const results=[];
try{for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:1000}});const page=await context.newPage();const errors=[];let validFlow=false;
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(validFlow&&[401,403,500].includes(r.status()))errors.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}`);});
 page.on('console',m=>{if(validFlow&&m.type()==='error')errors.push(m.text());});
 console.log(`Viewport ${width}: checking anonymous redirect`);
 await page.goto(origin+'/app/assignments');await page.waitForURL(/\/login/);
 validFlow=true;
 console.log(`Viewport ${width}: real app signup`);
 await page.goto(origin+'/login?mode=signup');
 const email=`browser-${randomUUID()}@example.com`,password=`Audit-${randomUUID()}-aA9!`;
 // The auth form renders inside the welcome-login iframe.
 const signupFrame=page.frameLocator('[data-voxrelay-login-frame]');
 await signupFrame.getByLabel('Full name',{exact:true}).fill('Readiness Interpreter');await signupFrame.getByLabel('Work email',{exact:true}).fill(email);await signupFrame.getByLabel('First language',{exact:true}).fill('English');await signupFrame.getByLabel('Second language',{exact:true}).fill('Spanish');await signupFrame.getByLabel('Create password',{exact:true}).fill(password);
 const signupResponsePromise=page.waitForResponse(
   r=>new URL(r.url()).pathname==='/api/auth'&&r.request().method()==='POST',
   {timeout:30000}
 );
 await signupFrame.locator('form').getByRole('button',{name:'Create workspace',exact:true}).click();
 const signupResponse=await signupResponsePromise;
 assert.ok(signupResponse.ok(),`Signup request returned HTTP ${signupResponse.status()}`);
 const signupResult=await signupResponse.json();
 assert.equal(signupResult.requiresConfirmation,true,'Signup did not request email confirmation');
 const feedback=signupFrame.locator('#formError.visible');
 await feedback.waitFor({timeout:15000});
 const feedbackText=await feedback.innerText();
 assert.match(feedbackText,/check your inbox/i,'Signup did not show the confirmation message');
 const link=await confirmationLink(email,origin+'/login');
 // The product instructs confirmed users to sign in; do not assume auto-login from email.
 await page.goto(link);await page.waitForURL(/\/login(?:[?#]|$)/);
 assert.ok(!new URL(page.url()).hash.includes('error='),'Provider rejected confirmation');
 await page.goto(origin+'/login');
 const signinFrame=page.frameLocator('[data-voxrelay-login-frame]');
 await signinFrame.getByLabel('Work email',{exact:true}).fill(email);await signinFrame.getByLabel('Password',{exact:true}).fill(password);
 await signinFrame.locator('form').getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForURL(/\/app(?:\/|$)/,{timeout:30000});
 // The workspace overview uses an embedded view; assignments uses the React shell.
 await page.goto(origin+'/app/assignments');await page.reload();await page.waitForURL(/\/app(?:\/|$)/);
 // Live browser CRUD uses genuine GoTrue credentials, never fabricated tokens.
 const crud=await page.evaluate(async({base,key,email,password})=>{
  const tokenResponse=await fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email,password})});if(!tokenResponse.ok)throw Error(`Browser token issuance HTTP ${tokenResponse.status}`);const session=await tokenResponse.json();
  const headers={apikey:key,Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json',Prefer:'return=representation'};
  const path=base+'/rest/v1/readiness_probe';const statuses=[];
  for(const [method,url,body] of [['POST',path,{user_id:session.user.id,display_name:'Browser'}],['GET',path+'?user_id=eq.'+session.user.id],['PATCH',path+'?user_id=eq.'+session.user.id,{display_name:'Changed'}],['DELETE',path+'?user_id=eq.'+session.user.id]]){
    const r=await fetch(url,{method,headers,body:body?JSON.stringify(body):undefined});statuses.push(r.status);if(!r.ok)throw Error(`Browser CRUD ${method}: ${r.status}`);
  }return statuses;
 },{base:process.env.SUPABASE_URL,key:process.env.SUPABASE_ANON_KEY,email,password});
 const signout=page.getByRole('button',{name:'Sign out',exact:true});
 if(width<720){
  const menu=page.getByRole('button',{name:'Open workspace menu',exact:true});await menu.click();
  await page.locator('.app-sidebar.is-open').waitFor();await page.getByRole('button',{name:'Close navigation',exact:true}).click();
  await menu.click();await page.locator('.app-sidebar.is-open').waitFor();
 }
 await signout.click();await page.waitForURL(/\/(login)?$/);
 validFlow=false;await page.goto(origin+'/app/assignments');await page.waitForURL(/\/login/);
 validFlow=true;const returnFrame=page.frameLocator('[data-voxrelay-login-frame]');
 await returnFrame.getByLabel('Work email',{exact:true}).fill(email);await returnFrame.getByLabel('Password',{exact:true}).fill(password);
 await returnFrame.locator('form').getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForURL(/\/app(?:\/|$)/);await page.reload();
 await page.screenshot({path:`evidence/browser-${width}.png`});assert.deepEqual(errors,[]);results.push({width,crud,errors,status:'PASS'});await context.close();
}}finally{await browser.close();fs.writeFileSync('evidence/browser.json',JSON.stringify(results,null,2));}
