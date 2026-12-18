import {createServer} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
test('password recovery requests a reset explicitly and never sends real mail',async()=>{
const server=await createServer({root:fileURLToPath(new URL('../../',import.meta.url)),envFile:false,define:{'import.meta.env.VITE_FIREBASE_API_KEY':'"dummy"','import.meta.env.VITE_FIREBASE_AUTH_DOMAIN':'"test.invalid"','import.meta.env.VITE_FIREBASE_PROJECT_ID':'"dummy"','import.meta.env.VITE_FIREBASE_APP_ID':'"demo"','import.meta.env.VITE_UNIVERSITY_EMAIL_DOMAIN':'"example.test"'},server:{host:'127.0.0.1',port:0,hmr:false}});
await server.listen();
const origin='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch(process.env.CAMPUS_BROWSER_EXECUTABLE?{executablePath:process.env.CAMPUS_BROWSER_EXECUTABLE}:{});
try{
const page=await browser.newPage({viewport:{width:1300,height:900}});
let attempts=0;
await page.route('**/*',route=>{
 const request=route.request(),url=new URL(request.url());
 if(url.origin===origin)return route.continue();
 if(url.pathname.endsWith('accounts:sendOobCode')&&request.method()==='POST'){
  attempts++;
  assert.equal(request.postDataJSON().requestType,'PASSWORD_RESET');
  return route.fulfill({json:{email:'demo@example.test'}});
 }
 return route.abort();
});
page.setDefaultTimeout(15000);
await page.goto(origin);
const button=name=>page.getByRole('button',{name,exact:true});
await button('Sign in').waitFor();await page.evaluate(()=>document.fonts.ready);
assert.equal(attempts,0);
await button('Show password').click();
assert.equal(await page.locator('#campus-password').getAttribute('type'),'text');
await button('Forgot password?').click();await page.locator('input[type=email]').fill('demo@example.test');
await button('Send reset link').click();await page.getByRole('status').waitFor();
assert.equal(attempts,1);await button('Sign in').waitFor();

}finally{await browser.close();await server.close();}
});
