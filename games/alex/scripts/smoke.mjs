import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'

const url=process.env.ALEX_TEST_URL || pathToFileURL(resolve('dist/Alex-e-as-Meias-Verdades.html')).href
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  // Match realistic iPhone Safari/Chrome inner viewport height (with top + bottom browser bars)
  const p=await browser.newPage({viewport:{width:390,height:660},hasTouch:true,isMobile:true})
  p.setDefaultTimeout(20000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const tap=async(sel)=>p.locator(sel).first().tap()
  const checkFrame=async()=>{
    await p.locator('canvas').waitFor()
    await p.waitForFunction(()=>document.querySelector('canvas')?.width>50)
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  }
  const checkNoDialogScroll=async(name)=>{
    const overflow=await p.evaluate(()=>{
      const el=document.querySelector('[role=dialog]')
      if(!el)return null
      return {scroll:el.scrollHeight,client:el.clientHeight,diff:el.scrollHeight-el.clientHeight}
    })
    assert.ok(overflow,`missing dialog for ${name}`)
    assert.ok(overflow.diff<=2,`dialog "${name}" requires scrolling on 390x660 (${overflow.scroll} > ${overflow.client})`)
  }
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
  await checkFrame()
  // Check Lavanderia button -> Wardrobe (Combate + Surfers tabs) & Máquina de Aventuras (Investigação + Surfers) zero-scroll at 390x660
  await p.getByText('Lavanderia',{exact:true}).tap()
  await tap('[aria-label=Guarda-roupa]')
  await checkNoDialogScroll('wardrobe-combat')
  await p.getByRole('tab',{name:'Alex Surfers'}).tap()
  await checkNoDialogScroll('wardrobe-surfers')
  await tap('[aria-label=Fechar]')
  await tap('.interact')
  await checkNoDialogScroll('cases-investigation')
  assert.equal(await p.locator('button.case:disabled').count(),5)
  // Switch to Alex Surfers tab in Máquina de aventuras, launch Map 1, test actions & pause, return to Lavanderia
  await p.getByRole('tab',{name:/Alex Surfers/}).tap()
  await checkNoDialogScroll('cases-surfers')
  assert.equal(await p.locator('.surfersMapBtn').count(),3)
  await tap('.surfersMapBtn')
  await p.locator('.surfersThrowBtn').waitFor()
  await checkFrame()
  // Test full-screen gesture swipe (left + up) & single-tap throw + stationary Arremessar button
  await p.evaluate(()=>{
    const hud=document.querySelector('.surfersHud')
    hud.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:31,pointerType:'mouse',clientX:200,clientY:360}))
    hud.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,pointerId:31,pointerType:'mouse',clientX:160,clientY:360}))
    hud.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,pointerId:31,pointerType:'mouse',clientX:160,clientY:360}))
    hud.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:32,pointerType:'mouse',clientX:200,clientY:360}))
    hud.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,pointerId:32,pointerType:'mouse',clientX:200,clientY:360}))
  })
  await tap('[aria-label=Arremessar]')
  await tap('[aria-label=Pausar]')
  await checkNoDialogScroll('surfers-pause')
  await p.getByText('Lavanderia',{exact:true}).tap()
  await p.locator('.interact').waitFor()
  await tap('.interact')
  await p.getByRole('tab',{name:/Investigação/}).tap()
  await checkNoDialogScroll('cases-back-to-investigation')
  await tap('button.case')
  await checkNoDialogScroll('intro')
  await tap('.dialogue .primary')
  await p.locator('.stick').waitFor()

  // Multi-touch test: hold movement stick (pointer 1) while pressing Wise + Jump + Attack simultaneously
  await p.evaluate(()=>{
    const stick=document.querySelector('.stick')
    const wise=document.querySelector('[aria-label=Wise]')
    const jump=document.querySelector('[aria-label=Salto]')
    const attack=document.querySelector('[aria-label=Atacar]')
    const sr=stick.getBoundingClientRect()
    stick.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:11,pointerType:'touch',clientX:sr.left+sr.width*0.8,clientY:sr.top+sr.height*0.5}))
    wise.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:12,pointerType:'touch'}))
    wise.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,pointerId:12,pointerType:'touch'}))
    jump.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:13,pointerType:'touch'}))
    jump.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,pointerId:13,pointerType:'touch'}))
    attack.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:14,pointerType:'touch'}))
    attack.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,pointerId:14,pointerType:'touch'}))
    stick.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,pointerId:11,pointerType:'touch'}))
  })
  await p.locator('[aria-label=Wise][aria-pressed=true]').waitFor()
  await p.locator('[aria-label=Salto].cool').waitFor()
  await tap('[aria-label=Pausar]')
  await checkNoDialogScroll('pause')
  await tap('.assist')
  await p.locator('.assist[aria-pressed=true]').waitFor()
  await tap('.scrim .primary')
  await p.locator('.hud').waitFor()
  await p.reload()
  await p.getByText('Reabrir caso',{exact:true}).waitFor()

  // Use only the public save format. This also catches schema changes that
  // would break saves from an earlier deployment on this same origin.
  await p.evaluate(()=> {
    const key='galera.alex.season1.v1'
    const s=JSON.parse(localStorage.getItem(key))
    if(s.persona!==1||!s.assist)throw Error('preferences lost')
    s.checkpoints[0]={clues:3,boss:false,wrong:-1,yarn:8,charge:40}
    localStorage.setItem(key,JSON.stringify(s))
  })
  await p.reload()
  await tap('.logo .primary')
  await p.locator('[role=dialog] ol li').first().waitFor()
  await checkNoDialogScroll('deduce')
  assert.equal(await p.locator('ol li').count(),3)
  await p.getByText(/Cobra aditivos/).tap()
  await p.locator('.boss').waitFor()
  await p.reload()
  await p.setViewportSize({width:844,height:390})
  await tap('.logo .primary')
  await p.getByText(/Confronto com Doutor Tapume/).waitFor()
  await tap('.scrim .primary')
  await p.locator('.boss').waitFor()
  await checkFrame()
  await p.keyboard.press('Escape')
  await p.getByText('Pausa',{exact:true}).waitFor()
  await p.getByText('Lavanderia',{exact:true}).tap()
  await p.locator('.interact').waitFor()
  await checkFrame()
  assert.deepEqual(errors,[])
  console.log('Passed: title, laundry, multi-touch controls, zero-scroll dialogs (390x660), assistance, save reload, deduction, boss checkpoint, keyboard pause and return.')
}finally{
  await browser.close()
  if(errors.length)console.error(errors)
}
