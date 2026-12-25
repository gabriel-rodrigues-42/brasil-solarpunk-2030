import type { Point } from './engine'
export type Guard='paper'|'stamp'|'bot'
// Chapter identity comes from formations as well as props. Row 1 establishes
// the specialty, row 2 protects the repair, row 3 mixes the counters.
const guardLines=[
 ['ps','psb','sbpp'],
 ['ss','pss','sbss'],
 ['pb','spb','bpbs'],
 ['bpb','bbsb','pbbsb'],
 ['sps','sspb','pspsb'],
 ['bps','sbpb','bspsb'],
]
const layouts=[
 [[-4,-2],[3,0],[1,-4],[-6,1],[6,2]],
 [[5,-3],[-5,-3],[0,-1],[6,2],[-6,2]],
 [[-6,1],[-3,-3],[3,-3],[6,1],[0,-4]],
 [[-6,-3],[0,0],[6,-3],[4,2],[-4,2]],
 [[-5,-3],[-1,-3],[3,-3],[6,0],[-6,0]],
 [[-6,0],[6,0],[0,-4],[-3,-2],[3,-2]]
]
export function formation(chapter:number,stage:number) {
 const layout=layouts[(chapter+stage-2)%layouts.length]
 return Array.from(guardLines[chapter-1][stage-1],(letter,i)=>{
  const [x,z]=layout[i]
  const kind:Guard=letter==='s'?'stamp':letter==='p'?'paper':'bot'
  return {x,z,kind}
 })
}

export const phaseLines=['','Tapume soltou as placas!','O carimbo voltou em duas vias!','A maré está subindo!','Saiu um corte viral!','Começou a hora extra!','Os ponteiros inverteram!']

// Relative to a locked aim. Keep gaps wide enough to cross at medium range.
export function volley(id:number,turn:number,enraged:boolean,angle:number){
 const result:{angle:number;speed:number}[]=[]
 const fan=(count:number,spread:number,speed:number,origin=angle)=>{
   for(let j=0;j<count;j++)result.push({angle:origin+(j-(count-1)/2)*spread,speed})
 }
 const ring=(count:number,offset:number,speed:number)=>fan(count,2*Math.PI/count,speed,offset)
 switch(id){
  case 0:fan(1,0,5.5);break
  case 1:fan(enraged?5:3,.33,5.5);break
  case 2:ring(9,turn*.34,5);if(enraged)ring(9,turn*.34+.35,3.2);break
  case 3:for(let j=-2;j<=2;j++)fan(1,0,5+j*.8,angle+j*.31)
    if(enraged)fan(3,.5,3.1,angle+.15);break
  case 4:fan(5,.24,7.6);if(enraged)fan(3,.46,5.1,angle+(turn%2?.52:-.52));break
  case 5:ring(enraged?14:10,turn*.25,5.3);break
  case 6:if(turn%2===0)ring(12,turn*(enraged?-.34:.34),6);else fan(enraged?9:5,.29,6)
 }
 return result
}
export function sidestep(chapter:number,turn:number,pos:Point){
 const dir=turn%2?1:-1
 if(chapter===3)return {x:dir*5,z:pos.z}
 if(chapter===4)return {x:dir*5.5,z:-2}
 if(chapter===6)return {x:dir*5,z:dir*3}
 return null
}
