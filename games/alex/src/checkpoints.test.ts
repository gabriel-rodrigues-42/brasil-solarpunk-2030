import {beforeAll,afterEach,expect,it,vi} from 'vitest'
import R from '@dimforge/rapier3d-compat'
import {Game} from './engine'
import {readSave} from './save'
beforeAll(async()=>{await R.init()})
afterEach(()=>vi.unstubAllGlobals())
function persistent(){
 let raw:string|null=null
 vi.stubGlobal('localStorage',{getItem:()=>raw,setItem:(_:string,s:string)=>{raw=s}})
 const g=new Game();g.save.muted=true;g.enter(1);g.close()
 return g
}
it('reloads a clue without banking or duplicating the current room’s pickups',()=>{
 const g=persistent()
 g.earned=2;g.charge=40;g.collect();g.close()
 g.earned+=3;g.equip(1)
 const b=new Game();b.enter(b.save.chapter)
 expect([b.panel,b.stage,b.earned,b.charge,b.save.yarn]).toEqual(['resume',2,2,40,0])
 b.close();expect(b.playing).toBe(true)
 b.restart();expect(b.stage).toBe(1);expect(b.checkpoint).toBe(null)
 g.world.free();b.world.free()
})
it('keeps the deduction, its penalty and the boss checkpoint separate',()=>{
 const g=persistent()
 for(let n=0;n<3;n++){g.collect();g.close()}
 g.answer(2,1);g.enter(1)
 expect(g.panel).toBe('deduce');expect(g.wrong).toBe(2)
 g.close();g.use();expect(g.panel).toBe('deduce')
 g.answer(1,1);g.enter(1)
 expect(g.stage).toBe(4);expect(g.boss).toBeTruthy()
 g.close();g.damage(g.boss!,100)
 expect(g.checkpoint).toBe(null);expect(g.save.stars[0]).toBe(1)
 expect(g.save.chapter).toBe(0);g.world.free()
})
it('validates checkpoint fields in old and damaged saves',()=>{
 expect(readSave('{}').checkpoints).toEqual(Array(6).fill(null))
 expect(readSave('{"checkpoints":[{"clues":2,"boss":true,"charge":-2,"yarn":9},{"clues":3}]}').checkpoints.slice(0,2)).toEqual([{clues:2,boss:false,charge:0,yarn:0,wrong:-1},null])
})
it('slows enemy shots without slowing Alex or the arcade clock',()=>{
 const a=persistent(),b=persistent();b.toggleAssist()
 for(const g of [a,b]){g.shoot({x:0,z:0},0,6);g.tick(1/60,1,0)}
 expect(b.pos.x).toBeCloseTo(a.pos.x);expect(b.shots[0].z).toBeLessThan(a.shots[0].z)
 for(const g of [a,b]){g.enter(0,true);g.tick(1/60,0,0);g.world.free()}
 expect(b.remaining).toBeCloseTo(a.remaining)
})
