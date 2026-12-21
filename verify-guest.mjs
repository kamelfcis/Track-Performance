import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:360,height:780}})
 page.setDefaultTimeout(12000)
 await page.goto('https://view.trackplayer.abdelrhmanabdelkhalek.com/#view='+'0'.repeat(64),{waitUntil:'domcontentloaded',timeout:45000})
 await page.waitForSelector('.guestintro button')
 assert.ok(!page.url().includes('view='))
 const response=page.waitForResponse(r=>r.url().endsWith('/api/viewer/open'))
 await page.click('.guestintro button')
 assert.equal((await response).status(),410)
 await page.waitForSelector('.guestintro h2')
 assert.equal(await page.locator('nav,.playerbanner').count(),0)
 console.log('PASS production guest landing, invalid link rejection and no data')
}finally{await browser.close()}

