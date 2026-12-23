import { parseDesigns, stripDesigns, type Design } from "./design";
import type { Job } from "./team";

export function currentNotes(t:Job){
  let i=t.notes.length-1;
  while(i>=0 && t.notes[i].kind!=="revision")i--;
  return t.notes.slice(i+1);
}
export function projectDesigns(t:Job){
  const map=new Map<string,{design:Design;by:number}>();
  for(const n of currentNotes(t))if(n.kind==="step"||n.kind==="result"){
    for(const d of parseDesigns(n.text))map.set(d.name+"/"+d.format,{design:d,by:n.by});
  }
  return [...map.values()].slice(-8);
}
export const currentImages=(t:Job)=>(t.attachments||[]).filter(x=>x.round===(t.round||0));
export const imagePath=(t:Job,a:{id:string})=>"/api/artifact?job="+encodeURIComponent(t.id)+"&asset="+encodeURIComponent(a.id);
export const safeName=(s:string)=>s.replace(/[^\p{L}\p{N} ._-]/gu,"_").replace(/^\.+/,"").slice(0,70)||"Loft";
export function projectRecord(t:Job,people:{name:string}[]){
  return ["# "+t.title,"## 專案需求",t.brief,"## 完整成果",stripDesigns(t.result)||"尚未交付完整成果。","## 團隊工作紀錄",...t.notes.filter(n=>n.kind!=="event").map(n=>"### "+(people[n.by]?.name||"主管")+" / "+n.kind+"\n"+stripDesigns(n.text))].join("\n\n");
}

// Portable ZIP (store) encoder: paths are UTF-8 and CRC32-verified.
export function zipFiles(files:{name:string;data:Uint8Array}[]):Uint8Array{
 const table=new Uint32Array(256);
 for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;table[i]=c>>>0;}
 const crc=(data:Uint8Array)=>{let c=0xffffffff;for(const x of data)c=table[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
 const e=new TextEncoder(),local:Uint8Array[]=[],central:Uint8Array[]=[];let offset=0,csize=0;
 function header(n:number){const b=new Uint8Array(n),v=new DataView(b.buffer);return {b,u16:(o:number,x:number)=>v.setUint16(o,x,true),u32:(o:number,x:number)=>v.setUint32(o,x,true)};}
 for(const f of files){
  const name=e.encode(f.name),size=f.data.length,checksum=crc(f.data),h=header(30);h.u32(0,0x04034b50);h.u16(4,20);h.u16(6,2048);h.u32(14,checksum);h.u32(18,size);h.u32(22,size);h.u16(26,name.length);
  local.push(h.b,name,f.data);
  const d=header(46);d.u32(0,0x02014b50);d.u16(4,20);d.u16(6,20);d.u16(8,2048);d.u32(16,checksum);d.u32(20,size);d.u32(24,size);d.u16(28,name.length);d.u32(42,offset);central.push(d.b,name);csize+=46+name.length;offset+=30+name.length+size;
 }
 const end=header(22);end.u32(0,0x06054b50);end.u16(8,files.length);end.u16(10,files.length);end.u32(12,csize);end.u32(16,offset);
 const out=new Uint8Array(offset+csize+22);let pos=0;for(const b of [...local,...central,end.b]){out.set(b,pos);pos+=b.length;}return out;
}
